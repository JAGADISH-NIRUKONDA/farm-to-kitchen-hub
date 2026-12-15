const ALLOWED_CURRENCY_CODES = new Set(['INR', 'USD', 'EUR', 'GBP']);

function validateCurrencyCode(value) {
  if (typeof value !== 'string') {
    return { valid: false, value: null, error: 'Currency code must be a string.' };
  }
  if (!/^[A-Z]{3}$/.test(value)) {
    return { valid: false, value: null, error: 'Currency code must be three uppercase letters.' };
  }
  if (!ALLOWED_CURRENCY_CODES.has(value)) {
    return { valid: false, value: null, error: 'Currency code must be one of INR, USD, EUR, or GBP.' };
  }

  return { valid: true, value, error: null };
}

module.exports = validateCurrencyCode;
