const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function validateTimeFormat(value) {
  if (typeof value !== 'string') {
    return { valid: false, value: null, error: 'Time must be a string in HH:mm format.' };
  }
  if (!value) {
    return { valid: false, value: null, error: 'Time cannot be empty.' };
  }
  if (!TIME_PATTERN.test(value)) {
    return { valid: false, value: null, error: 'Time must be a valid 24-hour time in HH:mm format.' };
  }

  return { valid: true, value, error: null };
}

module.exports = validateTimeFormat;
