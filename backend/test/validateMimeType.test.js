const test = require('node:test');
const assert = require('node:assert/strict');
const validateMimeType = require('../src/utils/validateMimeType');

test('accepts allowed MIME types case-insensitively', () => {
  assert.deepEqual(validateMimeType(' IMAGE/PNG ', ['image/png', 'application/pdf']), {
    valid: true,
    value: 'image/png',
    error: null,
  });
});

test('rejects empty and non-string values', () => {
  assert.equal(validateMimeType(' ', ['image/png']).error, 'MIME type cannot be empty.');
  for (const value of [null, undefined, 42, {}, []]) {
    assert.equal(validateMimeType(value, ['image/png']).valid, false);
  }
});

test('rejects malformed MIME type strings', () => {
  for (const value of ['image', '/png', 'image/', 'image/png/extra', 'image/png; charset=utf-8']) {
    assert.equal(validateMimeType(value, ['image/png']).valid, false);
  }
  assert.equal(validateMimeType('image', ['image/png']).error, 'MIME type must use the type/subtype format.');
});

test('rejects unsupported MIME types and invalid allowed lists', () => {
  assert.equal(validateMimeType('image/jpeg', ['image/png']).valid, false);
  assert.throws(() => validateMimeType('image/png', []), /non-empty array/);
  assert.throws(() => validateMimeType('image/png', ['not-a-mime']), /valid type\/subtype/);
});
