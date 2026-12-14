const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const db = {
  query: async () => { throw new Error('Database mock not configured.'); },
  getClient: async () => { throw new Error('Database mock not configured.'); },
};
const controllerPath = require.resolve('../src/controllers/deliveryAssignmentController');
const originalLoad = Module._load;
Module._load = function loadAssignmentDependencies(request, parent, isMain) {
  if (parent && parent.filename === controllerPath && request === '../config/db') return db;
  if (parent && parent.filename === controllerPath && request === './orderController') {
    return { hydrateOrders: async (_where, ids) => [{ id: ids?.[0]?.[0] }] };
  }
  return originalLoad.call(this, request, parent, isMain);
};
const { assignDelivery, listAvailable, listAssigned } = require('../src/controllers/deliveryAssignmentController');
Module._load = originalLoad;

const admin = { user_id: 1, role: 'admin' };
const driver = { user_id: 9, role: 'driver' };
function response() {
  return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}
function makeDb({ order = true, eligible = true, assigned = false, driverExists = true, verified = true, available = true, active = false } = {}) {
  const state = { order, eligible, assigned, driverExists, verified, available, active, driverId: assigned ? 9 : null };
  const calls = [];
  function createClient() {
  return {
    async query(sql, params = []) {
      calls.push({ sql, params });
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [] };
      if (sql.includes('FROM orders WHERE id = $1 FOR UPDATE')) {
        return { rows: state.order ? [{ id: params[0], status: state.eligible ? 'Harvested' : 'Delivered', farmer_ready: state.eligible, driver_id: state.driverId }] : [] };
      }
      if (sql.includes('FROM deliveries WHERE order_id = $1 FOR UPDATE')) return { rows: [{ id: 3, driver_id: state.assigned ? 9 : null, assignment_status: state.assigned ? 'assigned' : 'unassigned' }] };
      if (sql.includes('FROM users u JOIN driver_profiles')) return { rows: state.driverExists ? [{ user_id: params[0], verification_status: state.verified ? 'verified' : 'pending', availability_status: state.available && !state.active ? 'available' : 'on_delivery' }] : [] };
      if (sql.includes("d.assignment_status = 'assigned'")) return { rows: state.active ? [{ '?column?': 1 }] : [] };
      if (sql.includes('UPDATE orders SET driver_id')) { state.driverId = params[0]; return { rows: [] }; }
      if (sql.includes("SET driver_id = $1, assignment_status = 'assigned'")) {
        if (state.assigned) return { rows: [] };
        state.assigned = true; state.driverId = params[0]; state.active = true;
        return { rows: [{ assignment_id: 3, order_id: 4, driver_id: params[0], assignment_status: 'assigned', assigned_at: 'now', assigned_by: params[1] }] };
      }
      if (sql.includes('INSERT INTO delivery_pickup_status_history')) return { rows: [] };
      if (sql.includes("SET availability_status = 'on_delivery'")) { state.available = false; return { rows: [] }; }
      throw new Error(`Unexpected query: ${sql}`);
    },
    release() {},
  };
  }
  return { state, calls, createClient };
}
async function invoke(handler, { requestUser = admin, body = { order_id: 4, driver_id: 9 } } = {}) {
  const res = response();
  let nextError;
  await handler({ user: requestUser, body }, res, (error) => { nextError = error; });
  if (nextError) throw nextError;
  return res;
}
function installClient(t, setup) {
  const mock = makeDb(setup);
  t.mock.method(db, 'getClient', async () => mock.createClient());
  return mock;
}

test('admin assigns an eligible delivery and updates driver availability in one transaction', async (t) => {
  const mock = installClient(t);
  const res = await invoke(assignDelivery);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.data.assignment.assignment_status, 'assigned');
  assert.equal(mock.state.driverId, 9);
  assert.equal(mock.state.active, true);
  assert.ok(mock.calls.some((call) => call.sql.includes('FOR UPDATE')));
  assert.ok(mock.calls.some((call) => call.sql === 'COMMIT'));
  assert.deepEqual(mock.calls.find((call) => call.sql.includes('UPDATE orders SET driver_id')).params, [9, 4]);
});

test('rejects an unverified driver and rolls back without assignment', async (t) => {
  const mock = installClient(t, { verified: false });
  const res = await invoke(assignDelivery);
  assert.equal(res.statusCode, 409);
  assert.equal(res.body.error.code, 'DRIVER_NOT_VERIFIED');
  assert.equal(mock.state.assigned, false);
  assert.ok(mock.calls.some((call) => call.sql === 'ROLLBACK'));
});

test('rejects unavailable and already assigned drivers/orders', async (t) => {
  const unavailable = installClient(t, { available: false });
  const unavailableRes = await invoke(assignDelivery);
  assert.equal(unavailableRes.body.error.code, 'DRIVER_UNAVAILABLE');
  assert.equal(unavailable.state.assigned, false);

  const duplicate = installClient(t, { assigned: true });
  const duplicateRes = await invoke(assignDelivery);
  assert.equal(duplicateRes.statusCode, 409);
  assert.equal(duplicateRes.body.error.code, 'ALREADY_ASSIGNED');
});

test('rejects missing and ineligible orders and malformed input', async (t) => {
  installClient(t, { order: false });
  const missing = await invoke(assignDelivery);
  assert.equal(missing.statusCode, 404);
  installClient(t, { eligible: false });
  const ineligible = await invoke(assignDelivery);
  assert.equal(ineligible.statusCode, 409);
  const invalid = await invoke(assignDelivery, { body: { order_id: '4 OR 1=1', driver_id: 9 } });
  assert.equal(invalid.statusCode, 400);
});

test('serializes concurrent assignment requests so an order is assigned once', async (t) => {
  const mock = installClient(t);
  const [first, second] = await Promise.all([invoke(assignDelivery), invoke(assignDelivery)]);
  assert.equal([first.statusCode, second.statusCode].filter((code) => code === 201).length, 1);
  assert.equal([first.statusCode, second.statusCode].filter((code) => code === 409).length, 1);
  assert.equal(mock.state.driverId, 9);
});

test('available listing returns eligible orders and drivers', async (t) => {
  t.mock.method(db, 'query', async (sql) => ({ rows: sql.includes('FROM users u') ? [{ driver_id: 9 }] : [{ order_id: 4 }] }));
  const res = await invoke(listAvailable);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.deliveries[0].order_id, 4);
  assert.equal(res.body.data.eligible_drivers[0].driver_id, 9);
});

test('assigned listing is scoped to the authenticated driver', async (t) => {
  const queries = [];
  t.mock.method(db, 'query', async (sql, params) => { queries.push({ sql, params }); return { rows: [{ order_id: 4, driver_id: 9, assignment_status: 'assigned' }] }; });
  const res = await invoke(listAssigned, { requestUser: driver });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(queries[0].params, [9]);
  assert.match(queries[0].sql, /d\.driver_id = \$1/);
});

test('rejects unauthorized and unauthenticated assignment attempts before database access', async (t) => {
  let accesses = 0;
  t.mock.method(db, 'getClient', async () => { accesses += 1; throw new Error('unexpected database access'); });
  const forbidden = await invoke(assignDelivery, { requestUser: driver });
  assert.equal(forbidden.statusCode, 403);
  const unauthenticated = await invoke(assignDelivery, { requestUser: null });
  assert.equal(unauthenticated.statusCode, 401);
  assert.equal(accesses, 0);
});
