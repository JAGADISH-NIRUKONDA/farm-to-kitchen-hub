const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const db = require('../src/config/db');
const { getKitchenOrderDetails } = require('../src/controllers/orderController');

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

describe('Kitchen Order Details (getKitchenOrderDetails)', () => {
  beforeEach(() => {
    db.query = async (sql, params) => {
      if (sql.includes('WHERE o.id = $1 AND o.kitchen_id = $2')) {
        if (params[0] === 101 && params[1] === 10) {
          return {
            rows: [
              {
                id: 101,
                order_code: 'ORD-101',
                status: 'Pending',
                subtotal_inr: 300,
                gst_inr: 0,
                delivery_fee_inr: 0,
                total_inr: 300,
                full_name: 'Ramesh Kumar',
              },
            ],
          };
        }
        return { rows: [] };
      }
      if (sql.includes('FROM order_items oi')) {
        return {
          rows: [
            {
              id: 1,
              produce_id: 5,
              crop_name_en: 'Tomatoes',
              quantity_kg: 10,
              unit_price_inr: 30,
              line_total_inr: 300,
              farmer_name: 'Suresh',
            },
          ],
        };
      }
      return { rows: [] };
    };
  });

  it('1. returns order and items for authenticated owner', async () => {
    const req = { user: { user_id: 10, role: 'kitchen' }, params: { id: '101' } };
    const res = createMockRes();
    await getKitchenOrderDetails(req, res, () => {});
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.order.order_code, 'ORD-101');
    assert.equal(res.body.items.length, 1);
  });

  it('2. rejects invalid order ID with 400 and missing/other-kitchen order with 404', async () => {
    const reqBad = { user: { user_id: 10, role: 'kitchen' }, params: { id: 'abc' } };
    const resBad = createMockRes();
    await getKitchenOrderDetails(reqBad, resBad, () => {});
    assert.equal(resBad.statusCode, 400);

    const reqOther = { user: { user_id: 99, role: 'kitchen' }, params: { id: '101' } };
    const resOther = createMockRes();
    await getKitchenOrderDetails(reqOther, resOther, () => {});
    assert.equal(resOther.statusCode, 404);
  });
});
