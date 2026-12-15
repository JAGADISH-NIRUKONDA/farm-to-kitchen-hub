const db = require('../config/db');

async function getCart(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const result = await db.query(
      `SELECT c.id, c.produce_id, c.quantity_kg, c.updated_at,
              p.name_en, p.category, p.unit, p.price_per_kg, p.available_kg,
              p.min_order_kg, p.status, u.full_name AS farmer_name
       FROM cart_items c
       JOIN produce_listings p ON p.id = c.produce_id
       JOIN users u ON u.user_id = p.farmer_id
       WHERE c.kitchen_id = $1
       ORDER BY c.updated_at DESC`,
      [kitchenId]
    );

    const items = result.rows.map((r) => ({
      id: r.produce_id,
      cart_item_id: r.id,
      name_en: r.name_en,
      category: r.category,
      farmer_name: r.farmer_name,
      price_per_kg: Number(r.price_per_kg),
      quantity_kg: Number(r.quantity_kg),
      available_kg: Number(r.available_kg),
      min_order_kg: Number(r.min_order_kg || 1),
      unit: r.unit || 'kg',
      status: r.status,
    }));

    return res.json({ items });
  } catch (err) {
    return next(err);
  }
}

async function addToCart(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const produceId = Number(req.body.produce_id);
    const quantityKg = Number(req.body.quantity_kg);

    if (!Number.isInteger(produceId) || produceId <= 0) {
      return res.status(400).json({ error: 'Valid produce_id is required.' });
    }
    if (!Number.isFinite(quantityKg) || quantityKg <= 0) {
      return res.status(400).json({ error: 'Quantity must be a positive number.' });
    }

    const produceRes = await db.query(
      `SELECT id, available_kg, min_order_kg, status FROM produce_listings WHERE id = $1`,
      [produceId]
    );
    const produce = produceRes.rows[0];
    if (!produce || produce.status !== 'active' || Number(produce.available_kg) <= 0) {
      return res.status(404).json({ error: 'Produce listing is not available.' });
    }

    const minOrderKg = Number(produce.min_order_kg || 1);
    if (quantityKg < minOrderKg) {
      return res.status(400).json({ error: `Minimum order quantity is ${minOrderKg} kg.` });
    }

    if (quantityKg > Number(produce.available_kg)) {
      return res.status(400).json({
        error: `Requested quantity exceeds available stock (${produce.available_kg}).`,
      });
    }

    const upsertRes = await db.query(
      `INSERT INTO cart_items (kitchen_id, produce_id, quantity_kg, updated_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (kitchen_id, produce_id)
       DO UPDATE SET quantity_kg = LEAST($3, $4), updated_at = NOW()
       RETURNING id, kitchen_id, produce_id, quantity_kg`,
      [kitchenId, produceId, quantityKg, Number(produce.available_kg)]
    );

    return res.status(201).json({ item: upsertRes.rows[0] });
  } catch (err) {
    return next(err);
  }
}

async function updateCartItem(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const produceId = Number(req.params.produceId);
    const quantityKg = Number(req.body.quantity_kg);

    if (!Number.isInteger(produceId) || produceId <= 0) {
      return res.status(400).json({ error: 'Invalid produce ID.' });
    }
    if (!Number.isFinite(quantityKg) || quantityKg <= 0) {
      return res.status(400).json({ error: 'Quantity must be a positive number.' });
    }

    const produceRes = await db.query(
      `SELECT available_kg, min_order_kg, status FROM produce_listings WHERE id = $1`,
      [produceId]
    );
    const produce = produceRes.rows[0];
    if (!produce || produce.status !== 'active') {
      return res.status(404).json({ error: 'Produce listing is not available.' });
    }

    const minOrderKg = Number(produce.min_order_kg || 1);
    if (quantityKg < minOrderKg) {
      return res.status(400).json({ error: `Minimum order quantity is ${minOrderKg} kg.` });
    }

    if (quantityKg > Number(produce.available_kg)) {
      return res.status(400).json({
        error: `Only ${produce.available_kg} available in stock.`,
      });
    }

    const updateRes = await db.query(
      `UPDATE cart_items
       SET quantity_kg = $1, updated_at = NOW()
       WHERE kitchen_id = $2 AND produce_id = $3
       RETURNING id, kitchen_id, produce_id, quantity_kg`,
      [quantityKg, kitchenId, produceId]
    );

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ error: 'Cart item not found.' });
    }

    return res.json({ item: updateRes.rows[0] });
  } catch (err) {
    return next(err);
  }
}

async function removeCartItem(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const produceId = Number(req.params.produceId);

    if (!Number.isInteger(produceId) || produceId <= 0) {
      return res.status(400).json({ error: 'Invalid produce ID.' });
    }

    const delRes = await db.query(
      `DELETE FROM cart_items WHERE kitchen_id = $1 AND produce_id = $2 RETURNING id`,
      [kitchenId, produceId]
    );

    if (delRes.rows.length === 0) {
      return res.status(404).json({ error: 'Cart item not found.' });
    }

    return res.json({ message: 'Item removed from cart.' });
  } catch (err) {
    return next(err);
  }
}

async function clearCart(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    await db.query(`DELETE FROM cart_items WHERE kitchen_id = $1`, [kitchenId]);
    return res.json({ message: 'Cart cleared.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getCart,
  addToCart,
  updateCartItem,
  removeCartItem,
  clearCart,
};
