const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const databaseDir = path.join(__dirname, '..', 'database');
const migration = fs.readFileSync(path.join(databaseDir, 'migration_058_delivery_status.sql'), 'utf8');
const schema = fs.readFileSync(path.join(databaseDir, 'schema.sql'), 'utf8');

test('delivery status migration adds constrained lifecycle and indexed audit history', () => {
  assert.match(migration, /ADD COLUMN IF NOT EXISTS delivery_status/i);
  assert.match(migration, /ADD COLUMN IF NOT EXISTS delivery_status_updated_at/i);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS delivery_status_history/i);
  assert.match(migration, /previous_status/);
  assert.match(migration, /new_status/);
  assert.match(migration, /updated_by INTEGER NOT NULL REFERENCES users/i);
  assert.match(migration, /CREATE INDEX IF NOT EXISTS idx_delivery_status_history_delivery_time/i);
  assert.match(schema, /delivery_status_history/i);
  assert.match(schema, /ARRIVED_AT_DESTINATION/);
});
