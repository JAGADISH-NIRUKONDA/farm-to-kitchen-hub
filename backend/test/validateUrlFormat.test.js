const test = require('node:test');
const assert = require('node:assert/strict');
const validateUrlFormat = require('../src/utils/validateUrlFormat');

test('accepts valid HTTP and HTTPS URLs', () => {
  assert.equal(validateUrlFormat('http://example.com').valid, true);
  assert.deepEqual(validateUrlFormat(' https://example.com/path '), {
    valid: true,
    value: 'https://example.com/path',
    error: null,
  });
});

test('rejects empty and non-string inputs', () => {
  assert.equal(validateUrlFormat(' ').error, 'URL cannot be empty.');
  for (const value of [null, undefined, 123, {}, []]) {
    assert.equal(validateUrlFormat(value).valid, false);
  }
});

test('rejects malformed URLs and unsupported protocols', () => {
  assert.equal(validateUrlFormat('not a url').error, 'Enter a valid URL.');
  assert.equal(validateUrlFormat('javascript:alert(1)').error, 'URL must use the HTTP or HTTPS protocol.');
  assert.equal(validateUrlFormat('ftp://example.com').valid, false);
});
