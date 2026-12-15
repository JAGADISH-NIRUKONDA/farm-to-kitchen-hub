const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const DEFAULT_MAX_LIMIT = 100;

function parsePositiveSafeInteger(value) {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  }
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    return null;
  }

  const parsedValue = Number(value);
  return Number.isSafeInteger(parsedValue) && parsedValue > 0 ? parsedValue : null;
}

function getPaginationParams(params = {}, { maxLimit = DEFAULT_MAX_LIMIT } = {}) {
  if (!Number.isSafeInteger(maxLimit) || maxLimit < 1) {
    throw new RangeError('maxLimit must be a positive safe integer.');
  }

  const errors = [];
  const defaultLimit = Math.min(DEFAULT_LIMIT, maxLimit);
  const page = params.page === undefined ? DEFAULT_PAGE : parsePositiveSafeInteger(params.page);
  const limit = params.limit === undefined ? defaultLimit : parsePositiveSafeInteger(params.limit);

  if (page === null) {
    errors.push({ parameter: 'page', message: 'Page must be a positive safe integer.' });
  }
  if (limit === null) {
    errors.push({ parameter: 'limit', message: 'Limit must be a positive safe integer.' });
  } else if (limit > maxLimit) {
    errors.push({ parameter: 'limit', message: `Limit must be no greater than ${maxLimit}.` });
  }

  let offset = null;
  if (page !== null && limit !== null && limit <= maxLimit) {
    const calculatedOffset = (page - 1) * limit;
    if (Number.isSafeInteger(calculatedOffset)) {
      offset = calculatedOffset;
    } else {
      errors.push({ parameter: 'page', message: 'Pagination offset exceeds the safe integer range.' });
    }
  }

  return {
    valid: errors.length === 0,
    page,
    limit,
    offset,
    errors,
  };
}

module.exports = getPaginationParams;
