const test = require('node:test');
const assert = require('node:assert/strict');
const validatePositiveAmount = require('../src/utils/validatePositiveAmount');

test('accepts finite positive numeric values', () => {
  assert.deepEqual(validatePositiveAmount(12.5), { valid: true, value: 12.5, error: null });
  assert.equal(validatePositiveAmount(Number.MIN_VALUE).valid, true);
});

test('accepts valid decimal strings and returns their numeric value', () => {
  assert.deepEqual(validatePositiveAmount(' 0.75 '), { valid: true, value: 0.75, error: null });
  assert.deepEqual(validatePositiveAmount('.5'), { valid: true, value: 0.5, error: null });
});

test('rejects zero, negative, and non-finite numbers', () => {
  for (const value of [0, -1, NaN, Infinity, -Infinity]) {
    assert.equal(validatePositiveAmount(value).valid, false);
  }
});

test('rejects empty, malformed, and non-string/non-number values', () => {
  for (const value of ['', '   ', 'abc', '1.2.3', '1e3', '-2', null, undefined, true, {}, []]) {
    assert.equal(validatePositiveAmount(value).valid, false);
  }
  assert.equal(validatePositiveAmount('abc').value, null);
});
