function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, req, res, _next) {
  console.error('[API Error]', err);

  if (err.code === '23505') {
    return res.status(409).json({ error: 'Duplicate record conflict.' });
  }
  if (err.code === '23503') {
    return res.status(400).json({ error: 'Referenced record does not exist.' });
  }
  if (err.code === '23514') {
    return res.status(400).json({ error: 'Data constraint validation failed.' });
  }

  const status = err.statusCode || 500;
  return res.status(status).json({
    error: err.message || 'Internal server error',
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
