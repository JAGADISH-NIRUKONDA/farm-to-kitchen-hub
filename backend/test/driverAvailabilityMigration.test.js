const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const databaseDir = path.join(__dirname, '..', 'database');
const migration = fs.readFileSync(path.join(databaseDir, 'migration_054_driver_availability.sql'), 'utf8');
const schema = fs.readFileSync(path.join(databaseDir, 'schema.sql'), 'utf8');

test('availability migration adds ON_DELIVERY to the existing constraint idempotently', () => {
  assert.match(migration, /DROP CONSTRAINT IF EXISTS driver_profiles_availability_status_check/i);
  assert.match(migration, /CHECK \(availability_status IN \('available', 'unavailable', 'on_delivery'\)\)/i);
  assert.match(schema, /availability_status IN \('available', 'unavailable', 'on_delivery'\)/i);
});
