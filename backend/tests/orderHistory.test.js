const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const db = require('../src/config/db');
const { getKitchenOrderHistory } = require('../src/controllers/orderController');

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

describe('Kitchen Order History (getKitchenOrderHistory)', () => {
  beforeEach(() => {
    db.query = async (sql) => {
      if (sql.includes('COUNT(*)::int AS total')) {
        return { rows: [{ total: 1 }] };
      }
      if (sql.includes('FROM orders o')) {
        return {
          rows: [
            {
              id: 101,
              order_code: 'ORD-101',
              status: 'Pending',
              total_inr: 1500,
              total_weight_kg: 30,
              item_count: 2,
              created_at: '2026-12-15T06:00:00.000Z',
            },
          ],
        };
      }
      return { rows: [] };
    };
  });

  it('1. returns paginated order history for authenticated kitchen', async () => {
    const req = {
      user: { user_id: 10, role: 'kitchen' },
      query: { status: 'Pending', page: '1', limit: '10' },
    };
    const res = createMockRes();
    await getKitchenOrderHistory(req, res, () => {});

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.orders.length, 1);
    assert.equal(res.body.orders[0].order_code, 'ORD-101');
    assert.equal(res.body.pagination.total, 1);
  });
});
