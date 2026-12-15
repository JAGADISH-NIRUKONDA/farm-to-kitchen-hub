const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const db = require('../src/config/db');
const env = require('../src/config/env');
const { loginKitchen } = require('../src/controllers/authController');
const { authenticateJWT, requireRole } = require('../src/middleware/auth');

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    cookies: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
    cookie(name, val, opts) {
      this.cookies[name] = { val, opts };
      return this;
    },
  };
}

describe('Kitchen Login (loginKitchen)', () => {
  let mockUsers;

  beforeEach(async () => {
    const hash = await bcrypt.hash('KitchenPass123', 10);
    mockUsers = [
      {
        user_id: 10,
        full_name: 'Ramesh Kumar',
        username: 'spicegarden',
        email: 'spicegarden@example.com',
        password_hash: hash,
        role: 'kitchen',
        phone: '+91 98480 12345',
        village_or_area: 'Guntur',
        business_name: 'Spice Garden Kitchen',
        distance_km: 0,
        rating: 4.85,
        verified: true,
      },
      {
        user_id: 11,
        full_name: 'Suresh Farmer',
        username: 'suresh_farm',
        email: 'farmer@example.com',
        password_hash: hash,
        role: 'farmer',
        phone: '+91 98480 54321',
        village_or_area: 'Namburu',
        business_name: 'Suresh Farms',
        distance_km: 11,
        rating: 4.9,
        verified: true,
      },
    ];

    db.query = async (sql, params) => {
      if (sql.includes('LOWER(email) = LOWER($1)')) {
        const email = params[0].toLowerCase();
        return { rows: mockUsers.filter((u) => u.email.toLowerCase() === email) };
      }
      return { rows: [] };
    };
  });

  it('1. logs in a registered kitchen successfully and returns valid JWT', async () => {
    const req = { body: { email: 'spicegarden@example.com', password: 'KitchenPass123' } };
    const res = createMockRes();
    await loginKitchen(req, res, () => {});

    assert.equal(res.statusCode, 200);
    assert.ok(res.body.token);
    assert.equal(res.body.user.role, 'kitchen');
    assert.equal(res.body.user.password_hash, undefined);
    assert.equal(res.body.user.password, undefined);

    const decoded = jwt.verify(res.body.token, env.jwtSecret);
    assert.equal(decoded.user_id, 10);
    assert.equal(decoded.role, 'kitchen');
  });

  it('2. rejects incorrect password with 401', async () => {
    const req = { body: { email: 'spicegarden@example.com', password: 'WrongPassword' } };
    const res = createMockRes();
    await loginKitchen(req, res, () => {});

    assert.equal(res.statusCode, 401);
    assert.match(res.body.error, /invalid email or password/i);
  });

  it('3. rejects unregistered email with 401', async () => {
    const req = { body: { email: 'unknown@example.com', password: 'KitchenPass123' } };
    const res = createMockRes();
    await loginKitchen(req, res, () => {});

    assert.equal(res.statusCode, 401);
    assert.match(res.body.error, /invalid email or password/i);
  });

  it('4. rejects empty fields with 400', async () => {
    const req = { body: { email: '', password: '' } };
    const res = createMockRes();
    await loginKitchen(req, res, () => {});

    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /required/i);
  });

  it('5. rejects invalid email format with 400', async () => {
    const req = { body: { email: 'invalid-email', password: 'KitchenPass123' } };
    const res = createMockRes();
    await loginKitchen(req, res, () => {});

    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /valid email/i);
  });

  it('6. rejects non-kitchen role with 403', async () => {
    const req = { body: { email: 'farmer@example.com', password: 'KitchenPass123' } };
    const res = createMockRes();
    await loginKitchen(req, res, () => {});

    assert.equal(res.statusCode, 403);
    assert.match(res.body.error, /restricted to registered kitchen/i);
  });

  it('7. protects kitchen routes via authenticateJWT and requireRole', () => {
    const kitchenToken = jwt.sign({ user_id: 10, role: 'kitchen' }, env.jwtSecret);
    const req = { headers: { authorization: `Bearer ${kitchenToken}` } };
    const res = createMockRes();
    let passed = false;

    authenticateJWT(req, res, () => {
      requireRole('kitchen')(req, res, () => {
        passed = true;
      });
    });
    assert.equal(passed, true);

    const farmerToken = jwt.sign({ user_id: 11, role: 'farmer' }, env.jwtSecret);
    const reqFarmer = { headers: { authorization: `Bearer ${farmerToken}` } };
    const resFarmer = createMockRes();
    let farmerPassed = false;
    authenticateJWT(reqFarmer, resFarmer, () => {
      requireRole('kitchen')(reqFarmer, resFarmer, () => {
        farmerPassed = true;
      });
    });
    assert.equal(farmerPassed, false);
    assert.equal(resFarmer.statusCode, 403);
  });
});
