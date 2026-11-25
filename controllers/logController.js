// Daily Log Book controller: entries, draft/submit, supervisor sign-off + lock,
// automatic weekly summaries, missing-entry warning, and typed PDF export.
const PDFDocument = require('pdfkit');
const { getDb } = require('../db/database');
const userModel = require('../models/userModel');
const placementModel = require('../models/placementModel');
const logModel = require('../models/logModel');
const { drawPdfHeader, drawPdfFooter } = require('../models/pdfHeader');
const { logAudit } = require('../models/auditModel');
const { setFlash, canAccessPlacement } = require('../middleware/auth');

function resolveTargetPlacement(req) {
  const db = getDb();
  const user = req.user;
  const requestedId = Number(req.query.placement_id || req.params.placementId || (req.body && req.body.placement_id) || 0);

  if (user.role === 'student') {
    const stu = userModel.findStudentByUserId(user.id);
    const p = stu ? placementModel.getPlacementByStudentId(stu.id) : null;
    if (!p) return { placement: null, allPlacements: [] };
    if (requestedId && requestedId !== p.id) return { forbidden: true };
    return { placement: placementModel.getPlacementById(p.id), allPlacements: [p] };
  }

  let listSql = `
    SELECT pl.id, pl.status, pl.track, pl.start_date, u.full_name AS student_name, s.student_no, o.name AS org_name
    FROM placements pl
    JOIN students s ON s.id = pl.student_id
    JOIN users u ON u.id = s.user_id
    JOIN organizations o ON o.id = pl.organization_id
  `;
  let all = [];
  if (user.role === 'mentor') {
    all = db.prepare(listSql + ' WHERE pl.mentor_id = ? ORDER BY pl.id DESC').all(user.id);
  } else if (user.role === 'supervisor') {
    all = db.prepare(listSql + ' WHERE pl.supervisor_id = ? OR (? IS NOT NULL AND pl.organization_id = ?) ORDER BY pl.id DESC').all(user.id, user.organization_id, user.organization_id);
  } else {
    all = db.prepare(listSql + ' ORDER BY pl.id DESC').all();
  }

  if (requestedId) {
    const p = placementModel.getPlacementById(requestedId);
    if (!p) return { placement: null, allPlacements: all };
    if (!canAccessPlacement(user, p)) return { forbidden: true };
    return { placement: p, allPlacements: all };
  }

  const first = all[0] ? placementModel.getPlacementById(all[0].id) : null;
  return { placement: first, allPlacements: all };
}

function showLogBook(req, res) {
  const resolved = resolveTargetPlacement(req);
  if (resolved.forbidden) {
    return res.status(403).render('errors/403', { title: 'Access Denied', message: 'You cannot access another student\'s log book.' });
  }
  const { placement, allPlacements } = resolved;
  if (!placement) {
    return res.render('logs/index', {
      title: 'Daily Log Book',
      placement: null,
      allPlacements,
      logs: [],
      summaries: [],
      weekRibbon: [],
      missingDays: [],
    });
  }

  const logs = logModel.listLogsForPlacement(placement.id);
  const summaries = logModel.listWeeklySummaries(placement.id);
  const weekRibbon = placementModel.getWeekProgressForPlacement(placement.id);

  // Reference date: either latest logged date or 4 weeks from start so seeded demo shows realistic missing-entry warnings
  const latestLogDate = logs[0] ? logs[0].log_date : placement.start_date;
  const missingDays = logModel.findMissingWorkingDays(placement.start_date, logs.map((l) => l.log_date), latestLogDate);

  res.render('logs/index', {
    title: 'Daily Log Book',
    placement,
    allPlacements,
    logs,
    summaries,
    weekRibbon,
    missingDays,
  });
}

function showNewLogForm(req, res) {
  const stu = userModel.findStudentByUserId(req.user.id);
  const placement = stu ? placementModel.getPlacementByStudentId(stu.id) : null;
  if (!placement) {
    setFlash(req, 'warning', 'You need an internship placement before creating daily log entries.');
    return res.redirect('/placements');
  }
  res.render('logs/form', {
    title: 'New Daily Log Entry',
    placement,
    entry: null,
    error: null,
  });
}

function showEditLogForm(req, res) {
  const entry = logModel.getLogById(Number(req.params.id));
  if (!entry) return res.status(404).render('errors/404', { title: 'Not Found', message: 'Log entry not found.' });
  const placement = placementModel.getPlacementById(entry.placement_id);
  if (!canAccessPlacement(req.user, placement) || req.user.role !== 'student') {
    return res.status(403).render('errors/403', { title: 'Access Denied', message: 'You can only edit your own draft/submitted entries.' });
  }
  if (entry.status === 'Approved') {
    setFlash(req, 'error', 'This log entry has been signed off by your Host Supervisor and is permanently locked.');
    return res.redirect('/logs');
  }
  res.render('logs/form', { title: 'Edit Daily Log Entry', placement, entry, error: null });
}

function saveLogEntry(req, res) {
  const db = getDb();
  const stu = userModel.findStudentByUserId(req.user.id);
  const placement = stu ? placementModel.getPlacementByStudentId(stu.id) : null;
  if (!placement) {
    return res.status(400).redirect('/placements');
  }

  const editingId = req.params.id ? Number(req.params.id) : null;
  const action = req.body.submit_action === 'submit' ? 'Submitted' : 'Draft';
  const {
    log_date, hours_worked, tasks_performed, lessons_learned, skills_gained,
    progress_notes, challenges, own_performance, strengths, weaknesses, improvements, meeting_notes,
  } = req.body;

  if (editingId) {
    const existing = logModel.getLogById(editingId);
    if (!existing || existing.placement_id !== placement.id) {
      return res.status(403).render('errors/403', { title: 'Access Denied', message: 'Cannot edit this log entry.' });
    }
    if (existing.status === 'Approved') {
      return res.status(403).render('errors/403', { title: 'Entry Locked', message: 'Signed-off log entries are locked and cannot be edited.' });
    }
  }

  const dateCheck = logModel.validateLogDate(placement.start_date, log_date);
  if (!dateCheck.valid || !String(tasks_performed || '').trim()) {
    const msg = !dateCheck.valid ? dateCheck.error : 'Tasks performed is required.';
    return res.status(400).render('logs/form', {
      title: editingId ? 'Edit Daily Log Entry' : 'New Daily Log Entry',
      placement,
      entry: { id: editingId, ...req.body },
      error: msg,
    });
  }

  const hrs = Number(hours_worked || 8);
  if (Number.isNaN(hrs) || hrs <= 0 || hrs > 16) {
    return res.status(400).render('logs/form', {
      title: editingId ? 'Edit Daily Log Entry' : 'New Daily Log Entry',
      placement,
      entry: { id: editingId, ...req.body },
      error: 'Hours worked must be between 0.5 and 16.',
    });
  }

  try {
    if (editingId) {
      db.prepare(`
        UPDATE daily_logs
        SET log_date = ?, week_no = ?, hours_worked = ?, tasks_performed = ?, lessons_learned = ?,
            skills_gained = ?, progress_notes = ?, challenges = ?, own_performance = ?, strengths = ?,
            weaknesses = ?, improvements = ?, meeting_notes = ?, status = ?, updated_at = datetime('now')
        WHERE id = ?
      `).run(
        log_date, dateCheck.weekNo, hrs, tasks_performed.trim(), (lessons_learned || '').trim(),
        (skills_gained || '').trim(), (progress_notes || '').trim(), (challenges || '').trim(),
        (own_performance || '').trim(), (strengths || '').trim(), (weaknesses || '').trim(),
        (improvements || '').trim(), (meeting_notes || '').trim(), action, editingId
      );
      logModel.syncWeeklySummary(placement.id, dateCheck.weekNo);
      logAudit({ user: req.user, action: 'LOG_UPDATED', entity: 'daily_logs', entityId: editingId, details: `Updated ${log_date} (${action}).`, ip: req.ip });
    } else {
      const info = db.prepare(`
        INSERT INTO daily_logs (placement_id, log_date, week_no, hours_worked, tasks_performed, lessons_learned,
          skills_gained, progress_notes, challenges, own_performance, strengths, weaknesses, improvements, meeting_notes, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        placement.id, log_date, dateCheck.weekNo, hrs, tasks_performed.trim(), (lessons_learned || '').trim(),
        (skills_gained || '').trim(), (progress_notes || '').trim(), (challenges || '').trim(),
        (own_performance || '').trim(), (strengths || '').trim(), (weaknesses || '').trim(),
        (improvements || '').trim(), (meeting_notes || '').trim(), action
      );
      logModel.syncWeeklySummary(placement.id, dateCheck.weekNo);
      logAudit({ user: req.user, action: 'LOG_CREATED', entity: 'daily_logs', entityId: info.lastInsertRowid, details: `Logged ${log_date} (Week ${dateCheck.weekNo}, ${action}).`, ip: req.ip });
    }
    setFlash(req, 'success', action === 'Submitted' ? `Daily log for ${log_date} submitted for supervisor sign-off.` : `Draft saved for ${log_date}.`);
    res.redirect('/logs');
  } catch (err) {
    const msg = String(err.message || '').includes('UNIQUE')
      ? `A daily log entry already exists for ${log_date}. Edit the existing entry instead.`
      : 'Could not save daily log entry.';
    return res.status(400).render('logs/form', {
      title: editingId ? 'Edit Daily Log Entry' : 'New Daily Log Entry',
      placement,
      entry: { id: editingId, ...req.body },
      error: msg,
    });
  }
}

function reviewLogEntry(req, res) {
  const db = getDb();
  const id = Number(req.params.id);
  const entry = logModel.getLogById(id);
  if (!entry) return res.status(404).render('errors/404', { title: 'Not Found', message: 'Log entry not found.' });

  const placement = placementModel.getPlacementById(entry.placement_id);
  if (!canAccessPlacement(req.user, placement)) {
    return res.status(403).render('errors/403', { title: 'Access Denied', message: 'Not authorised to review this intern\'s log.' });
  }
  if (entry.status === 'Approved') {
    setFlash(req, 'warning', 'This log entry is already signed off and locked.');
    return res.redirect(`/logs?placement_id=${placement.id}`);
  }

  const decision = req.body.decision === 'Approved' ? 'Approved' : 'Rejected';
  const comment = String(req.body.supervisor_comment || '').trim();
  if (decision === 'Rejected' && !comment) {
    setFlash(req, 'error', 'Please provide a comment explaining why the log entry is returned.');
    return res.redirect(`/logs?placement_id=${placement.id}`);
  }

  db.prepare(`
    UPDATE daily_logs
    SET status = ?, supervisor_comment = ?, signed_by = ?, signed_at = datetime('now'), updated_at = datetime('now')
    WHERE id = ?
  `).run(decision, comment || 'Verified and signed off.', req.user.id, id);

  logAudit({
    user: req.user,
    action: decision === 'Approved' ? 'LOG_SIGNED_OFF' : 'LOG_REJECTED',
    entity: 'daily_logs',
    entityId: id,
    details: `${decision} log for ${entry.log_date} (placement #${placement.id}).`,
    ip: req.ip,
  });

  setFlash(req, 'success', decision === 'Approved' ? `Entry for ${entry.log_date} signed off and locked.` : `Entry for ${entry.log_date} returned to student with feedback.`);
  res.redirect(`/logs?placement_id=${placement.id}`);
}

function exportLogbookPdf(req, res) {
  const placement = placementModel.getPlacementById(Number(req.params.placementId));
  if (!placement) return res.status(404).render('errors/404', { title: 'Not Found', message: 'Placement not found.' });
  if (!canAccessPlacement(req.user, placement)) {
    return res.status(403).render('errors/403', { title: 'Access Denied', message: 'Not authorised to export this log book.' });
  }

  const logs = logModel.listLogsForPlacement(placement.id).reverse(); // chronological
  const summaries = logModel.listWeeklySummaries(placement.id);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="LEAP-Logbook-${placement.student_no.replace(/[^A-Za-z0-9]/g, '-')}.pdf"`);

  const doc = new PDFDocument({ size: 'A4', margin: 45, bufferPages: true });
  doc.pipe(res);

  drawPdfHeader(doc, {
    documentTitle: 'TYPED INTERNSHIP LOG BOOK (WORK DIARY)',
    subtitle: 'Appendix II — Daily Record of Tasks & Weekly Summary',
  });

  // Metadata block
  doc.font('Helvetica-Bold').fontSize(9.5).text(`Student Name: `, { continued: true }).font('Helvetica').text(`${placement.student_name}   (${placement.student_no})`);
  doc.font('Helvetica-Bold').text(`Programme: `, { continued: true }).font('Helvetica').text(`${placement.programme_name} — ${placement.faculty_name}`);
  doc.font('Helvetica-Bold').text(`Host Organisation: `, { continued: true }).font('Helvetica').text(`${placement.org_name} (${placement.track} Track · ${placement.department})`);
  doc.font('Helvetica-Bold').text(`Placement Dates: `, { continued: true }).font('Helvetica').text(`${placement.start_date} to ${placement.end_date}`);
  doc.moveDown(0.8);

  // Weekly Summaries Table
  doc.font('Helvetica-Bold').fontSize(11).text('Part 1 — Automatic Weekly Summaries (Weeks 1–12)');
  doc.moveDown(0.3);
  if (summaries.length === 0) {
    doc.font('Helvetica').fontSize(9).fillColor('#575752').text('No weekly summaries recorded yet.');
  } else {
    for (const s of summaries) {
      if (doc.y > 720) { doc.addPage(); drawPdfHeader(doc, { documentTitle: 'TYPED INTERNSHIP LOG BOOK (CONTINUED)' }); }
      doc.font('Helvetica-Bold').fontSize(9).fillColor('#0B0B0C').text(`Week ${s.week_no} (${s.days_logged} days · ${s.total_hours} hrs)`);
      doc.font('Helvetica').fontSize(8.5).fillColor('#222222').text(s.summary_text || '—');
      doc.moveDown(0.35);
    }
  }

  doc.moveDown(0.6);
  doc.font('Helvetica-Bold').fontSize(11).fillColor('#0B0B0C').text('Part 2 — Chronological Daily Log Entries');
  doc.moveDown(0.3);

  for (const l of logs) {
    if (doc.y > 680) { doc.addPage(); drawPdfHeader(doc, { documentTitle: 'TYPED INTERNSHIP LOG BOOK (CONTINUED)' }); }
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#0B0B0C')
      .text(`${l.log_date}  |  Week ${l.week_no}  |  ${l.hours_worked} hrs  |  Status: ${l.status}`);
    doc.font('Helvetica').fontSize(8.5).fillColor('#222222');
    doc.text(`Tasks: ${l.tasks_performed}`);
    if (l.lessons_learned) doc.text(`Lessons learned: ${l.lessons_learned}`);
    if (l.skills_gained) doc.text(`Skills gained: ${l.skills_gained}`);
    if (l.challenges) doc.text(`Challenges: ${l.challenges}`);
    if (l.improvements) doc.text(`Improvements: ${l.improvements}`);
    if (l.meeting_notes) doc.text(`Meeting notes: ${l.meeting_notes}`);
    if (l.supervisor_comment) doc.fillColor('#166534').text(`Supervisor sign-off: ${l.supervisor_comment} (${l.signed_at || ''})`);
    doc.moveDown(0.45);
  }

  // Stamp footer on every page
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    drawPdfFooter(doc);
  }
  doc.end();
}

module.exports = {
  showLogBook,
  showNewLogForm,
  showEditLogForm,
  saveLogEntry,
  reviewLogEntry,
  exportLogbookPdf,
};
