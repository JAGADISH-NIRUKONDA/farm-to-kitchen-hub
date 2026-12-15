const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const db = require('../src/config/db');
const {
  listSavedProducts,
  saveProduct,
  unsaveProduct,
} = require('../src/controllers/savedProductController');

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

describe('Saved Products (savedProductController)', () => {
  beforeEach(() => {
    db.query = async (sql, params) => {
      if (sql.includes('FROM saved_products sp')) {
        return {
          rows: [
            {
              id: 5,
              name_en: 'Tomatoes',
              category: 'Vegetables',
              price_per_kg: 30,
              available_kg: 50,
              min_order_kg: 5,
              farmer_name: 'Suresh',
            },
          ],
        };
      }
      if (sql.includes('FROM produce_listings WHERE id = $1')) {
        return { rows: params[0] === 5 ? [{ id: 5 }] : [] };
      }
      if (sql.startsWith('INSERT INTO saved_products')) {
        return { rows: [] };
      }
      if (sql.startsWith('DELETE FROM saved_products')) {
        return { rows: params[1] === 5 ? [{ id: 1 }] : [] };
      }
      return { rows: [] };
    };
  });

  it('1. lists saved products for authenticated kitchen', async () => {
    const req = { user: { user_id: 10, role: 'kitchen' } };
    const res = createMockRes();
    await listSavedProducts(req, res, () => {});
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.items.length, 1);
    assert.equal(res.body.items[0].name_en, 'Tomatoes');
  });

  it('2. saves and unsaves product, and rejects invalid produce_id', async () => {
    const reqSave = { user: { user_id: 10, role: 'kitchen' }, body: { produce_id: 5 } };
    const resSave = createMockRes();
    await saveProduct(reqSave, resSave, () => {});
    assert.equal(resSave.statusCode, 201);

    const reqUnsave = { user: { user_id: 10, role: 'kitchen' }, params: { produceId: '5' } };
    const resUnsave = createMockRes();
    await unsaveProduct(reqUnsave, resUnsave, () => {});
    assert.equal(resUnsave.statusCode, 200);

    const reqBad = { user: { user_id: 10, role: 'kitchen' }, body: { produce_id: -1 } };
    const resBad = createMockRes();
    await saveProduct(reqBad, resBad, () => {});
    assert.equal(resBad.statusCode, 400);
  });
});
