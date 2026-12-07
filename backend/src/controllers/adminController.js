const db = require('../config/db');
const { hydrateOrders } = require('./orderController');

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
  getDashboardAnalytics,
  triggerOrderSplitPayout,
  getFarmerPayouts,
};
