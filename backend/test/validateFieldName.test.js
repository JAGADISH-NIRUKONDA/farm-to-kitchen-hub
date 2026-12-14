const test = require('node:test');
const assert = require('node:assert/strict');
const validateFieldName = require('../src/utils/validateFieldName');

test('trims and accepts valid field names', () => {
  assert.deepEqual(validateFieldName('  _field9  '), {
    valid: true,
    fieldName: '_field9',
    error: null,
  });
  assert.equal(validateFieldName('Field_Name').valid, true);
});

test('rejects missing, non-string, and empty values', () => {
  for (const value of [undefined, null, 42, {}, [], '', '   ']) {
    assert.equal(validateFieldName(value).valid, false, `expected ${String(value)} to be rejected`);
  }
  assert.equal(validateFieldName(null).error, 'Field name must be a string.');
  assert.equal(validateFieldName(' ').error, 'Field name cannot be empty.');
});

test('rejects invalid characters and names that do not start with a letter or underscore', () => {
  for (const value of ['9field', 'field-name', 'field.name', 'field name', 'ümlaut']) {
    const result = validateFieldName(value);
    assert.equal(result.valid, false);
    assert.match(result.error, /start with a letter or underscore/);
  }
});
