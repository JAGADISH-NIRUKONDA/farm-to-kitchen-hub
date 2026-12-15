const INDIAN_PINCODE_PATTERN = /^[1-9]\d{5}$/;

function isValidPincode(pincode) {
  if (typeof pincode !== 'string') return false;
  return INDIAN_PINCODE_PATTERN.test(pincode.trim());
}

module.exports = { isValidPincode };
