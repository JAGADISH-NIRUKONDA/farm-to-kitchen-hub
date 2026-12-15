const db = require('../config/db');

async function listRecentlyViewed(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const result = await db.query(
      `SELECT p.*, u.full_name AS farmer_name, u.village_or_area AS farmer_village,
              rv.viewed_at
       FROM recently_viewed_products rv
       JOIN produce_listings p ON p.id = rv.produce_id
       JOIN users u ON u.user_id = p.farmer_id
       WHERE rv.kitchen_id = $1
       ORDER BY rv.viewed_at DESC
       LIMIT 20`,
      [kitchenId]
    );

    const items = result.rows.map((r) => ({
      ...r,
      price_per_kg: Number(r.price_per_kg),
      available_kg: Number(r.available_kg),
      min_order_kg: Number(r.min_order_kg || 1),
    }));

    return res.json({ items });
  } catch (err) {
    return next(err);
  }
}

async function trackRecentlyViewed(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const produceId = Number(req.body.produce_id);

    if (!Number.isInteger(produceId) || produceId <= 0) {
      return res.status(400).json({ error: 'Valid produce_id is required.' });
    }

    await db.query(
      `INSERT INTO recently_viewed_products (kitchen_id, produce_id, viewed_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (kitchen_id, produce_id)
       DO UPDATE SET viewed_at = NOW()`,
      [kitchenId, produceId]
    );

    return res.status(201).json({ message: 'View recorded.', produce_id: produceId });
  } catch (err) {
    return next(err);
  }
}

async function clearRecentlyViewed(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    await db.query(`DELETE FROM recently_viewed_products WHERE kitchen_id = $1`, [kitchenId]);
    return res.json({ message: 'Viewing history cleared.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listRecentlyViewed,
  trackRecentlyViewed,
  clearRecentlyViewed,
};
