// Express application factory. Separated from server.js so Supertest can
// test the full app in-process without binding a network port.
const path = require('path');
const express = require('express');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const SqliteStore = require('better-sqlite3-session-store')(session);
const PgSession = require('connect-pg-simple')(session);
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

const { isPostgres, getPgPool, getDb } = require('./db/database');
const { helmetMiddleware, doubleCsrfProtection, invalidCsrfTokenError, attachCsrfToken } = require('./middleware/security');
const { attachUser } = require('./middleware/auth');

const authRoutes = require('./routes/authRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const placementRoutes = require('./routes/placementRoutes');
const logRoutes = require('./routes/logRoutes');
const supervisionRoutes = require('./routes/supervisionRoutes');
const formRoutes = require('./routes/formRoutes');
const evaluationRoutes = require('./routes/evaluationRoutes');
const reportRoutes = require('./routes/reportRoutes');
const managementRoutes = require('./routes/managementRoutes');
const profileRoutes = require('./routes/profileRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const messageRoutes = require('./routes/messageRoutes');
const adminRoutes = require('./routes/adminRoutes');

function createApp() {
  const app = express();
  const usePg = isPostgres();
  const sessionStore = usePg
    ? new PgSession({
        pool: getPgPool(),
        schemaName: 'digital_leap',
        tableName: 'session',
        createTableIfMissing: true,
      })
    : new SqliteStore({
        client: getDb(),
        expired: { clear: process.env.NODE_ENV !== 'test', intervalMs: 15 * 60 * 1000 },
      });

  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));
  app.set('trust proxy', 1);

  // 1. Security HTTP headers
  app.use(helmetMiddleware);

  // 2. Static assets + 100% offline local vendor assets (fonts & Chart.js from node_modules)
  app.use(express.static(path.join(__dirname, 'public')));
  app.use('/assets', express.static(path.join(__dirname, 'assets')));
  app.use('/vendor/fonts/fraunces', express.static(path.join(__dirname, 'node_modules/@fontsource/fraunces')));
  app.use('/vendor/fonts/plus-jakarta-sans', express.static(path.join(__dirname, 'node_modules/@fontsource/plus-jakarta-sans')));
  app.use('/vendor/fonts/ibm-plex-sans', express.static(path.join(__dirname, 'node_modules/@fontsource/ibm-plex-sans')));
  app.use('/vendor/fonts/ibm-plex-mono', express.static(path.join(__dirname, 'node_modules/@fontsource/ibm-plex-mono')));
  app.use('/vendor/chartjs', express.static(path.join(__dirname, 'node_modules/chart.js/dist')));

  // 3. Request body parsing
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(express.json({ limit: '2mb' }));

  // 4. Persistent SQLite-backed sessions (httpOnly, sameSite=lax)
  const cookieSecure = process.env.COOKIE_SECURE === 'true';
  const sessionSecret = process.env.SESSION_SECRET || 'dev-session-secret-change-in-env';
  app.use(
    session({
      name: 'leap.sid',
      secret: sessionSecret,
      resave: false,
      saveUninitialized: true, // ensures req.sessionID is stable for CSRF binding before login
      store: sessionStore,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: cookieSecure,
        maxAge: 8 * 60 * 60 * 1000, // 8 hours
      },
    })
  );

  app.use(cookieParser());

  // 5. Template globals
  app.use((req, res, next) => {
    res.locals.appName = 'Digital LEAP Internship Management System';
    res.locals.projectSlug = 'Digital-Leap-Internship-Management-System';
    res.locals.officialTitle = 'Database and Technical Architecture Design for the Digital LEAP Internship Management System';
    res.locals.currentPath = req.path;
    next();
  });

  // 6. Attach signed-in user + CSRF token & protection
  app.use(attachUser);
  app.use(attachCsrfToken);
  app.use(doubleCsrfProtection);

  // 7. Routes
  app.use('/', dashboardRoutes);
  app.use('/', authRoutes);
  app.use('/', placementRoutes);
  app.use('/', logRoutes);
  app.use('/', supervisionRoutes);
  app.use('/', formRoutes);
  app.use('/', evaluationRoutes);
  app.use('/', reportRoutes);
  app.use('/', managementRoutes);
  app.use('/', profileRoutes);
  app.use('/', notificationRoutes);
  app.use('/', messageRoutes);
  app.use('/', adminRoutes);

  // 8. 404 handler
  app.use((req, res) => {
    res.status(404).render('errors/404', {
      title: 'Page Not Found',
      message: 'The page you requested does not exist.',
    });
  });

  // 9. Central error handler (including clean 403 for invalid/missing CSRF tokens)
  app.use((err, req, res, next) => {
    if (err === invalidCsrfTokenError || err.code === 'EBADCSRFTOKEN') {
      return res.status(403).render('errors/403', {
        title: 'Security Token Error',
        message: 'Your form security token was missing or expired. Please go back, refresh the page, and submit again.',
      });
    }
    if (process.env.NODE_ENV !== 'test') {
      console.error(err);
    }
    res.status(500).render('errors/500', {
      title: 'Server Error',
      message: 'Something went wrong while processing your request.',
    });
  });

  return app;
}

module.exports = { createApp };
