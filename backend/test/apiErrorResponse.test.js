const test = require('node:test');
const assert = require('node:assert/strict');
const sendApiError = require('../src/middleware/apiErrorResponse');

function createResponse() {
  return {
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('sends a standard error response with status and message', () => {
  const res = createResponse();
  const result = sendApiError(res, 422, 'Invalid request.');

  assert.equal(result, res);
  assert.equal(res.statusCode, 422);
  assert.deepEqual(res.body, { error: { message: 'Invalid request.' } });
});

test('includes optional error code and validation details', () => {
  const res = createResponse();
  sendApiError(res, 400, 'Validation failed.', {
    code: 'VALIDATION_ERROR',
    details: [{ field: 'email', message: 'Email is invalid.' }],
  });

  assert.deepEqual(res.body, {
    error: {
      message: 'Validation failed.',
      code: 'VALIDATION_ERROR',
      details: [{ field: 'email', message: 'Email is invalid.' }],
    },
  });
});

test('uses default status and message when arguments are omitted', () => {
  const res = createResponse();
  sendApiError(res);

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { error: { message: 'Internal server error.' } });
});
