const test = require('node:test');
const assert = require('node:assert/strict');
const validatePinCode = require('../src/utils/validatePinCode');
const { isValidPincode } = validatePinCode;

test('accepts six numeric digits and preserves leading zeros', () => {
  assert.deepEqual(validatePinCode('012345'), {
    valid: true,
    value: '012345',
    error: null,
  });
});

test('rejects empty, malformed, and incorrectly sized strings', () => {
  for (const value of ['', '12345', '1234567', '12a456', '12-456', ' 12345']) {
    assert.equal(validatePinCode(value).valid, false);
  }
  assert.equal(validatePinCode('').error, 'PIN code must contain exactly 6 digits.');
});

test('rejects non-string values', () => {
  for (const value of [null, undefined, 123456, {}, []]) {
    assert.equal(validatePinCode(value).valid, false);
  }
  assert.equal(validatePinCode(123456).error, 'PIN code must be a string.');
});

test('validates Indian PIN codes with the stricter named API', () => {
  assert.equal(isValidPincode('500001'), true);
  assert.equal(isValidPincode('110001'), true);
  assert.equal(isValidPincode('  500001  '), true);
  assert.equal(isValidPincode('012345'), false);
  assert.equal(isValidPincode(null), false);
});
