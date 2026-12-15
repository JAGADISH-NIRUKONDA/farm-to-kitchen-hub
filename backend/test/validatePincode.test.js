const test = require('node:test');
const assert = require('node:assert/strict');
const { isValidPincode } = require('../src/utils/validatePincode');

test('accepts six-digit PIN codes that do not start with zero', () => {
  assert.equal(isValidPincode('500001'), true);
  assert.equal(isValidPincode('110001'), true);
});

test('trims surrounding whitespace', () => {
  assert.equal(isValidPincode('  500001  '), true);
});

test('rejects PIN codes starting with zero', () => {
  assert.equal(isValidPincode('012345'), false);
});

test('rejects incorrect lengths, letters, and special characters', () => {
  for (const pincode of ['', '12345', '1234567', '12a456', '12-456', '12 456']) {
    assert.equal(isValidPincode(pincode), false);
  }
});

test('rejects null, undefined, and non-string inputs', () => {
  for (const pincode of [null, undefined, 500001, {}, []]) {
    assert.equal(isValidPincode(pincode), false);
  }
});
