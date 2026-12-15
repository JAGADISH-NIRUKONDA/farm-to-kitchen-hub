function deliveryPoint({ latitude, longitude }) {
  if (![latitude, longitude].every(Number.isFinite)) return null;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return [latitude, longitude];
}

module.exports = { deliveryPoint };
