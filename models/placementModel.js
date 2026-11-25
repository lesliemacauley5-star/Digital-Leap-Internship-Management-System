// Placement and dashboard summary queries.
const { getDb } = require('../db/database');

function getPlacementByStudentId(studentId) {
  return getDb().prepare(`
    SELECT pl.*, o.name AS org_name, o.sector, o.address AS org_address, o.town AS org_town, o.phone AS org_phone,
           m.full_name AS mentor_name, m.email AS mentor_email,
           sup.full_name AS sup_account_name, sup.email AS sup_account_email
    FROM placements pl
    JOIN organizations o ON o.id = pl.organization_id
    LEFT JOIN users m ON m.id = pl.mentor_id
    LEFT JOIN users sup ON sup.id = pl.supervisor_id
    WHERE pl.student_id = ?
    ORDER BY pl.id DESC
    LIMIT 1
  `).get(studentId);
}

function getPlacementById(id) {
  return getDb().prepare(`
    SELECT pl.*, s.student_no, s.credits_completed, s.gpa, s.on_probation, s.funding_status,
           s.permanent_address, s.postal_address, s.user_id AS student_user_id,
           u.full_name AS student_name, u.email AS student_email, u.phone AS student_phone,
           p.name AS programme_name, p.code AS programme_code, f.name AS faculty_name,
           o.name AS org_name, o.sector, o.org_type, o.address AS org_address, o.town AS org_town, o.phone AS org_phone, o.fax AS org_fax,
           m.full_name AS mentor_name, m.email AS mentor_email
    FROM placements pl
    JOIN students s ON s.id = pl.student_id
    JOIN users u ON u.id = s.user_id
    JOIN programmes p ON p.id = s.programme_id
    JOIN faculties f ON f.id = p.faculty_id
    JOIN organizations o ON o.id = pl.organization_id
    LEFT JOIN users m ON m.id = pl.mentor_id
    WHERE pl.id = ?
  `).get(id);
}

function getDashboardStats() {
  const db = getDb();
  const totalStudents = db.prepare('SELECT COUNT(*) AS c FROM students').get().c;
  const activePlacements = db.prepare("SELECT COUNT(*) AS c FROM placements WHERE status IN ('Approved','Active')").get().c;
  const pendingApplications = db.prepare("SELECT COUNT(*) AS c FROM placements WHERE status = 'Pending'").get().c;
  const completedPlacements = db.prepare("SELECT COUNT(*) AS c FROM placements WHERE status = 'Completed'").get().c;
  const pendingLogs = db.prepare("SELECT COUNT(*) AS c FROM daily_logs WHERE status = 'Submitted'").get().c;
  const totalLogs = db.prepare('SELECT COUNT(*) AS c FROM daily_logs').get().c;
  const passCount = db.prepare("SELECT COUNT(*) AS c FROM assessments WHERE overall_outcome = 'Pass'").get().c;
  const failCount = db.prepare("SELECT COUNT(*) AS c FROM assessments WHERE overall_outcome = 'Fail'").get().c;
  return {
    totalStudents,
    activePlacements,
    pendingApplications,
    completedPlacements,
    pendingLogs,
    totalLogs,
    passCount,
    failCount,
  };
}

function getWeekProgressForPlacement(placementId) {
  const rows = getDb().prepare(`
    SELECT week_no,
           COUNT(*) AS total_entries,
           SUM(CASE WHEN status = 'Approved' THEN 1 ELSE 0 END) AS approved_entries,
           SUM(CASE WHEN status = 'Submitted' THEN 1 ELSE 0 END) AS submitted_entries,
           ROUND(SUM(hours_worked), 1) AS total_hours
    FROM daily_logs
    WHERE placement_id = ?
    GROUP BY week_no
  `).all(placementId);

  const byWeek = new Map(rows.map((r) => [r.week_no, r]));
  const weeks = [];
  for (let w = 1; w <= 12; w++) {
    const r = byWeek.get(w);
    let state = 'empty';
    if (r) {
      if (r.approved_entries >= 3) state = 'complete';
      else if (r.total_entries > 0) state = 'active';
    }
    weeks.push({
      week: w,
      state,
      entries: r ? r.total_entries : 0,
      approved: r ? r.approved_entries : 0,
      hours: r ? r.total_hours : 0,
    });
  }
  return weeks;
}

module.exports = {
  getPlacementByStudentId,
  getPlacementById,
  getDashboardStats,
  getWeekProgressForPlacement,
};
