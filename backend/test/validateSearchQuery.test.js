const test = require('node:test');
const assert = require('node:assert/strict');
const validateSearchQuery = require('../src/utils/validateSearchQuery');

test('trims whitespace from a valid query', () => {
  assert.deepEqual(validateSearchQuery('  tomatoes  '), {
    valid: true,
    query: 'tomatoes',
    error: null,
  });
});

test('rejects missing, non-string, and empty queries', () => {
  for (const value of [undefined, null, 42, {}, [], '', '   ']) {
    assert.equal(validateSearchQuery(value).valid, false, `expected ${String(value)} to be rejected`);
  }
  assert.equal(validateSearchQuery(undefined).error, 'Search query must be a string.');
  assert.equal(validateSearchQuery('  ').error, 'Search query cannot be empty.');
});

test('enforces the default and configurable maximum query lengths', () => {
  assert.equal(validateSearchQuery('a'.repeat(100)).valid, true);
  assert.deepEqual(validateSearchQuery('a'.repeat(101)), {
    valid: false,
    query: null,
    error: 'Search query must be no longer than 100 characters.',
  });
  assert.equal(validateSearchQuery('  apples  ', { maxLength: 6 }).valid, true);
  assert.equal(validateSearchQuery('apples!', { maxLength: 6 }).valid, false);
});
