const DECIMAL_NUMBER_PATTERN = /^(?:\d+(?:\.\d+)?|\.\d+)$/;

function validatePositiveAmount(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0
      ? { valid: true, value, error: null }
      : { valid: false, value: null, error: 'Amount must be a finite number greater than zero.' };
  }

  if (typeof value !== 'string') {
    return { valid: false, value: null, error: 'Amount must be a number or decimal numeric string.' };
  }

  const numericString = value.trim();
  if (!DECIMAL_NUMBER_PATTERN.test(numericString)) {
    return { valid: false, value: null, error: 'Amount must be a valid decimal number greater than zero.' };
  }

  const amount = Number(numericString);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { valid: false, value: null, error: 'Amount must be a finite number greater than zero.' };
  }

  return { valid: true, value: amount, error: null };
}

module.exports = validatePositiveAmount;
