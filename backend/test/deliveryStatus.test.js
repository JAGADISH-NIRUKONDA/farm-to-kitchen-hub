const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const db = {
  query: async () => { throw new Error('Database mock not configured.'); },
  getClient: async () => { throw new Error('Database mock not configured.'); },
};
const controllerPath = require.resolve('../src/controllers/deliveryStatusController');
const originalLoad = Module._load;
Module._load = function loadDeliveryStatusDependencies(request, parent, isMain) {
  if (parent && parent.filename === controllerPath && request === '../config/db') return db;
  return originalLoad.call(this, request, parent, isMain);
};
const { getDeliveryStatus, updateDeliveryStatus } = require('../src/controllers/deliveryStatusController');
Module._load = originalLoad;

const driver = { user_id: 5, role: 'driver' };
const admin = { user_id: 1, role: 'admin' };
function response() {
  return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}
function makeClient({
  driverId = 5,
  assignmentStatus = 'assigned',
  status = 'PICKED_UP',
  pickupStatus = 'PICKED_UP',
  pickupVerified = true,
  activeOthers = 0,
  proofExists = false,
} = {}) {
  const state = { driverId, assignmentStatus, status, pickupStatus, pickupVerified, activeOthers, orderStatus: 'In Transit', availability: 'on_delivery', history: [] };
  const calls = [];
  const client = {
    async query(sql, params = []) {
      calls.push({ sql, params });
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [] };
      if (sql.includes('FROM deliveries WHERE id = $1 FOR UPDATE')) {
        return state.exists === false ? { rows: [] } : { rows: [{ id: params[0], order_id: 40, driver_id: state.driverId, assignment_status: state.assignmentStatus, pickup_status: state.pickupStatus, pickup_verified: state.pickupVerified, delivery_status: state.status }] };
      }
      if (sql.includes('FROM delivery_proofs WHERE delivery_id = $1')) return { rows: proofExists ? [{ '?column?': 1 }] : [] };
      if (sql.includes('UPDATE deliveries') && sql.includes('SET delivery_status = $1')) {
        if (state.status !== params[3]) return { rows: [] };
        state.status = params[0];
        if (state.status === 'DELIVERED') state.assignmentStatus = 'completed';
        return { rows: [{ delivery_id: params[1], order_id: 40, driver_id: params[2], assignment_status: state.assignmentStatus, status: state.status, delivery_status_updated_at: '2026-12-14T12:00:00Z' }] };
      }
      if (sql.includes('INSERT INTO delivery_status_history')) {
        const event = { previous_status: params[1], new_status: params[2], updated_by: params[3], notes: params[4], created_at: '2026-12-14T12:00:00Z' };
        state.history.push(event);
        return { rows: [event] };
      }
      if (sql.includes("UPDATE orders SET status = 'Delivered'")) { state.orderStatus = 'Delivered'; return { rows: [] }; }
      if (sql.includes("UPDATE orders SET status = 'In Transit'")) { state.orderStatus = 'In Transit'; return { rows: [] }; }
      if (sql.includes('SELECT COALESCE(o.driver_id, d.driver_id)')) return { rows: [{ driver_id: 5 }] };
      if (sql.includes('COUNT(DISTINCT o.id)')) return { rows: [{ active_deliveries: state.activeOthers }] };
      if (sql.includes('INSERT INTO driver_profiles')) { state.availability = params[1]; return { rows: [] }; }
      throw new Error(`Unexpected query: ${sql}`);
    },
    release() {},
  };
  return { client, state, calls };
}
async function invoke(handler, { user = driver, deliveryId = '12', body = { status: 'IN_TRANSIT' } } = {}) {
  const res = response();
  let nextError;
  await handler({ user, params: { deliveryId }, body }, res, (error) => { nextError = error; });
  if (nextError) throw nextError;
  return res;
}

test('accepts sequential PICKED_UP to IN_TRANSIT transition and audits actor and notes', async (t) => {
  const mock = makeClient();
  t.mock.method(db, 'getClient', async () => mock.client);
  const res = await invoke(updateDeliveryStatus, { body: { status: 'IN_TRANSIT', notes: 'Left farm' } });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.delivery.status, 'IN_TRANSIT');
  assert.deepEqual(mock.state.history[0], {
    previous_status: 'PICKED_UP', new_status: 'IN_TRANSIT', updated_by: 5, notes: 'Left farm', created_at: '2026-12-14T12:00:00Z',
  });
  assert.ok(mock.calls.some((call) => call.sql.includes('FOR UPDATE')));
  assert.ok(mock.calls.some((call) => call.sql === 'COMMIT'));
});

test('accepts destination arrival only after transit', async (t) => {
  const mock = makeClient({ status: 'IN_TRANSIT' });
  t.mock.method(db, 'getClient', async () => mock.client);
  const res = await invoke(updateDeliveryStatus, { body: { status: 'ARRIVED_AT_DESTINATION' } });
  assert.equal(res.statusCode, 200);
  assert.equal(mock.state.history[0].previous_status, 'IN_TRANSIT');
});

test('conditional update prevents concurrent duplicate delivery events', async (t) => {
  const mock = makeClient();
  t.mock.method(db, 'getClient', async () => mock.client);
  const [first, second] = await Promise.all([
    invoke(updateDeliveryStatus, { body: { status: 'IN_TRANSIT' } }),
    invoke(updateDeliveryStatus, { body: { status: 'IN_TRANSIT' } }),
  ]);
  assert.equal([first.statusCode, second.statusCode].filter((code) => code === 200).length, 1);
  assert.equal([first.statusCode, second.statusCode].filter((code) => code === 409).length, 1);
  assert.equal(mock.state.history.length, 1);
});

test('rejects skipped, duplicate, and invalid delivery transitions', async (t) => {
  let current = makeClient();
  t.mock.method(db, 'getClient', async () => current.client);
  const skipped = await invoke(updateDeliveryStatus, { body: { status: 'ARRIVED_AT_DESTINATION' } });
  assert.equal(skipped.statusCode, 409);
  assert.equal(skipped.body.code, 'INVALID_TRANSITION');
  const duplicate = await invoke(updateDeliveryStatus, { body: { status: 'PICKED_UP' } });
  assert.equal(duplicate.statusCode, 409);
  assert.equal(duplicate.body.code, 'DUPLICATE_STATUS');
  const invalid = await invoke(updateDeliveryStatus, { body: { status: 'ON_THE_WAY' } });
  assert.equal(invalid.statusCode, 400);
});

test('requires completed pickup before transit', async (t) => {
  const mock = makeClient({ pickupStatus: 'PICKUP_IN_PROGRESS', pickupVerified: false });
  t.mock.method(db, 'getClient', async () => mock.client);
  const res = await invoke(updateDeliveryStatus);
  assert.equal(res.statusCode, 409);
  assert.equal(res.body.code, 'PICKUP_REQUIRED');
  assert.equal(mock.state.status, 'PICKED_UP');
});

test('rejects unassigned, foreign, unauthenticated, and non-driver updates', async (t) => {
  let current = makeClient({ driverId: null, assignmentStatus: 'unassigned' });
  t.mock.method(db, 'getClient', async () => current.client);
  const unassigned = await invoke(updateDeliveryStatus);
  assert.equal(unassigned.statusCode, 403);
  current = makeClient({ driverId: 8 });
  const foreign = await invoke(updateDeliveryStatus);
  assert.equal(foreign.statusCode, 403);
  const unauthenticated = await invoke(updateDeliveryStatus, { user: null });
  assert.equal(unauthenticated.statusCode, 401);
  const adminUpdate = await invoke(updateDeliveryStatus, { user: admin });
  assert.equal(adminUpdate.statusCode, 403);
});

test('rejects malformed delivery IDs and unexpected request fields', async (t) => {
  let dbAccessed = false;
  t.mock.method(db, 'getClient', async () => { dbAccessed = true; throw new Error('unexpected'); });
  const invalidId = await invoke(updateDeliveryStatus, { deliveryId: '12abc' });
  assert.equal(invalidId.statusCode, 400);
  const invalidBody = await invoke(updateDeliveryStatus, { body: { status: 'IN_TRANSIT', driver_id: 9 } });
  assert.equal(invalidBody.statusCode, 400);
  assert.equal(dbAccessed, false);
});

test('requires saved proof before DELIVERED status and preserves completion availability behavior', async (t) => {
  let current = makeClient({ status: 'ARRIVED_AT_DESTINATION', pickupStatus: 'PICKED_UP' });
  t.mock.method(db, 'getClient', async () => current.client);
  const missingProof = await invoke(updateDeliveryStatus, { body: { status: 'DELIVERED' } });
  assert.equal(missingProof.statusCode, 409);
  assert.equal(missingProof.body.code, 'PROOF_REQUIRED');
  assert.equal(current.state.orderStatus, 'In Transit');

  current = makeClient({ status: 'ARRIVED_AT_DESTINATION', pickupStatus: 'PICKED_UP', proofExists: true });
  const completed = await invoke(updateDeliveryStatus, { body: { status: 'DELIVERED' } });
  assert.equal(completed.statusCode, 200);
  assert.equal(current.state.assignmentStatus, 'completed');
  assert.equal(current.state.orderStatus, 'Delivered');
  assert.equal(current.state.availability, 'available');
  assert.equal(current.state.history[0].previous_status, 'ARRIVED_AT_DESTINATION');

  current = makeClient({ status: 'ARRIVED_AT_DESTINATION', activeOthers: 1, proofExists: true });
  const withOther = await invoke(updateDeliveryStatus, { body: { status: 'DELIVERED' } });
  assert.equal(withOther.statusCode, 200);
  assert.equal(current.state.availability, 'on_delivery');
});

test('prevents changes to completed deliveries', async (t) => {
  const mock = makeClient({ status: 'DELIVERED', assignmentStatus: 'completed' });
  t.mock.method(db, 'getClient', async () => mock.client);
  const res = await invoke(updateDeliveryStatus, { body: { status: 'IN_TRANSIT' } });
  assert.equal(res.statusCode, 409);
  assert.equal(res.body.code, 'DELIVERY_COMPLETED');
  assert.equal(mock.state.history.length, 0);
});

test('admin can view delivery history while drivers are scoped to their own', async (t) => {
  const calls = [];
  t.mock.method(db, 'query', async (sql, params) => {
    calls.push({ sql, params });
    if (sql.includes('FROM deliveries d JOIN orders')) return { rows: [{ delivery_id: 12, driver_id: 5, status: 'IN_TRANSIT' }] };
    return { rows: [{ previous_status: 'PICKED_UP', new_status: 'IN_TRANSIT', updated_by: 5 }] };
  });
  const view = await invoke(getDeliveryStatus);
  assert.equal(view.statusCode, 200);
  assert.equal(view.body.data.history[0].new_status, 'IN_TRANSIT');
  const other = await invoke(getDeliveryStatus, { user: { user_id: 6, role: 'driver' } });
  assert.equal(other.statusCode, 403);
  const adminView = await invoke(getDeliveryStatus, { user: admin });
  assert.equal(adminView.statusCode, 200);
  assert.deepEqual(calls[0].params, [12]);
});
