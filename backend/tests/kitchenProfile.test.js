const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

const db = require('../src/config/db');
const env = require('../src/config/env');
const { getKitchenProfile } = require('../src/controllers/authController');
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

describe('Kitchen Profile (getKitchenProfile)', () => {
  let mockProfiles;

  beforeEach(() => {
    mockProfiles = [
      {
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
      },
    ];

    db.query = async (sql, params) => {
      if (sql.includes("WHERE user_id = $1 AND role = 'kitchen'")) {
        const userId = params[0];
        return { rows: mockProfiles.filter((p) => p.user_id === userId) };
      }
      return { rows: [] };
    };
  });

  it('1. returns kitchen profile for authenticated kitchen user without password_hash', async () => {
    const req = { user: { user_id: 10, role: 'kitchen' } };
    const res = createMockRes();
    await getKitchenProfile(req, res, () => {});

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.profile.business_name, 'Spice Garden Kitchen');
    assert.equal(res.body.profile.email, 'spicegarden@example.com');
    assert.equal(res.body.profile.password_hash, undefined);
  });

  it('2. returns 404 when kitchen profile is missing', async () => {
    const req = { user: { user_id: 999, role: 'kitchen' } };
    const res = createMockRes();
    await getKitchenProfile(req, res, () => {});

    assert.equal(res.statusCode, 404);
    assert.match(res.body.error, /not found/i);
  });

  it('3. rejects unauthenticated requests with 401', () => {
    const req = { headers: {} };
    const res = createMockRes();
    let passed = false;

    authenticateJWT(req, res, () => {
      passed = true;
    });

    assert.equal(passed, false);
    assert.equal(res.statusCode, 401);
  });

  it('4. rejects non-kitchen role with 403', () => {
    const farmerToken = jwt.sign({ user_id: 11, role: 'farmer' }, env.jwtSecret);
    const req = { headers: { authorization: `Bearer ${farmerToken}` } };
    const res = createMockRes();
    let passed = false;

    authenticateJWT(req, res, () => {
      requireRole('kitchen')(req, res, () => {
        passed = true;
      });
    });

    assert.equal(passed, false);
    assert.equal(res.statusCode, 403);
  });
});
