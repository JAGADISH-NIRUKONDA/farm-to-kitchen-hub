const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

const db = require('../src/config/db');
const env = require('../src/config/env');
const { updateKitchenProfile } = require('../src/controllers/authController');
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

describe('Kitchen Profile Management (updateKitchenProfile)', () => {
  let mockUsers;

  beforeEach(() => {
    mockUsers = [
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
      {
        user_id: 20,
        full_name: 'Another Owner',
        email: 'otherkitchen@example.com',
        phone: '+91 98480 99999',
        business_name: 'Other Kitchen',
        address: 'MG Road',
        city: 'Vijayawada',
        district: 'NTR',
        state: 'Andhra Pradesh',
        gstin: null,
        role: 'kitchen',
        verified: true,
        created_at: '2026-12-02T10:00:00.000Z',
      },
    ];

    db.query = async (sql, params) => {
      if (sql.startsWith('UPDATE users')) {
        const [business_name, full_name, phone, address, city, district, state, gstin, userId] =
          params;
        const idx = mockUsers.findIndex((u) => u.user_id === userId && u.role === 'kitchen');
        if (idx === -1) return { rows: [] };
        mockUsers[idx] = {
          ...mockUsers[idx],
          business_name,
          full_name,
          phone,
          address,
          city,
          district,
          state,
          gstin,
        };
        return { rows: [mockUsers[idx]] };
      }
      return { rows: [] };
    };
  });

  const validUpdate = {
    business_name: 'Spice Garden Grand Kitchen',
    full_name: 'Ramesh Babu',
    phone: '+91 98480 67890',
    address: '99-1-22 Arundelpet',
    city: 'Guntur',
    district: 'Guntur',
    state: 'Andhra Pradesh',
    gstin: '37AABCU9603R1ZM',
  };

  it('1. updates only the authenticated kitchen profile and returns sanitized data', async () => {
    const req = {
      user: { user_id: 10, role: 'kitchen' },
      body: { ...validUpdate, user_id: 20, role: 'admin', email: 'hacked@example.com' },
    };
    const res = createMockRes();
    await updateKitchenProfile(req, res, () => {});

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.profile.user_id, 10);
    assert.equal(res.body.profile.business_name, 'Spice Garden Grand Kitchen');
    assert.equal(res.body.profile.email, 'spicegarden@example.com');
    assert.equal(res.body.profile.role, 'kitchen');
    assert.equal(res.body.profile.password_hash, undefined);
    // Ensure user 20 was not modified
    assert.equal(mockUsers[1].business_name, 'Other Kitchen');
  });

  it('2. rejects missing required fields with 400', async () => {
    const req = {
      user: { user_id: 10, role: 'kitchen' },
      body: { business_name: 'Only Name' },
    };
    const res = createMockRes();
    await updateKitchenProfile(req, res, () => {});

    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /required/i);
  });

  it('3. rejects invalid phone number with 400', async () => {
    const req = {
      user: { user_id: 10, role: 'kitchen' },
      body: { ...validUpdate, phone: '123' },
    };
    const res = createMockRes();
    await updateKitchenProfile(req, res, () => {});

    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /valid 10-digit phone/i);
  });

  it('4. rejects invalid GSTIN format with 400', async () => {
    const req = {
      user: { user_id: 10, role: 'kitchen' },
      body: { ...validUpdate, gstin: 'INVALIDGSTIN' },
    };
    const res = createMockRes();
    await updateKitchenProfile(req, res, () => {});

    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /Invalid GSTIN/i);
  });

  it('5. rejects unauthenticated and non-kitchen requests', () => {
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
