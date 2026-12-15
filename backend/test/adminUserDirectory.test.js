const test = require('node:test');
const assert = require('node:assert/strict');
const db = require('../src/config/db');
const env = require('../src/config/env');
const { signToken } = require('../src/middleware/auth');
const { errorHandler } = require('../src/middleware/errorHandler');
const adminRoutes = require('../src/routes/adminRoutes');

const originalQuery = db.query;
const originalNodeEnv = env.nodeEnv;
const userDirectoryRoute = adminRoutes.stack.find((layer) => layer.route?.path === '/users').route;
const userDirectoryHandlers = userDirectoryRoute.stack.map((layer) => layer.handle);

test.after(() => {
  db.query = originalQuery;
  env.nodeEnv = originalNodeEnv;
});

function tokenFor(role) {
  return signToken({ user_id: 7, username: 'test-user', role, full_name: 'Test User' });
}

async function requestUsers(query = {}, role = 'admin') {
  const req = {
    headers: role ? { authorization: `Bearer ${tokenFor(role)}` } : {},
    query,
    method: 'GET',
    originalUrl: '/api/admin/users',
  };
  const res = {
    statusCode: 200,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  for (const handler of userDirectoryHandlers) {
    let nextCalled = false;
    let nextError = null;
    const result = handler(req, res, (error) => {
      nextCalled = true;
      nextError = error || null;
    });
    if (result && typeof result.then === 'function') await result;
    if (nextError) {
      errorHandler(nextError, req, res, () => {});
      break;
    }
    if (res.body !== null || !nextCalled) break;
  }

  return res;
}

test('requires an authenticated admin session and rejects non-admin roles', async () => {
  let queryCount = 0;
  db.query = async () => {
    queryCount += 1;
    return { rows: [] };
  };

  const unauthenticated = await requestUsers({}, null);
  const unauthorized = await requestUsers({}, 'farmer');

  assert.equal(unauthenticated.statusCode, 401);
  assert.equal(unauthorized.statusCode, 403);
  assert.equal(queryCount, 0);
});

test('searches by name or email case-insensitively and filters by role', async () => {
  const calls = [];
  const databaseUser = {
    user_id: 12,
    full_name: 'Lakshmi Reddy',
    email: 'lakshmi@example.in',
    role: 'farmer',
    verified: true,
    created_at: new Date('2025-01-02T00:00:00.000Z'),
    password_hash: 'must-not-leak',
    auth_token: 'must-not-leak',
  };
  db.query = async (sql, params) => {
    calls.push({ sql, params });
    return sql.includes('COUNT(*)') ? { rows: [{ total: 1 }] } : { rows: [databaseUser] };
  };

  const nameResponse = await requestUsers({ search: 'LAKSHMI', role: 'farmer' });
  assert.equal(nameResponse.statusCode, 200);
  const nameData = nameResponse.body;
  assert.equal(nameData.users[0].full_name, 'Lakshmi Reddy');
  assert.deepEqual(calls[0].params, ['%LAKSHMI%', 'farmer']);
  assert.match(calls[0].sql, /full_name ILIKE \$1 OR email ILIKE \$1/);
  assert.match(calls[0].sql, /role = \$2/);
  assert.deepEqual(Object.keys(nameData.users[0]).sort(), [
    'account_status', 'created_at', 'email', 'full_name', 'role', 'user_id',
  ]);
  assert.equal(JSON.stringify(nameData).includes('must-not-leak'), false);

  calls.length = 0;
  const emailResponse = await requestUsers({ search: 'LAKSHMI@EXAMPLE.IN' });
  assert.equal(emailResponse.statusCode, 200);
  assert.deepEqual(calls[0].params, ['%LAKSHMI@EXAMPLE.IN%']);

  calls.length = 0;
  const roleResponse = await requestUsers({ role: 'driver' });
  assert.equal(roleResponse.statusCode, 200);
  assert.deepEqual(calls[0].params, ['driver']);
  assert.match(calls[0].sql, /role = \$1/);

  calls.length = 0;
  const statusResponse = await requestUsers({ status: 'unverified' });
  assert.equal(statusResponse.statusCode, 200);
  assert.deepEqual(calls[0].params, [false]);
  assert.match(calls[0].sql, /verified = \$1/);
});

test('returns a paginated empty list when no users match', async () => {
  db.query = async (sql) => (sql.includes('COUNT(*)')
    ? { rows: [{ total: 0 }] }
    : { rows: [] });

  const response = await requestUsers({ search: 'missing', page: '2', limit: '5' });
  const data = response.body;

  assert.equal(response.statusCode, 200);
  assert.deepEqual(data.users, []);
  assert.deepEqual(data.pagination, { page: 2, limit: 5, total: 0 });
});

test('returns a safe API error when listing users fails', async () => {
  const previousConsoleError = console.error;
  console.error = () => {};
  env.nodeEnv = 'production';
  db.query = async () => {
    throw new Error('sensitive database connection detail');
  };

  try {
    const response = await requestUsers();
    const data = response.body;
    assert.equal(response.statusCode, 500);
    assert.equal(data.error.message, 'Internal server error.');
    assert.equal(JSON.stringify(data).includes('sensitive'), false);
  } finally {
    console.error = previousConsoleError;
    env.nodeEnv = originalNodeEnv;
  }
});
