const DELIVERY_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isValidDeliveryDate(date) {
  if (typeof date !== 'string' || !DELIVERY_DATE_PATTERN.test(date)) return false;

  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  return !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === date;
}

module.exports = isValidDeliveryDate;
