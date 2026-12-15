const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const DEFAULT_MAX_LIMIT = 100;

function parsePositiveInteger(value) {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  }

  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    return null;
  }

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function validatePaginationParams(params = {}, options = {}) {
  const defaultPage = options.defaultPage ?? DEFAULT_PAGE;
  const defaultLimit = options.defaultLimit ?? DEFAULT_LIMIT;
  const maxLimit = options.maxLimit ?? DEFAULT_MAX_LIMIT;

  if (!Number.isSafeInteger(defaultPage) || defaultPage < 1) {
    throw new RangeError('defaultPage must be a positive safe integer.');
  }
  if (!Number.isSafeInteger(maxLimit) || maxLimit < 1) {
    throw new RangeError('maxLimit must be a positive safe integer.');
  }
  if (!Number.isSafeInteger(defaultLimit) || defaultLimit < 1 || defaultLimit > maxLimit) {
    throw new RangeError('defaultLimit must be a positive safe integer no greater than maxLimit.');
  }

  const errors = [];
  const page = params.page === undefined ? defaultPage : parsePositiveInteger(params.page);
  const limit = params.limit === undefined ? defaultLimit : parsePositiveInteger(params.limit);

  if (page === null) {
    errors.push({ parameter: 'page', message: 'Page must be a positive safe integer.' });
  }
  if (limit === null) {
    errors.push({ parameter: 'limit', message: 'Limit must be a positive safe integer.' });
  } else if (limit > maxLimit) {
    errors.push({ parameter: 'limit', message: `Limit must be no greater than ${maxLimit}.` });
  }

  return {
    valid: errors.length === 0,
    page,
    limit,
    errors,
  };
}

module.exports = validatePaginationParams;
