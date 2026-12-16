async function getActiveDeliveryCount(queryable, driverId) {
  const result = await queryable.query(
    `SELECT COUNT(DISTINCT o.id)::integer AS active_deliveries
     FROM orders o
     LEFT JOIN deliveries d ON d.order_id = o.id
     WHERE (o.driver_id = $1 OR d.driver_id = $1)
       AND o.status <> 'Delivered'
       AND NOT COALESCE(d.dropoff_verified, FALSE)`,
    [driverId]
  );
  return Number(result.rows[0]?.active_deliveries || 0);
}

async function syncDriverAvailability(queryable, orderId, isOnDelivery) {
  const assigned = await queryable.query(
    `SELECT COALESCE(o.driver_id, d.driver_id) AS driver_id
     FROM orders o LEFT JOIN deliveries d ON d.order_id = o.id
     WHERE o.id = $1`,
    [orderId]
  );
  const driverId = assigned.rows[0]?.driver_id;
  if (!driverId) return;

  const activeDeliveries = isOnDelivery ? 1 : await getActiveDeliveryCount(queryable, driverId);
  const availabilityStatus = activeDeliveries > 0 ? 'on_delivery' : 'available';
  await queryable.query(
    `INSERT INTO driver_profiles (driver_id, role, availability_status, availability_updated_at, updated_at)
     VALUES ($1, 'driver', $2, NOW(), NOW())
     ON CONFLICT (driver_id) DO UPDATE SET
       availability_status = EXCLUDED.availability_status,
       availability_updated_at = NOW(),
       updated_at = NOW()`,
    [driverId, availabilityStatus]
  );
}

module.exports = { getActiveDeliveryCount, syncDriverAvailability };
