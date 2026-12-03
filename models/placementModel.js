// Placement and dashboard summary queries (dual SQLite / PostgreSQL).
const { queryOne, queryAll } = require('../db/database');

async function getPlacementByStudentId(studentId) {
  return queryOne(`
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
  `, [studentId]);
}

async function getPlacementById(id) {
  return queryOne(`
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
  `, [id]);
}

async function getDashboardStats() {
  const [
    totalStudents,
    activePlacements,
    pendingApplications,
    completedPlacements,
    pendingLogs,
    totalLogs,
    passCount,
    failCount,
  ] = await Promise.all([
    queryOne('SELECT COUNT(*) AS c FROM students'),
    queryOne("SELECT COUNT(*) AS c FROM placements WHERE status IN ('Approved','Active')"),
    queryOne("SELECT COUNT(*) AS c FROM placements WHERE status = 'Pending'"),
    queryOne("SELECT COUNT(*) AS c FROM placements WHERE status = 'Completed'"),
    queryOne("SELECT COUNT(*) AS c FROM daily_logs WHERE status = 'Submitted'"),
    queryOne('SELECT COUNT(*) AS c FROM daily_logs'),
    queryOne("SELECT COUNT(*) AS c FROM assessments WHERE overall_outcome = 'Pass'"),
    queryOne("SELECT COUNT(*) AS c FROM assessments WHERE overall_outcome = 'Fail'"),
  ]);

  return {
    totalStudents: Number(totalStudents.c || 0),
    activePlacements: Number(activePlacements.c || 0),
    pendingApplications: Number(pendingApplications.c || 0),
    completedPlacements: Number(completedPlacements.c || 0),
    pendingLogs: Number(pendingLogs.c || 0),
    totalLogs: Number(totalLogs.c || 0),
    passCount: Number(passCount.c || 0),
    failCount: Number(failCount.c || 0),
  };
}

async function getWeekProgressForPlacement(placementId) {
  const rows = await queryAll(`
    SELECT week_no,
           COUNT(*) AS total_entries,
           SUM(CASE WHEN status = 'Approved' THEN 1 ELSE 0 END) AS approved_entries,
           SUM(CASE WHEN status = 'Submitted' THEN 1 ELSE 0 END) AS submitted_entries,
           SUM(hours_worked) AS total_hours
    FROM daily_logs
    WHERE placement_id = ?
    GROUP BY week_no
  `, [placementId]);

  const byWeek = new Map(rows.map((r) => [Number(r.week_no), r]));
  const weeks = [];
  for (let w = 1; w <= 12; w++) {
    const r = byWeek.get(w);
    const total = r ? Number(r.total_entries || 0) : 0;
    const approved = r ? Number(r.approved_entries || 0) : 0;
    let state = 'empty';
    if (r) {
      if (approved >= 3) state = 'complete';
      else if (total > 0) state = 'active';
    }
    weeks.push({
      week: w,
      state,
      entries: total,
      approved,
      hours: r ? Math.round(Number(r.total_hours || 0) * 10) / 10 : 0,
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
