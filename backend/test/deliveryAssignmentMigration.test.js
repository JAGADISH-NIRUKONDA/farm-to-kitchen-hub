const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const databaseDir = path.join(__dirname, '..', 'database');
const migration = fs.readFileSync(path.join(databaseDir, 'migration_056_delivery_assignment.sql'), 'utf8');
const schema = fs.readFileSync(path.join(databaseDir, 'schema.sql'), 'utf8');

test('assignment migration adds auditable state and preserves one delivery per order', () => {
  for (const column of ['assignment_status', 'assigned_at', 'assigned_by']) {
    assert.match(migration, new RegExp(`ADD COLUMN IF NOT EXISTS ${column}`, 'i'));
    assert.match(schema, new RegExp(`${column}`, 'i'));
  }
  assert.match(migration, /CHECK \(assignment_status IN \('unassigned', 'assigned', 'completed'\)\)/i);
  assert.match(migration, /CREATE INDEX IF NOT EXISTS idx_deliveries_assignment_status/i);
  assert.match(schema, /order_id INTEGER UNIQUE NOT NULL REFERENCES orders\(id\)/i);
});
