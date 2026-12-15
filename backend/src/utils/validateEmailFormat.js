const LOCAL_PART_PATTERN = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/;
const DOMAIN_LABEL_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/;

function isValidEmail(email) {
  const separator = email.indexOf('@');
  if (separator < 1 || separator !== email.lastIndexOf('@')) return false;

  const localPart = email.slice(0, separator);
  const domain = email.slice(separator + 1);
  const labels = domain.split('.');
  return (
    localPart.length <= 64 &&
    LOCAL_PART_PATTERN.test(localPart) &&
    !localPart.startsWith('.') &&
    !localPart.endsWith('.') &&
    !localPart.includes('..') &&
    labels.length >= 2 &&
    labels.every((label) => label.length <= 63 && DOMAIN_LABEL_PATTERN.test(label))
  );
}

function validateEmailFormat(value) {
  if (typeof value !== 'string') {
    return { valid: false, email: null, error: 'Email address must be a string.' };
  }

  const email = value.trim();
  if (!email) {
    return { valid: false, email: null, error: 'Email address cannot be empty.' };
  }
  if (!isValidEmail(email)) {
    return { valid: false, email: null, error: 'Enter a valid email address.' };
  }

  return { valid: true, email, error: null };
}

module.exports = validateEmailFormat;
