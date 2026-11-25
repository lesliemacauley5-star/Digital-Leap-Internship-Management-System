// Final Internship Report upload (PDF/DOCX validation, 10MB limit, deadline flagging)
// and mentor review controller.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { getDb } = require('../db/database');
const userModel = require('../models/userModel');
const placementModel = require('../models/placementModel');
const { logAudit } = require('../models/auditModel');
const { setFlash, canAccessPlacement } = require('../middleware/auth');

const UPLOAD_DIR = path.join(__dirname, '..', process.env.UPLOAD_DIR || 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED_MIMES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);
const ALLOWED_EXTS = new Set(['.pdf', '.docx']);
const MAX_REPORT_BYTES = 10 * 1024 * 1024; // 10 MB

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, `report-${crypto.randomBytes(12).toString('hex')}${ext}`);
  },
});

const uploadMiddleware = multer({
  storage,
  limits: { fileSize: MAX_REPORT_BYTES },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_MIMES.has(file.mimetype) || !ALLOWED_EXTS.has(ext)) {
      return cb(new Error('INVALID_FILE_TYPE: Only PDF (.pdf) and Word (.docx) files are accepted.'));
    }
    cb(null, true);
  },
}).single('report_file');

function showReports(req, res) {
  const db = getDb();
  const user = req.user;
  const deadline = (db.prepare("SELECT value FROM settings WHERE key = 'report_deadline'").get() || { value: '2026-12-18' }).value;

  if (user.role === 'student') {
    const stu = userModel.findStudentByUserId(user.id);
    const placement = stu ? placementModel.getPlacementByStudentId(stu.id) : null;
    const report = placement ? db.prepare('SELECT * FROM reports WHERE placement_id = ?').get(placement.id) : null;
    return res.render('reports/index', {
      title: 'Final Internship Report',
      placement,
      report,
      reports: report ? [report] : [],
      deadline,
    });
  }

  let sql = `
    SELECT r.*, pl.track, u.full_name AS student_name, s.student_no, o.name AS org_name
    FROM reports r
    JOIN placements pl ON pl.id = r.placement_id
    JOIN students s ON s.id = pl.student_id
    JOIN users u ON u.id = s.user_id
    JOIN organizations o ON o.id = pl.organization_id
  `;
  const reports = user.role === 'mentor'
    ? db.prepare(sql + ' WHERE pl.mentor_id = ? ORDER BY r.submitted_at DESC').all(user.id)
    : db.prepare(sql + ' ORDER BY r.submitted_at DESC').all();

  res.render('reports/index', {
    title: 'Submitted Internship Reports',
    placement: null,
    report: null,
    reports,
    deadline,
  });
}

function handleReportUpload(req, res) {
  uploadMiddleware(req, res, (err) => {
    if (err) {
      const msg = err.code === 'LIMIT_FILE_SIZE'
        ? 'File exceeds the 10 MB maximum upload limit.'
        : (err.message || 'File upload rejected.');
      return res.status(400).render('errors/403', {
        title: 'Invalid File Upload',
        message: msg,
      });
    }

    if (!req.file) {
      setFlash(req, 'error', 'Please choose a PDF or DOCX report file to upload.');
      return res.status(400).redirect('/reports');
    }

    const db = getDb();
    const stu = userModel.findStudentByUserId(req.user.id);
    const placement = stu ? placementModel.getPlacementByStudentId(stu.id) : null;
    if (!placement) {
      fs.unlinkSync(req.file.path);
      setFlash(req, 'error', 'An internship placement is required before uploading a report.');
      return res.status(400).redirect('/reports');
    }

    const deadline = (db.prepare("SELECT value FROM settings WHERE key = 'report_deadline'").get() || { value: '2026-12-18' }).value;
    const todayIso = new Date().toISOString().slice(0, 10);
    const isLate = todayIso > deadline ? 1 : 0;

    // Remove previous uploaded file if student is replacing their draft
    const prev = db.prepare('SELECT stored_name FROM reports WHERE placement_id = ?').get(placement.id);
    if (prev && prev.stored_name) {
      const oldPath = path.join(UPLOAD_DIR, prev.stored_name);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }

    db.prepare(`
      INSERT INTO reports (placement_id, original_name, stored_name, mime_type, size_bytes, deadline_date, is_late, submitted_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(placement_id) DO UPDATE SET
        original_name=excluded.original_name, stored_name=excluded.stored_name,
        mime_type=excluded.mime_type, size_bytes=excluded.size_bytes,
        deadline_date=excluded.deadline_date, is_late=excluded.is_late, submitted_at=datetime('now')
    `).run(placement.id, req.file.originalname, req.file.filename, req.file.mimetype, req.file.size, deadline, isLate);

    logAudit({
      user: req.user,
      action: 'REPORT_UPLOADED',
      entity: 'reports',
      entityId: placement.id,
      details: `Uploaded ${req.file.originalname} (${req.file.size} bytes, late=${isLate}).`,
      ip: req.ip,
    });

    setFlash(
      req,
      isLate ? 'warning' : 'success',
      isLate
        ? `Report uploaded, but flagged as LATE (submitted after deadline ${deadline}).`
        : `Internship report "${req.file.originalname}" uploaded successfully.`
    );
    res.redirect('/reports');
  });
}

function downloadReport(req, res) {
  const report = getDb().prepare('SELECT * FROM reports WHERE id = ?').get(Number(req.params.id));
  if (!report) return res.status(404).render('errors/404', { title: 'Not Found', message: 'Report file not found.' });
  const placement = placementModel.getPlacementById(report.placement_id);
  if (!canAccessPlacement(req.user, placement)) {
    return res.status(403).render('errors/403', { title: 'Access Denied', message: 'You cannot download another student\'s report.' });
  }
  const fullPath = path.join(UPLOAD_DIR, path.basename(report.stored_name));
  if (!fs.existsSync(fullPath)) {
    return res.status(404).render('errors/404', { title: 'Missing File', message: 'The uploaded file is no longer on disk.' });
  }
  res.download(fullPath, report.original_name);
}

function reviewReport(req, res) {
  const id = Number(req.params.id);
  const report = getDb().prepare('SELECT * FROM reports WHERE id = ?').get(id);
  if (!report) return res.status(404).render('errors/404', { title: 'Not Found', message: 'Report not found.' });
  const placement = placementModel.getPlacementById(report.placement_id);
  if (!canAccessPlacement(req.user, placement)) {
    return res.status(403).render('errors/403', { title: 'Access Denied', message: 'Not authorised to review this report.' });
  }

  getDb().prepare("UPDATE reports SET mentor_feedback = ?, reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ?")
    .run(String(req.body.mentor_feedback || '').trim(), req.user.id, id);

  logAudit({ user: req.user, action: 'REPORT_REVIEWED', entity: 'reports', entityId: id, details: 'Mentor added report review feedback.', ip: req.ip });
  setFlash(req, 'success', 'Report review feedback saved.');
  res.redirect('/reports');
}

module.exports = { showReports, handleReportUpload, downloadReport, reviewReport };
