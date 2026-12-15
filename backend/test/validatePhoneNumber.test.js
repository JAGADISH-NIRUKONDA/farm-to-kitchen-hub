const test = require('node:test');
const assert = require('node:assert/strict');
const validatePhoneNumber = require('../src/utils/validatePhoneNumber');
const { isValidPhoneNumber } = validatePhoneNumber;

test('accepts a plain 10-digit phone number', () => {
  assert.deepEqual(validatePhoneNumber('1234567890'), {
    valid: true,
    value: '1234567890',
    error: null,
  });
});

test('accepts +91 numbers with spaces and hyphens', () => {
  assert.equal(validatePhoneNumber(' +91 123-456-7890 ').valid, true);
});

test('rejects empty, non-string, alphabetic, and invalid-length values', () => {
  for (const value of ['', '   ', null, undefined, 1234567890, '12345abcde', '123456789', '12345678901', '+9112345678901']) {
    assert.equal(validatePhoneNumber(value).valid, false);
  }
});

test('returns clear errors for empty and non-string values', () => {
  assert.equal(validatePhoneNumber(' ').error, 'Phone number cannot be empty.');
  assert.equal(validatePhoneNumber(null).error, 'Phone number must be a string.');
});

test('validates Indian mobile numbers with the stricter named API', () => {
  assert.equal(isValidPhoneNumber('9876543210'), true);
  assert.equal(isValidPhoneNumber('+919876543210'), true);
  assert.equal(isValidPhoneNumber('919876543210'), true);
  assert.equal(isValidPhoneNumber('1234567890'), false);
  assert.equal(isValidPhoneNumber(null), false);
});
