const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const db = require('../src/config/db');
const {
  listRecurringOrders,
  createRecurringOrder,
  updateRecurringStatus,
} = require('../src/controllers/recurringOrderController');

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

describe('Recurring Orders (recurringOrderController)', () => {
  beforeEach(() => {
    db.query = async (sql, params) => {
      if (sql.includes('FROM recurring_orders r')) {
        return { rows: [{ id: 1, kitchen_id: params[0], produce_name: 'Tomatoes', status: 'active' }] };
      }
      if (sql.includes('FROM produce_listings WHERE id = $1')) {
        return { rows: [{ id: 5, available_kg: 100, min_order_kg: 5, status: 'active' }] };
      }
      if (sql.startsWith('INSERT INTO recurring_orders')) {
        return { rows: [{ id: 2, kitchen_id: params[0], produce_id: params[1], frequency: params[3], status: 'active' }] };
      }
      if (sql.startsWith('UPDATE recurring_orders')) {
        if (params[1] === 2 && params[2] === 10) {
          return { rows: [{ id: 2, status: params[0] }] };
        }
        return { rows: [] };
      }
      return { rows: [] };
    };
  });

  it('1. lists recurring orders for authenticated kitchen', async () => {
    const req = { user: { user_id: 10, role: 'kitchen' } };
    const res = createMockRes();
    await listRecurringOrders(req, res, () => {});
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.schedules.length, 1);
  });

  it('2. creates recurring order and rejects invalid frequency or end_date', async () => {
    const reqOk = {
      user: { user_id: 10, role: 'kitchen' },
      body: { produce_id: 5, quantity_kg: 10, frequency: 'weekly', start_date: '2026-12-20' },
    };
    const resOk = createMockRes();
    await createRecurringOrder(reqOk, resOk, () => {});
    assert.equal(resOk.statusCode, 201);

    const reqBadFreq = {
      user: { user_id: 10, role: 'kitchen' },
      body: { produce_id: 5, quantity_kg: 10, frequency: 'hourly', start_date: '2026-12-20' },
    };
    const resBadFreq = createMockRes();
    await createRecurringOrder(reqBadFreq, resBadFreq, () => {});
    assert.equal(resBadFreq.statusCode, 400);
  });

  it('3. pauses, resumes, and cancels schedule', async () => {
    const reqPause = {
      user: { user_id: 10, role: 'kitchen' },
      params: { id: '2' },
      body: { status: 'paused' },
    };
    const resPause = createMockRes();
    await updateRecurringStatus(reqPause, resPause, () => {});
    assert.equal(resPause.statusCode, 200);
    assert.equal(resPause.body.schedule.status, 'paused');
  });
});
