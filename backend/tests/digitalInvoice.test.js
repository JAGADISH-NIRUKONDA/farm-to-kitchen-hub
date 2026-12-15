const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const db = require('../src/config/db');
const { getOrderInvoice } = require('../src/controllers/orderController');

function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
    send(buf) {
      this.body = buf;
      return this;
    },
  };
}

describe('Digital Invoice (getOrderInvoice)', () => {
  beforeEach(() => {
    db.query = async (sql, params) => {
      if (sql.includes('WHERE o.id = $1 AND o.kitchen_id = $2')) {
        if (params[0] === 101 && params[1] === 10) {
          return {
            rows: [
              {
                id: 101,
                order_code: 'ORD-101',
                status: 'Delivered',
                subtotal_inr: 300,
                gst_inr: 0,
                delivery_fee_inr: 0,
                total_inr: 300,
                business_name: 'Spice Garden',
                full_name: 'Ramesh Kumar',
                phone: '+91 98480 12345',
                address: 'Brodipet',
                city: 'Guntur',
                district: 'Guntur',
                state: 'AP',
                gstin: null,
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

  it('1. generates downloadable PDF invoice for order owner', async () => {
    const req = { user: { user_id: 10, role: 'kitchen' }, params: { id: '101' } };
    const res = createMockRes();
    await getOrderInvoice(req, res, () => {});

    assert.equal(res.statusCode, 200);
    assert.equal(res.headers['Content-Type'], 'application/pdf');
    assert.match(res.headers['Content-Disposition'], /INV-ORD-101\.pdf/);
    assert.ok(Buffer.isBuffer(res.body));
    assert.ok(res.body.toString('utf8').startsWith('%PDF-1.4'));
  });

  it('2. rejects invalid ID with 400 and unauthorized/missing order with 404', async () => {
    const reqBad = { user: { user_id: 10, role: 'kitchen' }, params: { id: 'abc' } };
    const resBad = createMockRes();
    await getOrderInvoice(reqBad, resBad, () => {});
    assert.equal(resBad.statusCode, 400);

    const reqOther = { user: { user_id: 99, role: 'kitchen' }, params: { id: '101' } };
    const resOther = createMockRes();
    await getOrderInvoice(reqOther, resOther, () => {});
    assert.equal(resOther.statusCode, 404);
  });
});
