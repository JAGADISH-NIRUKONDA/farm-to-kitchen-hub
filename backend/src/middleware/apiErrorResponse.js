const DEFAULT_STATUS_CODE = 500;
const DEFAULT_MESSAGE = 'Internal server error.';

function sendApiError(res, statusCode = DEFAULT_STATUS_CODE, message = DEFAULT_MESSAGE, options = {}) {
  const payload = {
    error: {
      message: message || DEFAULT_MESSAGE,
    },
  };

  if (options.code) {
    payload.error.code = options.code;
  }
  if (options.details !== undefined) {
    payload.error.details = options.details;
  }

  return res.status(statusCode || DEFAULT_STATUS_CODE).json(payload);
}

module.exports = sendApiError;
