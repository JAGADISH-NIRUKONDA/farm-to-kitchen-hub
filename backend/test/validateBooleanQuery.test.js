const test = require('node:test');
const assert = require('node:assert/strict');
const validateBooleanQuery = require('../src/utils/validateBooleanQuery');

test('accepts boolean values', () => {
  assert.deepEqual(validateBooleanQuery(true), { valid: true, value: true, error: null });
  assert.deepEqual(validateBooleanQuery(false), { valid: true, value: false, error: null });
});

test('parses true and false strings case-insensitively', () => {
  for (const [input, expected] of [['true', true], ['TRUE', true], ['TrUe', true], ['false', false], ['FALSE', false], ['FaLsE', false]]) {
    assert.deepEqual(validateBooleanQuery(input), { valid: true, value: expected, error: null });
  }
});

test('rejects unsupported and non-boolean values with a clear error', () => {
  for (const input of [null, undefined, 0, 1, {}, [], 'yes', '0', '']) {
    const result = validateBooleanQuery(input);
    assert.deepEqual(result, {
      valid: false,
      value: null,
      error: 'Value must be a boolean or the string "true" or "false".',
    });
  }
});
