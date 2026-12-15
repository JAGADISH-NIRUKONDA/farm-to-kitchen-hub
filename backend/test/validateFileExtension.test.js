const test = require('node:test');
const assert = require('node:assert/strict');
const validateFileExtension = require('../src/utils/validateFileExtension');

test('accepts allowed extensions without case sensitivity', () => {
  assert.deepEqual(validateFileExtension('photo.JPG', ['.jpg', '.png']), {
    valid: true,
    extension: '.JPG',
    error: null,
  });
  assert.equal(validateFileExtension('document.pdf', ['.jpg', '.pdf']).valid, true);
});

test('rejects missing filenames and filenames without extensions', () => {
  assert.equal(validateFileExtension('', ['.jpg']).error, 'Filename cannot be empty.');
  assert.equal(validateFileExtension('photo', ['.jpg']).error, 'Filename must have an extension.');
  assert.equal(validateFileExtension('photo.', ['.jpg']).valid, false);
});

test('rejects unsupported extensions', () => {
  assert.equal(validateFileExtension('script.exe', ['.jpg', '.png']).valid, false);
});

test('rejects invalid filename and allowed-extension argument types', () => {
  assert.equal(validateFileExtension(null, ['.jpg']).error, 'Filename must be a string.');
  assert.throws(() => validateFileExtension('photo.jpg', '.jpg'), /non-empty array/);
  assert.throws(() => validateFileExtension('photo.jpg', []), /non-empty array/);
  assert.throws(() => validateFileExtension('photo.jpg', ['jpg']), /such as/);
});
