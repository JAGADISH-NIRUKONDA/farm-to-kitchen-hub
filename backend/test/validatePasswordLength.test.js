const test = require('node:test');
const assert = require('node:assert/strict');
const validatePasswordLength = require('../src/utils/validatePasswordLength');

test('accepts passwords at the minimum and maximum lengths without trimming', () => {
  assert.deepEqual(validatePasswordLength('12345678'), { valid: true, error: null });
  assert.equal(validatePasswordLength('x'.repeat(128)).valid, true);
  assert.equal(validatePasswordLength('        ').valid, true);
});

test('rejects empty and shorter than minimum passwords', () => {
  assert.equal(validatePasswordLength('').error, 'Password must be at least 8 characters long.');
  assert.equal(validatePasswordLength('1234567').valid, false);
});

test('rejects passwords longer than the maximum', () => {
  assert.deepEqual(validatePasswordLength('x'.repeat(129)), {
    valid: false,
    error: 'Password must be no more than 128 characters long.',
  });
});

test('rejects non-string inputs without including input values in errors', () => {
  for (const value of [null, undefined, 123, {}, []]) {
    assert.deepEqual(validatePasswordLength(value), {
      valid: false,
      error: 'Password must be a string.',
    });
  }
});
