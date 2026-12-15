const test = require('node:test');
const assert = require('node:assert/strict');
const isValidDeliveryDate = require('../src/utils/validateDeliveryDate');

test('accepts valid YYYY-MM-DD delivery dates', () => {
  assert.equal(isValidDeliveryDate('2026-12-14'), true);
});

test('accepts valid leap days and rejects invalid leap days', () => {
  assert.equal(isValidDeliveryDate('2024-02-29'), true);
  assert.equal(isValidDeliveryDate('2026-02-29'), false);
});

test('rejects impossible calendar dates', () => {
  for (const date of ['2026-02-30', '2026-04-31', '2026-13-01', '2026-00-10']) {
    assert.equal(isValidDeliveryDate(date), false);
  }
});

test('rejects empty, incorrectly formatted, and non-string values', () => {
  for (const date of ['', ' 2026-12-14', '2026-2-04', '14/12/2026', '2026-12-14T00:00:00Z', null, undefined, 20261214, {}, []]) {
    assert.equal(isValidDeliveryDate(date), false);
  }
});
