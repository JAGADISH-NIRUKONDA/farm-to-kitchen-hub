const { seedDatabase } = require('../../database/seed');

seedDatabase({ closePool: true }).catch((err) => {
  console.error('Database initialization failed:', err);
  process.exit(1);
});
