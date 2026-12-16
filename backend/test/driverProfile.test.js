const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const db = {
  query: async () => { throw new Error('Database mock not configured.'); },
  getClient: async () => { throw new Error('Database mock not configured.'); },
};
const controllerPath = require.resolve('../src/controllers/driverProfileController');
const originalLoad = Module._load;
Module._load = function loadProfileDependencies(request, parent, isMain) {
  if (parent && parent.filename === controllerPath && request === '../config/db') return db;
  return originalLoad.call(this, request, parent, isMain);
};
const { getProfile, updateProfile } = require('../src/controllers/driverProfileController');
Module._load = originalLoad;

const driverUser = {
  user_id: 52,
  role: 'driver',
  full_name: 'Lakshmi Driver',
  phone: '+919876543210',
  email: 'lakshmi@example.in',
  village_or_area: 'Guntur',
};
const driverProfile = {
  vehicle_type: 'Refrigerated Van',
  vehicle_registration: 'AP07AB1234',
  license_number: 'DL1234567890123',
  verification_status: 'pending',
};

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

function createClient({ duplicate = null } = {}) {
  const calls = [];
  const client = {
    async query(sql, params = []) {
      calls.push({ sql, params });
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [] };
      if (sql.includes('FOR UPDATE')) return { rows: [{ ...driverUser }] };
      if (sql.includes('LOWER(email)')) return { rows: duplicate === 'email' ? [{ user_id: 88 }] : [] };
      if (sql.includes("regexp_replace(phone")) return { rows: duplicate === 'phone' ? [{ user_id: 88 }] : [] };
      if (sql.includes('UPPER(vehicle_registration)')) return { rows: duplicate === 'vehicle' ? [{ driver_id: 88 }] : [] };
      if (sql.includes('UPPER(license_number)')) return { rows: duplicate === 'license' ? [{ driver_id: 88 }] : [] };
      if (sql.includes('UPDATE users')) {
        return { rows: [{
          ...driverUser,
          full_name: params[1] || driverUser.full_name,
          phone: params[2] || driverUser.phone,
          email: params[3] || driverUser.email,
          village_or_area: params[4] || driverUser.village_or_area,
        }] };
      }
      if (sql.includes('INSERT INTO driver_profiles')) {
        return { rows: [{
          ...driverProfile,
          vehicle_type: params[1] || driverProfile.vehicle_type,
          vehicle_registration: params[2] || driverProfile.vehicle_registration,
          license_number: params[3] || driverProfile.license_number,
        }] };
      }
      throw new Error(`Unexpected query: ${sql}`);
    },
    release() { calls.push({ sql: 'RELEASE' }); },
  };
  return { client, calls };
}

async function invoke(handler, { user, body } = {}) {
  const res = createResponse();
  let nextError;
  await handler({ user, body }, res, (err) => { nextError = err; });
  return { res, nextError };
}

test('retrieves the authenticated driver profile without accepting a caller-supplied user ID', async (t) => {
  t.mock.method(db, 'query', async (sql, params) => {
    assert.match(sql, /WHERE u\.user_id = \$1 AND u\.role = 'driver'/);
    assert.match(sql, /CASE WHEN u\.verified THEN 'verified' ELSE 'pending' END/);
    assert.deepEqual(params, [driverUser.user_id]);
    return { rows: [{ ...driverUser, ...driverProfile }] };
  });

  const { res, nextError } = await invoke(getProfile, {
    user: { user_id: driverUser.user_id, role: 'driver' },
    body: { user_id: 999 },
  });

  assert.equal(nextError, undefined);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.deepEqual(res.body.data.profile, {
    user_id: 52,
    full_name: 'Lakshmi Driver',
    phone: '+919876543210',
    email: 'lakshmi@example.in',
    vehicle_type: 'Refrigerated Van',
    vehicle_registration: 'AP07AB1234',
    license_number: 'DL1234567890123',
    village_or_city: 'Guntur',
    verification_status: 'pending',
  });
});

test('updates editable profile fields transactionally and preserves verification status', async (t) => {
  const { client, calls } = createClient();
  t.mock.method(db, 'getClient', async () => client);

  const { res, nextError } = await invoke(updateProfile, {
    user: { user_id: driverUser.user_id, role: 'driver' },
    body: {
      full_name: 'Lakshmi Rao',
      phone: '98765 11111',
      email: 'LAKSHMI.RAO@example.in',
      vehicle_registration: 'ap 07 xy 9876',
      village_or_city: 'Tenali',
    },
  });

  assert.equal(nextError, undefined);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.profile.full_name, 'Lakshmi Rao');
  assert.equal(res.body.data.profile.phone, '+919876511111');
  assert.equal(res.body.data.profile.email, 'lakshmi.rao@example.in');
  assert.equal(res.body.data.profile.vehicle_registration, 'AP07XY9876');
  assert.equal(res.body.data.profile.village_or_city, 'Tenali');
  assert.equal(res.body.data.profile.verification_status, 'pending');
  assert.equal(calls.some((call) => call.sql === 'COMMIT'), true);
  assert.equal(calls.at(-1).sql, 'RELEASE');
});

test('rejects unauthenticated and non-driver profile access', async () => {
  const unauthenticated = await invoke(getProfile);
  assert.equal(unauthenticated.res.statusCode, 401);
  assert.equal(unauthenticated.res.body.error.code, 'AUTHENTICATION_REQUIRED');

  const forbidden = await invoke(getProfile, { user: { user_id: 22, role: 'kitchen' } });
  assert.equal(forbidden.res.statusCode, 403);
  assert.equal(forbidden.res.body.error.code, 'FORBIDDEN');
});

test('rejects duplicate email, phone, vehicle registration, and licence', async (t) => {
  for (const field of ['email', 'phone', 'vehicle', 'license']) {
    await t.test(field, async (t) => {
      const { client, calls } = createClient({ duplicate: field });
      t.mock.method(db, 'getClient', async () => client);
      const body = {
        email: 'new@example.in',
        phone: '+91 98765 11111',
        vehicle_registration: 'AP07XY9876',
        license_number: 'DL1234567890111',
      };
      const { res, nextError } = await invoke(updateProfile, {
        user: { user_id: driverUser.user_id, role: 'driver' }, body,
      });
      assert.equal(nextError, undefined);
      assert.equal(res.statusCode, 409);
      assert.equal(calls.some((call) => call.sql === 'ROLLBACK'), true);
      assert.equal(calls.some((call) => call.sql.includes('UPDATE users')), false);
    });
  }
});

test('rejects invalid input and protected field changes without database access', async (t) => {
  let databaseAccessed = false;
  t.mock.method(db, 'getClient', async () => { databaseAccessed = true; throw new Error('unexpected'); });
  const driver = { user_id: driverUser.user_id, role: 'driver' };

  for (const body of [
    {},
    { email: 'bad-email' },
    { phone: '123' },
    { full_name: 123 },
    { vehicle_registration: '***' },
    { role: 'admin' },
    { verification_status: 'verified' },
    { password: 'new-secret' },
    { user_id: 999 },
  ]) {
    const { res, nextError } = await invoke(updateProfile, { user: driver, body });
    assert.equal(nextError, undefined);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  }
  assert.equal(databaseAccessed, false);
});
