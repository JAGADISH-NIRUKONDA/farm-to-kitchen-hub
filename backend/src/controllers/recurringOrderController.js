const db = require('../config/db');

const VALID_FREQUENCIES = ['daily', 'weekly', 'biweekly', 'monthly'];
const VALID_STATUSES = ['active', 'paused', 'cancelled'];

async function listRecurringOrders(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const result = await db.query(
      `SELECT r.id, r.produce_id, r.quantity_kg, r.frequency, r.start_date,
              r.end_date, r.next_run_date, r.status, r.last_run_at, r.last_error, r.created_at,
              p.name_en AS produce_name, p.unit, p.price_per_kg, p.available_kg
       FROM recurring_orders r
       JOIN produce_listings p ON p.id = r.produce_id
       WHERE r.kitchen_id = $1
       ORDER BY r.created_at DESC`,
      [kitchenId]
    );
    return res.json({ schedules: result.rows });
  } catch (err) {
    return next(err);
  }
}

async function createRecurringOrder(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const produceId = Number(req.body.produce_id);
    const quantityKg = Number(req.body.quantity_kg);
    const { frequency, start_date, end_date } = req.body;

    if (!Number.isInteger(produceId) || produceId <= 0) {
      return res.status(400).json({ error: 'Valid produce_id is required.' });
    }
    if (!Number.isFinite(quantityKg) || quantityKg <= 0) {
      return res.status(400).json({ error: 'Quantity must be a positive number.' });
    }
    if (!VALID_FREQUENCIES.includes(frequency)) {
      return res.status(400).json({
        error: `Frequency must be one of: ${VALID_FREQUENCIES.join(', ')}.`,
      });
    }
    if (!start_date || Number.isNaN(new Date(start_date).getTime())) {
      return res.status(400).json({ error: 'Valid start_date is required.' });
    }
    if (end_date) {
      const s = new Date(start_date);
      const e = new Date(end_date);
      if (Number.isNaN(e.getTime()) || e < s) {
        return res.status(400).json({ error: 'end_date must be on or after start_date.' });
      }
    }

    const produceRes = await db.query(
      `SELECT id, available_kg, min_order_kg, status FROM produce_listings WHERE id = $1`,
      [produceId]
    );
    const produce = produceRes.rows[0];
    if (!produce || produce.status !== 'active') {
      return res.status(404).json({ error: 'Produce listing is not available.' });
    }
    if (quantityKg < Number(produce.min_order_kg || 1)) {
      return res.status(400).json({
        error: `Minimum order quantity is ${produce.min_order_kg || 1}.`,
      });
    }
    if (quantityKg > Number(produce.available_kg)) {
      return res.status(400).json({
        error: `Requested quantity exceeds available stock (${produce.available_kg}).`,
      });
    }

    const insertRes = await db.query(
      `INSERT INTO recurring_orders (
         kitchen_id, produce_id, quantity_kg, frequency, start_date, end_date, next_run_date, status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $5, 'active')
       RETURNING *`,
      [kitchenId, produceId, quantityKg, frequency, start_date, end_date || null]
    );

    return res.status(201).json({
      message: 'Recurring order schedule created.',
      schedule: insertRes.rows[0],
    });
  } catch (err) {
    return next(err);
  }
}

async function updateRecurringStatus(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const scheduleId = Number(req.params.id);
    const { status } = req.body;

    if (!Number.isInteger(scheduleId) || scheduleId <= 0) {
      return res.status(400).json({ error: 'Invalid schedule ID.' });
    }
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        error: `Status must be one of: ${VALID_STATUSES.join(', ')}.`,
      });
    }

    const updateRes = await db.query(
      `UPDATE recurring_orders
       SET status = $1
       WHERE id = $2 AND kitchen_id = $3
       RETURNING *`,
      [status, scheduleId, kitchenId]
    );

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ error: 'Recurring order schedule not found.' });
    }

    return res.json({
      message: `Recurring order ${status}.`,
      schedule: updateRes.rows[0],
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listRecurringOrders,
  createRecurringOrder,
  updateRecurringStatus,
};
