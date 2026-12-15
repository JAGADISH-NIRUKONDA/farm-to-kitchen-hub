const DECIMAL_QUANTITY_PATTERN = /^(?:\d+(?:\.\d+)?|\.\d+)$/;

function isValidPositiveQuantity(quantity) {
  if (typeof quantity === 'number') {
    return Number.isFinite(quantity) && quantity > 0;
  }
  if (typeof quantity !== 'string') {
    return false;
  }

  const value = quantity.trim();
  if (!DECIMAL_QUANTITY_PATTERN.test(value)) {
    return false;
  }

  const numericQuantity = Number(value);
  return Number.isFinite(numericQuantity) && numericQuantity > 0;
}

module.exports = { isValidPositiveQuantity };
