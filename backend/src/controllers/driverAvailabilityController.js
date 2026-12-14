const db = require('../config/db');
const sendApiSuccess = require('../utils/apiSuccessResponse');
const sendApiError = require('../middleware/apiErrorResponse');
const { getActiveDeliveryCount } = require('../services/driverAvailability');

const USER_SELECT = `
  SELECT COALESCE(dp.availability_status, 'unavailable') AS availability_status,
         dp.availability_updated_at
  FROM users u
  LEFT JOIN driver_profiles dp ON dp.driver_id = u.user_id
  WHERE u.user_id = $1 AND u.role = 'driver'`;

function toApiAvailability(status, activeDeliveries) {
  const effectiveStatus = activeDeliveries > 0 ? 'on_delivery' : status;
  return effectiveStatus.toUpperCase();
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

async function getAvailability(req, res, next) {
  if (!requireDriver(req, res)) return;
  try {
    const result = await db.query(USER_SELECT, [req.user.user_id]);
    if (!result.rows.length) {
      return sendApiError(res, 404, 'Driver profile not found.', { code: 'PROFILE_NOT_FOUND' });
    }
    const profile = result.rows[0];
    const activeDeliveries = await getActiveDeliveryCount(db, req.user.user_id);
    return sendApiSuccess(res, {
      message: 'Driver availability retrieved.',
      data: {
        availability: {
          availability_status: toApiAvailability(profile.availability_status, activeDeliveries),
          availability_updated_at: profile.availability_updated_at || null,
          active_deliveries: activeDeliveries,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateAvailability(req, res, next) {
  if (!requireDriver(req, res)) return;
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).length !== 1 || !Object.hasOwn(body, 'availability_status')) {
    return sendApiError(res, 400, 'Provide only the availability_status field.', { code: 'VALIDATION_ERROR' });
  }
  if (typeof body.availability_status !== 'string') {
    return sendApiError(res, 400, 'availability_status must be a string.', { code: 'VALIDATION_ERROR' });
  }
  const requestedStatus = body.availability_status.trim().toUpperCase();
  if (requestedStatus === 'ON_DELIVERY') {
    return sendApiError(res, 400, 'ON_DELIVERY is controlled by the delivery workflow.', { code: 'WORKFLOW_CONTROLLED_STATUS' });
  }
  if (!['AVAILABLE', 'UNAVAILABLE'].includes(requestedStatus)) {
    return sendApiError(res, 400, 'availability_status must be AVAILABLE or UNAVAILABLE.', { code: 'VALIDATION_ERROR' });
  }

  let client;
  let transactionStarted = false;
  try {
    client = await db.getClient();
    await client.query('BEGIN');
    transactionStarted = true;

    const driverResult = await client.query(
      "SELECT user_id FROM users WHERE user_id = $1 AND role = 'driver' FOR UPDATE",
      [req.user.user_id]
    );
    if (!driverResult.rows.length) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return sendApiError(res, 404, 'Driver profile not found.', { code: 'PROFILE_NOT_FOUND' });
    }

    await client.query(
      `INSERT INTO driver_profiles (driver_id, role)
       VALUES ($1, 'driver')
       ON CONFLICT (driver_id) DO NOTHING`,
      [req.user.user_id]
    );
    const profileResult = await client.query(
      'SELECT availability_status, availability_updated_at FROM driver_profiles WHERE driver_id = $1 FOR UPDATE',
      [req.user.user_id]
    );
    const activeDeliveries = await getActiveDeliveryCount(client, req.user.user_id);
    if (activeDeliveries > 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return sendApiError(
        res,
        409,
        requestedStatus === 'UNAVAILABLE'
          ? 'You cannot go unavailable while active deliveries are assigned to you.'
          : 'Availability is controlled by the active delivery workflow.',
        { code: 'ACTIVE_DELIVERIES' }
      );
    }

    const updateResult = await client.query(
      `UPDATE driver_profiles
       SET availability_status = $1, availability_updated_at = NOW(), updated_at = NOW()
       WHERE driver_id = $2
       RETURNING availability_status, availability_updated_at`,
      [requestedStatus.toLowerCase(), req.user.user_id]
    );
    await client.query('COMMIT');
    transactionStarted = false;

    const availability = updateResult.rows[0] || profileResult.rows[0];
    return sendApiSuccess(res, {
      message: 'Driver availability updated.',
      data: {
        availability: {
          availability_status: toApiAvailability(availability.availability_status, 0),
          availability_updated_at: availability.availability_updated_at,
          active_deliveries: 0,
        },
      },
    });
  } catch (err) {
    if (transactionStarted && client) {
      try { await client.query('ROLLBACK'); } catch (_) { /* preserve original error */ }
    }
    if (err.code === '23514') {
      return sendApiError(res, 400, 'Invalid availability status.', { code: 'VALIDATION_ERROR' });
    }
    return next(err);
  } finally {
    if (client) client.release();
  }
}

module.exports = { getAvailability, updateAvailability };
