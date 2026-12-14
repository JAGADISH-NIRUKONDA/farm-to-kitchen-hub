const DELIVERY_STEPS = ['PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_DESTINATION', 'DELIVERED'];

function nextDeliveryStatus(status) {
  const index = DELIVERY_STEPS.indexOf(status);
  return index >= 0 ? DELIVERY_STEPS[index + 1] || null : null;
}

function latestDeliveryEvent(history, status) {
  return [...history].reverse().find((event) => event.new_status === status) || null;
}

module.exports = { DELIVERY_STEPS, nextDeliveryStatus, latestDeliveryEvent };
