const VALIDATION_ERROR = 'Value must be a boolean or the string "true" or "false".';

function validateBooleanQuery(value) {
  if (typeof value === 'boolean') {
    return { valid: true, value, error: null };
  }

  if (typeof value === 'string') {
    const normalizedValue = value.trim().toLowerCase();
    if (normalizedValue === 'true' || normalizedValue === 'false') {
      return { valid: true, value: normalizedValue === 'true', error: null };
    }
  }

  return { valid: false, value: null, error: VALIDATION_ERROR };
}

module.exports = validateBooleanQuery;
