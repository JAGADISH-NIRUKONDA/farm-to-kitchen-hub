const db = require('../config/db');
const { syncDriverAvailability } = require('../services/driverAvailability');

function positiveId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function userId(req) {
  return req.user?.user_id || req.user?.id;
}

function validateProof(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return 'A proof details object is required.';
  if (Object.keys(body).some((key) => !['recipient_name', 'confirmation_details', 'delivered_quantity_kg', 'notes'].includes(key))) {
    return 'Only recipient_name, confirmation_details, delivered_quantity_kg, and notes are accepted.';
  }
  if (typeof body.recipient_name !== 'string' || body.recipient_name.trim().length < 2 || body.recipient_name.trim().length > 120) {
    return 'Recipient name must be between 2 and 120 characters.';
  }
  if (typeof body.confirmation_details !== 'string' || body.confirmation_details.trim().length < 3 || body.confirmation_details.trim().length > 1000) {
    return 'Delivery confirmation details must be between 3 and 1000 characters.';
  }
  if (typeof body.delivered_quantity_kg !== 'number' || !Number.isFinite(body.delivered_quantity_kg) || body.delivered_quantity_kg <= 0) {
    return 'Delivered quantity must be a positive number of kilograms.';
  }
  if (body.notes !== undefined && (typeof body.notes !== 'string' || body.notes.trim().length > 500)) {
    return 'Delivery notes must be text no longer than 500 characters.';
  }
  return null;
}

async function submitProof(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Authentication required.' });
  if (req.user.role !== 'driver') return res.status(403).json({ error: 'Only the assigned driver may submit delivery proof.' });
  const deliveryId = positiveId(req.params.deliveryId);
  if (!deliveryId) return res.status(400).json({ error: 'A valid delivery ID is required.' });
  const validationError = validateProof(req.body);
  if (validationError) return res.status(400).json({ error: validationError });
  const driverId = positiveId(userId(req));
  if (!driverId) return res.status(401).json({ error: 'Authenticated driver identity is invalid.' });

  const client = await db.getClient();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `SELECT id, order_id, driver_id, assignment_status, delivery_status,
              actual_pickup_weight_kg, expected_weight_kg, dropoff_verified
       FROM deliveries WHERE id = $1 FOR UPDATE`,
      [deliveryId]
    );
    const delivery = result.rows[0];
    if (!delivery) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Delivery not found.' });
    }
    if (Number(delivery.driver_id) !== driverId) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: 'You can only submit proof for deliveries assigned to you.' });
    }
    if (delivery.assignment_status !== 'assigned' || delivery.delivery_status !== 'ARRIVED_AT_DESTINATION') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Delivery must be active and at its destination before proof can be submitted.', code: 'INVALID_DELIVERY_STATUS' });
    }
    if (delivery.dropoff_verified) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Proof has already been submitted for this delivery.', code: 'DUPLICATE_PROOF' });
    }

    const quantityLimit = Number(delivery.actual_pickup_weight_kg ?? delivery.expected_weight_kg);
    if (req.body.delivered_quantity_kg > quantityLimit) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: `Delivered quantity cannot exceed ${quantityLimit} kg.` });
    }

    const inserted = await client.query(
      `INSERT INTO delivery_proofs
         (delivery_id, driver_id, recipient_name, confirmation_details, delivered_quantity_kg, notes)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, delivery_id, driver_id, recipient_name, confirmation_details,
                 delivered_quantity_kg, notes, submitted_at`,
      [deliveryId, driverId, req.body.recipient_name.trim(), req.body.confirmation_details.trim(), req.body.delivered_quantity_kg, req.body.notes?.trim() || null]
    );
    const proof = inserted.rows[0];
    const statusNotes = req.body.notes?.trim() || `Received by ${req.body.recipient_name.trim()}`;

    await client.query(
      `UPDATE deliveries
       SET dropoff_verified = TRUE, dropoff_photo_ref = NULL, dropoff_verified_at = $1,
           driver_notes = COALESCE($2, driver_notes), delivery_status = 'DELIVERED',
           delivery_status_updated_at = $1, assignment_status = 'completed'
       WHERE id = $3`,
      [proof.submitted_at, req.body.notes?.trim() || null, deliveryId]
    );
    await client.query(
      `INSERT INTO delivery_status_history
         (delivery_id, previous_status, new_status, updated_by, notes)
       VALUES ($1, 'ARRIVED_AT_DESTINATION', 'DELIVERED', $2, $3)`,
      [deliveryId, driverId, statusNotes]
    );
    await client.query(`UPDATE orders SET status = 'Delivered', updated_at = $1 WHERE id = $2`, [proof.submitted_at, delivery.order_id]);
    await syncDriverAvailability(client, delivery.order_id, false);
    await client.query('COMMIT');
    return res.status(201).json({
      success: true,
      message: 'Proof saved and delivery completed.',
      data: { proof: { ...proof, submitted_by: driverId, driver_name: req.user.full_name || null } },
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Proof has already been submitted for this delivery.', code: 'DUPLICATE_PROOF' });
    }
    return next(err);
  } finally {
    client.release();
  }
}

async function getProof(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Authentication required.' });
  if (!['driver', 'kitchen', 'admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Only the assigned driver, owning kitchen, or an admin may view delivery proof.' });
  }
  const deliveryId = positiveId(req.params.deliveryId);
  if (!deliveryId) return res.status(400).json({ error: 'A valid delivery ID is required.' });

  try {
    const result = await db.query(
      `SELECT d.id AS delivery_id, d.driver_id, d.order_id, o.kitchen_id,
              p.id AS proof_id, p.recipient_name, p.confirmation_details,
              p.delivered_quantity_kg, p.notes, p.submitted_at, p.driver_id AS submitted_by,
              driver.full_name AS driver_name
       FROM deliveries d
       JOIN orders o ON o.id = d.order_id
       LEFT JOIN delivery_proofs p ON p.delivery_id = d.id
       LEFT JOIN users driver ON driver.user_id = p.driver_id
       WHERE d.id = $1`,
      [deliveryId]
    );
    const row = result.rows[0];
    if (!row) return res.status(404).json({ error: 'Delivery not found.' });
    const actorId = positiveId(userId(req));
    if (req.user.role === 'driver' && Number(row.driver_id) !== actorId) {
      return res.status(403).json({ error: 'You can only view proof for deliveries assigned to you.' });
    }
    if (req.user.role === 'kitchen' && Number(row.kitchen_id) !== actorId) {
      return res.status(403).json({ error: 'You can only view proof for deliveries on your own orders.' });
    }
    if (!row.proof_id) return res.json({ success: true, data: { proof: null } });
    return res.json({
      success: true,
      data: {
        proof: {
          proof_id: row.proof_id,
          delivery_id: row.delivery_id,
          recipient_name: row.recipient_name,
          confirmation_details: row.confirmation_details,
          delivered_quantity_kg: row.delivered_quantity_kg,
          notes: row.notes,
          submitted_at: row.submitted_at,
          submitted_by: row.submitted_by,
          driver_name: row.driver_name,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { submitProof, getProof };
