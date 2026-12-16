const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', 'database');
const migration = fs.readFileSync(path.join(root, 'migration_060_proof_of_delivery.sql'), 'utf8');
const schema = fs.readFileSync(path.join(root, 'schema.sql'), 'utf8');

test('proof migration persists one constrained, indexed proof per delivery', () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS delivery_proofs/i);
  assert.match(migration, /delivery_id INTEGER NOT NULL UNIQUE REFERENCES deliveries\(id\)/i);
  assert.match(migration, /driver_id INTEGER NOT NULL REFERENCES users\(user_id\)/i);
  assert.match(migration, /recipient_name VARCHAR\(120\) NOT NULL/i);
  assert.match(migration, /confirmation_details VARCHAR\(1000\) NOT NULL/i);
  assert.match(migration, /delivered_quantity_kg NUMERIC\(10,2\) NOT NULL CHECK \(delivered_quantity_kg > 0\)/i);
  assert.match(migration, /idx_delivery_proofs_driver_time/i);
  assert.match(schema, /CREATE TABLE delivery_proofs/i);
});
