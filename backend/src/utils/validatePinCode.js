const INDIAN_PINCODE_PATTERN = /^[1-9]\d{5}$/;

function isValidPincode(pincode) {
  if (typeof pincode !== 'string') return false;
  return INDIAN_PINCODE_PATTERN.test(pincode.trim());
}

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
module.exports.isValidPincode = isValidPincode;
