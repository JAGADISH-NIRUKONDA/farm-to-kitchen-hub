const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const db = require('../src/config/db');
const { reorderPreviousOrder } = require('../src/controllers/orderController');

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

describe('Reorder Previous Order (reorderPreviousOrder)', () => {
  beforeEach(() => {
    db.query = async (sql, params) => {
      if (sql.includes('SELECT id FROM orders WHERE id = $1 AND kitchen_id = $2')) {
        return { rows: params[0] === 101 && params[1] === 10 ? [{ id: 101 }] : [] };
      }
      if (sql.includes('FROM order_items oi')) {
        return {
          rows: [
            { produce_id: 5, quantity_kg: 10, crop_name_en: 'Tomatoes', available_kg: 50, status: 'active' },
            { produce_id: 6, quantity_kg: 5, crop_name_en: 'Spinach', available_kg: 0, status: 'sold_out' },
          ],
        };
      }
      return { rows: [] };
    };
  });

  it('1. adds available items to cart and skips unavailable ones', async () => {
    const req = { user: { user_id: 10, role: 'kitchen' }, params: { id: '101' } };
    const res = createMockRes();
    await reorderPreviousOrder(req, res, () => {});

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.added_count, 1);
    assert.equal(res.body.skipped_items.length, 1);
    assert.equal(res.body.skipped_items[0].name, 'Spinach');
  });

  it('2. rejects invalid ID with 400 and other-kitchen order with 404', async () => {
    const reqBad = { user: { user_id: 10, role: 'kitchen' }, params: { id: 'abc' } };
    const resBad = createMockRes();
    await reorderPreviousOrder(reqBad, resBad, () => {});
    assert.equal(resBad.statusCode, 400);

    const reqOther = { user: { user_id: 99, role: 'kitchen' }, params: { id: '101' } };
    const resOther = createMockRes();
    await reorderPreviousOrder(reqOther, resOther, () => {});
    assert.equal(resOther.statusCode, 404);
  });
});
