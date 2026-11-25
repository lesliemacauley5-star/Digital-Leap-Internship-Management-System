// Entry point: starts the HTTP server for Digital-Leap-Internship-Management-System.
const { createApp } = require('./app');
const { seedDatabase } = require('./db/seed');

const port = Number(process.env.PORT || 3000);

// Ensure schema exists (and seed once if database is completely empty).
seedDatabase();

const app = createApp();
app.listen(port, () => {
  console.log(`Digital LEAP Internship Management System running at http://localhost:${port}`);
});
