const DEFAULT_MIN_LENGTH = 1;
const DEFAULT_MAX_LENGTH = 255;

function validateStringLength(value, { minLength = DEFAULT_MIN_LENGTH, maxLength = DEFAULT_MAX_LENGTH } = {}) {
  if (!Number.isSafeInteger(minLength) || minLength < 0) {
    throw new RangeError('minLength must be a non-negative safe integer.');
  }
  if (!Number.isSafeInteger(maxLength) || maxLength < 0) {
    throw new RangeError('maxLength must be a non-negative safe integer.');
  }
  if (minLength > maxLength) {
    throw new RangeError('minLength must be less than or equal to maxLength.');
  }

  if (typeof value !== 'string') {
    return { valid: false, value: null, error: 'Value must be a string.' };
  }
  if (value.length < minLength) {
    return { valid: false, value: null, error: `String must be at least ${minLength} characters long.` };
  }
  if (value.length > maxLength) {
    return { valid: false, value: null, error: `String must be no more than ${maxLength} characters long.` };
  }

  return { valid: true, value, error: null };
}

module.exports = validateStringLength;
