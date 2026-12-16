const test = require('node:test');
const assert = require('node:assert/strict');
const validatePinCode = require('../src/utils/validatePinCode');
const { isValidPincode } = validatePinCode;

test('validates six numeric PIN digits and preserves leading zeroes', () => {
  assert.deepEqual(validatePinCode('012345'), {
    valid: true,
    value: '012345',
    error: null,
  });
  assert.equal(validatePinCode('500001').valid, true);
});

test('rejects malformed, incorrectly sized, and non-string PIN values', () => {
  for (const value of ['', '12345', '1234567', '12a456', '12-456', ' 12345', null, undefined, 123456, {}, []]) {
    assert.equal(validatePinCode(value).valid, false);
  }
  assert.equal(validatePinCode('').error, 'PIN code must contain exactly 6 digits.');
  assert.equal(validatePinCode(123456).error, 'PIN code must be a string.');
});

test('strict Indian PIN validation rejects leading zeroes and invalid values', () => {
  assert.equal(isValidPincode('500001'), true);
  assert.equal(isValidPincode('110001'), true);
  assert.equal(isValidPincode('  500001  '), true);
  assert.equal(isValidPincode('012345'), false);
  for (const pincode of ['', '12345', '1234567', '12a456', '12-456', '12 456']) {
    assert.equal(isValidPincode(pincode), false);
  }
  for (const pincode of [null, undefined, 500001, {}, []]) {
    assert.equal(isValidPincode(pincode), false);
  }
});
