const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const databaseDir = path.join(__dirname, '..', 'database');
const migration = fs.readFileSync(
  path.join(databaseDir, 'migration_051_driver_module_foundation.sql'),
  'utf8'
);
const schema = fs.readFileSync(path.join(databaseDir, 'schema.sql'), 'utf8');

test('driver foundation migration is additive and represented in the bootstrap schema', () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS driver_profiles/i);
  assert.ok(schema.replace(/\r\n/g, '\n').includes(migration.replace(/\r\n/g, '\n').trim()));
});

test('driver profiles reference users and constrain availability and verification state', () => {
  assert.match(migration, /role VARCHAR\(20\) NOT NULL DEFAULT 'driver' CHECK \(role = 'driver'\)/i);
  assert.match(migration, /FOREIGN KEY \(driver_id, role\)[\s\S]*REFERENCES users\(user_id, role\) ON DELETE CASCADE/i);
  assert.match(migration, /availability_status IN \('available', 'unavailable'\)/i);
  assert.match(migration, /verification_status IN \('pending', 'verified', 'rejected'\)/i);
  assert.match(migration, /verification_status = 'verified' AND verified_at IS NOT NULL/i);
  assert.match(migration, /verified_by INTEGER REFERENCES users\(user_id\) ON DELETE SET NULL/i);
});

test('driver availability and verification lookups have supporting indexes', () => {
  assert.match(migration, /idx_driver_profiles_availability[\s\S]*availability_status, driver_id/i);
  assert.match(migration, /idx_driver_profiles_verification[\s\S]*verification_status, driver_id/i);
});
