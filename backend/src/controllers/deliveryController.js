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
  if (!req.user) return res.status(401).json({ error: 'Authentication required.' });
  if (req.user.role !== 'driver') return res.status(403).json({ error: 'Only the assigned driver may update pickup progress.' });
  const client = await db.getClient();
  try {
    const deliveryId = Number(req.params.orderId);
    const { actualWeightKg, coldChainTempC, driverNotes } = req.body || {};

    if (!Number.isSafeInteger(deliveryId) || deliveryId <= 0 || !Number.isFinite(Number(actualWeightKg)) || Number(actualWeightKg) <= 0) {
      return res.status(400).json({ error: 'Actual weighed kg at farm pickup is required.' });
    }
    if (coldChainTempC !== undefined && coldChainTempC !== null && !Number.isFinite(Number(coldChainTempC))) {
      return res.status(400).json({ error: 'Cold-chain temperature must be a valid number.' });
    }

    await client.query('BEGIN');

    const locked = await client.query(
      `SELECT id, order_id, driver_id, assignment_status, pickup_status, pickup_verified,
              delivery_status
       FROM deliveries WHERE id = $1 FOR UPDATE`,
      [deliveryId]
    );
    let delivery = locked.rows[0];
    // Accept the former order-ID path for older clients when no delivery ID matches.
    if (!delivery) {
      const legacy = await client.query(
        `SELECT id, order_id, driver_id, assignment_status, pickup_status, pickup_verified,
                delivery_status
         FROM deliveries WHERE order_id = $1 FOR UPDATE`,
        [deliveryId]
      );
      delivery = legacy.rows[0];
    }
    if (!delivery) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Delivery record not found for this order.' });
    }
    const orderId = delivery.order_id;
    if (req.user.role === 'driver' && delivery.driver_id !== (req.user.user_id || req.user.id)) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'You can only confirm pickup for your assigned deliveries.' });
    }
    if (delivery.assignment_status !== 'assigned') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'This delivery does not have an active driver assignment.' });
    }
    if (delivery.pickup_verified) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Pickup has already been verified.', code: 'DUPLICATE_PICKUP' });
    }
    if (!['PICKUP_IN_PROGRESS', 'PICKED_UP'].includes(delivery.pickup_status)) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Advance pickup status to PICKUP_IN_PROGRESS before confirming the weigh-in.' });
    }

    await client.query(
      `UPDATE deliveries
       SET actual_pickup_weight_kg = $1,
           cold_chain_temp_c = COALESCE($2, cold_chain_temp_c),
           pickup_verified = TRUE,
           pickup_verified_at = NOW(),
           driver_notes = COALESCE($3, driver_notes),
           pickup_status = 'PICKED_UP',
           pickup_status_updated_at = CASE WHEN pickup_status = 'PICKUP_IN_PROGRESS' THEN NOW() ELSE pickup_status_updated_at END,
           delivery_status = COALESCE(delivery_status, 'PICKED_UP'),
           delivery_status_updated_at = COALESCE(delivery_status_updated_at, NOW())
       WHERE id = $4
       RETURNING id`,
      [Number(actualWeightKg), coldChainTempC !== undefined && coldChainTempC !== null ? Number(coldChainTempC) : null, driverNotes || null, delivery.id]
    );

    if (delivery.pickup_status === 'PICKUP_IN_PROGRESS') {
      await client.query(
        `INSERT INTO delivery_pickup_status_history (delivery_id, driver_id, changed_by, status, notes)
         VALUES ($1, $2, $3, 'PICKED_UP', $4)`,
        [delivery.id, delivery.driver_id, req.user.user_id || req.user.id, driverNotes || null]
      );
    }
    if (!delivery.delivery_status) {
      await client.query(
        `INSERT INTO delivery_status_history (delivery_id, previous_status, new_status, updated_by)
         VALUES ($1, NULL, 'PICKED_UP', $2)`,
        [delivery.id, req.user.user_id || req.user.id]
      );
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
  if (!req.user) return res.status(401).json({ error: 'Authentication required.' });
  return res.status(410).json({
    error: 'This legacy drop-off endpoint no longer completes deliveries. Submit proof using POST /api/deliveries/:deliveryId/proof-of-delivery.',
    code: 'PROOF_OF_DELIVERY_REQUIRED',
  });
}

async function getLocations(req, res, next) {
  const id = Number(req.params.deliveryId);
  if (!Number.isSafeInteger(id) || id <= 0 || id > 2147483647) {
    return res.status(400).json({ error: 'Invalid delivery ID.' });
  }
  try {
    const { rows } = await db.query(
      `SELECT u.address, u.village_or_area, u.village_te, u.latitude, u.longitude,
              u.user_id = o.kitchen_id AS destination
       FROM deliveries d
       JOIN orders o ON o.id = d.order_id
       JOIN users u ON u.user_id = o.kitchen_id OR u.user_id IN (
         SELECT farmer_id FROM order_items WHERE order_id = o.id
       )
       WHERE d.id = $1 AND d.driver_id = $2 AND d.assignment_status IN ('assigned', 'completed')
       ORDER BY destination, u.user_id`,
      [id, req.user.user_id || req.user.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Delivery not found.' });
    res.set('Cache-Control', 'private, no-store');
    return res.json({ locations: rows });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getLocations,
  listDriverDeliveries,
  verifyPickup,
  verifyDropoff,
};
