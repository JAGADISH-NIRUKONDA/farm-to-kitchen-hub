const MIME_TYPE_PATTERN = /^[A-Za-z0-9!#$&^_.+-]+\/[A-Za-z0-9!#$&^_.+-]+$/;

function validateMimeType(value, allowedMimeTypes) {
  if (typeof value !== 'string') {
    return { valid: false, value: null, error: 'MIME type must be a string.' };
  }
  if (!Array.isArray(allowedMimeTypes) || allowedMimeTypes.length === 0) {
    throw new TypeError('allowedMimeTypes must be a non-empty array.');
  }
  if (!allowedMimeTypes.every((mimeType) => typeof mimeType === 'string' && MIME_TYPE_PATTERN.test(mimeType.trim()))) {
    throw new TypeError('allowedMimeTypes must contain valid type/subtype MIME strings.');
  }

  const mimeType = value.trim();
  if (!mimeType) {
    return { valid: false, value: null, error: 'MIME type cannot be empty.' };
  }
  if (!MIME_TYPE_PATTERN.test(mimeType)) {
    return { valid: false, value: null, error: 'MIME type must use the type/subtype format.' };
  }

  const matchedMimeType = allowedMimeTypes.find(
    (allowed) => allowed.trim().toLowerCase() === mimeType.toLowerCase()
  );
  if (!matchedMimeType) {
    return {
      valid: false,
      value: null,
      error: `MIME type must be one of: ${allowedMimeTypes.join(', ')}.`,
    };
  }

  return { valid: true, value: matchedMimeType.trim(), error: null };
}

module.exports = validateMimeType;
