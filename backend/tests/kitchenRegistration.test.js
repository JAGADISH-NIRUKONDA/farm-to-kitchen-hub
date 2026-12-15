const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');

const db = require('../src/config/db');
const { registerKitchen } = require('../src/controllers/authController');

function createMockRes() {
  const res = {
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
  return res;
}

describe('Kitchen Registration (registerKitchen)', () => {
  let mockUsers;

  beforeEach(() => {
    mockUsers = [];
    db.query = async (sql, params) => {
      if (sql.includes('LOWER(email) = LOWER($1)')) {
        const email = params[0].toLowerCase();
        const found = mockUsers.filter((u) => u.email.toLowerCase() === email);
        return { rows: found };
      }
      if (sql.includes('LOWER(username) = LOWER($1)')) {
        const username = params[0].toLowerCase();
        const found = mockUsers.filter((u) => u.username.toLowerCase() === username);
        return { rows: found };
      }
      if (sql.startsWith('INSERT INTO users')) {
        const [
          full_name,
          username,
          email,
          password_hash,
          phone,
          village_or_area,
          business_name,
          gstin,
          address,
          city,
          district,
          state,
        ] = params;
        const newUser = {
          user_id: mockUsers.length + 1,
          full_name,
          username,
          email,
          password_hash,
          role: 'kitchen',
          phone,
          village_or_area,
          business_name,
          gstin,
          address,
          city,
          district,
          state,
          distance_km: 0.0,
          rating: 4.85,
          verified: true,
        };
        mockUsers.push(newUser);
        return { rows: [newUser] };
      }
      return { rows: [] };
    };
  });

  const validPayload = {
    business_name: 'Spice Garden Kitchen',
    full_name: 'Ramesh Kumar',
    email: 'spicegarden@example.com',
    phone: '+91 98480 12345',
    password: 'Password123',
    confirm_password: 'Password123',
    address: '12-4-56 Brodipet Main Road',
    city: 'Guntur',
    district: 'Guntur',
    state: 'Andhra Pradesh',
    gstin: '37AABCU9603R1ZM',
  };

  it('1. registers a kitchen successfully with hashed password and kitchen role', async () => {
    const req = { body: { ...validPayload } };
    const res = createMockRes();
    let nextErr = null;

    await registerKitchen(req, res, (err) => {
      nextErr = err;
    });

    assert.equal(nextErr, null);
    assert.equal(res.statusCode, 201);
    assert.ok(res.body.token);
    assert.equal(res.body.user.role, 'kitchen');
    assert.equal(res.body.user.email, 'spicegarden@example.com');
    assert.equal(res.body.user.business_name, 'Spice Garden Kitchen');
    assert.equal(res.body.user.city, 'Guntur');
    assert.equal(res.body.user.district, 'Guntur');
    assert.equal(res.body.user.state, 'Andhra Pradesh');
    assert.equal(res.body.user.password_hash, undefined);
    assert.equal(res.body.user.password, undefined);

    assert.equal(mockUsers.length, 1);
    const isHashed = await bcrypt.compare('Password123', mockUsers[0].password_hash);
    assert.equal(isHashed, true);
  });

  it('2. rejects duplicate email address with 409', async () => {
    const req1 = { body: { ...validPayload } };
    const res1 = createMockRes();
    await registerKitchen(req1, res1, () => {});
    assert.equal(res1.statusCode, 201);

    const req2 = { body: { ...validPayload } };
    const res2 = createMockRes();
    await registerKitchen(req2, res2, () => {});
    assert.equal(res2.statusCode, 409);
    assert.match(res2.body.error, /already exists/i);
  });

  it('3. rejects invalid email address with 400', async () => {
    const req = { body: { ...validPayload, email: 'not-an-email' } };
    const res = createMockRes();
    await registerKitchen(req, res, () => {});
    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /valid email/i);
  });

  it('4. rejects password mismatch with 400', async () => {
    const req = { body: { ...validPayload, confirm_password: 'DifferentPassword' } };
    const res = createMockRes();
    await registerKitchen(req, res, () => {});
    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /do not match/i);
  });

  it('5. rejects missing required fields with 400', async () => {
    const req = { body: { email: 'a@b.com', password: 'Password123' } };
    const res = createMockRes();
    await registerKitchen(req, res, () => {});
    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /required/i);
  });

  it('6. rejects invalid phone number with 400', async () => {
    const req = { body: { ...validPayload, phone: '12345' } };
    const res = createMockRes();
    await registerKitchen(req, res, () => {});
    assert.equal(res.statusCode, 400);
    assert.match(res.body.error, /valid 10-digit phone/i);
  });
});
