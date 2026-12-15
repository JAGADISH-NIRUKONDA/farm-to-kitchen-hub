const test = require('node:test');
const assert = require('node:assert/strict');
const validateEnumValue = require('../src/utils/validateEnumValue');

test('returns the matching allowed value', () => {
  assert.deepEqual(validateEnumValue('green', ['red', 'green', 'blue']), {
    valid: true,
    value: 'green',
    error: null,
  });
});

test('rejects values outside the allowed list', () => {
  assert.deepEqual(validateEnumValue('yellow', ['red', 'green', 'blue']), {
    valid: false,
    value: null,
    error: 'Value must be one of: red, green, blue.',
  });
});

test('supports optional case-insensitive matching and returns the allowed spelling', () => {
  assert.deepEqual(validateEnumValue('dEsC', ['asc', 'desc'], { caseInsensitive: true }), {
    valid: true,
    value: 'desc',
    error: null,
  });
  assert.equal(validateEnumValue('desc', ['asc', 'desc']).valid, true);
  assert.equal(validateEnumValue('DESC', ['asc', 'desc']).valid, false);
});

test('rejects invalid allowed-value configurations', () => {
  assert.throws(() => validateEnumValue('x', undefined), /non-empty array/);
  assert.throws(() => validateEnumValue('x', []), /non-empty array/);
  assert.throws(
    () => validateEnumValue('x', ['x', 1], { caseInsensitive: true }),
    /only strings/
  );
  assert.throws(() => validateEnumValue('x', ['x'], { caseInsensitive: 'yes' }), /must be a boolean/);
});
