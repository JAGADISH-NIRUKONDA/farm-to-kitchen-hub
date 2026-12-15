const path = require('node:path');

const ALLOWED_EXTENSION_PATTERN = /^\.[A-Za-z0-9]+(?:\.[A-Za-z0-9]+)*$/;

// This checks only the filename suffix; callers must validate file content separately.
function validateFileExtension(filename, allowedExtensions) {
  if (typeof filename !== 'string') {
    return { valid: false, extension: null, error: 'Filename must be a string.' };
  }
  if (typeof allowedExtensions === 'undefined' || !Array.isArray(allowedExtensions) || allowedExtensions.length === 0) {
    throw new TypeError('allowedExtensions must be a non-empty array.');
  }
  if (!allowedExtensions.every(
    (extension) => typeof extension === 'string' && ALLOWED_EXTENSION_PATTERN.test(extension)
  )) {
    throw new TypeError('allowedExtensions must contain extensions such as .jpg or .pdf.');
  }

  const cleanFilename = filename.trim();
  if (!cleanFilename) {
    return { valid: false, extension: null, error: 'Filename cannot be empty.' };
  }

  const extension = path.extname(cleanFilename);
  if (!extension) {
    return { valid: false, extension: null, error: 'Filename must have an extension.' };
  }
  if (!allowedExtensions.some((allowed) => allowed.toLowerCase() === extension.toLowerCase())) {
    return {
      valid: false,
      extension,
      error: `File extension must be one of: ${allowedExtensions.join(', ')}.`,
    };
  }

  return { valid: true, extension, error: null };
}

module.exports = validateFileExtension;
