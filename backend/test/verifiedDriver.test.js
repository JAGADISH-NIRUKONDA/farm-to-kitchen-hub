const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const db = { query: async () => { throw new Error('Database mock not configured.'); } };
const middlewarePath = require.resolve('../src/middleware/verifiedDriver');
const originalLoad = Module._load;
Module._load = function loadMiddlewareDependencies(request, parent, isMain) {
  if (parent && parent.filename === middlewarePath && request === '../config/db') return db;
  return originalLoad.call(this, request, parent, isMain);
};
const { requireVerifiedDriver } = require('../src/middleware/verifiedDriver');
Module._load = originalLoad;

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

async function invoke(req) {
  const res = response();
  let nextCalled = false;
  let nextError;
  await requireVerifiedDriver(req, res, (err) => { nextCalled = true; nextError = err; });
  return { res, nextCalled, nextError };
}

test('allows verified drivers and legacy verified user accounts', async (t) => {
  t.mock.method(db, 'query', async (sql) => {
    assert.match(sql, /CASE WHEN u\.verified THEN 'verified' ELSE 'pending' END/);
    return { rows: [{ verification_status: 'verified' }] };
  });
  const currentProfile = await invoke({ user: { user_id: 52, role: 'driver' } });
  assert.equal(currentProfile.nextCalled, true);
  assert.equal(currentProfile.nextError, undefined);

  const legacyVerified = await invoke({ user: { user_id: 53, role: 'driver' } });
  assert.equal(legacyVerified.nextCalled, true);
});

test('blocks pending driver delivery operations', async (t) => {
  t.mock.method(db, 'query', async (_sql, params) => {
    assert.deepEqual(params, [52]);
    return { rows: [{ verification_status: 'pending' }] };
  });

  const { res, nextCalled } = await invoke({ user: { user_id: 52, role: 'driver' } });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.code, 'DRIVER_VERIFICATION_REQUIRED');
});

test('lets admins through and rejects a missing driver account', async (t) => {
  let queryCalled = false;
  t.mock.method(db, 'query', async () => { queryCalled = true; return { rows: [] }; });
  const admin = await invoke({ user: { user_id: 1, role: 'admin' } });
  assert.equal(admin.nextCalled, true);
  assert.equal(queryCalled, false);

  const missing = await invoke({ user: { user_id: 52, role: 'driver' } });
  assert.equal(missing.res.statusCode, 404);
});
