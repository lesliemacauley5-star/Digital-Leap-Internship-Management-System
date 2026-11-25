// Central configuration. Secrets come from .env (never hard-coded in source).
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const root = path.join(__dirname, '..');
const isTest = process.env.NODE_ENV === 'test';

module.exports = {
  root,
  isTest,
  isProduction: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT || 3000),
  // In tests we use a throwaway in-memory database so real data is never touched.
  dbPath: isTest ? ':memory:' : path.resolve(root, process.env.DB_PATH || 'data/leap.db'),
  uploadDir: path.resolve(root, process.env.UPLOAD_DIR || (isTest ? 'uploads/test' : 'uploads')),
  sessionSecret: process.env.SESSION_SECRET || (isTest ? 'test-only-secret' : null),
  // Cookies are only marked "secure" when served over HTTPS (set COOKIE_SECURE=true behind TLS).
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  bcryptRounds: isTest ? 4 : Number(process.env.BCRYPT_ROUNDS || 12),
};
