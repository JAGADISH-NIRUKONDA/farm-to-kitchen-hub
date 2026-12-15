const db = require('../config/db');

async function listNotifications(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const result = await db.query(
      `SELECT id, order_id, title, message, is_read, created_at
       FROM notifications
       WHERE kitchen_id = $1
       ORDER BY created_at DESC
       LIMIT 30`,
      [kitchenId]
    );

    const notifications = result.rows;
    const unread_count = notifications.filter((n) => !n.is_read).length;

    return res.json({ notifications, unread_count });
  } catch (err) {
    return next(err);
  }
}

async function markNotificationRead(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    const notifId = Number(req.params.id);

    if (!Number.isInteger(notifId) || notifId <= 0) {
      return res.status(400).json({ error: 'Invalid notification ID.' });
    }

    const updateRes = await db.query(
      `UPDATE notifications
       SET is_read = TRUE
       WHERE id = $1 AND kitchen_id = $2
       RETURNING id, is_read`,
      [notifId, kitchenId]
    );

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ error: 'Notification not found.' });
    }

    return res.json({ notification: updateRes.rows[0] });
  } catch (err) {
    return next(err);
  }
}

async function markAllRead(req, res, next) {
  try {
    const kitchenId = req.user.user_id || req.user.id;
    await db.query(
      `UPDATE notifications SET is_read = TRUE WHERE kitchen_id = $1 AND is_read = FALSE`,
      [kitchenId]
    );
    return res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listNotifications,
  markNotificationRead,
  markAllRead,
};
