const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function validateDateFormat(value) {
  if (typeof value !== 'string') {
    return { valid: false, value: null, error: 'Date must be a string in YYYY-MM-DD format.' };
  }
  if (!value) {
    return { valid: false, value: null, error: 'Date cannot be empty.' };
  }

  const match = value.match(DATE_PATTERN);
  if (!match) {
    return { valid: false, value: null, error: 'Date must use the YYYY-MM-DD format.' };
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    return { valid: false, value: null, error: 'Date must be a valid calendar date.' };
  }

  return { valid: true, value, error: null };
}

module.exports = validateDateFormat;
