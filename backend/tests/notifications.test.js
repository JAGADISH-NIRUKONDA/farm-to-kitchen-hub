const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const db = require('../src/config/db');
const {
  listNotifications,
  markNotificationRead,
  markAllRead,
} = require('../src/controllers/notificationController');

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
}

describe('Order Status Notifications (notificationController)', () => {
  beforeEach(() => {
    db.query = async (sql, params) => {
      if (sql.includes('FROM notifications')) {
        return {
          rows: [
            { id: 1, order_id: 101, title: 'Order Shipped', message: 'ORD-101 is In Transit', is_read: false },
            { id: 2, order_id: 100, title: 'Order Delivered', message: 'ORD-100 delivered', is_read: true },
          ],
        };
      }
      if (sql.startsWith('UPDATE notifications\n       SET is_read = TRUE')) {
        return { rows: params[0] === 1 && params[1] === 10 ? [{ id: 1, is_read: true }] : [] };
      }
      return { rows: [] };
    };
  });

  it('1. lists notifications with unread count', async () => {
    const req = { user: { user_id: 10, role: 'kitchen' } };
    const res = createMockRes();
    await listNotifications(req, res, () => {});
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.notifications.length, 2);
    assert.equal(res.body.unread_count, 1);
  });

  it('2. marks single notification and all notifications as read', async () => {
    const reqOne = { user: { user_id: 10, role: 'kitchen' }, params: { id: '1' } };
    const resOne = createMockRes();
    await markNotificationRead(reqOne, resOne, () => {});
    assert.equal(resOne.statusCode, 200);
    assert.equal(resOne.body.notification.is_read, true);

    const reqAll = { user: { user_id: 10, role: 'kitchen' } };
    const resAll = createMockRes();
    await markAllRead(reqAll, resAll, () => {});
    assert.equal(resAll.statusCode, 200);
  });
});
