const test = require('node:test');
const assert = require('node:assert/strict');
const validateDateFormat = require('../src/utils/validateDateFormat');

test('accepts valid dates in strict YYYY-MM-DD format', () => {
  assert.deepEqual(validateDateFormat('2024-02-29'), {
    valid: true,
    value: '2024-02-29',
    error: null,
  });
  assert.equal(validateDateFormat('2026-12-14').valid, true);
});

test('rejects impossible calendar dates', () => {
  for (const value of ['2026-02-30', '2025-02-29', '2026-04-31', '2026-13-01']) {
    assert.equal(validateDateFormat(value).valid, false);
  }
  assert.equal(validateDateFormat('2026-02-30').error, 'Date must be a valid calendar date.');
});

test('rejects empty and incorrectly formatted values', () => {
  assert.equal(validateDateFormat('').error, 'Date cannot be empty.');
  for (const value of ['2026-2-03', '14/12/2026', '2026-12-14T00:00:00Z', ' 2026-12-14']) {
    assert.equal(validateDateFormat(value).valid, false);
  }
});

test('rejects non-string inputs', () => {
  for (const value of [null, undefined, 20261214, {}, []]) {
    assert.equal(validateDateFormat(value).valid, false);
  }
  assert.equal(validateDateFormat(null).error, 'Date must be a string in YYYY-MM-DD format.');
});
