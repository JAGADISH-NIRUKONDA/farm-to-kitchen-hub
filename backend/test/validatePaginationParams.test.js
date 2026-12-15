const test = require('node:test');
const assert = require('node:assert/strict');
const validatePaginationParams = require('../src/utils/validatePaginationParams');

test('uses default page and limit when parameters are missing', () => {
  assert.deepEqual(validatePaginationParams(), {
    valid: true,
    page: 1,
    limit: 20,
    errors: [],
  });
});

test('accepts positive safe integer values', () => {
  assert.deepEqual(validatePaginationParams({ page: '3', limit: '25' }), {
    valid: true,
    page: 3,
    limit: 25,
    errors: [],
  });
  assert.equal(validatePaginationParams({ page: Number.MAX_SAFE_INTEGER }).valid, true);
});

test('rejects invalid page and limit values', () => {
  for (const value of [0, -1, 1.5, 'abc', Number.MAX_SAFE_INTEGER + 1, '9007199254740992']) {
    const result = validatePaginationParams({ page: value });
    assert.equal(result.valid, false, `expected page ${String(value)} to be rejected`);
    assert.equal(result.page, null);
    assert.equal(result.errors[0].parameter, 'page');

    const limitResult = validatePaginationParams({ limit: value });
    assert.equal(limitResult.valid, false, `expected limit ${String(value)} to be rejected`);
    assert.equal(limitResult.limit, null);
    assert.equal(limitResult.errors[0].parameter, 'limit');
  }
});

test('enforces a configurable maximum page size', () => {
  assert.equal(validatePaginationParams({ limit: '51' }, { maxLimit: 50 }).valid, false);
  assert.deepEqual(validatePaginationParams({ limit: '50' }, { maxLimit: 50 }).errors, []);
});
