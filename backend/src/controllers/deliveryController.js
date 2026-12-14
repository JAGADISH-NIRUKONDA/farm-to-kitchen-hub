const db = require('../config/db');
const { hydrateOrders } = require('./orderController');
const { syncDriverAvailability } = require('../services/driverAvailability');

async function listDriverDeliveries(req, res, next) {
  try {
    const driverId = req.user.user_id || req.user.id;
    const orders = await hydrateOrders(
      req.user.role === 'admin' ? '' : 'WHERE (o.driver_id = $1 OR o.driver_id IS NULL)',
      req.user.role === 'admin' ? [] : [driverId]
    );
    return res.json({ deliveries: orders });
  } catch (err) {
    return next(err);
  }
}

async function verifyPickup(req, res, next) {
  const client = await db.getClient();
  try {
    const orderId = parseInt(req.params.orderId, 10);
    const { actualWeightKg, coldChainTempC, driverNotes } = req.body;

    if (!actualWeightKg || Number(actualWeightKg) <= 0) {
      return res.status(400).json({ error: 'Actual weighed kg at farm pickup is required.' });
    }

    await client.query('BEGIN');

    const delRes = await client.query(
      `UPDATE deliveries
       SET actual_pickup_weight_kg = $1,
           cold_chain_temp_c = COALESCE($2, cold_chain_temp_c),
           pickup_verified = TRUE,
           pickup_verified_at = NOW(),
           driver_notes = COALESCE($3, driver_notes)
       WHERE order_id = $4
       RETURNING id`,
      [Number(actualWeightKg), coldChainTempC ? Number(coldChainTempC) : null, driverNotes || null, orderId]
    );

    if (!delRes.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Delivery record not found for this order.' });
    }

    await client.query(
      `UPDATE orders
       SET status = CASE WHEN status IN ('Pending', 'Harvested', 'Quality Checked') THEN 'In Transit' ELSE status END,
           farmer_ready = TRUE,
           updated_at = NOW()
       WHERE id = $1`,
      [orderId]
    );

    await syncDriverAvailability(client, orderId, true);

    await client.query('COMMIT');
    const [updated] = await hydrateOrders('WHERE o.id = $1', [orderId]);
    return res.json({ message: 'Pickup weight & crate seal verified. Order is now In Transit.', order: updated });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return next(err);
  } finally {
    client.release();
  }
}

async function verifyDropoff(req, res, next) {
  const client = await db.getClient();
  try {
    const orderId = parseInt(req.params.orderId, 10);
    const { dropoffPhotoRef, driverNotes } = req.body;

    await client.query('BEGIN');

    const photoToken = dropoffPhotoRef || `PROOF-POD-${orderId}-${Date.now().toString().slice(-5)}`;
    const delRes = await client.query(
      `UPDATE deliveries
       SET dropoff_verified = TRUE,
           dropoff_photo_ref = $1,
           dropoff_verified_at = NOW(),
           driver_notes = COALESCE($2, driver_notes)
       WHERE order_id = $3
       RETURNING id`,
      [photoToken, driverNotes || null, orderId]
    );

    if (!delRes.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Delivery record not found for this order.' });
    }

    await client.query(
      `UPDATE orders SET status = 'Delivered', updated_at = NOW() WHERE id = $1`,
      [orderId]
    );

    await client.query(
      `UPDATE deliveries SET assignment_status = 'completed'
       WHERE order_id = $1 AND assignment_status = 'assigned'`,
      [orderId]
    );

    await syncDriverAvailability(client, orderId, false);

    await client.query('COMMIT');
    const [updated] = await hydrateOrders('WHERE o.id = $1', [orderId]);
    return res.json({ message: 'Kitchen drop-off verified and order marked Delivered.', order: updated });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return next(err);
  } finally {
    client.release();
  }
}

module.exports = {
  listDriverDeliveries,
  verifyPickup,
  verifyDropoff,
};
