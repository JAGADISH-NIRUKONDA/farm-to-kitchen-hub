const env = require('../config/env');
const sendApiError = require('./apiErrorResponse');

function notFoundHandler(req, res) {
  return sendApiError(res, 404, 'Route not found.', { code: 'ROUTE_NOT_FOUND' });
}

function errorHandler(err, req, res, _next) {
  console.error('[API Error]', err);

  if (err.code === '23505') {
    return sendApiError(res, 409, 'Duplicate record conflict.', { code: 'DUPLICATE_RECORD' });
  }
  if (err.code === '23503') {
    return sendApiError(res, 400, 'Referenced record does not exist.', { code: 'INVALID_REFERENCE' });
  }
  if (err.code === '23514') {
    return sendApiError(res, 400, 'Data constraint validation failed.', { code: 'VALIDATION_ERROR' });
  }

  const status = err.statusCode || 500;
  const isServerError = status >= 500;
  const message = isServerError && env.nodeEnv === 'production'
    ? 'Internal server error.'
    : err.message;
  return sendApiError(res, status, message, {
    code: err.code && typeof err.code === 'string' ? err.code : undefined,
    details: err.validationDetails,
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
