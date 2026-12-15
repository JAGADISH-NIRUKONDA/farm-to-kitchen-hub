const test = require('node:test');
const assert = require('node:assert/strict');
const validateEmailFormat = require('../src/utils/validateEmailFormat');

test('trims and accepts valid email addresses', () => {
  assert.deepEqual(validateEmailFormat('  user.name@example.com  '), {
    valid: true,
    email: 'user.name@example.com',
    error: null,
  });
});

test('rejects non-string and empty values', () => {
  for (const value of [null, undefined, 42, {}, [], '', '   ']) {
    assert.equal(validateEmailFormat(value).valid, false);
  }
  assert.equal(validateEmailFormat(42).error, 'Email address must be a string.');
  assert.equal(validateEmailFormat(' ').error, 'Email address cannot be empty.');
});

test('rejects missing local parts, domains, and malformed addresses', () => {
  for (const value of [
    '@example.com', 'user@', 'user@example', 'user@@example.com', 'user name@example.com',
    '.user@example.com', 'user..name@example.com', 'user@.example.com', 'user@example..com', 'user@-example.com',
  ]) {
    const result = validateEmailFormat(value);
    assert.equal(result.valid, false);
    assert.equal(result.error, 'Enter a valid email address.');
  }
});
