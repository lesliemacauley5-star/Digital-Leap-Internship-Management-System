// Role-specific dashboards for all five RBAC roles (dual SQLite / PostgreSQL).
const { queryOne, queryAll } = require('../db/database');
const userModel = require('../models/userModel');
const placementModel = require('../models/placementModel');
const { checkEligibility } = require('../models/eligibility');

async function renderDashboard(req, res) {
  const user = req.user;

  if (user.role === 'student') {
    const student = await userModel.findStudentByUserId(user.id);
    const eligibility = student ? checkEligibility(student) : null;
    const placement = student ? await placementModel.getPlacementByStudentId(student.id) : null;
    const weekRibbon = placement ? await placementModel.getWeekProgressForPlacement(placement.id) : [];

    let recentLogs = [];
    let logHeat = [];
    let formsCount = 0;
    let evaluationSummary = [];
    let assessment = null;

    if (placement) {
      recentLogs = await queryAll('SELECT * FROM daily_logs WHERE placement_id = ? ORDER BY log_date DESC LIMIT 7', [placement.id]);
      logHeat = await queryAll('SELECT log_date, week_no, status, hours_worked FROM daily_logs WHERE placement_id = ? ORDER BY log_date ASC', [placement.id]);
      const fc = await queryOne('SELECT COUNT(*) AS c FROM forms WHERE placement_id = ?', [placement.id]);
      formsCount = fc ? Number(fc.c || 0) : 0;
      evaluationSummary = await queryAll('SELECT form_type, total_pct, is_adverse, submitted_at FROM evaluations WHERE placement_id = ?', [placement.id]);
      assessment = await queryOne('SELECT * FROM assessments WHERE placement_id = ?', [placement.id]);
    }

    return res.render('dashboard/student', {
      title: 'Student Dashboard',
      student,
      eligibility,
      placement,
      weekRibbon,
      recentLogs,
      logHeat,
      formsCount,
      evaluationSummary,
      assessment,
    });
  }

  if (user.role === 'coordinator') {
    const stats = await placementModel.getDashboardStats();
    const pendingPlacements = await queryAll(`
      SELECT pl.*, u.full_name AS student_name, s.student_no, s.credits_completed, s.gpa, o.name AS org_name
      FROM placements pl
      JOIN students s ON s.id = pl.student_id
      JOIN users u ON u.id = s.user_id
      JOIN organizations o ON o.id = pl.organization_id
      WHERE pl.status = 'Pending'
      ORDER BY pl.created_at DESC
    `);
    const recentPlacements = await queryAll(`
      SELECT pl.*, u.full_name AS student_name, s.student_no, o.name AS org_name, m.full_name AS mentor_name
      FROM placements pl
      JOIN students s ON s.id = pl.student_id
      JOIN users u ON u.id = s.user_id
      JOIN organizations o ON o.id = pl.organization_id
      LEFT JOIN users m ON m.id = pl.mentor_id
      ORDER BY pl.id DESC LIMIT 10
    `);
    return res.render('dashboard/coordinator', {
      title: 'LEAP Coordinator Dashboard',
      stats,
      pendingPlacements,
      recentPlacements,
    });
  }

  if (user.role === 'mentor') {
    const assigned = await queryAll(`
      SELECT pl.*, u.full_name AS student_name, s.student_no, o.name AS org_name,
             (SELECT COUNT(*) FROM daily_logs dl WHERE dl.placement_id = pl.id) AS log_count,
             (SELECT COUNT(*) FROM supervision_records sr WHERE sr.placement_id = pl.id AND sr.record_type = 'Week3_Contact') AS week3_done,
             (SELECT COUNT(*) FROM supervision_records sr WHERE sr.placement_id = pl.id AND sr.record_type = 'Site_Visit') AS visits_done,
             (SELECT overall_outcome FROM assessments a WHERE a.placement_id = pl.id) AS outcome
      FROM placements pl
      JOIN students s ON s.id = pl.student_id
      JOIN users u ON u.id = s.user_id
      JOIN organizations o ON o.id = pl.organization_id
      WHERE pl.mentor_id = ?
      ORDER BY pl.id DESC
    `, [user.id]);
    return res.render('dashboard/mentor', {
      title: 'Academic Supervisor (Mentor) Dashboard',
      assigned,
    });
  }

  if (user.role === 'supervisor') {
    const supSql = `
      SELECT pl.*, u.full_name AS student_name, s.student_no, o.name AS org_name,
             (SELECT COUNT(*) FROM daily_logs dl WHERE dl.placement_id = pl.id AND dl.status = 'Submitted') AS pending_logs,
             (SELECT COUNT(*) FROM evaluations ev WHERE ev.placement_id = pl.id AND ev.form_type = 'D1') AS d1_done,
             (SELECT COUNT(*) FROM evaluations ev WHERE ev.placement_id = pl.id AND ev.form_type = 'D2') AS d2_done
      FROM placements pl
      JOIN students s ON s.id = pl.student_id
      JOIN users u ON u.id = s.user_id
      JOIN organizations o ON o.id = pl.organization_id
    `;
    const interns = user.organization_id
      ? await queryAll(supSql + ' WHERE pl.supervisor_id = ? OR pl.organization_id = ? ORDER BY pl.id DESC', [user.id, user.organization_id])
      : await queryAll(supSql + ' WHERE pl.supervisor_id = ? ORDER BY pl.id DESC', [user.id]);
    return res.render('dashboard/supervisor', {
      title: 'Host Organisation Supervisor Dashboard',
      interns,
    });
  }

  const stats = await placementModel.getDashboardStats();
  const byOrg = await queryAll(`
    SELECT o.name, COUNT(pl.id) AS placements
    FROM organizations o
    LEFT JOIN placements pl ON pl.organization_id = o.id
    GROUP BY o.id, o.name
    ORDER BY placements DESC
  `);
  const recentAudits = await queryAll(`
    SELECT a.*, u.full_name AS actor_name
    FROM audit_logs a
    LEFT JOIN users u ON u.id = a.actor_user_id
    ORDER BY a.id DESC LIMIT 10
  `);
  return res.render('dashboard/admin', {
    title: 'Admin & Management Dashboard',
    stats,
    byOrg,
    recentAudits,
  });
}

module.exports = { renderDashboard };
