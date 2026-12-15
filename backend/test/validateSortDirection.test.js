const test = require('node:test');
const assert = require('node:assert/strict');
const validateSortDirection = require('../src/utils/validateSortDirection');

test('defaults missing sort direction to ascending', () => {
  assert.deepEqual(validateSortDirection(), {
    valid: true,
    direction: 'asc',
    error: null,
  });
});

test('accepts asc and desc without case sensitivity', () => {
  for (const value of ['asc', 'ASC', 'AsC', 'desc', 'DESC', 'DeSc']) {
    const result = validateSortDirection(value);
    assert.equal(result.valid, true);
    assert.equal(result.direction, value.toLowerCase());
    assert.equal(result.error, null);
  }
});

test('returns a clear error for unsupported directions', () => {
  const result = validateSortDirection('sideways');
  assert.deepEqual(result, {
    valid: false,
    direction: null,
    error: 'Sort direction must be "asc" or "desc".',
  });
});
