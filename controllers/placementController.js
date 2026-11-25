// Internship Applications & Placements controller.
const { validationResult } = require('express-validator');
const { getDb } = require('../db/database');
const userModel = require('../models/userModel');
const placementModel = require('../models/placementModel');
const { checkEligibility } = require('../models/eligibility');
const { logAudit } = require('../models/auditModel');
const { setFlash } = require('../middleware/auth');

function listPlacements(req, res) {
  const db = getDb();
  const user = req.user;
  const organizations = db.prepare("SELECT * FROM organizations WHERE status = 'Approved' ORDER BY name").all();
  const mentors = db.prepare("SELECT id, full_name, email FROM users WHERE role = 'mentor' AND is_active = 1 ORDER BY full_name").all();
  const supervisors = db.prepare("SELECT id, full_name, organization_id FROM users WHERE role = 'supervisor' AND is_active = 1 ORDER BY full_name").all();
  const semesterStart = (db.prepare("SELECT value FROM settings WHERE key = 'semester_start_date'").get() || { value: '2026-09-07' }).value;

  if (user.role === 'student') {
    const student = userModel.findStudentByUserId(user.id);
    const eligibility = checkEligibility(student);
    const placement = placementModel.getPlacementByStudentId(student.id);
    return res.render('placements/index', {
      title: 'My Internship Placement',
      student,
      eligibility,
      placement,
      placements: placement ? [placement] : [],
      organizations,
      mentors,
      supervisors,
      semesterStart,
    });
  }

  const placements = db.prepare(`
    SELECT pl.*, u.full_name AS student_name, s.student_no, s.credits_completed, s.gpa, s.on_probation,
           o.name AS org_name, m.full_name AS mentor_name
    FROM placements pl
    JOIN students s ON s.id = pl.student_id
    JOIN users u ON u.id = s.user_id
    JOIN organizations o ON o.id = pl.organization_id
    LEFT JOIN users m ON m.id = pl.mentor_id
    ORDER BY CASE pl.status WHEN 'Pending' THEN 0 WHEN 'Approved' THEN 1 WHEN 'Active' THEN 2 ELSE 3 END, pl.id DESC
  `).all();

  return res.render('placements/index', {
    title: 'Applications & Placements',
    student: null,
    eligibility: null,
    placement: null,
    placements,
    organizations,
    mentors,
    supervisors,
    semesterStart,
  });
}

function createApplication(req, res) {
  const db = getDb();
  const student = userModel.findStudentByUserId(req.user.id);
  const eligibility = checkEligibility(student);

  // Enforce eligibility at the server before accepting an application.
  if (!eligibility.eligible) {
    return res.status(403).render('errors/403', {
      title: 'Ineligible for Placement',
      message: `Application blocked — you are not eligible: ${eligibility.reasons.join(' ')}`,
    });
  }

  const existing = db.prepare("SELECT id FROM placements WHERE student_id = ? AND status IN ('Pending','Approved','Active')").get(student.id);
  if (existing) {
    setFlash(req, 'warning', 'You already have an open or active placement.');
    return res.redirect('/placements');
  }

  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    setFlash(req, 'error', errors.array().map((e) => e.msg).join(' '));
    return res.redirect('/placements');
  }

  const { organization_id, track, placement_choice, position_title, department, supervisor_name, supervisor_position, start_date, end_date, motivation } = req.body;
  if (end_date <= start_date) {
    setFlash(req, 'error', 'End date must be after start date.');
    return res.redirect('/placements');
  }

  const info = db.prepare(`
    INSERT INTO placements (student_id, organization_id, track, placement_choice, position_title, department,
      supervisor_name, supervisor_position, start_date, end_date, motivation, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')
  `).run(
    student.id,
    Number(organization_id),
    track,
    placement_choice || 'Committee',
    position_title.trim(),
    department.trim(),
    (supervisor_name || '').trim() || null,
    (supervisor_position || '').trim() || null,
    start_date,
    end_date,
    (motivation || '').trim()
  );

  logAudit({
    user: req.user,
    action: 'PLACEMENT_APPLIED',
    entity: 'placements',
    entityId: info.lastInsertRowid,
    details: `Submitted ${track} placement application (${position_title}).`,
    ip: req.ip,
  });

  setFlash(req, 'success', 'Internship application submitted and awaiting LEAP Coordinator approval.');
  res.redirect('/placements');
}

function decidePlacement(req, res) {
  const db = getDb();
  const id = Number(req.params.id);
  const { status, mentor_id, supervisor_id, coordinator_comment } = req.body;
  const allowed = ['Approved', 'Active', 'Completed', 'Rejected'];
  if (!allowed.includes(status)) {
    setFlash(req, 'error', 'Invalid placement status.');
    return res.redirect('/placements');
  }

  const existing = db.prepare('SELECT id FROM placements WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).render('errors/404', { title: 'Not Found', message: 'Placement not found.' });
  }

  db.prepare(`
    UPDATE placements
    SET status = ?,
        mentor_id = COALESCE(?, mentor_id),
        supervisor_id = COALESCE(?, supervisor_id),
        coordinator_comment = ?,
        approved_by = ?,
        approved_at = datetime('now')
    WHERE id = ?
  `).run(
    status,
    mentor_id ? Number(mentor_id) : null,
    supervisor_id ? Number(supervisor_id) : null,
    (coordinator_comment || '').trim() || null,
    req.user.id,
    id
  );

  logAudit({
    user: req.user,
    action: `PLACEMENT_${status.toUpperCase()}`,
    entity: 'placements',
    entityId: id,
    details: `Coordinator set status to ${status}. ${coordinator_comment || ''}`.trim(),
    ip: req.ip,
  });

  setFlash(req, 'success', `Placement #${id} updated to ${status}.`);
  res.redirect('/placements');
}

module.exports = { listPlacements, createApplication, decidePlacement };
