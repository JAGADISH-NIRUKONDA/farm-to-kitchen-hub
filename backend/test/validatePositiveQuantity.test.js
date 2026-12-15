const test = require('node:test');
const assert = require('node:assert/strict');
const { isValidPositiveQuantity } = require('../src/utils/validatePositiveQuantity');

test('accepts positive integer and decimal quantities', () => {
  assert.equal(isValidPositiveQuantity(3), true);
  assert.equal(isValidPositiveQuantity(0.25), true);
  assert.equal(isValidPositiveQuantity('2.75'), true);
});

test('rejects zero and negative quantities', () => {
  for (const quantity of [0, -1, '0', '-0.5']) {
    assert.equal(isValidPositiveQuantity(quantity), false);
  }
});

test('rejects non-finite numeric values', () => {
  for (const quantity of [Infinity, -Infinity, NaN]) {
    assert.equal(isValidPositiveQuantity(quantity), false);
  }
});

test('rejects malformed numeric strings and other input types', () => {
  for (const quantity of ['', '   ', '1.2.3', '2 kg', '1e3', null, undefined, true, {}, []]) {
    assert.equal(isValidPositiveQuantity(quantity), false);
  }
});
