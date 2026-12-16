const test = require('node:test');
const assert = require('node:assert/strict');
const { PICKUP_STEPS, nextPickupStatus, latestPickupEvent } = require('../src/lib/driverPickupProgress');

test('pickup progress exposes the ordered workflow and next sequential step', () => {
  assert.deepEqual(PICKUP_STEPS, ['ASSIGNED', 'ARRIVED_AT_FARM', 'PICKUP_IN_PROGRESS', 'PICKED_UP']);
  assert.equal(nextPickupStatus('ASSIGNED'), 'ARRIVED_AT_FARM');
  assert.equal(nextPickupStatus('ARRIVED_AT_FARM'), 'PICKUP_IN_PROGRESS');
  assert.equal(nextPickupStatus('PICKUP_IN_PROGRESS'), 'PICKED_UP');
  assert.equal(nextPickupStatus('PICKED_UP'), null);
});

test('pickup timeline selects the latest timestamp for each repeated event', () => {
  const history = [
    { status: 'ASSIGNED', created_at: '2026-12-14T08:00:00Z' },
    { status: 'ARRIVED_AT_FARM', created_at: '2026-12-14T08:30:00Z' },
    { status: 'ARRIVED_AT_FARM', created_at: '2026-12-14T08:35:00Z' },
  ];
  assert.equal(latestPickupEvent(history, 'ARRIVED_AT_FARM').created_at, '2026-12-14T08:35:00Z');
  assert.equal(latestPickupEvent(history, 'PICKED_UP'), null);
});
