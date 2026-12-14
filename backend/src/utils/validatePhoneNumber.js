const INDIAN_PHONE_PATTERN = /^(?:(?:\+91|91))?[6-9]\d{9}$/;

function isValidPhoneNumber(phone) {
  if (typeof phone !== 'string') return false;
  return INDIAN_PHONE_PATTERN.test(phone.trim());
}

module.exports = { isValidPhoneNumber };
