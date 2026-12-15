const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

function isValidGSTIN(gstin) {
  if (typeof gstin !== 'string') return false;
  return GSTIN_PATTERN.test(gstin.trim().toUpperCase());
}

module.exports = { isValidGSTIN };
