const INDIAN_PHONE_PATTERN = /^(?:(?:\+91|91))?[6-9]\d{9}$/;

function isValidPhoneNumber(phone) {
  if (typeof phone !== 'string') return false;
  return INDIAN_PHONE_PATTERN.test(phone.trim());
}
const PHONE_PATTERN = /^(?:\+91)?\d{10}$/;
const INDIAN_PHONE_PATTERN = /^(?:(?:\+91|91))?[6-9]\d{9}$/;

function isValidPhoneNumber(phone) {
  if (typeof phone !== 'string') return false;
  return INDIAN_PHONE_PATTERN.test(phone.trim());
}

function validatePhoneNumber(value) {
  if (typeof value !== 'string') {
    return { valid: false, value: null, error: 'Phone number must be a string.' };
  }

  const phone = value.trim();
  const compactPhone = phone.replace(/[\s-]/g, '');
  if (!compactPhone) {
    return { valid: false, value: null, error: 'Phone number cannot be empty.' };
  }
  if (!PHONE_PATTERN.test(compactPhone)) {
    return {
      valid: false,
      value: null,
      error: 'Phone number must contain 10 digits with an optional +91 country code.',
    };
  }

  return { valid: true, value: phone, error: null };
}

module.exports = validatePhoneNumber;
module.exports.isValidPhoneNumber = isValidPhoneNumber;
