const USERNAME_PATTERN = /^[A-Za-z][A-Za-z0-9_]{2,19}$/;

function validateUsername(value) {
  if (typeof value !== 'string') {
    return { valid: false, value: null, error: 'Username must be a string.' };
  }

  if (!value) {
    return { valid: false, value: null, error: 'Username cannot be empty.' };
  }
  if (!USERNAME_PATTERN.test(value)) {
    return {
      valid: false,
      value: null,
      error: 'Username must be 3–20 characters, start with an English letter, and contain only letters, numbers, or underscores.',
    };
  }

  return { valid: true, value, error: null };
}

module.exports = validateUsername;
