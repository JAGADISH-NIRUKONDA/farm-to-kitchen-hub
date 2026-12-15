const db = require('../config/db');
const { hydrateOrders } = require('./orderController');
const validatePaginationParams = require('../utils/validatePaginationParams');

const USER_ROLES = ['kitchen', 'farmer', 'driver', 'admin'];

async function listUsers(req, res, next) {
  try {
    const searchParam = req.query.search;
    const role = req.query.role;
    const status = req.query.status;

    if (searchParam !== undefined && typeof searchParam !== 'string') {
      return res.status(400).json({ error: 'Search must be a string.' });
    }
    const search = (searchParam || '').trim();
    if (search.length > 100) {
      return res.status(400).json({ error: 'Search must be no more than 100 characters.' });
    }
    if (role !== undefined && (typeof role !== 'string' || !USER_ROLES.includes(role))) {
      return res.status(400).json({ error: `Role must be one of: ${USER_ROLES.join(', ')}.` });
    }
    if (status !== undefined && !['verified', 'unverified'].includes(status)) {
      return res.status(400).json({ error: 'Status must be verified or unverified.' });
    }

    const pagination = validatePaginationParams(req.query);
    if (!pagination.valid) {
      return res.status(400).json({ error: 'Invalid pagination parameters.', details: pagination.errors });
    }
    const offset = (pagination.page - 1) * pagination.limit;
    if (!Number.isSafeInteger(offset)) {
      return res.status(400).json({ error: 'Pagination offset exceeds the safe integer range.' });
    }

    const filters = [];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      filters.push(`(full_name ILIKE $${params.length} OR email ILIKE $${params.length})`);
    }
    if (role) {
      params.push(role);
      filters.push(`role = $${params.length}`);
    }
    if (status) {
      params.push(status === 'verified');
      filters.push(`verified = $${params.length}`);
    }

    const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
    const countResult = await db.query(
      `SELECT COUNT(*)::int AS total FROM users ${whereClause}`,
      params
    );
    const userParams = [...params, pagination.limit, offset];
    const usersResult = await db.query(
      `SELECT user_id, full_name, email, role, verified, created_at
       FROM users
       ${whereClause}
       ORDER BY created_at DESC, user_id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      userParams
    );

    const users = usersResult.rows.map((row) => ({
      user_id: row.user_id,
      full_name: row.full_name,
      email: row.email,
      role: row.role,
      account_status: row.verified ? 'Verified' : 'Unverified',
      created_at: row.created_at,
    }));

    return res.json({
      users,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total: Number(countResult.rows[0].total),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateUserVerification(req, res, next) {
  const userIdParam = req.params.userId;
  const userId = Number(userIdParam);
  if (!/^[1-9]\d*$/.test(userIdParam) || !Number.isSafeInteger(userId) || userId > 2147483647) {
    return res.status(400).json({ error: 'User ID must be a positive integer.' });
  }
  if (userId === req.user.user_id) {
    return res.status(403).json({ error: 'Admins cannot change their own verification status.' });
  }

  const verified = req.body?.verified;
  if (typeof verified !== 'boolean') {
    return res.status(400).json({ error: 'The verified field must be a boolean.' });
  }

  try {
    const result = await db.query(
      `UPDATE users
       SET verified = $1
       WHERE user_id = $2
       RETURNING user_id, full_name, role, verified`,
      [verified, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const row = result.rows[0];
    return res.json({
      user: {
        user_id: row.user_id,
        full_name: row.full_name,
        role: row.role,
        verified: row.verified,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function assignOrderDriver(req, res, next) {
  const orderIdParam = req.params.orderId;
  const orderId = Number(orderIdParam);
  if (!/^[1-9]\d*$/.test(orderIdParam) || !Number.isSafeInteger(orderId) || orderId > 2147483647) {
    return res.status(400).json({ error: 'Order ID must be a positive integer.' });
  }

  const { driver_id: driverId } = req.body || {};
  if (typeof driverId !== 'number' || !Number.isSafeInteger(driverId) || driverId <= 0 || driverId > 2147483647) {
    return res.status(400).json({ error: 'driver_id must be a positive integer.' });
  }

  let client;
  let transactionStarted = false;
  try {
    client = await db.getClient();
    await client.query('BEGIN');
    transactionStarted = true;

    const orderResult = await client.query(
      'SELECT id FROM orders WHERE id = $1 FOR UPDATE',
      [orderId]
    );
    if (orderResult.rows.length === 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(404).json({ error: 'Order not found.' });
    }

    const driverResult = await client.query(
      `SELECT user_id, full_name
       FROM users
       WHERE user_id = $1 AND role = $2
       FOR UPDATE`,
      [driverId, 'driver']
    );
    if (driverResult.rows.length === 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(404).json({ error: 'Driver not found.' });
    }

    const profileResult = await client.query(
      `SELECT verification_status, availability_status
       FROM driver_profiles
       WHERE driver_id = $1
       FOR UPDATE`,
      [driverId]
    );
    if (profileResult.rows.length === 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(409).json({ error: 'Driver does not have a verification profile.' });
    }

    const driverProfile = profileResult.rows[0];
    if (driverProfile.verification_status !== 'verified') {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(409).json({ error: 'Driver is not verified.' });
    }
    if (driverProfile.availability_status !== 'available') {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(409).json({ error: 'Driver is unavailable.' });
    }

    const orderUpdate = await client.query(
      `UPDATE orders
       SET driver_id = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id`,
      [driverId, orderId]
    );
    if (orderUpdate.rows.length === 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(404).json({ error: 'Order not found.' });
    }

    const deliveryUpdate = await client.query(
      `UPDATE deliveries
       SET driver_id = $1
       WHERE order_id = $2
       RETURNING order_id`,
      [driverId, orderId]
    );
    if (deliveryUpdate.rows.length === 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(404).json({ error: 'Delivery record not found for this order.' });
    }

    await client.query('COMMIT');
    transactionStarted = false;

    return res.json({
      assignment: {
        order_id: orderId,
        driver_id: driverId,
        driver_name: driverResult.rows[0].full_name,
        status: 'assigned',
      },
    });
  } catch (err) {
    if (transactionStarted && client) {
      try { await client.query('ROLLBACK'); } catch (_) { /* preserve the original error */ }
    }
    return next(err);
  } finally {
    if (client) client.release();
  }
}

async function listAvailableDrivers(req, res, next) {
  try {
    const result = await db.query(
      `SELECT dp.driver_id, u.full_name, u.phone,
              dp.vehicle_type, dp.vehicle_registration,
              dp.availability_status, dp.verification_status
       FROM driver_profiles dp
       JOIN users u ON u.user_id = dp.driver_id
       WHERE dp.verification_status = $1
         AND dp.availability_status = $2
         AND u.role = $3
       ORDER BY u.full_name ASC, dp.driver_id ASC`,
      ['verified', 'available', 'driver']
    );

    const drivers = result.rows.map((row) => ({
      driver_id: row.driver_id,
      full_name: row.full_name,
      phone: row.phone,
      vehicle_type: row.vehicle_type,
      vehicle_registration: row.vehicle_registration,
      availability_status: row.availability_status,
      verification_status: row.verification_status,
    }));

    return res.json({ drivers });
  } catch (err) {
    return next(err);
  }
}

async function listPendingDrivers(req, res, next) {
  try {
    const result = await db.query(
      `SELECT dp.driver_id, u.full_name, u.email, u.phone,
              dp.vehicle_type, dp.vehicle_registration, dp.license_number,
              dp.created_at, dp.verification_status
       FROM driver_profiles dp
       JOIN users u ON u.user_id = dp.driver_id
       WHERE dp.verification_status = $1 AND u.role = $2
       ORDER BY dp.created_at ASC`,
      ['pending', 'driver']
    );

    const drivers = result.rows.map((row) => ({
      driver_id: row.driver_id,
      full_name: row.full_name,
      email: row.email,
      phone: row.phone,
      vehicle_type: row.vehicle_type,
      vehicle_registration: row.vehicle_registration,
      license_number: row.license_number,
      created_at: row.created_at,
      verification_status: row.verification_status,
    }));

    return res.json({ drivers });
  } catch (err) {
    return next(err);
  }
}

async function updateDriverVerification(req, res, next) {
  const driverIdParam = req.params.driverId;
  const driverId = Number(driverIdParam);
  if (!/^[1-9]\d*$/.test(driverIdParam) || !Number.isSafeInteger(driverId) || driverId > 2147483647) {
    return res.status(400).json({ error: 'Driver ID must be a positive integer.' });
  }

  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'A JSON body with verification_status is required.' });
  }

  const { verification_status: status, verification_notes: notes } = body;
  if (!['verified', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Verification status must be verified or rejected.' });
  }
  if (notes !== undefined && typeof notes !== 'string') {
    return res.status(400).json({ error: 'Verification notes must be a string.' });
  }
  if (typeof notes === 'string' && notes.length > 500) {
    return res.status(400).json({ error: 'Verification notes must be no more than 500 characters.' });
  }

  try {
    const result = await db.query(
      `UPDATE driver_profiles
       SET verification_status = $1,
           verification_notes = COALESCE($2, verification_notes),
           verified_at = CASE WHEN $1 = 'verified' THEN NOW() ELSE NULL END,
           verified_by = $3,
           updated_at = NOW()
       WHERE driver_id = $4
       RETURNING driver_id, verification_status, verification_notes,
                 verified_at, verified_by, updated_at`,
      [status, notes === undefined ? null : notes, req.user.user_id, driverId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Driver profile not found.' });
    }

    const row = result.rows[0];
    return res.json({
      driver: {
        driver_id: row.driver_id,
        verification_status: row.verification_status,
        verification_notes: row.verification_notes,
        verified_at: row.verified_at,
        verified_by: row.verified_by,
        updated_at: row.updated_at,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getDashboardAnalytics(req, res, next) {
  try {
    const [kpiRes, historyRes, cropRes, payoutSummaryRes] = await Promise.all([
      db.query(`
        SELECT
          COALESCE(SUM(total_weight_kg), 0) AS total_volume_kg,
          COALESCE(SUM(total_inr), 0) AS total_gmv_inr,
          COUNT(*)::int AS total_orders,
          COUNT(DISTINCT kitchen_id)::int AS active_kitchens
        FROM orders
      `),
      db.query(`
        SELECT metric_date, volume_kg, gmv_inr, zero_waste_pct, active_routes
        FROM daily_metrics_history
        ORDER BY metric_date ASC
      `),
      db.query(`
        SELECT crop_name_en,
               crop_name_te,
               SUM(quantity_kg) AS total_kg,
               SUM(line_total_inr) AS revenue_inr
        FROM order_items
        GROUP BY crop_name_en, crop_name_te
        ORDER BY total_kg DESC
        LIMIT 6
      `),
      db.query(`
        SELECT
          COALESCE(SUM(CASE WHEN status = 'Settled' THEN net_payout_inr ELSE 0 END), 0) AS settled_inr,
          COALESCE(SUM(CASE WHEN status = 'Pending' THEN net_payout_inr ELSE 0 END), 0) AS pending_inr,
          COUNT(DISTINCT farmer_id)::int AS active_farmers
        FROM payouts
      `),
    ]);

    const live = kpiRes.rows[0];
    const payoutStats = payoutSummaryRes.rows[0];
    const routesRes = await db.query(`SELECT COUNT(*)::int AS active_routes FROM deliveries WHERE dropoff_verified = FALSE`);

    const dailySeries = historyRes.rows.map((r) => ({
      date: new Date(r.metric_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      volume_kg: Number(r.volume_kg),
      gmv_inr: Number(r.gmv_inr),
      zero_waste_pct: Number(r.zero_waste_pct),
      active_routes: Number(r.active_routes),
    }));

    const todayLabel = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    const liveVolume = Number(live.total_volume_kg);
    const liveGmv = Number(live.total_gmv_inr);
    const platformCommissionInr = Number((liveGmv * 0.07).toFixed(2));

    if (dailySeries.length > 0) {
      const last = dailySeries[dailySeries.length - 1];
      if (last.date === todayLabel) {
        last.volume_kg = Math.max(last.volume_kg, liveVolume);
        last.gmv_inr = Math.max(last.gmv_inr, liveGmv);
      } else {
        dailySeries.push({
          date: todayLabel,
          volume_kg: liveVolume,
          gmv_inr: liveGmv,
          zero_waste_pct: 98.4,
          active_routes: Math.max(4, Number(routesRes.rows[0].active_routes) + 3),
        });
      }
    }

    const topCrops = cropRes.rows.map((c) => ({
      name: c.crop_name_en,
      name_te: c.crop_name_te,
      volume_kg: Number(c.total_kg),
      revenue_inr: Number(c.revenue_inr),
    }));

    return res.json({
      kpis: {
        dailyVolumeKg: liveVolume,
        gmvInr: liveGmv,
        platformCommissionInr,
        zeroWastePct: 98.4,
        activeRoutes: Math.max(1, Number(routesRes.rows[0].active_routes)),
        totalOrders: Number(live.total_orders),
        activeFarmers: Number(payoutStats.active_farmers),
        settledPayoutsInr: Number(payoutStats.settled_inr),
        pendingPayoutsInr: Number(payoutStats.pending_inr),
      },
      dailySeries,
      topCrops,
    });
  } catch (err) {
    return next(err);
  }
}

async function triggerOrderSplitPayout(req, res, next) {
  const client = await db.getClient();
  try {
    const orderId = parseInt(req.params.orderId, 10);
    await client.query('BEGIN');

    const pendingRes = await client.query(
      `SELECT id FROM payouts WHERE order_id = $1 AND status != 'Settled' FOR UPDATE`,
      [orderId]
    );

    if (pendingRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'All farmer split-payouts for this order are already settled.' });
    }

    for (const row of pendingRes.rows) {
      const upiRef = `UPI${Date.now().toString().slice(-6)}${row.id}${Math.floor(10 + Math.random() * 89)}`;
      await client.query(
        `UPDATE payouts
         SET status = 'Settled', upi_ref = $1, settled_at = NOW()
         WHERE id = $2`,
        [upiRef, row.id]
      );
    }

    await client.query('COMMIT');
    const [updatedOrder] = await hydrateOrders('WHERE o.id = $1', [orderId]);
    return res.json({
      message: `Instant UPI split-payout settled for ${pendingRes.rows.length} farmer(s).`,
      order: updatedOrder,
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return next(err);
  } finally {
    client.release();
  }
}

async function getFarmerPayouts(req, res, next) {
  try {
    const farmerId =
      req.user.role === 'admin' && req.query.farmerId
        ? parseInt(req.query.farmerId, 10)
        : req.user.user_id || req.user.id;

    const result = await db.query(
      `SELECT p.*, o.order_code, o.delivery_date, o.status AS order_status,
              k.business_name AS kitchen_business
       FROM payouts p
       JOIN orders o ON p.order_id = o.id
       JOIN users k ON o.kitchen_id = k.user_id
       WHERE p.farmer_id = $1
       ORDER BY p.created_at DESC`,
      [farmerId]
    );

    const payouts = result.rows.map((r) => ({
      id: r.id,
      order_id: r.order_id,
      order_code: r.order_code,
      delivery_date: r.delivery_date,
      order_status: r.order_status,
      kitchen_business: r.kitchen_business,
      amount_inr: Number(r.amount_inr),
      platform_fee_inr: Number(r.platform_fee_inr),
      net_payout_inr: Number(r.net_payout_inr),
      upi_id: r.upi_id,
      upi_ref: r.upi_ref,
      status: r.status,
      settled_at: r.settled_at,
      created_at: r.created_at,
    }));

    const settledTotal = payouts.filter((p) => p.status === 'Settled').reduce((acc, p) => acc + p.net_payout_inr, 0);
    const pendingTotal = payouts.filter((p) => p.status !== 'Settled').reduce((acc, p) => acc + p.net_payout_inr, 0);

    return res.json({
      summary: {
        settledTotal: Number(settledTotal.toFixed(2)),
        pendingTotal: Number(pendingTotal.toFixed(2)),
        lifetimeTotal: Number((settledTotal + pendingTotal).toFixed(2)),
      },
      payouts,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listUsers,
  updateUserVerification,
  assignOrderDriver,
  listAvailableDrivers,
  listPendingDrivers,
  updateDriverVerification,
  getDashboardAnalytics,
  triggerOrderSplitPayout,
  getFarmerPayouts,
};
