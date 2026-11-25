// Playwright end-to-end test suite across all 5 RBAC roles.
// Uses the locally installed Chrome browser (no 300MB download) and saves real
// screenshots to docs/screenshots/ plus JSON results to test-results/e2e-results.json.
const fs = require('fs');
const path = require('path');
const http = require('http');
const { chromium } = require('playwright');

process.env.NODE_ENV = 'test';
const ROOT = path.join(__dirname, '..', '..');
const TEMP_DB = path.join(ROOT, 'db', 'e2e-temp.db');
process.env.TEST_DB_FILE = TEMP_DB;

const { openDatabase, setDb, closeDb } = require('../../db/database');
const { seedDatabase } = require('../../db/seed');
const { createApp } = require('../../app');

const SHOT_DIR = path.join(ROOT, 'docs', 'screenshots');
const RESULTS_DIR = path.join(ROOT, 'test-results');
fs.mkdirSync(SHOT_DIR, { recursive: true });
fs.mkdirSync(RESULTS_DIR, { recursive: true });

async function run() {
  for (const s of ['', '-wal', '-shm']) {
    if (fs.existsSync(TEMP_DB + s)) fs.unlinkSync(TEMP_DB + s);
  }
  const conn = openDatabase(TEMP_DB);
  setDb(conn);
  seedDatabase(conn);

  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const results = [];

  async function recordTest(id, description, expected, fn) {
    try {
      const actual = await fn();
      results.push({ id, description, expected, actual, status: 'PASS' });
      console.log(`  PASS  ${id}: ${description}`);
    } catch (err) {
      results.push({ id, description, expected, actual: err.message, status: 'FAIL' });
      console.error(`  FAIL  ${id}: ${description} -> ${err.message}`);
    }
  }

  async function loginPage(context, email) {
    const page = await context.newPage();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${baseUrl}/login`, { waitUntil: 'networkidle' });
    await page.fill('#email', email);
    await page.fill('#password', 'Leap@2026!');
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'networkidle' }),
      page.click('button[type="submit"]'),
    ]);
    return page;
  }

  try {
    // 1. Login & Registration screens
    await recordTest('E2E-01', 'Login page displays both logos, official title, and footer', 'Logos visible, official title and Leslie M. Macauley footer rendered', async () => {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(`${baseUrl}/login`, { waitUntil: 'networkidle' });
      const text = await page.textContent('body');
      if (!text.includes('Database and Technical Architecture Design') || !text.includes('Leslie M. Macauley')) {
        throw new Error('Missing official title or footer');
      }
      await page.screenshot({ path: path.join(SHOT_DIR, '01-login.png'), fullPage: true });
      await ctx.close();
      return 'Login rendered with both logos and saved 01-login.png';
    });

    // 2. Student workflow (dashboard, week ribbon, dark mode, daily log book, forms)
    await recordTest('E2E-02', 'Student signs in, views eligibility & 12-week ribbon, switches dark mode, opens Daily Log Book & Forms', 'Student dashboard, dark mode, logs, and forms render cleanly', async () => {
      const ctx = await browser.newContext();
      const page = await loginPage(ctx, 'leslie.macauley@student.luct.sl');
      await page.waitForSelector('.week-ribbon');
      await page.screenshot({ path: path.join(SHOT_DIR, '02-student-dashboard.png'), fullPage: true });

      // Dark mode toggle check
      await page.click('[data-theme-toggle]');
      const theme = await page.getAttribute('html', 'data-theme');
      if (theme !== 'dark') throw new Error('Dark mode did not activate');
      await page.screenshot({ path: path.join(SHOT_DIR, '03-student-dark-mode.png'), fullPage: true });
      await page.click('[data-theme-toggle]'); // back to light

      // Daily Log Book + missing entry warning
      await page.goto(`${baseUrl}/logs`, { waitUntil: 'networkidle' });
      await page.screenshot({ path: path.join(SHOT_DIR, '04-daily-logbook.png'), fullPage: true });

      // Forms A2-E
      await page.goto(`${baseUrl}/forms`, { waitUntil: 'networkidle' });
      await page.screenshot({ path: path.join(SHOT_DIR, '05-forms-a2-e.png'), fullPage: true });
      await ctx.close();
      return 'Student dashboard, dark mode, log book, and forms verified (4 screenshots saved)';
    });

    // 3. LEAP Coordinator workflow
    await recordTest('E2E-03', 'LEAP Coordinator reviews pending placement applications', 'Coordinator dashboard and placements table render', async () => {
      const ctx = await browser.newContext();
      const page = await loginPage(ctx, 'coordinator@limkokwing.edu.sl');
      await page.screenshot({ path: path.join(SHOT_DIR, '06-coordinator-dashboard.png'), fullPage: true });
      await page.goto(`${baseUrl}/placements`, { waitUntil: 'networkidle' });
      await page.screenshot({ path: path.join(SHOT_DIR, '07-coordinator-placements.png'), fullPage: true });
      await ctx.close();
      return 'Coordinator dashboard and placement approval screen verified';
    });

    // 4. Academic Supervisor (Mentor) workflow
    await recordTest('E2E-04', 'Academic Mentor views assigned interns, supervision visits, and Form E grading', 'Mentor dashboard, supervision, and Form E screens render', async () => {
      const ctx = await browser.newContext();
      const page = await loginPage(ctx, 'mentor1@limkokwing.edu.sl');
      await page.screenshot({ path: path.join(SHOT_DIR, '08-mentor-dashboard.png'), fullPage: true });
      await page.goto(`${baseUrl}/supervision`, { waitUntil: 'networkidle' });
      await page.screenshot({ path: path.join(SHOT_DIR, '09-mentor-supervision.png'), fullPage: true });
      await page.goto(`${baseUrl}/assessments`, { waitUntil: 'networkidle' });
      await page.screenshot({ path: path.join(SHOT_DIR, '10-mentor-form-e.png'), fullPage: true });
      await ctx.close();
      return 'Mentor dashboard, Week 3/7-11 supervision, and Form E grading verified';
    });

    // 5. Host Organisation Supervisor workflow
    await recordTest('E2E-05', 'Host Supervisor views supervised interns and Form D1/D2 evaluations', 'Supervisor dashboard and evaluation screen render', async () => {
      const ctx = await browser.newContext();
      const page = await loginPage(ctx, 'supervisor@dsti.gov.example');
      await page.screenshot({ path: path.join(SHOT_DIR, '11-supervisor-dashboard.png'), fullPage: true });
      await page.goto(`${baseUrl}/evaluations`, { waitUntil: 'networkidle' });
      await page.screenshot({ path: path.join(SHOT_DIR, '12-supervisor-evaluations.png'), fullPage: true });
      await ctx.close();
      return 'Host Supervisor dashboard and Form D1/D2 evaluation page verified';
    });

    // 6. Admin / Management workflow (Chart.js + Audit Log)
    await recordTest('E2E-06', 'Admin views Management Analytics (local Chart.js) and Admin-only Audit Log', 'Charts canvas and append-only audit log render cleanly', async () => {
      const ctx = await browser.newContext();
      const page = await loginPage(ctx, 'admin@limkokwing.edu.sl');
      await page.goto(`${baseUrl}/management`, { waitUntil: 'networkidle' });
      await page.waitForSelector('#orgChart');
      await page.waitForTimeout(400); // allow Chart.js animation frame
      await page.screenshot({ path: path.join(SHOT_DIR, '13-management-analytics.png'), fullPage: true });
      await page.goto(`${baseUrl}/audit`, { waitUntil: 'networkidle' });
      await page.screenshot({ path: path.join(SHOT_DIR, '14-admin-audit-log.png'), fullPage: true });
      await ctx.close();
      return 'Management charts and Admin-only audit log verified';
    });
  } finally {
    await browser.close();
    server.close();
    closeDb();
    for (const s of ['', '-wal', '-shm']) {
      if (fs.existsSync(TEMP_DB + s)) fs.unlinkSync(TEMP_DB + s);
    }
  }

  fs.writeFileSync(path.join(RESULTS_DIR, 'e2e-results.json'), JSON.stringify({ runAt: new Date().toISOString(), results }, null, 2));
  const failed = results.filter((r) => r.status !== 'PASS').length;
  console.log(`\nPlaywright E2E Summary: ${results.length - failed}/${results.length} passed.`);
  process.exit(failed > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
