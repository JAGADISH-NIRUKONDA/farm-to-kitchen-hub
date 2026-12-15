const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const db = require('../src/config/db');
const { createOrderFromCart } = require('../src/controllers/orderController');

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

describe('Order Creation from Cart (createOrderFromCart)', () => {
  let cartRows;
  let queriesRun;

  beforeEach(() => {
    queriesRun = [];
    cartRows = [
      {
        produce_id: 1,
        quantity_kg: 10,
        farmer_id: 5,
        name_en: 'Tomatoes',
        name_te: 'టమాటా',
        price_per_kg: 30,
        mandi_price_per_kg: 38,
        status: 'active',
      },
    ];

    db.getClient = async () => ({
      async query(sql) {
        queriesRun.push(sql.trim().split(' ')[0]);
        if (sql.includes('FROM cart_items c')) {
          return { rows: cartRows };
        }
        if (sql.startsWith('INSERT INTO orders')) {
          return {
            rows: [
              {
                id: 101,
                order_code: 'ORD-TEST-101',
                status: 'Pending',
                total_inr: 300,
                total_weight_kg: 10,
              },
            ],
          };
        }
        return { rows: [] };
      },
      release() {},
    });
  });

  const validBody = {
    business_name: 'Spice Garden Kitchen',
    full_name: 'Ramesh Kumar',
    phone: '+91 98480 12345',
    address: '12-4-56 Brodipet',
    city: 'Guntur',
    district: 'Guntur',
    state: 'Andhra Pradesh',
    delivery_date: '2026-12-16',
  };

  it('1. creates order, inserts items, clears cart, and commits transaction', async () => {
    const req = { user: { user_id: 10, role: 'kitchen' }, body: validBody };
    const res = createMockRes();
    await createOrderFromCart(req, res, () => {});

    assert.equal(res.statusCode, 201);
    assert.equal(res.body.order.order_code, 'ORD-TEST-101');
    assert.ok(queriesRun.includes('BEGIN'));
    assert.ok(queriesRun.includes('COMMIT'));
    assert.ok(queriesRun.includes('DELETE'));
  });

  it('2. rejects empty cart with 400 and rolls back', async () => {
    cartRows = [];
    const req = { user: { user_id: 10, role: 'kitchen' }, body: validBody };
    const res = createMockRes();
    await createOrderFromCart(req, res, () => {});

    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /empty/i);
    assert.ok(queriesRun.includes('ROLLBACK'));
  });

  it('3. rejects missing delivery fields with 400', async () => {
    const req = { user: { user_id: 10, role: 'kitchen' }, body: { business_name: 'Only Name' } };
    const res = createMockRes();
    await createOrderFromCart(req, res, () => {});

    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /required/i);
  });
});
