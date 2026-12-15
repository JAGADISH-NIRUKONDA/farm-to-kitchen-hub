const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

const db = require('../src/config/db');
const env = require('../src/config/env');
const { getKitchenAnalytics } = require('../src/controllers/authController');
const { authenticateJWT, requireRole } = require('../src/middleware/auth');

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

describe('Kitchen Analytics (getKitchenAnalytics)', () => {
  beforeEach(() => {
    db.query = async (sql) => {
      if (sql.includes('COUNT(*)::int AS total_orders')) {
        return {
          rows: [
            {
              total_orders: 4,
              total_purchase_amount: '8000.00',
              average_order_value: '2000.00',
              pending_orders: 1,
              completed_orders: 3,
            },
          ],
        };
      }
      if (sql.includes("DATE_TRUNC('month'")) {
        return {
          rows: [{ month: 'Dec 2026', order_count: 4, total_spent: '8000.00' }],
        };
      }
      if (sql.includes('GROUP BY status')) {
        return {
          rows: [
            { status: 'Delivered', count: 3 },
            { status: 'Pending', count: 1 },
          ],
        };
      }
      if (sql.includes('COALESCE(p.category')) {
        return {
          rows: [{ category: 'Vegetables', total_spent: '5000.00', total_kg: '100.00' }],
        };
      }
      if (sql.includes('oi.crop_name_en AS crop_name')) {
        return {
          rows: [{ crop_name: 'Tomato', total_kg: '60.00', total_spent: '3000.00' }],
        };
      }
      return { rows: [] };
    };
  });

  it('1. returns summary, monthly spending, status, category, and top crops', async () => {
    const req = { user: { user_id: 10, role: 'kitchen' }, query: { range: '30d' } };
    const res = createMockRes();
    await getKitchenAnalytics(req, res, () => {});

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.summary.total_orders, 4);
    assert.equal(res.body.summary.total_purchase_amount, 8000);
    assert.equal(res.body.summary.average_order_value, 2000);
    assert.equal(res.body.monthly_spending.length, 1);
    assert.equal(res.body.orders_by_status.length, 2);
    assert.equal(res.body.category_breakdown[0].category, 'Vegetables');
    assert.equal(res.body.top_crops[0].crop_name, 'Tomato');
  });

  it('2. rejects invalid custom date range with 400', async () => {
    const req = {
      user: { user_id: 10, role: 'kitchen' },
      query: { range: 'custom', startDate: 'bad-date', endDate: '2026-12-14' },
    };
    const res = createMockRes();
    await getKitchenAnalytics(req, res, () => {});

    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /Invalid custom date range/i);
  });

  it('3. rejects unauthenticated and non-kitchen requests', () => {
    const reqNoAuth = { headers: {} };
    const resNoAuth = createMockRes();
    let passedNoAuth = false;
    authenticateJWT(reqNoAuth, resNoAuth, () => {
      passedNoAuth = true;
    });
    assert.equal(passedNoAuth, false);
    assert.equal(resNoAuth.statusCode, 401);

    const farmerToken = jwt.sign({ user_id: 11, role: 'farmer' }, env.jwtSecret);
    const reqFarmer = { headers: { authorization: `Bearer ${farmerToken}` } };
    const resFarmer = createMockRes();
    let passedFarmer = false;
    authenticateJWT(reqFarmer, resFarmer, () => {
      requireRole('kitchen')(reqFarmer, resFarmer, () => {
        passedFarmer = true;
      });
    });
    assert.equal(passedFarmer, false);
    assert.equal(resFarmer.statusCode, 403);
  });
});
