// Admin & Coordinator management controller (dual SQLite / PostgreSQL).
const { validationResult } = require('express-validator');
const userModel = require('../models/userModel');
const { validatePasswordStrength } = require('../models/eligibility');
const { logAudit } = require('../models/auditModel');
const { setFlash } = require('../middleware/auth');

async function showAdminUsers(req, res) {
  res.render('admin/users', {
    title: 'Users & Host Organisations',
    users: await userModel.listAllUsersForAdmin(),
    organizations: await userModel.listAllOrganizations(),
    faculties: await userModel.listFaculties(),
  });
}

async function createStaffAccount(req, res) {
  const form = req.body || {};
  const valErrors = validationResult(req).array().map((e) => e.msg);
  const pwCheck = validatePasswordStrength(form.password);
  if (!pwCheck.valid) valErrors.push(pwCheck.message);

  if (form.role === 'admin' && req.user.role !== 'admin') {
    valErrors.push('Only an Admin can create another Admin account.');
  }
  if (await userModel.findUserByEmail(form.email)) {
    valErrors.push('An account with that email address already exists.');
  }

  if (valErrors.length > 0) {
    setFlash(req, 'error', valErrors[0]);
    return res.redirect('/admin/users');
  }

  const newId = await userModel.createStaffUser({
    email: form.email,
    password: form.password,
    full_name: form.full_name,
    role: form.role,
    phone: form.phone,
    faculty_id: form.faculty_id || null,
    organization_id: form.organization_id || null,
  });

  await logAudit({
    user: req.user,
    action: 'STAFF_USER_CREATED',
    entity: 'users',
    entityId: newId,
    details: `Created ${form.role} account for ${form.full_name} (${form.email}).`,
    ip: req.ip,
  });

  setFlash(req, 'success', `Created ${form.role} account for ${form.full_name}.`);
  res.redirect('/admin/users');
}

async function toggleUserStatus(req, res) {
  const targetId = Number(req.params.id);
  if (targetId === req.user.id) {
    setFlash(req, 'error', 'You cannot deactivate your own account.');
    return res.redirect('/admin/users');
  }
  const target = await userModel.findUserById(targetId);
  if (!target) {
    setFlash(req, 'error', 'User account not found.');
    return res.redirect('/admin/users');
  }
  const nextActive = !target.is_active;
  await userModel.toggleUserActive(targetId, nextActive);

  await logAudit({
    user: req.user,
    action: nextActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    entity: 'users',
    entityId: targetId,
    details: `${nextActive ? 'Activated' : 'Deactivated'} account ${target.email}.`,
    ip: req.ip,
  });

  setFlash(req, 'success', `${target.full_name} has been ${nextActive ? 'activated' : 'deactivated'}.`);
  res.redirect('/admin/users');
}

async function unlockAccount(req, res) {
  const targetId = Number(req.params.id);
  const target = await userModel.findUserById(targetId);
  if (!target) {
    setFlash(req, 'error', 'User account not found.');
    return res.redirect('/admin/users');
  }
  await userModel.unlockUserAccount(targetId);

  await logAudit({
    user: req.user,
    action: 'USER_UNLOCKED',
    entity: 'users',
    entityId: targetId,
    details: `Unlocked account ${target.email}.`,
    ip: req.ip,
  });

  setFlash(req, 'success', `Account unlocked for ${target.full_name}.`);
  res.redirect('/admin/users');
}

async function createHostOrg(req, res) {
  const form = req.body || {};
  const valErrors = validationResult(req).array().map((e) => e.msg);
  if (valErrors.length > 0) {
    setFlash(req, 'error', valErrors[0]);
    return res.redirect('/admin/users');
  }
  try {
    const orgId = await userModel.createOrganization(form);
    await logAudit({
      user: req.user,
      action: 'ORGANIZATION_CREATED',
      entity: 'organizations',
      entityId: orgId,
      details: `Added host organisation "${form.name}" (${form.sector}).`,
      ip: req.ip,
    });
    setFlash(req, 'success', `Added host organisation "${form.name}".`);
  } catch (err) {
    setFlash(req, 'error', 'Could not add organisation (that name may already exist).');
  }
  res.redirect('/admin/users');
}

async function showSettings(req, res) {
  res.render('admin/settings', {
    title: 'Semester & Eligibility Settings',
    settings: await userModel.getAllSettings(),
  });
}

async function saveSettings(req, res) {
  const allowedKeys = ['semester_start_date', 'semester_label', 'report_deadline', 'min_credits', 'min_gpa', 'pass_mark'];
  const updates = {};
  for (const key of allowedKeys) {
    if (typeof req.body[key] === 'string' && req.body[key].trim() !== '') {
      updates[key] = req.body[key].trim();
    }
  }

  if (updates.min_credits && (Number(updates.min_credits) < 0 || Number(updates.min_credits) > 200)) {
    setFlash(req, 'error', 'Minimum credits must be between 0 and 200.');
    return res.redirect('/admin/settings');
  }
  if (updates.min_gpa && (Number(updates.min_gpa) < 0 || Number(updates.min_gpa) > 4)) {
    setFlash(req, 'error', 'Minimum GPA must be between 0.00 and 4.00.');
    return res.redirect('/admin/settings');
  }
  if (updates.pass_mark && (Number(updates.pass_mark) < 0 || Number(updates.pass_mark) > 100)) {
    setFlash(req, 'error', 'Pass mark must be between 0 and 100.');
    return res.redirect('/admin/settings');
  }

  await userModel.updateSettings(updates);
  await logAudit({
    user: req.user,
    action: 'SETTINGS_UPDATED',
    entity: 'settings',
    details: `Updated system settings: ${Object.keys(updates).join(', ')}.`,
    ip: req.ip,
  });

  setFlash(req, 'success', 'Semester & eligibility settings saved.');
  res.redirect('/admin/settings');
}

module.exports = {
  showAdminUsers,
  createStaffAccount,
  toggleUserStatus,
  unlockAccount,
  createHostOrg,
  showSettings,
  saveSettings,
};
