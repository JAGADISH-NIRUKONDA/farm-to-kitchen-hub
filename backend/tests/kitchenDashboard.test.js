const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

const db = require('../src/config/db');
const env = require('../src/config/env');
const { getKitchenDashboard } = require('../src/controllers/authController');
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

describe('Kitchen Dashboard (getKitchenDashboard)', () => {
  let mockProfile;
  let mockStats;
  let mockOrders;

  beforeEach(() => {
    mockProfile = {
      user_id: 10,
      full_name: 'Ramesh Kumar',
      email: 'spicegarden@example.com',
      phone: '+91 98480 12345',
      business_name: 'Spice Garden Kitchen',
      address: '12-4-56 Brodipet Main Road',
      city: 'Guntur',
      district: 'Guntur',
      state: 'Andhra Pradesh',
      gstin: '37AABCU9603R1ZM',
      role: 'kitchen',
      verified: true,
      created_at: '2026-12-01T10:00:00.000Z',
    };

    mockStats = {
      total_orders: 3,
      pending_orders: 1,
      completed_orders: 2,
      total_purchase_amount: '4500.00',
    };

    mockOrders = [
      {
        id: 1,
        order_code: 'ORD-1001',
        status: 'Pending',
        total_inr: 1500,
        total_weight_kg: 30,
        delivery_slot: '6:00 AM - 9:00 AM',
        delivery_date: '2026-12-14',
        created_at: '2026-12-14T05:00:00.000Z',
      },
    ];

    db.query = async (sql, params) => {
      if (sql.includes("WHERE user_id = $1 AND role = 'kitchen'")) {
        return { rows: params[0] === 10 ? [mockProfile] : [] };
      }
      if (sql.includes('COUNT(*)::int AS total_orders')) {
        return { rows: [mockStats] };
      }
      if (sql.includes('FROM orders') && sql.includes('LIMIT 5')) {
        return { rows: mockOrders };
      }
      return { rows: [] };
    };
  });

  it('1. returns profile, stats, and recent orders for authenticated kitchen', async () => {
    const req = { user: { user_id: 10, role: 'kitchen' } };
    const res = createMockRes();
    await getKitchenDashboard(req, res, () => {});

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.profile.full_name, 'Ramesh Kumar');
    assert.equal(res.body.profile.password_hash, undefined);
    assert.equal(res.body.stats.total_orders, 3);
    assert.equal(res.body.stats.pending_orders, 1);
    assert.equal(res.body.stats.completed_orders, 2);
    assert.equal(res.body.stats.total_purchase_amount, 4500);
    assert.equal(res.body.recent_orders.length, 1);
    assert.equal(res.body.recent_orders[0].order_code, 'ORD-1001');
  });

  it('2. handles empty orders gracefully', async () => {
    mockStats = {
      total_orders: 0,
      pending_orders: 0,
      completed_orders: 0,
      total_purchase_amount: '0.00',
    };
    mockOrders = [];

    const req = { user: { user_id: 10, role: 'kitchen' } };
    const res = createMockRes();
    await getKitchenDashboard(req, res, () => {});

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.stats.total_orders, 0);
    assert.deepEqual(res.body.recent_orders, []);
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
