// Entry point: starts the HTTP server for Digital-Leap-Internship-Management-System.
// Automatically uses SQLite locally and PostgreSQL on Render (when DATABASE_URL is set).
const { createApp } = require('./app');
const { isPostgres, initDatabase } = require('./db/database');
const { seedDatabase } = require('./db/seed');

const port = Number(process.env.PORT || 3000);

(async () => {
  await initDatabase();
  if (process.env.AUTO_SEED !== 'false') {
    await seedDatabase();
  }

  const app = createApp();
  app.listen(port, () => {
    const engine = isPostgres() ? 'PostgreSQL' : 'SQLite';
    console.log(`Digital LEAP Internship Management System running at http://localhost:${port} (${engine})`);
  });
})().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
