const test = require('node:test');
const assert = require('node:assert/strict');
const { DELIVERY_STEPS, nextDeliveryStatus, latestDeliveryEvent } = require('../src/lib/driverDeliveryProgress');

test('delivery progress follows pickup, transit, destination, and completion order', () => {
  assert.deepEqual(DELIVERY_STEPS, ['PICKED_UP', 'IN_TRANSIT', 'ARRIVED_AT_DESTINATION', 'DELIVERED']);
  assert.equal(nextDeliveryStatus('PICKED_UP'), 'IN_TRANSIT');
  assert.equal(nextDeliveryStatus('IN_TRANSIT'), 'ARRIVED_AT_DESTINATION');
  assert.equal(nextDeliveryStatus('ARRIVED_AT_DESTINATION'), 'DELIVERED');
  assert.equal(nextDeliveryStatus('DELIVERED'), null);
});

test('delivery timeline selects the latest audit event for a status', () => {
  const history = [
    { new_status: 'IN_TRANSIT', created_at: '2026-12-14T09:00:00Z' },
    { new_status: 'ARRIVED_AT_DESTINATION', created_at: '2026-12-14T10:00:00Z' },
    { new_status: 'IN_TRANSIT', created_at: '2026-12-14T09:05:00Z' },
  ];
  assert.equal(latestDeliveryEvent(history, 'IN_TRANSIT').created_at, '2026-12-14T09:05:00Z');
  assert.equal(latestDeliveryEvent(history, 'DELIVERED'), null);
});
