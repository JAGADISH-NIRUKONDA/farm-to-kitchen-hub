const db = require('../config/db');
const { syncDriverAvailability } = require('../services/driverAvailability');

const NEXT_STATUS = {
  PICKED_UP: 'IN_TRANSIT',
  IN_TRANSIT: 'ARRIVED_AT_DESTINATION',
  ARRIVED_AT_DESTINATION: 'DELIVERED',
};
const VALID_STATUSES = new Set(['PICKED_UP', ...Object.values(NEXT_STATUS)]);

function positiveId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function currentUserId(req) {
  return req.user?.user_id || req.user?.id;
}

async function getDeliveryStatus(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Authentication required.' });
  if (!['driver', 'admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Only assigned drivers and admins may view delivery status.' });
  }
  const deliveryId = positiveId(req.params.deliveryId);
  if (!deliveryId) return res.status(400).json({ error: 'A valid delivery ID is required.' });

  try {
    const result = await db.query(
      `SELECT d.id AS delivery_id, d.order_id, d.driver_id, d.assignment_status,
              d.delivery_status AS status, d.delivery_status_updated_at, o.order_code
       FROM deliveries d JOIN orders o ON o.id = d.order_id
       WHERE d.id = $1`,
      [deliveryId]
    );
    const delivery = result.rows[0];
    if (!delivery) return res.status(404).json({ error: 'Delivery not found.' });
    if (req.user.role === 'driver' && delivery.driver_id !== currentUserId(req)) {
      return res.status(403).json({ error: 'You can only view status for deliveries assigned to you.' });
    }

    const history = await db.query(
      `SELECT previous_status, new_status, updated_by, notes, created_at
       FROM delivery_status_history WHERE delivery_id = $1
       ORDER BY created_at ASC, id ASC`,
      [deliveryId]
    );
    return res.json({ success: true, data: { delivery, history: history.rows } });
  } catch (err) {
    return next(err);
  }
}

async function updateDeliveryStatus(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Authentication required.' });
  if (req.user.role !== 'driver') return res.status(403).json({ error: 'Only the assigned driver may update delivery status.' });

  const deliveryId = positiveId(req.params.deliveryId);
  const status = req.body?.status;
  const notes = req.body?.notes;
  if (!deliveryId || !VALID_STATUSES.has(status) || Object.keys(req.body || {}).some((key) => !['status', 'notes'].includes(key))) {
    return res.status(400).json({ error: 'Provide a valid delivery ID, next status, and optional notes only.' });
  }
  if (notes !== undefined && (typeof notes !== 'string' || notes.trim().length > 500)) {
    return res.status(400).json({ error: 'Delivery notes must be text no longer than 500 characters.' });
  }

  const driverId = currentUserId(req);
  if (!positiveId(driverId)) return res.status(401).json({ error: 'Authenticated driver identity is invalid.' });
  const client = await db.getClient();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `SELECT id, order_id, driver_id, assignment_status, pickup_status,
              pickup_verified, delivery_status
       FROM deliveries WHERE id = $1 FOR UPDATE`,
      [deliveryId]
    );
    const delivery = result.rows[0];
    if (!delivery) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Delivery not found.' });
    }
    if (delivery.driver_id !== driverId) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'You can only update deliveries assigned to you.' });
    }
    if (delivery.assignment_status !== 'assigned') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'This delivery is completed or inactive.', code: 'DELIVERY_COMPLETED' });
    }

    const previousStatus = delivery.delivery_status;
    if (!previousStatus) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Pickup must be completed before delivery progress begins.', code: 'PICKUP_REQUIRED' });
    }
    if (status === previousStatus) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Delivery status is already set to this value.', code: 'DUPLICATE_STATUS' });
    }
    if (NEXT_STATUS[previousStatus] !== status) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: `Invalid delivery transition from ${previousStatus} to ${status}.`, code: 'INVALID_TRANSITION' });
    }
    if (status === 'IN_TRANSIT' && (delivery.pickup_status !== 'PICKED_UP' || !delivery.pickup_verified)) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Pickup must be fully verified before delivery can enter transit.', code: 'PICKUP_REQUIRED' });
    }
    if (status === 'DELIVERED') {
      const proof = await client.query(
        'SELECT 1 FROM delivery_proofs WHERE delivery_id = $1',
        [deliveryId]
      );
      if (!proof.rows.length) {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: 'A saved proof of delivery is required before completion.', code: 'PROOF_REQUIRED' });
      }
    }

    const updated = await client.query(
      `UPDATE deliveries
       SET delivery_status = $1, delivery_status_updated_at = NOW(),
           assignment_status = CASE WHEN $1 = 'DELIVERED' THEN 'completed' ELSE assignment_status END
       WHERE id = $2 AND driver_id = $3 AND assignment_status = 'assigned'
         AND delivery_status IS NOT DISTINCT FROM $4
       RETURNING id AS delivery_id, order_id, driver_id, assignment_status,
                 delivery_status AS status, delivery_status_updated_at`,
      [status, deliveryId, driverId, previousStatus]
    );
    if (!updated.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Delivery status changed concurrently. Refresh and retry.', code: 'STATUS_CHANGED_CONCURRENTLY' });
    }
    const event = await client.query(
      `INSERT INTO delivery_status_history
         (delivery_id, previous_status, new_status, updated_by, notes)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING previous_status, new_status, updated_by, notes, created_at`,
      [deliveryId, previousStatus, status, driverId, notes?.trim() || null]
    );

    if (status === 'IN_TRANSIT') {
      await client.query(
        `UPDATE orders SET status = 'In Transit', updated_at = NOW()
         WHERE id = $1 AND status IN ('Pending', 'Harvested', 'Quality Checked')`,
        [delivery.order_id]
      );
    }
    if (status === 'DELIVERED') {
      await client.query(
        `UPDATE orders SET status = 'Delivered', updated_at = NOW() WHERE id = $1`,
        [delivery.order_id]
      );
      await syncDriverAvailability(client, delivery.order_id, false);
    }

    await client.query('COMMIT');
    return res.json({ success: true, message: 'Delivery status updated.', data: { delivery: updated.rows[0], event: event.rows[0] } });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return next(err);
  } finally {
    client.release();
  }
}

module.exports = { getDeliveryStatus, updateDeliveryStatus };
