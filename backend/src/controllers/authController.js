const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { signToken, setAuthCookie, clearAuthCookie } = require('../middleware/auth');
const validateEmailFormat = require('../utils/validateEmailFormat');

const REGISTER_ROLES = ['kitchen', 'farmer', 'driver'];

function sanitizeUser(user) {
  return {
    user_id: user.user_id,
    id: user.user_id,
    full_name: user.full_name,
    name: user.full_name,
    name_te: user.name_te || null,
    username: user.username,
    email: user.email || null,
    role: user.role,
    phone: user.phone,
    village_or_area: user.village_or_area,
    village_te: user.village_te || null,
    business_name: user.business_name || null,
    upi_id: user.upi_id || null,
    gstin: user.gstin || null,
    address: user.address || null,
    city: user.city || null,
    district: user.district || null,
    state: user.state || null,
    distance_km: Number(user.distance_km ?? 12),
    rating: Number(user.rating ?? 4.85),
    verified: Boolean(user.verified),
  };
}

async function register(req, res, next) {
  try {
    const {
      username,
      password,
      full_name,
      village_or_area,
      role,
      upi_id,
      business_name,
      phone,
    } = req.body;

    if (!username || !password || !full_name || !village_or_area || !role) {
      return res.status(400).json({
        error: 'Username, password, full name, village/area, and role are required.',
      });
    }

    const cleanUsername = String(username).trim().toLowerCase();
    if (!/^[a-z0-9_]{3,40}$/.test(cleanUsername)) {
      return res.status(400).json({
        error: 'Username must be 3-40 characters using lowercase letters, numbers, or underscores.',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        error: 'Password must be at least 6 characters long.',
      });
    }

    if (!REGISTER_ROLES.includes(role)) {
      return res.status(400).json({
        error: 'Role must be kitchen, farmer, or driver.',
      });
    }

    const existing = await db.query(
      'SELECT user_id FROM users WHERE LOWER(username) = LOWER($1)',
      [cleanUsername]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({
        error: `Username "${cleanUsername}" is already taken. Please choose another.`,
      });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const defaultUpi =
      upi_id && String(upi_id).trim()
        ? String(upi_id).trim()
        : role === 'farmer' || role === 'driver'
        ? `${cleanUsername}@okicici`
        : null;

    const insertRes = await db.query(
      `INSERT INTO users (
        full_name, username, password_hash, role, phone,
        village_or_area, business_name, upi_id, distance_km, rating, verified
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 4.85, TRUE)
      RETURNING *`,
      [
        String(full_name).trim(),
        cleanUsername,
        passwordHash,
        role,
        phone ? String(phone).trim() : '+91 98480 00000',
        String(village_or_area).trim(),
        business_name ? String(business_name).trim() : String(full_name).trim(),
        defaultUpi,
        role === 'farmer' ? 11.0 : 0.0,
      ]
    );

    const user = insertRes.rows[0];
    const token = signToken(user);
    setAuthCookie(res, token);

    return res.status(201).json({
      message: 'Account created successfully.',
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const identifier = req.body.username || req.body.email;
    const { password } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }

    const cleanId = String(identifier).trim();
    const result = await db.query(
      'SELECT * FROM users WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($1)',
      [cleanId]
    );
    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const isMatch = await bcrypt.compare(String(password), user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const token = signToken(user);
    setAuthCookie(res, token);
    return res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    return next(err);
  }
}

function logout(_req, res) {
  clearAuthCookie(res);
  return res.json({ message: 'Logged out successfully.' });
}

async function getMe(req, res, next) {
  try {
    const userId = req.user.user_id || req.user.id;
    const result = await db.query('SELECT * FROM users WHERE user_id = $1', [userId]);
    const user = result.rows[0];
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    return res.json({ user: sanitizeUser(user) });
  } catch (err) {
    return next(err);
  }
}

async function registerKitchen(req, res, next) {
  try {
    const {
      business_name,
      full_name,
      email,
      phone,
      password,
      confirm_password,
      address,
      city,
      district,
      state,
      gstin,
    } = req.body;

    if (
      !business_name ||
      !full_name ||
      !email ||
      !phone ||
      !password ||
      !address ||
      !city ||
      !district ||
      !state
    ) {
      return res.status(400).json({
        error:
          'Kitchen name, owner full name, email, phone, password, address, city, district, and state are required.',
      });
    }

    const emailValidation = validateEmailFormat(email);
    if (!emailValidation.valid) {
      return res.status(400).json({
        error: 'Please enter a valid email address.',
      });
    }
    const cleanEmail = emailValidation.email.toLowerCase();

    const cleanPhone = String(phone).trim();
    const digitsOnly = cleanPhone.replace(/[\s\-+()]/g, '');
    if (!/^(\+?91)?[6-9]\d{9}$/.test(digitsOnly) && !/^\d{10,15}$/.test(digitsOnly)) {
      return res.status(400).json({
        error: 'Please enter a valid 10-digit phone number.',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        error: 'Password must be at least 6 characters long.',
      });
    }

    if (confirm_password !== undefined && String(password) !== String(confirm_password)) {
      return res.status(400).json({
        error: 'Passwords do not match.',
      });
    }

    const cleanGstin = gstin ? String(gstin).trim().toUpperCase() : null;
    if (cleanGstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(cleanGstin)) {
      return res.status(400).json({
        error: 'Invalid GSTIN format. Must be a valid 15-character GSTIN.',
      });
    }

    const existingEmail = await db.query(
      'SELECT user_id FROM users WHERE LOWER(email) = LOWER($1)',
      [cleanEmail]
    );
    if (existingEmail.rows.length > 0) {
      return res.status(409).json({
        error: 'An account with this email address already exists.',
      });
    }

    const baseUsername = cleanEmail
      .split('@')[0]
      .replace(/[^a-z0-9_]/gi, '_')
      .toLowerCase()
      .slice(0, 30) || 'kitchen';
    let cleanUsername = baseUsername;
    const existingUsername = await db.query(
      'SELECT user_id FROM users WHERE LOWER(username) = LOWER($1)',
      [cleanUsername]
    );
    if (existingUsername.rows.length > 0) {
      cleanUsername = `${baseUsername.slice(0, 24)}_${Math.floor(1000 + Math.random() * 9000)}`;
    }

    const passwordHash = await bcrypt.hash(String(password), 10);

    const insertRes = await db.query(
      `INSERT INTO users (
        full_name, username, email, password_hash, role, phone,
        village_or_area, business_name, gstin, address, city, district, state,
        distance_km, rating, verified
      )
      VALUES ($1, $2, $3, $4, 'kitchen', $5, $6, $7, $8, $9, $10, $11, $12, 0.0, 4.85, TRUE)
      RETURNING *`,
      [
        String(full_name).trim(),
        cleanUsername,
        cleanEmail,
        passwordHash,
        cleanPhone,
        String(city).trim(),
        String(business_name).trim(),
        cleanGstin,
        String(address).trim(),
        String(city).trim(),
        String(district).trim(),
        String(state).trim(),
      ]
    );

    const user = insertRes.rows[0];
    const token = signToken(user);
    setAuthCookie(res, token);

    return res.status(201).json({
      message: 'Kitchen registered successfully.',
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

async function loginKitchen(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const emailValidation = validateEmailFormat(email);
    if (!emailValidation.valid) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    const cleanEmail = emailValidation.email.toLowerCase();

    const result = await db.query(
      'SELECT * FROM users WHERE LOWER(email) = LOWER($1)',
      [cleanEmail]
    );
    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(String(password), user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (user.role !== 'kitchen') {
      return res.status(403).json({
        error: 'Access denied. This login is restricted to registered kitchen accounts.',
      });
    }

    const token = signToken(user);
    setAuthCookie(res, token);

    return res.json({
      message: 'Kitchen login successful.',
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

async function getKitchenAnalytics(req, res, next) {
  try {
    const userId = req.user.user_id || req.user.id;
    const { range = '30d', startDate, endDate } = req.query;

    let start;
    let end = new Date();
    end.setHours(23, 59, 59, 999);

    if (range === 'custom' && startDate && endDate) {
      start = new Date(startDate);
      end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
        return res.status(400).json({ error: 'Invalid custom date range.' });
      }
    } else {
      start = new Date();
      if (range === '7d') start.setDate(start.getDate() - 7);
      else if (range === '3m') start.setMonth(start.getMonth() - 3);
      else if (range === '6m') start.setMonth(start.getMonth() - 6);
      else start.setDate(start.getDate() - 30);
      start.setHours(0, 0, 0, 0);
    }

    const summaryRes = await db.query(
      `SELECT
         COUNT(*)::int AS total_orders,
         COALESCE(SUM(total_inr), 0)::numeric(12,2) AS total_purchase_amount,
         COALESCE(AVG(total_inr), 0)::numeric(12,2) AS average_order_value,
         COUNT(*) FILTER (WHERE status != 'Delivered')::int AS pending_orders,
         COUNT(*) FILTER (WHERE status = 'Delivered')::int AS completed_orders
       FROM orders
       WHERE kitchen_id = $1 AND created_at >= $2 AND created_at <= $3`,
      [userId, start.toISOString(), end.toISOString()]
    );
    const s = summaryRes.rows[0] || {};

    const monthlyRes = await db.query(
      `SELECT
         TO_CHAR(DATE_TRUNC('month', created_at), 'Mon YYYY') AS month,
         DATE_TRUNC('month', created_at) AS month_date,
         COUNT(*)::int AS order_count,
         COALESCE(SUM(total_inr), 0)::numeric(12,2) AS total_spent
       FROM orders
       WHERE kitchen_id = $1 AND created_at >= $2 AND created_at <= $3
       GROUP BY DATE_TRUNC('month', created_at)
       ORDER BY month_date ASC`,
      [userId, start.toISOString(), end.toISOString()]
    );

    const statusRes = await db.query(
      `SELECT status, COUNT(*)::int AS count
       FROM orders
       WHERE kitchen_id = $1 AND created_at >= $2 AND created_at <= $3
       GROUP BY status
       ORDER BY count DESC`,
      [userId, start.toISOString(), end.toISOString()]
    );

    const categoryRes = await db.query(
      `SELECT
         COALESCE(p.category, 'Other') AS category,
         COALESCE(SUM(oi.line_total_inr), 0)::numeric(12,2) AS total_spent,
         COALESCE(SUM(oi.quantity_kg), 0)::numeric(10,2) AS total_kg
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       LEFT JOIN produce_listings p ON p.id = oi.produce_id
       WHERE o.kitchen_id = $1 AND o.created_at >= $2 AND o.created_at <= $3
       GROUP BY COALESCE(p.category, 'Other')
       ORDER BY total_spent DESC`,
      [userId, start.toISOString(), end.toISOString()]
    );

    const cropsRes = await db.query(
      `SELECT
         oi.crop_name_en AS crop_name,
         COALESCE(SUM(oi.quantity_kg), 0)::numeric(10,2) AS total_kg,
         COALESCE(SUM(oi.line_total_inr), 0)::numeric(12,2) AS total_spent
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.kitchen_id = $1 AND o.created_at >= $2 AND o.created_at <= $3
       GROUP BY oi.crop_name_en
       ORDER BY total_kg DESC
       LIMIT 6`,
      [userId, start.toISOString(), end.toISOString()]
    );

    return res.json({
      summary: {
        total_orders: Number(s.total_orders || 0),
        total_purchase_amount: Number(s.total_purchase_amount || 0),
        average_order_value: Number(s.average_order_value || 0),
        pending_orders: Number(s.pending_orders || 0),
        completed_orders: Number(s.completed_orders || 0),
      },
      monthly_spending: monthlyRes.rows.map((r) => ({
        month: r.month,
        order_count: Number(r.order_count || 0),
        total_spent: Number(r.total_spent || 0),
      })),
      orders_by_status: statusRes.rows.map((r) => ({
        status: r.status,
        count: Number(r.count || 0),
      })),
      category_breakdown: categoryRes.rows.map((r) => ({
        category: r.category,
        total_spent: Number(r.total_spent || 0),
        total_kg: Number(r.total_kg || 0),
      })),
      top_crops: cropsRes.rows.map((r) => ({
        crop_name: r.crop_name,
        total_kg: Number(r.total_kg || 0),
        total_spent: Number(r.total_spent || 0),
      })),
    });
  } catch (err) {
    return next(err);
  }
}

async function getKitchenProfile(req, res, next) {
  try {
    const userId = req.user.user_id || req.user.id;
    const result = await db.query(
      `SELECT user_id, full_name, email, phone, business_name, address,
              city, district, state, gstin, role, verified, created_at
       FROM users
       WHERE user_id = $1 AND role = 'kitchen'`,
      [userId]
    );
    const profile = result.rows[0];
    if (!profile) {
      return res.status(404).json({ error: 'Kitchen profile not found.' });
    }
    return res.json({ profile });
  } catch (err) {
    return next(err);
  }
}

async function updateKitchenProfile(req, res, next) {
  try {
    const userId = req.user.user_id || req.user.id;
    const {
      business_name,
      full_name,
      phone,
      address,
      city,
      district,
      state,
      gstin,
    } = req.body;

    if (
      !business_name ||
      !full_name ||
      !phone ||
      !address ||
      !city ||
      !district ||
      !state
    ) {
      return res.status(400).json({
        error:
          'Kitchen name, owner full name, phone, address, city, district, and state are required.',
      });
    }

    const cleanPhone = String(phone).trim();
    const digitsOnly = cleanPhone.replace(/[\s\-+()]/g, '');
    if (!/^(\+?91)?[6-9]\d{9}$/.test(digitsOnly) && !/^\d{10,15}$/.test(digitsOnly)) {
      return res.status(400).json({
        error: 'Please enter a valid 10-digit phone number.',
      });
    }

    const cleanGstin = gstin ? String(gstin).trim().toUpperCase() : null;
    if (cleanGstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(cleanGstin)) {
      return res.status(400).json({
        error: 'Invalid GSTIN format. Must be a valid 15-character GSTIN.',
      });
    }

    const result = await db.query(
      `UPDATE users
       SET business_name = $1,
           full_name = $2,
           phone = $3,
           address = $4,
           city = $5,
           district = $6,
           state = $7,
           village_or_area = $5,
           gstin = $8
       WHERE user_id = $9 AND role = 'kitchen'
       RETURNING user_id, full_name, email, phone, business_name, address,
                 city, district, state, gstin, role, verified, created_at`,
      [
        String(business_name).trim(),
        String(full_name).trim(),
        cleanPhone,
        String(address).trim(),
        String(city).trim(),
        String(district).trim(),
        String(state).trim(),
        cleanGstin,
        userId,
      ]
    );

    const profile = result.rows[0];
    if (!profile) {
      return res.status(404).json({ error: 'Kitchen profile not found.' });
    }

    return res.json({
      message: 'Kitchen profile updated successfully.',
      profile,
    });
  } catch (err) {
    return next(err);
  }
}

async function getKitchenDashboard(req, res, next) {
  try {
    const userId = req.user.user_id || req.user.id;

    const profileRes = await db.query(
      `SELECT user_id, full_name, email, phone, business_name, address,
              city, district, state, gstin, role, verified, created_at
       FROM users
       WHERE user_id = $1 AND role = 'kitchen'`,
      [userId]
    );
    const profile = profileRes.rows[0];
    if (!profile) {
      return res.status(404).json({ error: 'Kitchen profile not found.' });
    }

    const statsRes = await db.query(
      `SELECT
         COUNT(*)::int AS total_orders,
         COUNT(*) FILTER (WHERE status != 'Delivered')::int AS pending_orders,
         COUNT(*) FILTER (WHERE status = 'Delivered')::int AS completed_orders,
         COALESCE(SUM(total_inr), 0)::numeric(12,2) AS total_purchase_amount
       FROM orders
       WHERE kitchen_id = $1`,
      [userId]
    );
    const statsRow = statsRes.rows[0] || {};

    const recentOrdersRes = await db.query(
      `SELECT id, order_code, status, total_inr, total_weight_kg, delivery_slot, delivery_date, created_at
       FROM orders
       WHERE kitchen_id = $1
       ORDER BY created_at DESC
       LIMIT 5`,
      [userId]
    );

    return res.json({
      profile,
      stats: {
        total_orders: Number(statsRow.total_orders || 0),
        pending_orders: Number(statsRow.pending_orders || 0),
        completed_orders: Number(statsRow.completed_orders || 0),
        total_purchase_amount: Number(statsRow.total_purchase_amount || 0),
      },
      recent_orders: recentOrdersRes.rows || [],
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  sanitizeUser,
  register,
  registerKitchen,
  login,
  loginKitchen,
  logout,
  getMe,
  getKitchenProfile,
  updateKitchenProfile,
  getKitchenDashboard,
  getKitchenAnalytics,
};
