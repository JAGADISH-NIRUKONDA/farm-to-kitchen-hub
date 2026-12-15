const { randomUUID } = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { signToken, setAuthCookie } = require('../middleware/auth');
const { sanitizeUser } = require('./authController');
const validateEmailFormat = require('../utils/validateEmailFormat');

const PHONE_PATTERN = /^\+?[\d\s().-]+$/;

function normalizePhone(value) {
  const digits = value.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  return digits.length >= 11 && digits.length <= 15 ? `+${digits}` : null;
}

function validateDriver(body) {
  const fields = [
    'full_name', 'phone', 'email', 'password', 'vehicle_type',
    'vehicle_registration', 'license_number', 'village_or_city',
  ];
  const missing = fields.filter((field) => !String(body[field] ?? '').trim());
  if (missing.length) return `Required fields: ${missing.join(', ')}.`;

  const values = Object.fromEntries(fields.map((field) => [field, String(body[field]).trim()]));
  if (values.full_name.length > 120 || values.vehicle_type.length > 40 ||
      values.vehicle_registration.length > 20 || values.license_number.length > 40 ||
      values.village_or_city.length > 120) {
    return 'One or more fields exceed the maximum supported length.';
  }
  if (values.password.length < 8) return 'Password must be at least 8 characters long.';
  const emailValidation = validateEmailFormat(values.email);
  if (!emailValidation.valid || emailValidation.email.length > 150) return 'Enter a valid email address.';
  values.email = emailValidation.email.toLowerCase();
  if (!PHONE_PATTERN.test(values.phone) || !normalizePhone(values.phone)) return 'Enter a valid phone number.';
  values.phone = normalizePhone(values.phone);
  values.vehicle_registration = values.vehicle_registration.toUpperCase().replace(/[\s-]/g, '');
  values.license_number = values.license_number.toUpperCase().replace(/[\s-]/g, '');
  if (!values.vehicle_registration || !values.license_number) return 'Enter valid vehicle and licence numbers.';
  return values;
}

async function registerDriver(req, res, next) {
  const driver = validateDriver(req.body || {});
  if (typeof driver === 'string') return res.status(400).json({ error: driver });

  let client;
  let transactionStarted = false;
  try {
    client = await db.getClient();
    await client.query('BEGIN');
    transactionStarted = true;

    const duplicateUser = await client.query(
      `SELECT email, phone FROM users
       WHERE LOWER(email) = $1
          OR (role = 'driver' AND (
            regexp_replace(phone, '[^0-9]', '', 'g') = $2
            OR (length(regexp_replace(phone, '[^0-9]', '', 'g')) = 10
                AND regexp_replace(phone, '[^0-9]', '', 'g') = RIGHT($2, 10))
          ))`,
      [driver.email, driver.phone.replace(/\D/g, '')]
    );
    if (duplicateUser.rows.some((row) => row.email && row.email.toLowerCase() === driver.email)) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    if (duplicateUser.rows.some((row) => row.phone && normalizePhone(row.phone) === driver.phone)) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(409).json({ error: 'An account with this phone number already exists.' });
    }

    const duplicateLicense = await client.query(
      'SELECT driver_id FROM driver_profiles WHERE license_number = $1',
      [driver.license_number]
    );
    if (duplicateLicense.rows.length) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(409).json({ error: 'A driver with this licence number already exists.' });
    }

    const passwordHash = await bcrypt.hash(driver.password, 10);
    const username = `driver_${randomUUID().replace(/-/g, '')}`;
    const userResult = await client.query(
      `INSERT INTO users (
        full_name, username, email, password_hash, role, phone,
        village_or_area, business_name, distance_km, verified
      ) VALUES ($1, $2, $3, $4, 'driver', $5, $6, $1, 0, FALSE)
      RETURNING *`,
      [driver.full_name, username, driver.email, passwordHash, driver.phone, driver.village_or_city]
    );
    const user = userResult.rows[0];
    const profileResult = await client.query(
      `INSERT INTO driver_profiles (driver_id, vehicle_type, vehicle_registration, license_number)
       VALUES ($1, $2, $3, $4)
       RETURNING verification_status`,
      [user.user_id, driver.vehicle_type, driver.vehicle_registration, driver.license_number]
    );

    await client.query('COMMIT');
    transactionStarted = false;

    const token = signToken(user);
    setAuthCookie(res, token);
    return res.status(201).json({
      message: 'Driver registration submitted for verification.',
      token,
      user: sanitizeUser(user),
      verification_status: profileResult.rows[0].verification_status,
    });
  } catch (err) {
    if (transactionStarted && client) {
      try { await client.query('ROLLBACK'); } catch (_) { /* preserve the original error */ }
    }
    if (err.code === '23505') {
      return res.status(409).json({ error: 'A driver with one of these details already exists.' });
    }
    return next(err);
  } finally {
    if (client) client.release();
  }
}

module.exports = { registerDriver };
