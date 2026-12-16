const test = require('node:test');
const assert = require('node:assert/strict');
const { syncDriverAvailability } = require('../src/services/driverAvailability');

function createClient(activeDeliveries = 0) {
  const calls = [];
  return {
    calls,
    async query(sql, params) {
      calls.push({ sql, params });
      if (sql.includes('SELECT COALESCE(o.driver_id')) return { rows: [{ driver_id: 52 }] };
      if (sql.includes('COUNT(DISTINCT o.id)')) return { rows: [{ active_deliveries: activeDeliveries }] };
      if (sql.includes('INSERT INTO driver_profiles')) return { rows: [] };
      throw new Error(`Unexpected query: ${sql}`);
    },
  };
}

test('pickup workflow changes the assigned driver to ON_DELIVERY', async () => {
  const client = createClient();
  await syncDriverAvailability(client, 800, true);
  const update = client.calls.find((call) => call.sql.includes('INSERT INTO driver_profiles'));
  assert.deepEqual(update.params, [52, 'on_delivery']);
});

test('drop-off workflow remains ON_DELIVERY when other assignments are active', async () => {
  const client = createClient(1);
  await syncDriverAvailability(client, 800, false);
  const update = client.calls.find((call) => call.sql.includes('INSERT INTO driver_profiles'));
  assert.deepEqual(update.params, [52, 'on_delivery']);
});

test('drop-off workflow restores AVAILABLE when no active assignments remain', async () => {
  const client = createClient();
  await syncDriverAvailability(client, 800, false);
  const update = client.calls.find((call) => call.sql.includes('INSERT INTO driver_profiles'));
  assert.deepEqual(update.params, [52, 'available']);
});
