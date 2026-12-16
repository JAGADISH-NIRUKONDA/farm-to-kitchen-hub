const PICKUP_STEPS = ['ASSIGNED', 'ARRIVED_AT_FARM', 'PICKUP_IN_PROGRESS', 'PICKED_UP'];

function nextPickupStatus(status) {
  const index = PICKUP_STEPS.indexOf(status);
  return index >= 0 ? PICKUP_STEPS[index + 1] || null : null;
}

function latestPickupEvent(history, status) {
  return [...history].reverse().find((event) => event.status === status) || null;
}

module.exports = { PICKUP_STEPS, nextPickupStatus, latestPickupEvent };
