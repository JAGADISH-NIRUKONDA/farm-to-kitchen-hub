function getApiTimestamp(date = new Date()) {
  const timestamp = date instanceof Date ? date : new Date(date);

  if (Number.isNaN(timestamp.getTime())) {
    throw new RangeError('Invalid date provided for API timestamp.');
  }

  return timestamp.toISOString();
}

module.exports = getApiTimestamp;
