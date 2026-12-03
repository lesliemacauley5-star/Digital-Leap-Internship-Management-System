// Participant profile controller (all roles: student, mentor, supervisor, coordinator, admin).
// Supports optional bio, headline, skills, interests, location, portfolio link,
// profile photo upload/removal, and a community participant directory.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const { validationResult } = require('express-validator');
const userModel = require('../models/userModel');
const { validatePasswordStrength } = require('../models/eligibility');
const { isValidImageFile } = require('../models/fileMagic');
const { logAudit } = require('../models/auditModel');
const { setFlash } = require('../middleware/auth');

const UPLOAD_ROOT = path.join(__dirname, '..', process.env.UPLOAD_DIR || 'uploads');
const AVATAR_DIR = path.join(UPLOAD_ROOT, 'avatars');
fs.mkdirSync(AVATAR_DIR, { recursive: true });

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const MAX_AVATAR_BYTES = 3 * 1024 * 1024; // 3 MB

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, AVATAR_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, `avatar-${crypto.randomBytes(12).toString('hex')}${ext}`);
  },
});

const avatarUpload = multer({
  storage,
  limits: { fileSize: MAX_AVATAR_BYTES },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_MIMES.has(file.mimetype) || !ALLOWED_EXTS.has(ext)) {
      return cb(new Error('Only JPG, PNG, or WebP images are accepted for profile photos.'));
    }
    cb(null, true);
  },
}).single('avatar');

function safeDeleteAvatar(filename) {
  if (!filename) return;
  const fullPath = path.join(AVATAR_DIR, path.basename(filename));
  fs.unlink(fullPath, () => {});
}

function getInitials(name) {
  const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function parseTags(str) {
  if (!str) return [];
  return String(str)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 15);
}

async function showMyProfile(req, res) {
  const profile = await userModel.findUserById(req.user.id);
  const studentRecord = profile.role === 'student' ? await userModel.findStudentByUserId(profile.id) : null;
  res.render('profile/index', {
    title: 'My Profile',
    profile,
    studentRecord,
    initials: getInitials(profile.full_name),
    skillsList: parseTags(profile.skills),
    interestsList: parseTags(profile.interests),
    errors: [],
    form: profile,
  });
}

async function updateMyProfile(req, res) {
  const form = req.body || {};
  const valErrors = validationResult(req).array().map((e) => e.msg);

  if (valErrors.length > 0) {
    const profile = await userModel.findUserById(req.user.id);
    const studentRecord = profile.role === 'student' ? await userModel.findStudentByUserId(profile.id) : null;
    return res.status(400).render('profile/index', {
      title: 'My Profile',
      profile,
      studentRecord,
      initials: getInitials(profile.full_name),
      skillsList: parseTags(form.skills),
      interestsList: parseTags(form.interests),
      errors: valErrors,
      form: { ...profile, ...form },
    });
  }

  await userModel.updateUserProfile(req.user.id, {
    full_name: form.full_name,
    phone: form.phone,
    headline: form.headline,
    bio: form.bio,
    skills: form.skills,
    interests: form.interests,
    location: form.location,
    website_url: form.website_url,
  });

  await logAudit({
    user: req.user,
    action: 'PROFILE_UPDATED',
    entity: 'users',
    entityId: req.user.id,
    details: 'Updated personal profile details.',
    ip: req.ip,
  });

  setFlash(req, 'success', 'Your profile has been updated.');
  res.redirect('/profile');
}

function uploadMyPhoto(req, res) {
  avatarUpload(req, res, async (err) => {
    if (err) {
      const msg = err.code === 'LIMIT_FILE_SIZE'
        ? 'Photo exceeds the 3 MB maximum size limit.'
        : (err.message || 'Could not upload profile photo.');
      setFlash(req, 'error', msg);
      return res.redirect('/profile');
    }

    if (!req.file) {
      setFlash(req, 'error', 'Please choose a JPG, PNG, or WebP photo to upload.');
      return res.redirect('/profile');
    }

    const ext = path.extname(req.file.filename || '').toLowerCase();
    if (!isValidImageFile(req.file.path, ext)) {
      fs.unlink(req.file.path, () => {});
      setFlash(req, 'error', 'Invalid image file signature. Please upload a real JPG, PNG, or WebP image.');
      return res.redirect('/profile');
    }

    const oldAvatar = await userModel.updateUserAvatar(req.user.id, req.file.filename);
    if (oldAvatar && oldAvatar !== req.file.filename) {
      safeDeleteAvatar(oldAvatar);
    }

    await logAudit({
      user: req.user,
      action: 'PROFILE_PHOTO_UPDATED',
      entity: 'users',
      entityId: req.user.id,
      details: `Uploaded profile photo (${req.file.mimetype}, ${Math.round(req.file.size / 1024)} KB).`,
      ip: req.ip,
    });

    setFlash(req, 'success', 'Profile photo updated.');
    res.redirect('/profile');
  });
}

async function removeMyPhoto(req, res) {
  const oldAvatar = await userModel.updateUserAvatar(req.user.id, null);
  safeDeleteAvatar(oldAvatar);

  await logAudit({
    user: req.user,
    action: 'PROFILE_PHOTO_REMOVED',
    entity: 'users',
    entityId: req.user.id,
    details: 'Removed profile photo.',
    ip: req.ip,
  });

  setFlash(req, 'success', 'Profile photo removed.');
  res.redirect('/profile');
}

async function serveAvatar(req, res) {
  const userId = Number(req.params.id);
  if (!Number.isInteger(userId) || userId < 1) {
    return res.status(404).end();
  }
  const user = await userModel.findUserById(userId);
  if (!user || !user.avatar_path) {
    return res.status(404).end();
  }
  const fullPath = path.join(AVATAR_DIR, path.basename(user.avatar_path));
  if (!fs.existsSync(fullPath)) {
    return res.status(404).end();
  }
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.sendFile(fullPath);
}

async function changeMyPassword(req, res) {
  const currentPassword = String((req.body && req.body.current_password) || '');
  const newPassword = String((req.body && req.body.new_password) || '');
  const confirmPassword = String((req.body && req.body.confirm_password) || '');

  const user = await userModel.findUserByEmail(req.user.email);
  if (!user || !bcrypt.compareSync(currentPassword, user.password_hash)) {
    setFlash(req, 'error', 'Current password is incorrect.');
    return res.redirect('/profile');
  }

  const pwCheck = validatePasswordStrength(newPassword);
  if (!pwCheck.valid) {
    setFlash(req, 'error', pwCheck.message);
    return res.redirect('/profile');
  }
  if (newPassword !== confirmPassword) {
    setFlash(req, 'error', 'New passwords do not match.');
    return res.redirect('/profile');
  }

  await userModel.changeUserPassword(req.user.id, newPassword);
  await logAudit({
    user: req.user,
    action: 'PASSWORD_CHANGED',
    entity: 'users',
    entityId: req.user.id,
    details: 'User changed their account password.',
    ip: req.ip,
  });

  setFlash(req, 'success', 'Your password has been updated.');
  res.redirect('/profile');
}

async function showDirectory(req, res) {
  const roleFilter = String(req.query.role || '').trim().toLowerCase();
  const searchQuery = String(req.query.q || '').trim();
  const validRoles = ['student', 'mentor', 'supervisor', 'coordinator', 'admin'];
  const activeFilter = validRoles.includes(roleFilter) ? roleFilter : '';
  const rawParticipants = await userModel.listParticipants(activeFilter || null, searchQuery);
  const participants = rawParticipants.map((p) => ({
    ...p,
    initials: getInitials(p.full_name),
    skillsList: parseTags(p.skills).slice(0, 5),
  }));

  res.render('profile/directory', {
    title: 'LEAP Participants Directory',
    participants,
    activeFilter,
    searchQuery,
  });
}

async function showPublicProfile(req, res) {
  const userId = Number(req.params.id);
  if (!Number.isInteger(userId) || userId < 1) {
    return res.status(404).render('errors/404', { title: 'Profile Not Found', message: 'Participant not found.' });
  }
  const profile = await userModel.findUserById(userId);
  if (!profile || !profile.is_active) {
    return res.status(404).render('errors/404', { title: 'Profile Not Found', message: 'Participant not found.' });
  }
  const studentRecord = profile.role === 'student' ? await userModel.findStudentByUserId(profile.id) : null;
  res.render('profile/view', {
    title: `${profile.full_name} — Profile`,
    profile,
    studentRecord,
    initials: getInitials(profile.full_name),
    skillsList: parseTags(profile.skills),
    interestsList: parseTags(profile.interests),
    isOwnProfile: profile.id === req.user.id,
  });
}

module.exports = {
  showMyProfile,
  updateMyProfile,
  uploadMyPhoto,
  removeMyPhoto,
  changeMyPassword,
  serveAvatar,
  showDirectory,
  showPublicProfile,
};
