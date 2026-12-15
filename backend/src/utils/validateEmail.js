const LOCAL_PART_PATTERN = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/;
const DOMAIN_LABEL_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/;

function isValidEmail(email) {
  if (typeof email !== 'string') return false;

  const value = email.trim();
  const separator = value.indexOf('@');
  if (!value || separator < 1 || separator !== value.lastIndexOf('@')) return false;

  const localPart = value.slice(0, separator);
  const labels = value.slice(separator + 1).split('.');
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

module.exports = { isValidEmail };
