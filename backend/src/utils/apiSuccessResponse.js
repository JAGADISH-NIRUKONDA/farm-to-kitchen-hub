const DEFAULT_STATUS_CODE = 200;
const DEFAULT_MESSAGE = 'Request successful.';

function sendApiSuccess(res, { statusCode = DEFAULT_STATUS_CODE, message = DEFAULT_MESSAGE, data = null } = {}) {
  return res.status(statusCode).json({
    success: true,
    message: message || DEFAULT_MESSAGE,
    data,
  });
}

module.exports = sendApiSuccess;
