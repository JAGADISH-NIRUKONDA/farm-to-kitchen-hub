const DEFAULT_SORT_DIRECTION = 'asc';
const VALID_SORT_DIRECTIONS = new Set(['asc', 'desc']);
const VALIDATION_ERROR = 'Sort direction must be "asc" or "desc".';

function validateSortDirection(value) {
  if (value === undefined || value === null) {
    return { valid: true, direction: DEFAULT_SORT_DIRECTION, error: null };
  }

  const direction = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!VALID_SORT_DIRECTIONS.has(direction)) {
    return { valid: false, direction: null, error: VALIDATION_ERROR };
  }

  return { valid: true, direction, error: null };
}

module.exports = validateSortDirection;
