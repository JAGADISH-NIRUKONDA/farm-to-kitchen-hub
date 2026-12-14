const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const db = {
  query: async () => { throw new Error('Database mock not configured.'); },
  getClient: async () => { throw new Error('Database mock not configured.'); },
};
const controllerPath = require.resolve('../src/controllers/driverAvailabilityController');
const originalLoad = Module._load;
Module._load = function loadAvailabilityDependencies(request, parent, isMain) {
  if (parent && parent.filename === controllerPath && request === '../config/db') return db;
  return originalLoad.call(this, request, parent, isMain);
};
const { getAvailability, updateAvailability } = require('../src/controllers/driverAvailabilityController');
Module._load = originalLoad;

const user = { user_id: 52, role: 'driver' };

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

function createClient({ activeDeliveries = 0, driverExists = true } = {}) {
  const calls = [];
  const client = {
    async query(sql, params = []) {
      calls.push({ sql, params });
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [] };
      if (sql.includes('SELECT user_id FROM users')) return { rows: driverExists ? [{ user_id: 52 }] : [] };
      if (sql.includes('INSERT INTO driver_profiles')) return { rows: [] };
      if (sql.includes('SELECT availability_status')) return { rows: [{ availability_status: 'unavailable' }] };
      if (sql.includes('COUNT(DISTINCT o.id)')) return { rows: [{ active_deliveries: activeDeliveries }] };
      if (sql.includes('UPDATE driver_profiles')) return { rows: [{ availability_status: params[0], availability_updated_at: '2026-12-14T00:00:00Z' }] };
      throw new Error(`Unexpected query: ${sql}`);
    },
    release() { calls.push({ sql: 'RELEASE' }); },
  };
  return { client, calls };
}

async function invoke(handler, { requestUser = user, body } = {}) {
  const res = createResponse();
  let nextError;
  await handler({ user: requestUser, body }, res, (err) => { nextError = err; });
  return { res, nextError };
}

test('fetches availability for the authenticated driver and reports active delivery state', async (t) => {
  const calls = [];
  t.mock.method(db, 'query', async (sql, params) => {
    calls.push({ sql, params });
    if (sql.includes('LEFT JOIN driver_profiles')) return { rows: [{ availability_status: 'available' }] };
    return { rows: [{ active_deliveries: 2 }] };
  });

  const { res, nextError } = await invoke(getAvailability);

  assert.equal(nextError, undefined);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.deepEqual(res.body.data.availability, {
    availability_status: 'ON_DELIVERY',
    availability_updated_at: null,
    active_deliveries: 2,
  });
  assert.deepEqual(calls.map((call) => call.params), [[52], [52]]);
});

for (const [status, expected] of [['AVAILABLE', 'available'], ['UNAVAILABLE', 'unavailable']]) {
  test(`switches availability to ${status}`, async (t) => {
    const { client, calls } = createClient();
    t.mock.method(db, 'getClient', async () => client);

    const { res, nextError } = await invoke(updateAvailability, { body: { availability_status: status } });

    assert.equal(nextError, undefined);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.availability.availability_status, status);
    const update = calls.find((call) => call.sql.includes('UPDATE driver_profiles'));
    assert.deepEqual(update.params, [expected, 52]);
    assert.equal(calls.some((call) => call.sql === 'COMMIT'), true);
  });
}

test('rejects invalid values and manual ON_DELIVERY requests', async (t) => {
  let dbAccessed = false;
  t.mock.method(db, 'getClient', async () => { dbAccessed = true; throw new Error('unexpected'); });

  for (const value of ['BUSY', 'ON_DELIVERY', '', null]) {
    const { res, nextError } = await invoke(updateAvailability, {
      body: { availability_status: value },
    });
    assert.equal(nextError, undefined);
    assert.equal(res.statusCode, 400);
    assert.ok(res.body.error.code === 'VALIDATION_ERROR' || res.body.error.code === 'WORKFLOW_CONTROLLED_STATUS');
  }
  assert.equal(dbAccessed, false);
});

test('rejects unauthenticated and non-driver requests', async () => {
  const unauthenticated = await invoke(getAvailability, { requestUser: null });
  assert.equal(unauthenticated.res.statusCode, 401);
  const forbidden = await invoke(updateAvailability, {
    requestUser: { user_id: 3, role: 'kitchen' },
    body: { availability_status: 'AVAILABLE' },
  });
  assert.equal(forbidden.res.statusCode, 403);
});

test('blocks an unavailable update while active deliveries remain assigned', async (t) => {
  const { client, calls } = createClient({ activeDeliveries: 1 });
  t.mock.method(db, 'getClient', async () => client);

  const { res, nextError } = await invoke(updateAvailability, {
    body: { availability_status: 'UNAVAILABLE' },
  });

  assert.equal(nextError, undefined);
  assert.equal(res.statusCode, 409);
  assert.equal(res.body.error.code, 'ACTIVE_DELIVERIES');
  assert.equal(calls.some((call) => call.sql.includes('UPDATE driver_profiles')), false);
  assert.equal(calls.some((call) => call.sql === 'ROLLBACK'), true);
});

test('updates only the authenticated driver and rejects caller supplied driver IDs', async (t) => {
  const { client, calls } = createClient();
  t.mock.method(db, 'getClient', async () => client);

  const successful = await invoke(updateAvailability, {
    requestUser: { user_id: 52, role: 'driver' },
    body: { availability_status: 'AVAILABLE' },
  });
  assert.equal(successful.res.statusCode, 200);
  const ownerLock = calls.find((call) => call.sql.includes('SELECT user_id FROM users'));
  const update = calls.find((call) => call.sql.includes('UPDATE driver_profiles'));
  assert.deepEqual(ownerLock.params, [52]);
  assert.deepEqual(update.params, ['available', 52]);

  const forbidden = await invoke(updateAvailability, {
    requestUser: { user_id: 52, role: 'driver' },
    body: { availability_status: 'UNAVAILABLE', driver_id: 99 },
  });
  assert.equal(forbidden.res.statusCode, 400);
  assert.equal(calls.filter((call) => call.sql === 'BEGIN').length, 1);
});
