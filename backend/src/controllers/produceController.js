const db = require('../config/db');

function formatProduceRow(row) {
  return {
    id: row.id,
    farmer_id: row.farmer_id,
    farmer_name: row.farmer_name,
    farmer_name_te: row.farmer_name_te,
    farmer_business: row.farmer_business,
    farmer_phone: row.farmer_phone,
    village: row.village_or_area,
    village_te: row.village_te,
    distance_km: Number(row.distance_km),
    farmer_rating: Number(row.rating),
    farmer_verified: row.verified,
    name_en: row.name_en,
    name_te: row.name_te,
    category: row.category,
    unit: row.unit,
    available_kg: Number(row.available_kg),
    initial_kg: Number(row.initial_kg),
    price_per_kg: Number(row.price_per_kg),
    mandi_price_per_kg: Number(row.mandi_price_per_kg),
    freshness_score: Number(row.freshness_score),
    harvest_date: row.harvest_date,
    harvested_at: row.harvested_at,
    is_organic: row.is_organic,
    grade: row.grade,
    min_order_kg: Number(row.min_order_kg),
    crop_icon: row.crop_icon,
    status: row.status,
    created_at: row.created_at,
  };
}

async function listProduce(req, res, next) {
  try {
    const { category, search, includeSoldOut } = req.query;
    const conditions = [];
    const params = [];

    if (includeSoldOut !== 'true') {
      conditions.push(`p.status = 'active' AND p.available_kg > 0`);
    }

    if (category && category !== 'All') {
      params.push(category);
      conditions.push(`p.category = $${params.length}`);
    }

    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      const idx = params.length;
      conditions.push(
        `(p.name_en ILIKE $${idx} OR p.name_te ILIKE $${idx} OR u.village_or_area ILIKE $${idx} OR u.full_name ILIKE $${idx} OR u.business_name ILIKE $${idx})`
      );
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT p.*,
             u.full_name AS farmer_name,
             u.name_te AS farmer_name_te,
             u.business_name AS farmer_business,
             u.phone AS farmer_phone,
             u.village_or_area,
             u.village_te,
             u.distance_km,
             u.rating,
             u.verified
      FROM produce_listings p
      JOIN users u ON p.farmer_id = u.user_id
      ${whereClause}
      ORDER BY p.freshness_score DESC, p.harvested_at DESC, p.id DESC
    `;

    const result = await db.query(sql, params);
    return res.json({
      produce: result.rows.map(formatProduceRow),
    });
  } catch (err) {
    return next(err);
  }
}

async function getFarmerProduce(req, res, next) {
  try {
    const farmerId =
      req.user.role === 'admin' && req.query.farmerId
        ? parseInt(req.query.farmerId, 10)
        : req.user.user_id || req.user.id;

    const sql = `
      SELECT p.*,
             u.full_name AS farmer_name,
             u.name_te AS farmer_name_te,
             u.business_name AS farmer_business,
             u.phone AS farmer_phone,
             u.village_or_area,
             u.village_te,
             u.distance_km,
             u.rating,
             u.verified
      FROM produce_listings p
      JOIN users u ON p.farmer_id = u.user_id
      WHERE p.farmer_id = $1
      ORDER BY p.created_at DESC, p.id DESC
    `;

    const result = await db.query(sql, [farmerId]);
    return res.json({
      produce: result.rows.map(formatProduceRow),
    });
  } catch (err) {
    return next(err);
  }
}

async function createProduce(req, res, next) {
  try {
    const {
      name_en,
      name_te,
      category,
      available_kg,
      price_per_kg,
      mandi_price_per_kg,
      harvest_date,
      is_organic = true,
      grade = 'A+',
      min_order_kg = 5,
      crop_icon = 'sprout',
      freshness_score = 99,
    } = req.body;

    if (!name_en || !category || !available_kg || !price_per_kg) {
      return res.status(400).json({
        error: 'Crop name, category, available kg, and price per kg are required.',
      });
    }

    const qty = Number(available_kg);
    const price = Number(price_per_kg);
    if (Number.isNaN(qty) || qty <= 0 || Number.isNaN(price) || price <= 0) {
      return res.status(400).json({
        error: 'Available kg and price per kg must be positive numbers.',
      });
    }

    const validCategories = ['Leafy Greens', 'Vegetables', 'Root Veg', 'Fruits', 'Spices'];
    if (!validCategories.includes(category)) {
      return res.status(400).json({ error: `Category must be one of: ${validCategories.join(', ')}` });
    }

    const mandiPrice =
      mandi_price_per_kg && Number(mandi_price_per_kg) > price
        ? Number(mandi_price_per_kg)
        : Math.round(price * 1.24);

    const farmerId = req.user.user_id || req.user.id;
    const insertSql = `
      INSERT INTO produce_listings (
        farmer_id, name_en, name_te, category, available_kg, initial_kg,
        price_per_kg, mandi_price_per_kg, freshness_score, harvest_date,
        harvested_at, is_organic, grade, min_order_kg, crop_icon, status
      )
      VALUES ($1, $2, $3, $4, $5, $5, $6, $7, $8, COALESCE($9::date, CURRENT_DATE), NOW(), $10, $11, $12, $13, 'active')
      RETURNING id
    `;

    const inserted = await db.query(insertSql, [
      farmerId,
      name_en.trim(),
      (name_te || name_en).trim(),
      category,
      qty,
      price,
      mandiPrice,
      Math.min(100, Math.max(80, Number(freshness_score) || 99)),
      harvest_date || null,
      Boolean(is_organic),
      grade,
      Number(min_order_kg) || 5,
      crop_icon || 'sprout',
    ]);

    const fullRow = await db.query(
      `SELECT p.*,
              u.full_name AS farmer_name, u.name_te AS farmer_name_te,
              u.business_name AS farmer_business, u.phone AS farmer_phone,
              u.village_or_area, u.village_te, u.distance_km, u.rating, u.verified
       FROM produce_listings p
       JOIN users u ON p.farmer_id = u.user_id
       WHERE p.id = $1`,
      [inserted.rows[0].id]
    );

    return res.status(201).json({
      message: 'Harvest listing published to live marketplace.',
      listing: formatProduceRow(fullRow.rows[0]),
    });
  } catch (err) {
    return next(err);
  }
}

async function updateProduce(req, res, next) {
  try {
    const id = parseInt(req.params.id, 10);
    const { available_kg, price_per_kg, status } = req.body;
    const actorId = req.user.user_id || req.user.id;

    const existing = await db.query('SELECT * FROM produce_listings WHERE id = $1', [id]);
    if (!existing.rows[0]) {
      return res.status(404).json({ error: 'Produce listing not found.' });
    }
    if (req.user.role !== 'admin' && existing.rows[0].farmer_id !== actorId) {
      return res.status(403).json({ error: 'You can only edit your own harvest listings.' });
    }

    const nextQty = available_kg !== undefined ? Number(available_kg) : Number(existing.rows[0].available_kg);
    const nextPrice = price_per_kg !== undefined ? Number(price_per_kg) : Number(existing.rows[0].price_per_kg);
    const nextStatus = status || (nextQty <= 0 ? 'sold_out' : 'active');

    await db.query(
      `UPDATE produce_listings
       SET available_kg = $1, price_per_kg = $2, status = $3
       WHERE id = $4`,
      [Math.max(0, nextQty), nextPrice, nextStatus, id]
    );

    const updated = await db.query(
      `SELECT p.*,
              u.full_name AS farmer_name, u.name_te AS farmer_name_te,
              u.business_name AS farmer_business, u.phone AS farmer_phone,
              u.village_or_area, u.village_te, u.distance_km, u.rating, u.verified
       FROM produce_listings p
       JOIN users u ON p.farmer_id = u.user_id
       WHERE p.id = $1`,
      [id]
    );

    return res.json({ listing: formatProduceRow(updated.rows[0]) });
  } catch (err) {
    return next(err);
  }
}

async function getPublicFarmerDetails(req, res, next) {
  try {
    const farmerId = Number(req.params.id);
    if (!Number.isInteger(farmerId) || farmerId <= 0) {
      return res.status(400).json({ error: 'Invalid farmer ID.' });
    }

    const farmerRes = await db.query(
      `SELECT user_id, full_name, business_name, village_or_area,
              city, district, state, distance_km, rating, verified, created_at
       FROM users
       WHERE user_id = $1 AND role = 'farmer'`,
      [farmerId]
    );

    const farmer = farmerRes.rows[0];
    if (!farmer) {
      return res.status(404).json({ error: 'Farmer not found.' });
    }

    const produceRes = await db.query(
      `SELECT p.*, u.full_name AS farmer_name, u.village_or_area AS farmer_village
       FROM produce_listings p
       JOIN users u ON u.user_id = p.farmer_id
       WHERE p.farmer_id = $1 AND p.status = 'active' AND p.available_kg > 0
       ORDER BY p.created_at DESC`,
      [farmerId]
    );

    return res.json({
      farmer,
      produce: produceRes.rows.map(formatProduceRow),
    });
  } catch (err) {
    return next(err);
  }
}

async function getProduceDetails(req, res, next) {
  try {
    const produceId = Number(req.params.id);
    if (!Number.isInteger(produceId) || produceId <= 0) {
      return res.status(400).json({ error: 'Invalid produce ID.' });
    }

    const result = await db.query(
      `SELECT p.*, u.full_name AS farmer_name, u.village_or_area AS farmer_village,
              u.city AS farmer_city, u.district AS farmer_district, u.state AS farmer_state
       FROM produce_listings p
       JOIN users u ON u.user_id = p.farmer_id
       WHERE p.id = $1`,
      [produceId]
    );

    const row = result.rows[0];
    if (!row) {
      return res.status(404).json({ error: 'Produce listing not found.' });
    }

    return res.json({
      produce: {
        ...formatProduceRow(row),
        farmer_city: row.farmer_city || null,
        farmer_district: row.farmer_district || null,
        farmer_state: row.farmer_state || null,
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listProduce,
  getFarmerProduce,
  createProduce,
  updateProduce,
  getPublicFarmerDetails,
  getProduceDetails,
};
