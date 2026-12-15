function validateUrlFormat(value) {
  if (typeof value !== 'string') {
    return { valid: false, value: null, error: 'URL must be a string.' };
  }

  const input = value.trim();
  if (!input) {
    return { valid: false, value: null, error: 'URL cannot be empty.' };
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(input);
  } catch (_error) {
    return { valid: false, value: null, error: 'Enter a valid URL.' };
  }

  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    return { valid: false, value: null, error: 'URL must use the HTTP or HTTPS protocol.' };
  }

  return { valid: true, value: parsedUrl.href, error: null };
}

module.exports = validateUrlFormat;
