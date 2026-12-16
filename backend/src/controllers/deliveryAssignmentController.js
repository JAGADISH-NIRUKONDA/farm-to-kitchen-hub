const db = require('../config/db');
const { hydrateOrders } = require('./orderController');

const ELIGIBLE_ORDER_STATES = ['Harvested', 'Quality Checked'];

function positiveId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function rejectWrongRole(req, res, role) {
  if (!req.user) {
    res.status(401).json({ success: false, error: { code: 'AUTH_REQUIRED', message: 'Authentication required.' } });
    return true;
  }
  if (req.user.role !== role) {
    res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: `Only ${role}s may access this endpoint.` } });
    return true;
  }
  return false;
}

async function listAvailable(req, res, next) {
  if (rejectWrongRole(req, res, 'admin')) return;
  try {
    const [orders, drivers] = await Promise.all([
      db.query(
        `SELECT o.id AS order_id, o.order_code, o.kitchen_id, k.business_name AS kitchen_name,
                k.village_or_area AS kitchen_area, o.delivery_date, o.delivery_slot,
                o.status, o.total_weight_kg
         FROM orders o
         JOIN users k ON k.user_id = o.kitchen_id
         JOIN deliveries d ON d.order_id = o.id
         WHERE o.status = ANY($1::varchar[]) AND o.farmer_ready = TRUE
           AND o.driver_id IS NULL AND d.driver_id IS NULL
           AND d.assignment_status = 'unassigned'
         ORDER BY o.delivery_date, o.id`,
        [ELIGIBLE_ORDER_STATES]
      ),
      db.query(
        `SELECT u.user_id AS driver_id, u.full_name, u.phone, u.village_or_area,
                dp.vehicle_type, dp.vehicle_registration
         FROM users u
         JOIN driver_profiles dp ON dp.driver_id = u.user_id
         WHERE u.role = 'driver' AND dp.verification_status = 'verified'
           AND dp.availability_status = 'available'
         ORDER BY u.full_name, u.user_id`
      ),
    ]);
    return res.json({
      success: true,
      data: { deliveries: orders.rows, eligible_drivers: drivers.rows },
    });
  } catch (err) {
    return next(err);
  }
}

async function assignDelivery(req, res, next) {
  if (rejectWrongRole(req, res, 'admin')) return;
  const orderId = positiveId(req.body?.order_id);
  const driverId = positiveId(req.body?.driver_id);
  if (!orderId || !driverId || Object.keys(req.body || {}).some((key) => !['order_id', 'driver_id'].includes(key))) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Provide only positive integer order_id and driver_id values.' },
    });
  }

  const client = await db.getClient();
  try {
    await client.query('BEGIN');

    const orderResult = await client.query(
      `SELECT id, status, farmer_ready, driver_id FROM orders WHERE id = $1 FOR UPDATE`,
      [orderId]
    );
    if (!orderResult.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: { code: 'ORDER_NOT_FOUND', message: 'Order not found.' } });
    }
    const order = orderResult.rows[0];
    if (!ELIGIBLE_ORDER_STATES.includes(order.status) || !order.farmer_ready) {
      await client.query('ROLLBACK');
      return res.status(409).json({ success: false, error: { code: 'ORDER_NOT_ELIGIBLE', message: 'Order must be farmer-ready and Harvested or Quality Checked.' } });
    }

    const deliveryResult = await client.query(
      `SELECT id, driver_id, assignment_status FROM deliveries WHERE order_id = $1 FOR UPDATE`,
      [orderId]
    );
    if (!deliveryResult.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(409).json({ success: false, error: { code: 'DELIVERY_NOT_FOUND', message: 'Order has no delivery record to assign.' } });
    }
    const delivery = deliveryResult.rows[0];
    if (order.driver_id || delivery.driver_id || delivery.assignment_status !== 'unassigned') {
      await client.query('ROLLBACK');
      return res.status(409).json({ success: false, error: { code: 'ALREADY_ASSIGNED', message: 'Order already has an active or completed assignment.' } });
    }

    const driverResult = await client.query(
      `SELECT u.user_id, dp.verification_status, dp.availability_status
       FROM users u JOIN driver_profiles dp ON dp.driver_id = u.user_id
       WHERE u.user_id = $1 AND u.role = 'driver'
       FOR UPDATE OF u, dp`,
      [driverId]
    );
    if (!driverResult.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: { code: 'DRIVER_NOT_FOUND', message: 'Driver account or profile not found.' } });
    }
    const driver = driverResult.rows[0];
    if (driver.verification_status !== 'verified') {
      await client.query('ROLLBACK');
      return res.status(409).json({ success: false, error: { code: 'DRIVER_NOT_VERIFIED', message: 'Only verified drivers can be assigned.' } });
    }
    if (driver.availability_status !== 'available') {
      await client.query('ROLLBACK');
      return res.status(409).json({ success: false, error: { code: 'DRIVER_UNAVAILABLE', message: 'Driver must be AVAILABLE to receive an assignment.' } });
    }

    const activeResult = await client.query(
      `SELECT 1 FROM deliveries d JOIN orders o ON o.id = d.order_id
       WHERE d.driver_id = $1 AND d.assignment_status = 'assigned'
         AND o.status <> 'Delivered' AND NOT COALESCE(d.dropoff_verified, FALSE)
       LIMIT 1`,
      [driverId]
    );
    if (activeResult.rows.length) {
      await client.query('ROLLBACK');
      return res.status(409).json({ success: false, error: { code: 'DRIVER_HAS_ACTIVE_DELIVERY', message: 'Driver already has an active delivery.' } });
    }

    await client.query(
      `UPDATE orders SET driver_id = $1, updated_at = NOW() WHERE id = $2`,
      [driverId, orderId]
    );
    const assigned = await client.query(
      `UPDATE deliveries
       SET driver_id = $1, assignment_status = 'assigned', assigned_at = NOW(), assigned_by = $2,
           pickup_status = 'ASSIGNED', pickup_status_updated_at = NOW()
       WHERE id = $3 AND assignment_status = 'unassigned' AND driver_id IS NULL
       RETURNING id AS assignment_id, order_id, driver_id, assignment_status, assigned_at, assigned_by`,
      [driverId, req.user.user_id || req.user.id, delivery.id]
    );
    if (!assigned.rows[0]) {
      await client.query('ROLLBACK');
      return res.status(409).json({ success: false, error: { code: 'ALREADY_ASSIGNED', message: 'Order assignment changed concurrently.' } });
    }
    await client.query(
      `INSERT INTO delivery_pickup_status_history (delivery_id, driver_id, changed_by, status)
       VALUES ($1, $2, $3, 'ASSIGNED')`,
      [delivery.id, driverId, req.user.user_id || req.user.id]
    );
    await client.query(
      `UPDATE driver_profiles SET availability_status = 'on_delivery',
       availability_updated_at = NOW(), updated_at = NOW() WHERE driver_id = $1`,
      [driverId]
    );
    await client.query('COMMIT');
    return res.status(201).json({ success: true, message: 'Delivery assigned successfully.', data: { assignment: assigned.rows[0] } });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.code === '23505') {
      return res.status(409).json({ success: false, error: { code: 'ALREADY_ASSIGNED', message: 'Order assignment conflicts with an existing assignment.' } });
    }
    return next(err);
  } finally {
    client.release();
  }
}

async function listAssigned(req, res, next) {
  if (rejectWrongRole(req, res, 'driver')) return;
  try {
    const driverId = req.user.user_id || req.user.id;
    const result = await db.query(
      `SELECT d.id AS assignment_id, d.order_id, d.driver_id, d.assignment_status,
              d.assigned_at, d.assigned_by
       FROM deliveries d JOIN orders o ON o.id = d.order_id
       WHERE d.driver_id = $1 AND d.assignment_status = 'assigned'
         AND o.driver_id = $1
       ORDER BY d.assigned_at DESC, d.id DESC`,
      [driverId]
    );
    const ids = result.rows.map((row) => row.order_id);
    const orders = ids.length ? await hydrateOrders('WHERE o.id = ANY($1::int[])', [ids]) : [];
    const byId = new Map(orders.map((order) => [order.id, order]));
    return res.json({
      success: true,
      data: { assignments: result.rows.map((assignment) => ({ ...assignment, order: byId.get(assignment.order_id) })) },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = { listAvailable, assignDelivery, listAssigned };
