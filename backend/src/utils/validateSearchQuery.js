const DEFAULT_MAX_LENGTH = 100;

function validateSearchQuery(value, { maxLength = DEFAULT_MAX_LENGTH } = {}) {
  if (!Number.isSafeInteger(maxLength) || maxLength < 1) {
    throw new RangeError('maxLength must be a positive safe integer.');
  }

  if (typeof value !== 'string') {
    return { valid: false, query: null, error: 'Search query must be a string.' };
  }

  const query = value.trim();
  if (!query) {
    return { valid: false, query: null, error: 'Search query cannot be empty.' };
  }
  if (query.length > maxLength) {
    return {
      valid: false,
      query: null,
      error: `Search query must be no longer than ${maxLength} characters.`,
    };
  }

  return { valid: true, query, error: null };
}

module.exports = validateSearchQuery;
