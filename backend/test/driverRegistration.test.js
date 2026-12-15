const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const db = { getClient: async () => { throw new Error('Database mock not configured.'); } };
const bcrypt = { hash: async (password, rounds) => `$2b$${rounds}$test-${password}` };
const auth = {
  signToken: (user) => `token-${user.user_id}`,
  setAuthCookie: (res, token) => res.cookie('ftk_token', token, { httpOnly: true }),
};
const controllerPath = require.resolve('../src/controllers/driverController');
const originalLoad = Module._load;
Module._load = function loadControllerDependencies(request, parent, isMain) {
  if (parent && parent.filename === controllerPath) {
    if (request === 'bcryptjs') return bcrypt;
    if (request === '../config/db') return db;
    if (request === '../middleware/auth') return auth;
    if (request === './authController') {
      return { sanitizeUser: (user) => ({ user_id: user.user_id, full_name: user.full_name, role: user.role, verified: user.verified }) };
    }
  }
  return originalLoad.call(this, request, parent, isMain);
};
const { registerDriver } = require('../src/controllers/driverController');
Module._load = originalLoad;

const validBody = {
  full_name: 'Lakshmi Driver',
  phone: '+91 98765 43210',
  email: 'lakshmi@example.in',
  password: 'strong-password',
  vehicle_type: 'Refrigerated Van',
  vehicle_registration: 'AP 07 AB 1234',
  license_number: 'DL 1234567890123',
  village_or_city: 'Guntur',
};

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    cookie: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    cookie(name, value, options) { this.cookie = { name, value, options }; return this; },
  };
}

function createClient({ duplicateUserRows = [], duplicateLicenseRows = [] } = {}) {
  const calls = [];
  const client = {
    async query(sql, params = []) {
      calls.push({ sql, params });
      if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rows: [] };
      if (sql.includes('FROM users')) return { rows: duplicateUserRows };
      if (sql.includes('FROM driver_profiles')) return { rows: duplicateLicenseRows };
      if (sql.includes('INSERT INTO users')) {
        return { rows: [{
          user_id: 52, full_name: params[0], username: params[1], email: params[2],
          password_hash: params[3], role: 'driver', phone: params[4],
          village_or_area: params[5], verified: false,
        }] };
      }
      if (sql.includes('INSERT INTO driver_profiles')) return { rows: [{ verification_status: 'pending' }] };
      throw new Error(`Unexpected query: ${sql}`);
    },
    release() { calls.push({ sql: 'RELEASE' }); },
  };
  return { client, calls };
}

async function invoke(body, client) {
  const res = createResponse();
  let nextError;
  await registerDriver({ body }, res, (err) => { nextError = err; });
  return { res, nextError };
}

test('registers a driver, stores a bcrypt hash, creates a pending profile, and issues JWT auth', async (t) => {
  const { client, calls } = createClient();
  t.mock.method(db, 'getClient', async () => client);

  const { res, nextError } = await invoke(validBody, client);

  assert.equal(nextError, undefined);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.verification_status, 'pending');
  assert.equal(res.body.user.role, 'driver');
  assert.equal(res.body.user.verified, false);
  assert.notEqual(res.body.token, undefined);
  assert.equal(res.cookie.name, 'ftk_token');
  const userInsert = calls.find((call) => call.sql.includes('INSERT INTO users'));
  assert.match(userInsert.sql, /'driver'/);
  assert.equal(userInsert.params[3], `$2b$10$test-${validBody.password}`);
  const profileInsert = calls.find((call) => call.sql.includes('INSERT INTO driver_profiles'));
  assert.equal(profileInsert.params[2], 'AP07AB1234');
  assert.equal(profileInsert.params[3], 'DL1234567890123');
  assert.equal(calls.some((call) => call.sql === 'COMMIT'), true);
  assert.equal(calls.at(-1).sql, 'RELEASE');
});

test('rejects duplicate email, driver phone, and licence records', async (t) => {
  const cases = [
    { rows: [{ email: validBody.email, phone: null }], source: 'user', field: 'email' },
    { rows: [{ email: null, phone: '+91 98765 43210' }], source: 'user', field: 'phone' },
    { rows: [{ driver_id: 7 }], source: 'profile', field: 'license' },
  ];

  for (const duplicate of cases) {
    await t.test(`duplicate ${duplicate.field}`, async (t) => {
      const { client, calls } = createClient({
        duplicateUserRows: duplicate.source === 'user' ? duplicate.rows : [],
        duplicateLicenseRows: duplicate.source === 'profile' ? duplicate.rows : [],
      });
      t.mock.method(db, 'getClient', async () => client);
      const { res, nextError } = await invoke(validBody, client);
      assert.equal(nextError, undefined);
      assert.equal(res.statusCode, 409);
      assert.match(res.body.error, /already exists/i);
      assert.equal(calls.some((call) => call.sql === 'ROLLBACK'), true);
      assert.equal(calls.some((call) => call.sql.includes('INSERT INTO users')), false);
    });
  }
});

test('rejects invalid and missing registration fields before database access', async (t) => {
  let databaseAccessed = false;
  t.mock.method(db, 'getClient', async () => { databaseAccessed = true; throw new Error('unexpected'); });

  for (const body of [
    { ...validBody, email: 'not-an-email' },
    { ...validBody, phone: '555' },
    { ...validBody, password: 'short' },
    { ...validBody, vehicle_type: '' },
  ]) {
    const { res, nextError } = await invoke(body);
    assert.equal(nextError, undefined);
    assert.equal(res.statusCode, 400);
    assert.ok(res.body.error);
  }
  const { res } = await invoke({});
  assert.equal(res.statusCode, 400);
  assert.equal(databaseAccessed, false);
});

test('ignores client role escalation attempts and always persists driver role', async (t) => {
  const { client, calls } = createClient();
  t.mock.method(db, 'getClient', async () => client);

  const { res } = await invoke({ ...validBody, role: 'admin' }, client);
  const userInsert = calls.find((call) => call.sql.includes('INSERT INTO users'));

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.user.role, 'driver');
  assert.match(userInsert.sql, /'driver'/);
  assert.equal(userInsert.params.includes('admin'), false);
});
