function validatePinCode(value) {
  if (typeof value !== 'string') {
    return { valid: false, value: null, error: 'PIN code must be a string.' };
  }

  if (!/^\d{6}$/.test(value)) {
    return { valid: false, value: null, error: 'PIN code must contain exactly 6 digits.' };
  }

  return { valid: true, value, error: null };
}

module.exports = validatePinCode;
