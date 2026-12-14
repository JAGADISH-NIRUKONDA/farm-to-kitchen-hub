const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const db = { query: async () => { throw new Error('Database mock not configured.'); } };
const controllerPath = require.resolve('../src/controllers/deliveryTrackingController');
const originalLoad = Module._load;
Module._load = function loadTrackingDependencies(request, parent, isMain) {
  if (parent && parent.filename === controllerPath && request === '../config/db') return db;
  return originalLoad.call(this, request, parent, isMain);
};
const { getTracking } = require('../src/controllers/deliveryTrackingController');
Module._load = originalLoad;

function response() {
  return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}
const kitchen = { user_id: 44, role: 'kitchen' };
const driver = { user_id: 9, role: 'driver' };
const admin = { user_id: 1, role: 'admin' };
function installTracking(t, { kitchenId = 44, driverId = 9, status = 'IN_TRANSIT', events = [] } = {}) {
  const queries = [];
  t.mock.method(db, 'query', async (sql, params) => {
    queries.push({ sql, params });
    if (sql.includes('SELECT d.id AS delivery_id')) {
      return { rows: [{
        delivery_id: 12, order_id: 88, driver_id: driverId, kitchen_id: kitchenId,
        assignment_status: status === 'DELIVERED' ? 'completed' : driverId ? 'assigned' : 'unassigned',
        assigned_at: driverId ? '2026-12-14T08:00:00Z' : null, assigned_by: 1,
        pickup_status: status === 'UNASSIGNED' ? null : 'PICKED_UP',
        delivery_status: status, delivery_status_updated_at: '2026-12-14T12:00:00Z',
        order_code: 'RK-88', driver_name: driverId ? 'Ravi Kumar' : null, driver_phone: driverId ? '9999999999' : null,
        vehicle_type: driverId ? 'Van' : null, vehicle_registration: driverId ? 'AP01AB1234' : null,
      }] };
    }
    return { rows: events };
  });
  return queries;
}
async function invoke({ user = kitchen, deliveryId = '12' } = {}) {
  const res = response();
  let nextError;
  await getTracking({ user, params: { deliveryId } }, res, (error) => { nextError = error; });
  if (nextError) throw nextError;
  return res;
}

test('returns tracking events in chronological order using existing histories', async (t) => {
  const queries = installTracking(t, { events: [
    { event_name: 'DELIVERY_ASSIGNED', status: 'ASSIGNED', timestamp: '2026-12-14T08:00:00Z', notes: null, actor_id: 1, actor_name: 'Admin User', actor_role: 'admin' },
    { event_name: 'ARRIVED_AT_FARM', status: 'ARRIVED_AT_FARM', timestamp: '2026-12-14T08:30:00Z', notes: 'At farm', actor_id: 9, actor_name: 'Ravi Kumar', actor_role: 'driver' },
    { event_name: 'IN_TRANSIT', status: 'IN_TRANSIT', timestamp: '2026-12-14T09:00:00Z', notes: null, actor_id: 9, actor_name: 'Ravi Kumar', actor_role: 'driver' },
  ] });
  const res = await invoke();
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.deepEqual(res.body.data.events.map((event) => event.event_name), ['DELIVERY_ASSIGNED', 'ARRIVED_AT_FARM', 'IN_TRANSIT']);
  assert.equal(res.body.data.events[1].actor.full_name, 'Ravi Kumar');
  assert.equal(res.body.data.events[1].notes, 'At farm');
  assert.equal(res.body.data.delivery.current_status, 'IN_TRANSIT');
  assert.ok(queries[1].sql.includes('delivery_pickup_status_history'));
  assert.ok(queries[1].sql.includes('delivery_status_history'));
  assert.match(queries[1].sql, /ORDER BY occurred_at ASC/);
  assert.ok(queries.every((query) => query.params[0] === 12));
});

test('driver can only track assigned deliveries', async (t) => {
  installTracking(t, { driverId: 9 });
  assert.equal((await invoke({ user: driver })).statusCode, 200);
  const forbidden = await invoke({ user: { user_id: 8, role: 'driver' } });
  assert.equal(forbidden.statusCode, 403);
});

test('kitchen buyers can track owned orders but not other kitchens', async (t) => {
  let currentKitchenId = 44;
  t.mock.method(db, 'query', async (sql) => sql.includes('SELECT d.id AS delivery_id')
    ? { rows: [{ delivery_id: 12, order_id: 88, kitchen_id: currentKitchenId, driver_id: null, assignment_status: 'unassigned', assigned_at: null, assigned_by: null, pickup_status: null, delivery_status: null, order_code: 'RK-88' }] }
    : { rows: [] });
  assert.equal((await invoke({ user: kitchen })).statusCode, 200);
  currentKitchenId = 45;
  assert.equal((await invoke({ user: kitchen })).statusCode, 403);
});

test('admin access, unrelated role denial, and missing authentication are handled', async (t) => {
  installTracking(t);
  assert.equal((await invoke({ user: admin })).statusCode, 200);
  assert.equal((await invoke({ user: { user_id: 2, role: 'farmer' } })).statusCode, 403);
  assert.equal((await invoke({ user: null })).statusCode, 401);
});

test('returns an empty pre-assignment timeline and completed deliveries as complete', async (t) => {
  let currentStatus = 'UNASSIGNED';
  t.mock.method(db, 'query', async (sql) => {
    if (sql.includes('SELECT d.id AS delivery_id')) {
      const assigned = currentStatus === 'DELIVERED';
      return { rows: [{ delivery_id: 12, order_id: 88, kitchen_id: 44, driver_id: assigned ? 9 : null,
        assignment_status: assigned ? 'completed' : 'unassigned', assigned_at: null, assigned_by: null,
        pickup_status: null, delivery_status: assigned ? 'DELIVERED' : null, order_code: 'RK-88' }] };
    }
    return { rows: [] };
  });
  const empty = await invoke();
  assert.deepEqual(empty.body.data.events, []);
  assert.equal(empty.body.data.delivery.current_status, 'UNASSIGNED');
  currentStatus = 'DELIVERED';
  const completed = await invoke();
  assert.equal(completed.body.data.delivery.current_status, 'DELIVERED');
  assert.equal(completed.body.data.delivery.is_completed, true);
});

test('rejects malformed delivery IDs and returns not found for absent deliveries', async (t) => {
  let queryCount = 0;
  t.mock.method(db, 'query', async () => { queryCount += 1; return { rows: [] }; });
  assert.equal((await invoke({ deliveryId: '12bad' })).statusCode, 400);
  assert.equal(queryCount, 0);
  assert.equal((await invoke()).statusCode, 404);
});
