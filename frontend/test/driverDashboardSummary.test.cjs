const test = require('node:test');
const assert = require('node:assert/strict');
const { getLocalDateKey, summarizeDriverDeliveries } = require('../src/lib/driverDashboardSummary');

test('formats the local date as a stable YYYY-MM-DD key', () => {
  assert.equal(getLocalDateKey(new Date(2026, 11, 14)), '2026-12-14');
});

test('counts current-day, completed, and pending deliveries from API records', () => {
  const summary = summarizeDriverDeliveries([
    { delivery_date: '2026-12-14', status: 'Delivered' },
    { delivery_date: '2026-12-14', status: 'In Transit' },
    { delivery_date: '2026-12-13', status: 'Pending' },
  ], '2026-12-14');

  assert.deepEqual(summary, { today: 2, completed: 1, pending: 2 });
});

test('returns zero counts for an empty delivery list', () => {
  assert.deepEqual(summarizeDriverDeliveries([], '2026-12-14'), { today: 0, completed: 0, pending: 0 });
});
