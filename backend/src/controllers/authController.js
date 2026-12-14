const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { signToken, setAuthCookie, clearAuthCookie } = require('../middleware/auth');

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

module.exports = {
  sanitizeUser,
  register,
  login,
  logout,
  getMe,
};
