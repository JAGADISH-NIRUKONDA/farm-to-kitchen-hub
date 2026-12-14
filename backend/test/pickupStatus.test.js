const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const db = {
  query: async () => { throw new Error('Database mock not configured.'); },
  getClient: async () => { throw new Error('Database mock not configured.'); },
};
const controllerPath = require.resolve('../src/controllers/pickupStatusController');
const originalLoad = Module._load;
Module._load = function loadPickupDependencies(request, parent, isMain) {
  if (parent && parent.filename === controllerPath && request === '../config/db') return db;
  return originalLoad.call(this, request, parent, isMain);
};
const { getPickupStatus, updatePickupStatus } = require('../src/controllers/pickupStatusController');
Module._load = originalLoad;

const driver = { user_id: 5, role: 'driver' };
const admin = { user_id: 1, role: 'admin' };
function response() {
  return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}
function makeClient({ driverId = 5, assignmentStatus = 'assigned', status = 'ASSIGNED' } = {}) {
  const state = { driverId, assignmentStatus, status, history: [] };
  const calls = [];
  const client = {
    async query(sql, params = []) {
      calls.push({ sql, params });
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [] };
      if (sql.includes('FROM deliveries WHERE id = $1 FOR UPDATE')) {
        return state.exists === false ? { rows: [] } : { rows: [{ id: params[0], driver_id: state.driverId, assignment_status: state.assignmentStatus, pickup_status: state.status }] };
      }
      if (sql.includes('UPDATE deliveries SET pickup_status')) {
        state.status = params[0];
        return { rows: [{ delivery_id: params[1], driver_id: params[2], status: state.status, pickup_status_updated_at: '2026-12-14T10:00:00Z' }] };
      }
      if (sql.includes('INSERT INTO delivery_pickup_status_history')) {
        const event = { status: params[2], driver_id: params[1], changed_by: params[1], notes: params[3], created_at: '2026-12-14T10:00:00Z' };
        state.history.push(event);
        return { rows: [event] };
      }
      throw new Error(`Unexpected query: ${sql}`);
    },
    release() {},
  };
  return { client, state, calls };
}
async function invoke(handler, { user = driver, body = { status: 'ARRIVED_AT_FARM' }, deliveryId = '7' } = {}) {
  const res = response();
  let nextError;
  await handler({ user, body, params: { deliveryId } }, res, (error) => { nextError = error; });
  if (nextError) throw nextError;
  return res;
}

test('driver advances pickup status and writes an audit event transactionally', async (t) => {
  const mock = makeClient();
  t.mock.method(db, 'getClient', async () => mock.client);
  const res = await invoke(updatePickupStatus, { body: { status: 'ARRIVED_AT_FARM', notes: 'Reached village farm' } });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.pickup.status, 'ARRIVED_AT_FARM');
  assert.equal(mock.state.history.length, 1);
  assert.equal(mock.state.history[0].notes, 'Reached village farm');
  assert.ok(mock.calls.some((call) => call.sql.includes('FOR UPDATE')));
  assert.ok(mock.calls.some((call) => call.sql === 'COMMIT'));
});

test('rejects skipped and duplicate pickup statuses', async (t) => {
  const skipped = makeClient();
  let current = skipped;
  t.mock.method(db, 'getClient', async () => current.client);
  const invalid = await invoke(updatePickupStatus, { body: { status: 'PICKED_UP' } });
  assert.equal(invalid.statusCode, 409);
  assert.equal(invalid.body.code, 'INVALID_TRANSITION');
  assert.equal(skipped.state.history.length, 0);

  const duplicate = makeClient({ status: 'ARRIVED_AT_FARM' });
  current = duplicate;
  const repeated = await invoke(updatePickupStatus, { body: { status: 'ARRIVED_AT_FARM' } });
  assert.equal(repeated.statusCode, 409);
  assert.equal(repeated.body.code, 'DUPLICATE_STATUS');
});

test('prevents unassigned, unauthorized, and unauthenticated pickup updates', async (t) => {
  const unassigned = makeClient({ driverId: null, assignmentStatus: 'unassigned' });
  t.mock.method(db, 'getClient', async () => unassigned.client);
  const foreign = await invoke(updatePickupStatus);
  assert.equal(foreign.statusCode, 403);

  const unauthorized = await invoke(updatePickupStatus, { user: admin });
  assert.equal(unauthorized.statusCode, 403);
  const unauthenticated = await invoke(updatePickupStatus, { user: null });
  assert.equal(unauthenticated.statusCode, 401);
});

test('rejects malformed delivery IDs and invalid request fields', async (t) => {
  let accessed = false;
  t.mock.method(db, 'getClient', async () => { accessed = true; throw new Error('unexpected'); });
  const badId = await invoke(updatePickupStatus, { deliveryId: '7x' });
  assert.equal(badId.statusCode, 400);
  const badBody = await invoke(updatePickupStatus, { body: { status: 'DONE', driver_id: 9 } });
  assert.equal(badBody.statusCode, 400);
  assert.equal(accessed, false);
});

test('driver and admin can view pickup status and its audit history', async (t) => {
  const calls = [];
  t.mock.method(db, 'query', async (sql, params) => {
    calls.push({ sql, params });
    if (sql.includes('FROM deliveries d JOIN orders')) return { rows: [{ delivery_id: 7, driver_id: 5, status: 'ARRIVED_AT_FARM' }] };
    return { rows: [{ status: 'ASSIGNED' }, { status: 'ARRIVED_AT_FARM' }] };
  });
  const res = await invoke(getPickupStatus);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.data.history.map((event) => event.status), ['ASSIGNED', 'ARRIVED_AT_FARM']);
  assert.deepEqual(calls.map((call) => call.params), [[7], [7]]);

  const forbidden = await invoke(getPickupStatus, { user: { user_id: 6, role: 'driver' } });
  assert.equal(forbidden.statusCode, 403);
  const adminView = await invoke(getPickupStatus, { user: admin });
  assert.equal(adminView.statusCode, 200);
});
