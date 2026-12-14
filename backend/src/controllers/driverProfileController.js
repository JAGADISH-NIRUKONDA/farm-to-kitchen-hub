const db = require('../config/db');
const sendApiSuccess = require('../utils/apiSuccessResponse');
const sendApiError = require('../middleware/apiErrorResponse');

const EDITABLE_FIELDS = new Set([
  'full_name', 'phone', 'email', 'vehicle_type', 'vehicle_registration',
  'license_number', 'village_or_city',
]);
const PROTECTED_FIELDS = new Set([
  'user_id', 'id', 'role', 'verification_status', 'verified', 'verified_at',
  'verified_by', 'password', 'password_hash',
]);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[\d\s().-]+$/;

function normalizePhone(value) {
  const digits = value.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  return digits.length >= 11 && digits.length <= 15 ? `+${digits}` : null;
}

function validateProfileUpdate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a JSON object.' };
  }

  const keys = Object.keys(body);
  const protectedField = keys.find((field) => PROTECTED_FIELDS.has(field));
  if (protectedField) return { error: `The ${protectedField} field cannot be changed.` };

  const unknownField = keys.find((field) => !EDITABLE_FIELDS.has(field));
  if (unknownField) return { error: `Unsupported profile field: ${unknownField}.` };
  if (keys.length === 0) return { error: 'Provide at least one profile field to update.' };

  const updates = {};
  for (const field of keys) {
    if (typeof body[field] !== 'string' || !body[field].trim()) {
      return { error: `${field} must be a non-empty string.` };
    }
    updates[field] = body[field].trim();
  }

  const limits = {
    full_name: 120,
    phone: 20,
    email: 150,
    vehicle_type: 40,
    vehicle_registration: 20,
    license_number: 40,
    village_or_city: 120,
  };
  for (const [field, value] of Object.entries(updates)) {
    if (value.length > limits[field]) return { error: `${field} exceeds the maximum supported length.` };
  }

  if (updates.email) {
    updates.email = updates.email.toLowerCase();
    if (!EMAIL_PATTERN.test(updates.email)) return { error: 'Enter a valid email address.' };
  }
  if (updates.phone) {
    if (!PHONE_PATTERN.test(updates.phone) || !normalizePhone(updates.phone)) {
      return { error: 'Enter a valid phone number.' };
    }
    updates.phone = normalizePhone(updates.phone);
  }
  if (updates.vehicle_registration) {
    updates.vehicle_registration = updates.vehicle_registration.toUpperCase().replace(/[\s-]/g, '');
    if (!/^[A-Z0-9]{4,20}$/.test(updates.vehicle_registration)) {
      return { error: 'Enter a valid vehicle registration number.' };
    }
  }
  if (updates.license_number) {
    updates.license_number = updates.license_number.toUpperCase().replace(/[\s-]/g, '');
    if (!/^[A-Z0-9]{6,40}$/.test(updates.license_number)) {
      return { error: 'Enter a valid driving licence number.' };
    }
  }

  return { updates };
}

function serializeProfile(user, profile) {
  return {
    user_id: user.user_id,
    full_name: user.full_name,
    phone: user.phone,
    email: user.email,
    vehicle_type: profile.vehicle_type,
    vehicle_registration: profile.vehicle_registration,
    license_number: profile.license_number,
    village_or_city: user.village_or_area,
    verification_status: profile.verification_status || 'pending',
  };
}

function requireDriver(req, res) {
  if (!req.user || !req.user.user_id) {
    sendApiError(res, 401, 'Authentication required.', { code: 'AUTHENTICATION_REQUIRED' });
    return false;
  }
  if (req.user.role !== 'driver') {
    sendApiError(res, 403, 'Access denied. Required role: driver.', { code: 'FORBIDDEN' });
    return false;
  }
  return true;
}

async function getProfile(req, res, next) {
  if (!requireDriver(req, res)) return;
  try {
    const result = await db.query(
      `SELECT u.user_id, u.full_name, u.phone, u.email, u.village_or_area,
              dp.vehicle_type, dp.vehicle_registration, dp.license_number,
              COALESCE(dp.verification_status,
                       CASE WHEN u.verified THEN 'verified' ELSE 'pending' END) AS verification_status
       FROM users u
       LEFT JOIN driver_profiles dp ON dp.driver_id = u.user_id
       WHERE u.user_id = $1 AND u.role = 'driver'`,
      [req.user.user_id]
    );
    if (!result.rows.length) {
      return sendApiError(res, 404, 'Driver profile not found.', { code: 'PROFILE_NOT_FOUND' });
    }
    const row = result.rows[0];
    return sendApiSuccess(res, {
      message: 'Driver profile retrieved.',
      data: { profile: serializeProfile(row, row) },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateProfile(req, res, next) {
  if (!requireDriver(req, res)) return;
  const { updates, error } = validateProfileUpdate(req.body);
  if (error) return sendApiError(res, 400, error, { code: 'VALIDATION_ERROR' });

  let client;
  let transactionStarted = false;
  try {
    client = await db.getClient();
    await client.query('BEGIN');
    transactionStarted = true;

    const userResult = await client.query(
      `SELECT user_id, full_name, phone, email, village_or_area
       FROM users WHERE user_id = $1 AND role = 'driver' FOR UPDATE`,
      [req.user.user_id]
    );
    if (!userResult.rows.length) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return sendApiError(res, 404, 'Driver profile not found.', { code: 'PROFILE_NOT_FOUND' });
    }

    const duplicateEmail = updates.email
      ? await client.query(
          'SELECT user_id FROM users WHERE user_id <> $1 AND LOWER(email) = $2',
          [req.user.user_id, updates.email]
        )
      : { rows: [] };
    if (duplicateEmail.rows.length) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return sendApiError(res, 409, 'An account with this email already exists.', { code: 'DUPLICATE_EMAIL' });
    }

    const duplicatePhone = updates.phone
      ? await client.query(
          `SELECT user_id FROM users
           WHERE user_id <> $1 AND role = 'driver'
             AND (regexp_replace(phone, '[^0-9]', '', 'g') = $2
                  OR (length(regexp_replace(phone, '[^0-9]', '', 'g')) = 10
                      AND regexp_replace(phone, '[^0-9]', '', 'g') = RIGHT($2, 10)))`,
          [req.user.user_id, updates.phone.replace(/\D/g, '')]
        )
      : { rows: [] };
    if (duplicatePhone.rows.length) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return sendApiError(res, 409, 'A driver with this phone number already exists.', { code: 'DUPLICATE_PHONE' });
    }

    const duplicateVehicle = updates.vehicle_registration
      ? await client.query(
          'SELECT driver_id FROM driver_profiles WHERE driver_id <> $1 AND UPPER(vehicle_registration) = $2',
          [req.user.user_id, updates.vehicle_registration]
        )
      : { rows: [] };
    if (duplicateVehicle.rows.length) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return sendApiError(res, 409, 'A driver with this vehicle registration already exists.', { code: 'DUPLICATE_VEHICLE' });
    }

    const duplicateLicense = updates.license_number
      ? await client.query(
          'SELECT driver_id FROM driver_profiles WHERE driver_id <> $1 AND UPPER(license_number) = $2',
          [req.user.user_id, updates.license_number]
        )
      : { rows: [] };
    if (duplicateLicense.rows.length) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return sendApiError(res, 409, 'A driver with this licence number already exists.', { code: 'DUPLICATE_LICENSE' });
    }

    const userUpdate = await client.query(
      `UPDATE users SET
         full_name = COALESCE($2, full_name),
         phone = COALESCE($3, phone),
         email = COALESCE($4, email),
         village_or_area = COALESCE($5, village_or_area)
       WHERE user_id = $1 AND role = 'driver'
       RETURNING user_id, full_name, phone, email, village_or_area`,
      [req.user.user_id, updates.full_name || null, updates.phone || null,
        updates.email || null, updates.village_or_city || null]
    );
    const profileUpdate = await client.query(
      `INSERT INTO driver_profiles (driver_id, role, vehicle_type, vehicle_registration, license_number)
       VALUES ($1, 'driver', $2, $3, $4)
       ON CONFLICT (driver_id) DO UPDATE SET
         vehicle_type = COALESCE(EXCLUDED.vehicle_type, driver_profiles.vehicle_type),
         vehicle_registration = COALESCE(EXCLUDED.vehicle_registration, driver_profiles.vehicle_registration),
         license_number = COALESCE(EXCLUDED.license_number, driver_profiles.license_number),
         updated_at = NOW()
       RETURNING vehicle_type, vehicle_registration, license_number, verification_status`,
      [req.user.user_id, updates.vehicle_type || null,
        updates.vehicle_registration || null, updates.license_number || null]
    );

    await client.query('COMMIT');
    transactionStarted = false;
    return sendApiSuccess(res, {
      message: 'Driver profile updated.',
      data: { profile: serializeProfile(userUpdate.rows[0], profileUpdate.rows[0]) },
    });
  } catch (err) {
    if (transactionStarted && client) {
      try { await client.query('ROLLBACK'); } catch (_) { /* preserve the original error */ }
    }
    if (err.code === '23505') {
      return sendApiError(res, 409, 'A profile field conflicts with an existing record.', { code: 'DUPLICATE_RECORD' });
    }
    return next(err);
  } finally {
    if (client) client.release();
  }
}

module.exports = { getProfile, updateProfile, validateProfileUpdate };
