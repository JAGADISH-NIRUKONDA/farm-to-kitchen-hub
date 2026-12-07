const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('../src/config/db');

/**
 * Applies schema.sql and seeds PostgreSQL with bcrypt-hashed demo accounts
 * (amaravati_kitchen, ramesh_farm, suresh_driver, jagadish_admin — password: password123)
 * and regional Namburu / Mangalagiri / Tenali / Guntur supply-chain data.
 */
async function seedDatabase({ closePool = true } = {}) {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const seedPath = path.join(__dirname, 'seed.sql');

  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  let seedSql = fs.readFileSync(seedPath, 'utf8');

  // Generate fresh bcryptjs hash for 'password123' at runtime
  const demoHash = await bcrypt.hash('password123', 10);
  seedSql = seedSql.replace(
    /\$2a\$10\$N9444IlBxhuxsT2npxfmRuU8w2vse\/L1G1CsGlMeiBT5w4bJ5dx\/G/g,
    demoHash
  );

  const client = await db.getClient();
  try {
    console.log('Applying PostgreSQL schema...');
    await client.query(schemaSql);
    console.log('Seeding demo users and Andhra Pradesh farm-to-kitchen data...');
    await client.query(seedSql);
    console.log('Seed completed successfully!');
  } finally {
    client.release();
    if (closePool) {
      await db.pool.end();
    }
  }
}

if (require.main === module) {
  seedDatabase().catch((err) => {
    console.error('Database seed failed:', err);
    process.exit(1);
  });
}

module.exports = { seedDatabase };
