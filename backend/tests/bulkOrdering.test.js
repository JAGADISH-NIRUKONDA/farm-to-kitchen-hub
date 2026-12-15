const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const db = require('../src/config/db');
const { addToCart } = require('../src/controllers/cartController');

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

describe('Bulk Ordering (addToCart validation)', () => {
  beforeEach(() => {
    db.query = async (sql) => {
      if (sql.includes('FROM produce_listings WHERE id = $1')) {
        return { rows: [{ id: 5, available_kg: 100, min_order_kg: 10, status: 'active' }] };
      }
      if (sql.startsWith('INSERT INTO cart_items')) {
        return { rows: [{ id: 1, kitchen_id: 10, produce_id: 5, quantity_kg: 25 }] };
      }
      return { rows: [] };
    };
  });

  it('1. accepts valid bulk quantity within min_order_kg and available_kg', async () => {
    const req = { user: { user_id: 10, role: 'kitchen' }, body: { produce_id: 5, quantity_kg: 25 } };
    const res = createMockRes();
    await addToCart(req, res, () => {});
    assert.equal(res.statusCode, 201);
  });

  it('2. rejects quantity below min_order_kg with 400', async () => {
    const req = { user: { user_id: 10, role: 'kitchen' }, body: { produce_id: 5, quantity_kg: 5 } };
    const res = createMockRes();
    await addToCart(req, res, () => {});
    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /Minimum order quantity/i);
  });

  it('3. rejects quantity exceeding available stock with 400', async () => {
    const req = { user: { user_id: 10, role: 'kitchen' }, body: { produce_id: 5, quantity_kg: 150 } };
    const res = createMockRes();
    await addToCart(req, res, () => {});
    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /exceeds available stock/i);
  });
});
