// Authentication & student registration controller.
const bcrypt = require('bcryptjs');
const { validationResult } = require('express-validator');
const userModel = require('../models/userModel');
const { checkEligibility, validatePasswordStrength } = require('../models/eligibility');
const { logAudit } = require('../models/auditModel');
const { setFlash } = require('../middleware/auth');

function showLogin(req, res) {
  if (req.user) return res.redirect('/dashboard');
  res.render('auth/login', { title: 'Sign In', error: null, email: '' });
}

function handleLogin(req, res) {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const user = userModel.findUserByEmail(email);

  if (!user || !user.is_active) {
    logAudit({ action: 'LOGIN_FAILED', entity: 'users', details: `Unknown or inactive email: ${email}`, ip: req.ip });
    return res.status(401).render('auth/login', {
      title: 'Sign In',
      error: 'Invalid email address or password.',
      email,
    });
  }

  // Enforce temporary account lockout after repeated failed attempts.
  if (userModel.isAccountLocked(user)) {
    logAudit({ user, action: 'LOGIN_BLOCKED_LOCKED', entity: 'users', entityId: user.id, details: 'Account temporarily locked after failed attempts.', ip: req.ip });
    return res.status(423).render('auth/login', {
      title: 'Sign In',
      error: `This account is temporarily locked after ${userModel.LOCKOUT_THRESHOLD} failed sign-in attempts. Try again in ${userModel.LOCKOUT_MINUTES} minutes.`,
      email,
    });
  }

  const valid = bcrypt.compareSync(password, user.password_hash);
  if (!valid) {
    const status = userModel.recordFailedLogin(user.id);
    logAudit({ user, action: 'LOGIN_FAILED', entity: 'users', entityId: user.id, details: `Wrong password (attempt ${status.attempts}).`, ip: req.ip });
    const msg = status.locked
      ? `Account locked for ${userModel.LOCKOUT_MINUTES} minutes after ${userModel.LOCKOUT_THRESHOLD} failed attempts.`
      : 'Invalid email address or password.';
    return res.status(status.locked ? 423 : 401).render('auth/login', {
      title: 'Sign In',
      error: msg,
      email,
    });
  }

  userModel.recordSuccessfulLogin(user.id);

  // Regenerate session ID on login to prevent session fixation attacks.
  req.session.regenerate((err) => {
    if (err) {
      return res.status(500).render('auth/login', { title: 'Sign In', error: 'Could not start session. Please try again.', email });
    }
    req.session.userId = user.id;
    logAudit({ user, action: 'LOGIN_SUCCESS', entity: 'users', entityId: user.id, details: `Signed in as ${user.role}.`, ip: req.ip });
    setFlash(req, 'success', `Welcome back, ${user.full_name}.`);
    req.session.save(() => res.redirect('/dashboard'));
  });
}

function showRegister(req, res) {
  if (req.user) return res.redirect('/dashboard');
  res.render('auth/register', {
    title: 'Student Registration',
    programmes: userModel.listProgrammes(),
    errors: [],
    form: {},
    eligibilityPreview: null,
  });
}

function handleRegister(req, res) {
  const programmes = userModel.listProgrammes();
  const form = req.body || {};
  const valErrors = validationResult(req).array().map((e) => e.msg);

  const pwCheck = validatePasswordStrength(form.password);
  if (!pwCheck.valid) valErrors.push(pwCheck.message);
  if (form.password !== form.confirm_password) valErrors.push('Passwords do not match.');

  if (userModel.findUserByEmail(form.email)) {
    valErrors.push('An account with that email address already exists.');
  }

  if (valErrors.length > 0) {
    return res.status(400).render('auth/register', {
      title: 'Student Registration',
      programmes,
      errors: valErrors,
      form,
      eligibilityPreview: null,
    });
  }

  try {
    const created = userModel.registerStudent({
      email: form.email,
      password: form.password,
      full_name: form.full_name,
      phone: form.phone,
      student_no: form.student_no,
      programme_id: form.programme_id,
      credits_completed: form.credits_completed,
      gpa: form.gpa,
      on_probation: form.on_probation === '1' || form.on_probation === 'on',
      funding_status: form.funding_status,
      permanent_address: form.permanent_address,
      postal_address: form.postal_address,
    });

    const elig = checkEligibility({
      credits_completed: form.credits_completed,
      gpa: form.gpa,
      on_probation: form.on_probation === '1' || form.on_probation === 'on',
    });

    logAudit({
      user: { id: created.userId, role: 'student' },
      action: 'STUDENT_REGISTERED',
      entity: 'students',
      entityId: created.studentId,
      details: `Registered ${form.student_no} (${elig.status}: ${form.credits_completed} credits, GPA ${form.gpa}).`,
      ip: req.ip,
    });

    req.session.regenerate(() => {
      req.session.userId = created.userId;
      setFlash(
        req,
        elig.eligible ? 'success' : 'warning',
        elig.eligible
          ? 'Registration complete. Automatic eligibility check passed — you may now apply for a placement.'
          : `Registration complete. Eligibility check: Ineligible (${elig.reasons.join(' ')})`
      );
      req.session.save(() => res.redirect('/dashboard'));
    });
  } catch (err) {
    const msg = String(err.message || '').includes('UNIQUE')
      ? 'That student number or email is already registered.'
      : 'Could not complete registration. Please check your inputs.';
    return res.status(400).render('auth/register', {
      title: 'Student Registration',
      programmes,
      errors: [msg],
      form,
      eligibilityPreview: null,
    });
  }
}

function handleLogout(req, res) {
  const user = req.user;
  logAudit({ user, action: 'LOGOUT', entity: 'users', entityId: user ? user.id : null, details: 'Signed out.', ip: req.ip });
  req.session.destroy(() => {
    res.clearCookie('leap.sid');
    res.redirect('/login');
  });
}

module.exports = { showLogin, handleLogin, showRegister, handleRegister, handleLogout };
