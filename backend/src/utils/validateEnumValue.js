function validateEnumValue(value, allowedValues, { caseInsensitive = false } = {}) {
  if (!Array.isArray(allowedValues) || allowedValues.length === 0) {
    throw new TypeError('allowedValues must be a non-empty array.');
  }
  if (typeof caseInsensitive !== 'boolean') {
    throw new TypeError('caseInsensitive must be a boolean.');
  }
  if (caseInsensitive && !allowedValues.every((allowedValue) => typeof allowedValue === 'string')) {
    throw new TypeError('allowedValues must contain only strings for case-insensitive comparison.');
  }

  const matchedIndex = caseInsensitive
    ? allowedValues.findIndex(
        (allowedValue) => typeof value === 'string' && allowedValue.toLowerCase() === value.toLowerCase()
      )
    : allowedValues.findIndex((allowedValue) => allowedValue === value);

  if (matchedIndex === -1) {
    return {
      valid: false,
      value: null,
      error: `Value must be one of: ${allowedValues.join(', ')}.`,
    };
  }

  return { valid: true, value: allowedValues[matchedIndex], error: null };
}

module.exports = validateEnumValue;
