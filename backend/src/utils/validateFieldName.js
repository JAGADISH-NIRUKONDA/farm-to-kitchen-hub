function validateFieldName(value) {
  if (typeof value !== 'string') {
    return { valid: false, fieldName: null, error: 'Field name must be a string.' };
  }

  const fieldName = value.trim();
  if (!fieldName) {
    return { valid: false, fieldName: null, error: 'Field name cannot be empty.' };
  }
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(fieldName)) {
    return {
      valid: false,
      fieldName: null,
      error: 'Field name must start with a letter or underscore and contain only letters, numbers, and underscores.',
    };
  }

  return { valid: true, fieldName, error: null };
}

module.exports = validateFieldName;
