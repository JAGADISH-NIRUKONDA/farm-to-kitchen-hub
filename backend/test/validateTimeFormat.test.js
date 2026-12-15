const test = require('node:test');
const assert = require('node:assert/strict');
const validateTimeFormat = require('../src/utils/validateTimeFormat');

test('accepts valid 24-hour HH:mm times', () => {
  for (const value of ['00:00', '09:30', '12:45', '23:59']) {
    assert.deepEqual(validateTimeFormat(value), { valid: true, value, error: null });
  }
});

test('rejects invalid hours and minutes', () => {
  for (const value of ['24:00', '99:00', '12:60', '12:99']) {
    assert.equal(validateTimeFormat(value).valid, false);
  }
});

test('rejects empty and incorrectly formatted values', () => {
  assert.equal(validateTimeFormat('').error, 'Time cannot be empty.');
  for (const value of ['9:30', '09:3', '09.30', '09:30:00', ' 09:30']) {
    assert.equal(validateTimeFormat(value).valid, false);
  }
});

test('rejects non-string values', () => {
  for (const value of [null, undefined, 930, {}, []]) {
    assert.equal(validateTimeFormat(value).valid, false);
  }
  assert.equal(validateTimeFormat(930).error, 'Time must be a string in HH:mm format.');
});
