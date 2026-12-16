const db = require('../config/db');

const NEXT_STATUS = {
  ASSIGNED: 'ARRIVED_AT_FARM',
  ARRIVED_AT_FARM: 'PICKUP_IN_PROGRESS',
  PICKUP_IN_PROGRESS: 'PICKED_UP',
};
const VALID_STATUSES = new Set(['ASSIGNED', ...Object.values(NEXT_STATUS)]);

function positiveId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function identity(req) {
  return req.user?.user_id || req.user?.id;
}

async function getPickupStatus(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Authentication required.' });
  const deliveryId = positiveId(req.params.deliveryId);
  if (!deliveryId) return res.status(400).json({ error: 'A valid delivery ID is required.' });

  try {
    const deliveryResult = await db.query(
      `SELECT d.id AS delivery_id, d.order_id, d.driver_id, d.assignment_status,
              COALESCE(d.pickup_status, 'ASSIGNED') AS status, d.pickup_status_updated_at,
              o.order_code
       FROM deliveries d JOIN orders o ON o.id = d.order_id
       WHERE d.id = $1`,
      [deliveryId]
    );
    const delivery = deliveryResult.rows[0];
    if (!delivery) return res.status(404).json({ error: 'Delivery not found.' });
    if (req.user.role === 'driver' && delivery.driver_id !== identity(req)) {
      return res.status(403).json({ error: 'You can only view pickup status for your assigned deliveries.' });
    }
    if (!['driver', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Only assigned drivers and admins may view pickup status.' });
    }
    if (!delivery.driver_id) return res.status(409).json({ error: 'Pickup status is unavailable until a driver is assigned.' });

    const historyResult = await db.query(
      `SELECT h.status, h.driver_id, h.changed_by, h.notes, h.created_at
       FROM delivery_pickup_status_history h
       WHERE h.delivery_id = $1
       ORDER BY h.created_at ASC, h.id ASC`,
      [deliveryId]
    );
    return res.json({ success: true, data: { pickup: delivery, history: historyResult.rows } });
  } catch (err) {
    return next(err);
  }
}

async function updatePickupStatus(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Authentication required.' });
  if (req.user.role !== 'driver') return res.status(403).json({ error: 'Only the assigned driver may update pickup status.' });

  const deliveryId = positiveId(req.params.deliveryId);
  const status = req.body?.status;
  const notes = req.body?.notes;
  if (!deliveryId || !VALID_STATUSES.has(status) || Object.keys(req.body || {}).some((key) => !['status', 'notes'].includes(key))) {
    return res.status(400).json({ error: 'Provide a valid delivery ID, next pickup status, and optional notes only.' });
  }
  if (notes !== undefined && (typeof notes !== 'string' || notes.trim().length > 500)) {
    return res.status(400).json({ error: 'Pickup notes must be text no longer than 500 characters.' });
  }

  const driverId = identity(req);
  if (!positiveId(driverId)) return res.status(401).json({ error: 'Authenticated driver identity is invalid.' });
  const client = await db.getClient();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `SELECT id, driver_id, assignment_status, pickup_status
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
      return res.status(403).json({ error: 'You can only update pickup status for your assigned deliveries.' });
    }
    if (delivery.assignment_status !== 'assigned') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Pickup status cannot be changed for an inactive assignment.' });
    }

    const currentStatus = delivery.pickup_status || 'ASSIGNED';
    if (status === currentStatus) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Pickup status is already set to this value.', code: 'DUPLICATE_STATUS' });
    }
    if (NEXT_STATUS[currentStatus] !== status) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: `Invalid pickup transition from ${currentStatus} to ${status}.`, code: 'INVALID_TRANSITION' });
    }

    const updated = await client.query(
      `UPDATE deliveries SET pickup_status = $1, pickup_status_updated_at = NOW()
       WHERE id = $2 AND driver_id = $3
       RETURNING id AS delivery_id, driver_id, pickup_status AS status, pickup_status_updated_at`,
      [status, deliveryId, driverId]
    );
    const history = await client.query(
      `INSERT INTO delivery_pickup_status_history (delivery_id, driver_id, changed_by, status, notes)
       VALUES ($1, $2, $2, $3, $4)
       RETURNING status, driver_id, changed_by, notes, created_at`,
      [deliveryId, driverId, status, notes?.trim() || null]
    );
    await client.query('COMMIT');
    return res.json({ success: true, message: 'Pickup status updated.', data: { pickup: updated.rows[0], event: history.rows[0] } });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return next(err);
  } finally {
    client.release();
  }
}

module.exports = { getPickupStatus, updatePickupStatus };
