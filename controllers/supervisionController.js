// Academic Supervision controller: Week 3 mentor contact & Weeks 7-11 site visits.
const { getDb } = require('../db/database');
const placementModel = require('../models/placementModel');
const { logAudit } = require('../models/auditModel');
const { setFlash, canAccessPlacement } = require('../middleware/auth');

function listSupervision(req, res) {
  const db = getDb();
  const user = req.user;

  const basePlacementSql = `
    SELECT pl.id, pl.track, pl.status, pl.start_date, u.full_name AS student_name, s.student_no, o.name AS org_name
    FROM placements pl
    JOIN students s ON s.id = pl.student_id
    JOIN users u ON u.id = s.user_id
    JOIN organizations o ON o.id = pl.organization_id
  `;
  const placements = user.role === 'mentor'
    ? db.prepare(basePlacementSql + ' WHERE pl.mentor_id = ? ORDER BY pl.id DESC').all(user.id)
    : db.prepare(basePlacementSql + ' ORDER BY pl.id DESC').all();

  const recSql = `
    SELECT sr.*, u.full_name AS student_name, s.student_no, o.name AS org_name, m.full_name AS mentor_name
    FROM supervision_records sr
    JOIN placements pl ON pl.id = sr.placement_id
    JOIN students s ON s.id = pl.student_id
    JOIN users u ON u.id = s.user_id
    JOIN organizations o ON o.id = pl.organization_id
    JOIN users m ON m.id = sr.mentor_id
  `;
  const records = user.role === 'mentor'
    ? db.prepare(recSql + ' WHERE sr.mentor_id = ? ORDER BY sr.record_date DESC, sr.id DESC').all(user.id)
    : db.prepare(recSql + ' ORDER BY sr.record_date DESC, sr.id DESC').all();

  res.render('supervision/index', {
    title: 'Mentor Supervision & Site Visits',
    placements,
    records,
  });
}

function createSupervisionRecord(req, res) {
  const db = getDb();
  const { placement_id, record_type, week_no, record_date, method, notes, score } = req.body;
  const placement = placementModel.getPlacementById(Number(placement_id));

  if (!placement || !canAccessPlacement(req.user, placement)) {
    return res.status(403).render('errors/403', { title: 'Access Denied', message: 'Not authorised to log supervision for this placement.' });
  }
  if (!['Week3_Contact', 'Site_Visit'].includes(record_type)) {
    setFlash(req, 'error', 'Choose Week 3 Contact or Site Visit (Weeks 7–11).');
    return res.redirect('/supervision');
  }
  const wk = Number(week_no);
  if (record_type === 'Site_Visit' && (wk < 7 || wk > 11)) {
    setFlash(req, 'error', 'Site visits must be recorded in Weeks 7 to 11 per the LEAP schedule.');
    return res.redirect('/supervision');
  }
  if (!String(notes || '').trim()) {
    setFlash(req, 'error', 'Supervision notes are required.');
    return res.redirect('/supervision');
  }

  const parsedScore = score !== '' && score !== undefined ? Number(score) : null;
  const info = db.prepare(`
    INSERT INTO supervision_records (placement_id, mentor_id, record_type, week_no, record_date, method, notes, score)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(placement.id, req.user.id, record_type, wk, record_date, method || 'In person', notes.trim(), parsedScore);

  logAudit({
    user: req.user,
    action: record_type === 'Site_Visit' ? 'SITE_VISIT_RECORDED' : 'WEEK3_CONTACT_RECORDED',
    entity: 'supervision_records',
    entityId: info.lastInsertRowid,
    details: `${record_type} in Week ${wk} for ${placement.student_name}.`,
    ip: req.ip,
  });

  setFlash(req, 'success', `${record_type === 'Site_Visit' ? 'Site visit' : 'Week 3 mentor contact'} saved.`);
  res.redirect('/supervision');
}

module.exports = { listSupervision, createSupervisionRecord };
