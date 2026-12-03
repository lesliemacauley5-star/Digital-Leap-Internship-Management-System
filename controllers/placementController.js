// Internship Applications & Placements controller (dual SQLite / PostgreSQL).
const { validationResult } = require('express-validator');
const { queryOne, queryAll, execute } = require('../db/database');
const userModel = require('../models/userModel');
const placementModel = require('../models/placementModel');
const { checkEligibility } = require('../models/eligibility');
const { logAudit } = require('../models/auditModel');
const { createNotification, notifyRole } = require('../models/notificationModel');
const { setFlash } = require('../middleware/auth');

async function listPlacements(req, res) {
  const user = req.user;
  const organizations = await queryAll("SELECT * FROM organizations WHERE status = 'Approved' ORDER BY name");
  const mentors = await queryAll("SELECT id, full_name, email FROM users WHERE role = 'mentor' AND is_active = 1 ORDER BY full_name");
  const supervisors = await queryAll("SELECT id, full_name, organization_id FROM users WHERE role = 'supervisor' AND is_active = 1 ORDER BY full_name");
  const semRow = await queryOne("SELECT value FROM settings WHERE key = 'semester_start_date'");
  const semesterStart = (semRow && semRow.value) || '2026-09-07';

  if (user.role === 'student') {
    const student = await userModel.findStudentByUserId(user.id);
    const eligibility = checkEligibility(student);
    const placement = await placementModel.getPlacementByStudentId(student.id);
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

  const placements = await queryAll(`
    SELECT pl.*, u.full_name AS student_name, s.student_no, s.credits_completed, s.gpa, s.on_probation,
           o.name AS org_name, m.full_name AS mentor_name
    FROM placements pl
    JOIN students s ON s.id = pl.student_id
    JOIN users u ON u.id = s.user_id
    JOIN organizations o ON o.id = pl.organization_id
    LEFT JOIN users m ON m.id = pl.mentor_id
    ORDER BY CASE pl.status WHEN 'Pending' THEN 0 WHEN 'Approved' THEN 1 WHEN 'Active' THEN 2 ELSE 3 END, pl.id DESC
  `);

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

async function createApplication(req, res) {
  const student = await userModel.findStudentByUserId(req.user.id);
  const eligibility = checkEligibility(student);

  if (!eligibility.eligible) {
    return res.status(403).render('errors/403', {
      title: 'Ineligible for Placement',
      message: `Application blocked — you are not eligible: ${eligibility.reasons.join(' ')}`,
    });
  }

  const existing = await queryOne("SELECT id FROM placements WHERE student_id = ? AND status IN ('Pending','Approved','Active')", [student.id]);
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

  const info = await execute(`
    INSERT INTO placements (student_id, organization_id, track, placement_choice, position_title, department,
      supervisor_name, supervisor_position, start_date, end_date, motivation, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')
  `, [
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
    (motivation || '').trim(),
  ]);

  await logAudit({
    user: req.user,
    action: 'PLACEMENT_APPLIED',
    entity: 'placements',
    entityId: info.lastInsertRowid,
    details: `Submitted ${track} placement application (${position_title}).`,
    ip: req.ip,
  });

  await notifyRole('coordinator', {
    title: 'New Placement Application',
    message: `${req.user.full_name} applied for ${position_title} (${track} track).`,
    link: '/placements',
    excludeUserId: req.user.id,
  });

  setFlash(req, 'success', 'Internship application submitted and awaiting LEAP Coordinator approval.');
  res.redirect('/placements');
}

async function decidePlacement(req, res) {
  const id = Number(req.params.id);
  const { status, mentor_id, supervisor_id, coordinator_comment } = req.body;
  const allowed = ['Approved', 'Active', 'Completed', 'Rejected'];
  if (!allowed.includes(status)) {
    setFlash(req, 'error', 'Invalid placement status.');
    return res.redirect('/placements');
  }

  const existing = await queryOne('SELECT id FROM placements WHERE id = ?', [id]);
  if (!existing) {
    return res.status(404).render('errors/404', { title: 'Not Found', message: 'Placement not found.' });
  }

  await execute(`
    UPDATE placements
    SET status = ?,
        mentor_id = COALESCE(?, mentor_id),
        supervisor_id = COALESCE(?, supervisor_id),
        coordinator_comment = ?,
        approved_by = ?,
        approved_at = datetime('now')
    WHERE id = ?
  `, [
    status,
    mentor_id ? Number(mentor_id) : null,
    supervisor_id ? Number(supervisor_id) : null,
    (coordinator_comment || '').trim() || null,
    req.user.id,
    id,
  ]);

  await logAudit({
    user: req.user,
    action: `PLACEMENT_${status.toUpperCase()}`,
    entity: 'placements',
    entityId: id,
    details: `Coordinator set status to ${status}. ${coordinator_comment || ''}`.trim(),
    ip: req.ip,
  });

  const updatedPlacement = await placementModel.getPlacementById(id);
  if (updatedPlacement && updatedPlacement.student_user_id) {
    await createNotification({
      userId: updatedPlacement.student_user_id,
      title: `Placement Status: ${status}`,
      message: `Your placement at ${updatedPlacement.org_name} was updated to ${status}.${coordinator_comment ? ' Note: ' + coordinator_comment.trim() : ''}`,
      link: '/placements',
    });
  }
  if (mentor_id) {
    await createNotification({
      userId: Number(mentor_id),
      title: 'New Intern Assigned',
      message: `You have been assigned as Academic Mentor for ${updatedPlacement ? updatedPlacement.student_name : 'an intern'}.`,
      link: '/dashboard',
    });
  }

  setFlash(req, 'success', `Placement #${id} updated to ${status}.`);
  res.redirect('/placements');
}

module.exports = { listPlacements, createApplication, decidePlacement };
