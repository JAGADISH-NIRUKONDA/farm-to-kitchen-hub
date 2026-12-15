const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const databaseDir = path.join(__dirname, '..', 'database');
const migration = fs.readFileSync(path.join(databaseDir, 'migration_057_pickup_status.sql'), 'utf8');
const schema = fs.readFileSync(path.join(databaseDir, 'schema.sql'), 'utf8');

test('pickup migration adds constrained state and persistent audit history', () => {
  assert.match(migration, /ADD COLUMN IF NOT EXISTS pickup_status/i);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS pickup_status_updated_at/i);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS delivery_pickup_status_history/i);
  assert.match(migration, /REFERENCES deliveries\(id\) ON DELETE CASCADE/i);
  assert.match(migration, /INSERT INTO delivery_pickup_status_history/i);
  assert.match(migration, /CREATE INDEX IF NOT EXISTS idx_delivery_pickup_history_delivery_time/i);
  assert.match(schema, /delivery_pickup_status_history/i);
  assert.match(schema, /PICKUP_IN_PROGRESS/);
});
