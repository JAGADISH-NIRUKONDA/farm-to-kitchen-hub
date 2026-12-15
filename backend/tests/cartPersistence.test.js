const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const db = require('../src/config/db');
const {
  getCart,
  addToCart,
  updateCartItem,
  removeCartItem,
  clearCart,
} = require('../src/controllers/cartController');

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
}

describe('Cart Persistence (cartController)', () => {
  let cartStore;

  beforeEach(() => {
    cartStore = [
      {
        id: 1,
        kitchen_id: 10,
        produce_id: 5,
        quantity_kg: 10,
        name_en: 'Tomatoes',
        category: 'Vegetables',
        unit: 'kg',
        price_per_kg: 30,
        available_kg: 50,
        min_order_kg: 5,
        status: 'active',
        farmer_name: 'Suresh',
      },
    ];

    db.query = async (sql, params) => {
      if (sql.includes('FROM cart_items c')) {
        return { rows: cartStore.filter((c) => c.kitchen_id === params[0]) };
      }
      if (sql.includes('FROM produce_listings WHERE id = $1')) {
        if (params[0] === 5) {
          return { rows: [{ id: 5, available_kg: 50, min_order_kg: 5, status: 'active' }] };
        }
        return { rows: [] };
      }
      if (sql.startsWith('INSERT INTO cart_items')) {
        return { rows: [{ id: 2, kitchen_id: params[0], produce_id: params[1], quantity_kg: params[2] }] };
      }
      if (sql.startsWith('UPDATE cart_items')) {
        const found = cartStore.find((c) => c.kitchen_id === params[1] && c.produce_id === params[2]);
        if (!found) return { rows: [] };
        found.quantity_kg = params[0];
        return { rows: [found] };
      }
      if (sql.startsWith('DELETE FROM cart_items WHERE kitchen_id = $1 AND produce_id = $2')) {
        const idx = cartStore.findIndex((c) => c.kitchen_id === params[0] && c.produce_id === params[1]);
        if (idx === -1) return { rows: [] };
        const [removed] = cartStore.splice(idx, 1);
        return { rows: [removed] };
      }
      if (sql.startsWith('DELETE FROM cart_items WHERE kitchen_id = $1')) {
        cartStore = cartStore.filter((c) => c.kitchen_id !== params[0]);
        return { rows: [] };
      }
      return { rows: [] };
    };
  });

  it('1. retrieves saved cart for authenticated kitchen only', async () => {
    const req = { user: { user_id: 10, role: 'kitchen' } };
    const res = createMockRes();
    await getCart(req, res, () => {});
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.items.length, 1);
    assert.equal(res.body.items[0].name_en, 'Tomatoes');
  });

  it('2. adds item to cart and rejects quantity exceeding stock', async () => {
    const reqOk = { user: { user_id: 10, role: 'kitchen' }, body: { produce_id: 5, quantity_kg: 15 } };
    const resOk = createMockRes();
    await addToCart(reqOk, resOk, () => {});
    assert.equal(resOk.statusCode, 201);

    const reqOver = { user: { user_id: 10, role: 'kitchen' }, body: { produce_id: 5, quantity_kg: 100 } };
    const resOver = createMockRes();
    await addToCart(reqOver, resOver, () => {});
    assert.equal(resOver.statusCode, 400);
  });

  it('3. updates item quantity, removes item, and clears cart', async () => {
    const reqPatch = { user: { user_id: 10, role: 'kitchen' }, params: { produceId: '5' }, body: { quantity_kg: 20 } };
    const resPatch = createMockRes();
    await updateCartItem(reqPatch, resPatch, () => {});
    assert.equal(resPatch.statusCode, 200);
    assert.equal(resPatch.body.item.quantity_kg, 20);

    const reqDel = { user: { user_id: 10, role: 'kitchen' }, params: { produceId: '5' } };
    const resDel = createMockRes();
    await removeCartItem(reqDel, resDel, () => {});
    assert.equal(resDel.statusCode, 200);

    const reqClear = { user: { user_id: 10, role: 'kitchen' } };
    const resClear = createMockRes();
    await clearCart(reqClear, resClear, () => {});
    assert.equal(resClear.statusCode, 200);
  });
});
