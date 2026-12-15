const test = require('node:test');
const assert = require('node:assert/strict');
const validateCurrencyCode = require('../src/utils/validateCurrencyCode');

test('accepts the supported uppercase currency codes', () => {
  for (const value of ['INR', 'USD', 'EUR', 'GBP']) {
    assert.deepEqual(validateCurrencyCode(value), { valid: true, value, error: null });
  }
});

test('rejects lowercase and unsupported codes', () => {
  assert.equal(validateCurrencyCode('inr').error, 'Currency code must be three uppercase letters.');
  assert.equal(validateCurrencyCode('CAD').error, 'Currency code must be one of INR, USD, EUR, or GBP.');
});

test('rejects empty values, incorrect lengths, and non-letters', () => {
  for (const value of ['', 'IN', 'INRR', 'I1R']) {
    assert.equal(validateCurrencyCode(value).valid, false);
  }
});

test('rejects non-string inputs', () => {
  for (const value of [null, undefined, 123, {}, []]) {
    assert.equal(validateCurrencyCode(value).valid, false);
  }
  assert.equal(validateCurrencyCode(null).error, 'Currency code must be a string.');
});
