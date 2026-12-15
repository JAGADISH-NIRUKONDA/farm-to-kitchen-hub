const test = require('node:test');
const assert = require('node:assert/strict');
const validateStringLength = require('../src/utils/validateStringLength');

test('accepts strings within the default length range', () => {
  assert.deepEqual(validateStringLength('hello'), { valid: true, value: 'hello', error: null });
  assert.equal(validateStringLength('a'.repeat(255)).valid, true);
});

test('enforces configurable minimum and maximum lengths using the original string', () => {
  assert.deepEqual(validateStringLength('  ab ', { minLength: 5, maxLength: 5 }), {
    valid: true,
    value: '  ab ',
    error: null,
  });
  assert.equal(validateStringLength('ab', { minLength: 3 }).error, 'String must be at least 3 characters long.');
  assert.equal(validateStringLength('abcdef', { maxLength: 5 }).error, 'String must be no more than 5 characters long.');
});

test('rejects non-string values', () => {
  for (const value of [null, undefined, 1, {}, []]) {
    assert.equal(validateStringLength(value).valid, false);
  }
  assert.equal(validateStringLength(1).error, 'Value must be a string.');
});

test('rejects invalid length limits', () => {
  for (const options of [
    { minLength: -1 },
    { maxLength: 1.5 },
    { maxLength: Number.MAX_SAFE_INTEGER + 1 },
    { minLength: 4, maxLength: 3 },
  ]) {
    assert.throws(() => validateStringLength('test', options), RangeError);
  }
});
