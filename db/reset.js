// Rebuilds the local SQLite database from scratch and runs seed.js.
// Usage: npm run reset-db
const fs = require('fs');
const { isPostgres, resolveDbPath, closeDb } = require('./database');
const { seedDatabase } = require('./seed');

(async () => {
  if (isPostgres()) {
    console.log('DATABASE_URL is set (PostgreSQL mode). Running idempotent seed...');
    const res = await seedDatabase();
    console.log(res.skipped ? 'PostgreSQL already seeded.' : `PostgreSQL seeded (${res.totalLogs} daily log entries).`);
    await closeDb();
    return;
  }

  const dbFile = resolveDbPath();
  await closeDb();

  if (dbFile !== ':memory:') {
    for (const suffix of ['', '-wal', '-shm']) {
      const target = dbFile + suffix;
      if (fs.existsSync(target)) fs.unlinkSync(target);
    }
  }

  await seedDatabase();
  console.log('Database reset and re-seeded:', dbFile);
  await closeDb();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
