// Security middleware: Helmet headers, CSRF protection (csrf-csrf), and login rate-limiting.
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { doubleCsrf } = require('csrf-csrf');

const cookieSecure = process.env.COOKIE_SECURE === 'true';

// Content Security Policy: everything (fonts, Chart.js, CSS, scripts) is served locally from 'self'.
const helmetMiddleware = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:'],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
    },
  },
});

// Signed Double Submit Cookie CSRF protection.
// Uses session ID as the binding identifier so tokens cannot be reused across sessions.
const csrfSecret = process.env.CSRF_SECRET || 'dev-csrf-secret-change-in-env-32-chars-min';
const {
  invalidCsrfTokenError,
  generateCsrfToken,
  doubleCsrfProtection,
} = doubleCsrf({
  getSecret: () => csrfSecret,
  getSessionIdentifier: (req) => req.sessionID || 'anon',
  cookieName: cookieSecure ? '__Host-leap.csrf' : 'leap.csrf',
  cookieOptions: {
    sameSite: 'lax',
    path: '/',
    secure: cookieSecure,
    httpOnly: true,
  },
  getCsrfTokenFromRequest: (req) => {
    if (req.body && typeof req.body._csrf === 'string') return req.body._csrf;
    if (req.headers['x-csrf-token']) return req.headers['x-csrf-token'];
    if (req.query && typeof req.query._csrf === 'string') return req.query._csrf;
    return null;
  },
});

// Attach a fresh/valid CSRF token to res.locals so every EJS form can include <input name="_csrf">.
function attachCsrfToken(req, res, next) {
  res.locals.csrfToken = generateCsrfToken(req, res);
  next();
}

// Login brute-force protection: max 15 requests per 15 minutes per IP (disabled only when explicitly bypassed).
const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 100 : 15,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).render('auth/login', {
      title: 'Sign In',
      error: 'Too many sign-in attempts from this address. Please wait 15 minutes and try again.',
      email: req.body ? req.body.email || '' : '',
    });
  },
});

module.exports = {
  helmetMiddleware,
  doubleCsrfProtection,
  invalidCsrfTokenError,
  attachCsrfToken,
  loginRateLimiter,
};
