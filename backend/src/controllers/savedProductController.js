const db = require('../config/db');

async function listSavedProducts(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const result = await db.query(
      `SELECT p.*, u.full_name AS farmer_name, u.village_or_area AS farmer_village,
              sp.created_at AS saved_at
       FROM saved_products sp
       JOIN produce_listings p ON p.id = sp.produce_id
       JOIN users u ON u.user_id = p.farmer_id
       WHERE sp.kitchen_id = $1
       ORDER BY sp.created_at DESC`,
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

async function saveProduct(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const produceId = Number(req.body.produce_id);

    if (!Number.isInteger(produceId) || produceId <= 0) {
      return res.status(400).json({ error: 'Valid produce_id is required.' });
    }

    const produceRes = await db.query(
      `SELECT id FROM produce_listings WHERE id = $1`,
      [produceId]
    );
    if (produceRes.rows.length === 0) {
      return res.status(404).json({ error: 'Produce listing not found.' });
    }

    await db.query(
      `INSERT INTO saved_products (kitchen_id, produce_id)
       VALUES ($1, $2)
       ON CONFLICT (kitchen_id, produce_id) DO NOTHING`,
      [kitchenId, produceId]
    );

    return res.status(201).json({ message: 'Product saved.', produce_id: produceId });
  } catch (err) {
    return next(err);
  }
}

async function unsaveProduct(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const produceId = Number(req.params.produceId);

    if (!Number.isInteger(produceId) || produceId <= 0) {
      return res.status(400).json({ error: 'Invalid produce ID.' });
    }

    const delRes = await db.query(
      `DELETE FROM saved_products WHERE kitchen_id = $1 AND produce_id = $2 RETURNING id`,
      [kitchenId, produceId]
    );
    if (delRes.rows.length === 0) {
      return res.status(404).json({ error: 'Saved product not found.' });
    }

    return res.json({ message: 'Product removed from saved.', produce_id: produceId });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listSavedProducts,
  saveProduct,
  unsaveProduct,
};
