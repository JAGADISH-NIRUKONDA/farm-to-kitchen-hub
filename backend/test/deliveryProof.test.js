const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const db = { query: async () => { throw new Error('Database mock not configured.'); }, getClient: async () => { throw new Error('Database mock not configured.'); } };
let availabilitySynced = false;
const availability = { syncDriverAvailability: async () => { availabilitySynced = true; } };
const controllerPath = require.resolve('../src/controllers/deliveryProofController');
const originalLoad = Module._load;
Module._load = function loadProofDependencies(request, parent, isMain) {
  if (parent && parent.filename === controllerPath && request === '../config/db') return db;
  if (parent && parent.filename === controllerPath && request === '../services/driverAvailability') return availability;
  return originalLoad.call(this, request, parent, isMain);
};
const { submitProof, getProof } = require('../src/controllers/deliveryProofController');
Module._load = originalLoad;

const driver = { user_id: 9, role: 'driver' };
const kitchen = { user_id: 44, role: 'kitchen' };
const admin = { user_id: 1, role: 'admin' };
function response() {
  return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}

function makeClient({ driverId = 9, assignmentStatus = 'assigned', status = 'ARRIVED_AT_DESTINATION', alreadyVerified = false, pickupWeight = 12 } = {}) {
  const state = { driverId, assignmentStatus, status, alreadyVerified, orderStatus: 'In Transit', proof: null, history: [], calls: [] };
  const client = {
    async query(sql, params = []) {
      state.calls.push({ sql, params });
      if (['BEGIN', 'COMMIT', 'ROLLBACK'].includes(sql)) return { rows: [] };
      if (sql.includes('FROM deliveries WHERE id = $1 FOR UPDATE')) {
        return { rows: [{ id: 12, order_id: 88, driver_id: state.driverId, assignment_status: state.assignmentStatus,
          delivery_status: state.status, actual_pickup_weight_kg: pickupWeight, expected_weight_kg: 12,
          dropoff_verified: state.alreadyVerified }] };
      }
      if (sql.includes('INSERT INTO delivery_proofs')) {
        if (state.proof) return { rows: [] };
        state.proof = { proof_id: 4, delivery_id: params[0], driver_id: params[1], recipient_name: params[2],
          confirmation_details: params[3], delivered_quantity_kg: params[4], notes: params[5], submitted_at: '2026-12-14T12:00:00Z' };
        return { rows: [state.proof] };
      }
      if (sql.includes('UPDATE deliveries') && sql.includes("delivery_status = 'DELIVERED'")) { state.status = 'DELIVERED'; state.assignmentStatus = 'completed'; state.alreadyVerified = true; return { rows: [] }; }
      if (sql.includes('INSERT INTO delivery_status_history')) { state.history.push({ delivery_id: params[0], previous_status: 'ARRIVED_AT_DESTINATION', new_status: 'DELIVERED', updated_by: params[1], notes: params[2] }); return { rows: [] }; }
      if (sql.includes("UPDATE orders SET status = 'Delivered'")) { state.orderStatus = 'Delivered'; return { rows: [] }; }
      if (sql.includes('SELECT COALESCE(o.driver_id, d.driver_id)')) return { rows: [{ driver_id: 9 }] };
      if (sql.includes('COUNT(DISTINCT o.id)')) return { rows: [{ active_deliveries: 0 }] };
      if (sql.includes('INSERT INTO driver_profiles')) return { rows: [] };
      throw new Error(`Unexpected query: ${sql}`);
    },
    release() {},
  };
  return { client, state };
}

const validBody = { recipient_name: 'Anita Rao', confirmation_details: 'Received produce crates in good condition.', delivered_quantity_kg: 11.5, notes: 'Kitchen receiving dock.' };
async function invoke(handler, { user = driver, deliveryId = '12', body = validBody } = {}) {
  const res = response();
  let nextError;
  await handler({ user, params: { deliveryId }, body }, res, (error) => { nextError = error; });
  if (nextError) throw nextError;
  return res;
}

test('submits proof and completes delivery atomically', async (t) => {
  const mock = makeClient();
  availabilitySynced = false;
  t.mock.method(db, 'getClient', async () => mock.client);
  const res = await invoke(submitProof);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.data.proof.recipient_name, 'Anita Rao');
  assert.equal(mock.state.status, 'DELIVERED');
  assert.equal(mock.state.orderStatus, 'Delivered');
  assert.equal(mock.state.history.length, 1);
  assert.equal(availabilitySynced, true);
  assert.equal(mock.state.calls[0].sql, 'BEGIN');
  assert.equal(mock.state.calls.at(-1).sql, 'COMMIT');
  assert.ok(mock.state.calls.some((call) => call.sql.includes('INSERT INTO delivery_proofs')));
});

test('rejects missing and invalid proof fields before database access', async (t) => {
  let accessed = false;
  t.mock.method(db, 'getClient', async () => { accessed = true; throw new Error('unexpected'); });
  for (const body of [
    {},
    { ...validBody, recipient_name: ' ' },
    { ...validBody, confirmation_details: '' },
    { ...validBody, delivered_quantity_kg: 0 },
    { ...validBody, extra: true },
  ]) {
    assert.equal((await invoke(submitProof, { body })).statusCode, 400);
  }
  assert.equal((await invoke(submitProof, { deliveryId: 'x' })).statusCode, 400);
  assert.equal(accessed, false);
});

test('rejects unassigned, wrong-driver, duplicate, and invalid-status submissions', async (t) => {
  let mock = makeClient({ driverId: null, assignmentStatus: 'unassigned' });
  t.mock.method(db, 'getClient', async () => mock.client);
  assert.equal((await invoke(submitProof)).statusCode, 403);
  mock = makeClient({ driverId: 8 });
  assert.equal((await invoke(submitProof)).statusCode, 403);
  mock = makeClient({ alreadyVerified: true });
  assert.equal((await invoke(submitProof)).body.code, 'DUPLICATE_PROOF');
  mock = makeClient({ status: 'IN_TRANSIT' });
  assert.equal((await invoke(submitProof)).body.code, 'INVALID_DELIVERY_STATUS');
  mock = makeClient({ pickupWeight: 10 });
  assert.equal((await invoke(submitProof, { body: { ...validBody, delivered_quantity_kg: 10.5 } })).statusCode, 400);
});

test('rejects unauthorized submitters before database access', async (t) => {
  let accessed = false;
  t.mock.method(db, 'getClient', async () => { accessed = true; throw new Error('unexpected'); });
  assert.equal((await invoke(submitProof, { user: kitchen })).statusCode, 403);
  assert.equal((await invoke(submitProof, { user: null })).statusCode, 401);
  assert.equal(accessed, false);
});

test('retrieves saved proof for owning kitchen/admin/assigned driver and rejects unrelated kitchen', async (t) => {
  t.mock.method(db, 'query', async (_sql, params) => ({ rows: params[0] === 12 ? [{ delivery_id: 12, driver_id: 9, order_id: 88, kitchen_id: 44,
    proof_id: 4, recipient_name: 'Anita Rao', confirmation_details: 'Received crates.', delivered_quantity_kg: '11.50', notes: null,
    submitted_at: '2026-12-14T12:00:00Z', submitted_by: 9, driver_name: 'Ravi Kumar' }] : [] }));
  assert.equal((await invoke(getProof, { user: kitchen })).body.data.proof.recipient_name, 'Anita Rao');
  assert.equal((await invoke(getProof, { user: admin })).statusCode, 200);
  assert.equal((await invoke(getProof, { user: driver })).statusCode, 200);
  assert.equal((await invoke(getProof, { user: { user_id: 45, role: 'kitchen' } })).statusCode, 403);
  assert.equal((await invoke(getProof, { user: { user_id: 8, role: 'driver' } })).statusCode, 403);
  assert.equal((await invoke(getProof, { user: { user_id: 2, role: 'farmer' } })).statusCode, 403);
});

test('returns a null proof for deliveries without submitted evidence', async (t) => {
  t.mock.method(db, 'query', async () => ({ rows: [{ delivery_id: 12, driver_id: 9, order_id: 88, kitchen_id: 44, proof_id: null }] }));
  const res = await invoke(getProof, { user: kitchen });
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.proof, null);
});

test('rejects unauthenticated, malformed, and unknown proof retrieval requests', async (t) => {
  let queries = 0;
  t.mock.method(db, 'query', async () => { queries += 1; return { rows: [] }; });
  assert.equal((await invoke(getProof, { user: null })).statusCode, 401);
  assert.equal((await invoke(getProof, { deliveryId: '12x' })).statusCode, 400);
  assert.equal(queries, 0);
  assert.equal((await invoke(getProof)).statusCode, 404);
  assert.equal(queries, 1);
});
