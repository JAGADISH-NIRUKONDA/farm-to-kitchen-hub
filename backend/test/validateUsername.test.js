const test = require('node:test');
const assert = require('node:assert/strict');
const validateUsername = require('../src/utils/validateUsername');

test('accepts usernames that follow the allowed format', () => {
  assert.deepEqual(validateUsername('Farmer_12'), {
    valid: true,
    value: 'Farmer_12',
    error: null,
  });
  assert.equal(validateUsername('a'.repeat(20)).valid, true);
});

test('rejects empty and non-string values', () => {
  for (const value of ['', null, undefined, 123, {}, []]) {
    assert.equal(validateUsername(value).valid, false);
  }
  assert.equal(validateUsername('').error, 'Username cannot be empty.');
  assert.equal(validateUsername(null).error, 'Username must be a string.');
});

test('rejects invalid lengths, spaces, special characters, and non-letter starts', () => {
  for (const value of ['ab', 'a'.repeat(21), 'user name', ' user', 'user ', 'user-name', '1user', '_user', 'फसल12']) {
    assert.equal(validateUsername(value).valid, false, `expected ${value} to be rejected`);
  }
});
