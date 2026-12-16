function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function summarizeDriverDeliveries(deliveries, today = getLocalDateKey()) {
  const todayDeliveries = deliveries.filter((order) => String(order.delivery_date).slice(0, 10) === today);
  return {
    today: todayDeliveries.length,
    completed: deliveries.filter((order) => order.status === 'Delivered').length,
    pending: deliveries.filter((order) => order.status !== 'Delivered').length,
  };
}

exports.getLocalDateKey = getLocalDateKey;
exports.summarizeDriverDeliveries = summarizeDriverDeliveries;
