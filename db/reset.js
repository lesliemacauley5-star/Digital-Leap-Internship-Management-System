// Rebuilds the SQLite database from scratch and runs seed.js.
// Usage: npm run reset-db
const fs = require('fs');
const { resolveDbPath, closeDb } = require('./database');
const { seedDatabase } = require('./seed');

const dbFile = resolveDbPath();
closeDb();

if (dbFile !== ':memory:') {
  for (const suffix of ['', '-wal', '-shm']) {
    const target = dbFile + suffix;
    if (fs.existsSync(target)) fs.unlinkSync(target);
  }
}

seedDatabase();
console.log('Database reset and re-seeded:', dbFile);
