const db = require('../config/db');

async function requireVerifiedDriver(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (req.user.role !== 'driver') return next();

  try {
    const result = await db.query(
      `SELECT COALESCE(dp.verification_status,
                       CASE WHEN u.verified THEN 'verified' ELSE 'pending' END) AS verification_status
       FROM users u
       LEFT JOIN driver_profiles dp ON dp.driver_id = u.user_id
       WHERE u.user_id = $1 AND u.role = 'driver'`,
      [req.user.user_id]
    );
    if (!result.rows.length) {
      return res.status(404).json({ error: 'Driver account not found.' });
    }
    if (result.rows[0].verification_status !== 'verified') {
      return res.status(403).json({
        error: 'Driver verification is required before delivery operations.',
        code: 'DRIVER_VERIFICATION_REQUIRED',
      });
    }
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = { requireVerifiedDriver };
