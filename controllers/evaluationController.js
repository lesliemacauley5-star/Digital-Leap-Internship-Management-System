// Evaluations (Form D1 Week 6, Form D2 Week 12, Student Self-Evaluation)
// and Form E Assessment grading controller (dual SQLite / PostgreSQL).
const { queryOne, queryAll, execute } = require('../db/database');
const placementModel = require('../models/placementModel');
const { calculateModule1, calculateModule2, determineOutcome, round2 } = require('../models/assessment');
const { logAudit } = require('../models/auditModel');
const { createNotification } = require('../models/notificationModel');
const { setFlash, canAccessPlacement } = require('../middleware/auth');

const D_CRITERIA = [
  ['punctuality', 'Punctuality and attendance'],
  ['attitude', 'Attitude towards work'],
  ['initiative', 'Initiative and resourcefulness'],
  ['instructions', 'Ability to follow instructions'],
  ['quality', 'Quality of work produced'],
  ['knowledge', 'Technical and job knowledge'],
  ['communication', 'Communication skills'],
  ['teamwork', 'Teamwork and staff relationships'],
  ['conduct', 'Dress, etiquette and professional conduct'],
  ['learning', 'Willingness to learn and accept feedback'],
];

const SELF_CRITERIA = [
  ['objectives', 'Achieved personal internship objectives'],
  ['theory', 'Applied classroom theories in industry'],
  ['skills', 'Developed new technical and professional skills'],
  ['time', 'Time management and punctuality'],
  ['comms', 'Clear communication with colleagues and supervisor'],
  ['team', 'Effective teamwork and collaboration'],
  ['conduct', 'Professional etiquette and chain of command'],
  ['overall', 'Overall value of the internship experience'],
];

async function listEvaluations(req, res) {
  const user = req.user;
  const sql = `
    SELECT pl.id, pl.track, pl.status, u.full_name AS student_name, s.student_no, o.name AS org_name
    FROM placements pl
    JOIN students s ON s.id = pl.student_id
    JOIN users u ON u.id = s.user_id
    JOIN organizations o ON o.id = pl.organization_id
  `;
  const placements = user.role === 'supervisor'
    ? (user.organization_id
        ? await queryAll(sql + ' WHERE pl.supervisor_id = ? OR pl.organization_id = ? ORDER BY pl.id DESC', [user.id, user.organization_id])
        : await queryAll(sql + ' WHERE pl.supervisor_id = ? ORDER BY pl.id DESC', [user.id]))
    : await queryAll(sql + ' ORDER BY pl.id DESC');

  const allEvals = await queryAll(`
    SELECT ev.*, u.full_name AS student_name, s.student_no, o.name AS org_name, euser.full_name AS evaluator_name
    FROM evaluations ev
    JOIN placements pl ON pl.id = ev.placement_id
    JOIN students s ON s.id = pl.student_id
    JOIN users u ON u.id = s.user_id
    JOIN organizations o ON o.id = pl.organization_id
    LEFT JOIN users euser ON euser.id = ev.evaluator_id
    ORDER BY ev.submitted_at DESC
  `);
  const evaluations = allEvals.filter((ev) => (user.role === 'supervisor' ? placements.some((p) => p.id === ev.placement_id) : true));

  res.render('evaluations/index', {
    title: 'Host Supervisor Evaluations (Form D1 & D2)',
    placements,
    evaluations,
    D_CRITERIA,
  });
}

async function submitEvaluation(req, res) {
  const placementId = Number(req.body.placement_id);
  const formType = String(req.body.form_type || '').toUpperCase();
  if (!['D1', 'D2', 'SELF'].includes(formType)) {
    setFlash(req, 'error', 'Invalid evaluation form type.');
    return res.redirect('/dashboard');
  }

  const placement = await placementModel.getPlacementById(placementId);
  if (!placement || !canAccessPlacement(req.user, placement)) {
    return res.status(403).render('errors/403', { title: 'Access Denied', message: 'Not authorised to evaluate this placement.' });
  }
  if (formType === 'SELF' && req.user.role !== 'student') {
    return res.status(403).render('errors/403', { title: 'Access Denied', message: 'Only the intern may submit the Self-Evaluation.' });
  }
  if ((formType === 'D1' || formType === 'D2') && !['supervisor', 'coordinator', 'admin'].includes(req.user.role)) {
    return res.status(403).render('errors/403', { title: 'Access Denied', message: 'Only Host Supervisors or Coordinators may submit Form D1/D2.' });
  }

  const criteria = formType === 'SELF' ? SELF_CRITERIA : D_CRITERIA;
  const scores = {};
  let sum = 0;
  for (const [key] of criteria) {
    const v = Number(req.body['score_' + key]);
    if (!Number.isInteger(v) || v < 1 || v > 5) {
      setFlash(req, 'error', 'Every criterion must be scored from 1 to 5.');
      return res.redirect(formType === 'SELF' ? `/forms?placement_id=${placementId}` : '/evaluations');
    }
    scores[key] = v;
    sum += v;
  }

  const totalPct = round2((sum / (criteria.length * 5)) * 100);
  const isAdverse = (formType === 'D1' || formType === 'D2') && (req.body.is_adverse === '1' || totalPct < 40) ? 1 : 0;
  const comments = String(req.body.comments || '').trim();

  await execute(`
    INSERT INTO evaluations (placement_id, form_type, evaluator_id, scores_json, total_pct, is_adverse, comments, submitted_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(placement_id, form_type) DO UPDATE SET
      evaluator_id = excluded.evaluator_id,
      scores_json = excluded.scores_json,
      total_pct = excluded.total_pct,
      is_adverse = excluded.is_adverse,
      comments = excluded.comments,
      submitted_at = datetime('now')
  `, [placementId, formType, req.user.id, JSON.stringify(scores), totalPct, isAdverse, comments]);

  await logAudit({
    user: req.user,
    action: `EVALUATION_${formType}_SUBMITTED`,
    entity: 'evaluations',
    entityId: placementId,
    details: `Submitted ${formType} (${totalPct}%, adverse=${isAdverse}).`,
    ip: req.ip,
  });

  if ((formType === 'D1' || formType === 'D2') && placement.student_user_id) {
    await createNotification({
      userId: placement.student_user_id,
      title: `Form ${formType} Evaluation Submitted`,
      message: `${req.user.full_name} submitted your Form ${formType} evaluation (${totalPct}%).`,
      link: '/forms',
    });
  }

  setFlash(req, 'success', `Form ${formType} saved (${totalPct}%).`);
  res.redirect(formType === 'SELF' ? `/forms?placement_id=${placementId}` : '/evaluations');
}

async function listAssessments(req, res) {
  const user = req.user;
  const sql = `
    SELECT pl.id, pl.track, pl.status, u.full_name AS student_name, s.student_no, o.name AS org_name,
           a.m1_form_d_pct, a.m1_self_eval_pct, a.m1_logbook_pct, a.m1_total_pct,
           a.m2_intro_pct, a.m2_org_pct, a.m2_position_pct, a.m2_difficulties_pct,
           a.m2_environment_pct, a.m2_evaluation_pct, a.m2_conclusion_pct, a.m2_layout_pct,
           a.m2_total_pct, a.overall_outcome, a.fail_reason,
           (SELECT total_pct FROM evaluations ev WHERE ev.placement_id = pl.id AND ev.form_type = 'D2') AS d2_pct,
           (SELECT is_adverse FROM evaluations ev WHERE ev.placement_id = pl.id AND ev.form_type = 'D2') AS d2_adverse,
           (SELECT total_pct FROM evaluations ev WHERE ev.placement_id = pl.id AND ev.form_type = 'SELF') AS self_pct
    FROM placements pl
    JOIN students s ON s.id = pl.student_id
    JOIN users u ON u.id = s.user_id
    JOIN organizations o ON o.id = pl.organization_id
    LEFT JOIN assessments a ON a.placement_id = pl.id
  `;
  const rows = user.role === 'mentor'
    ? await queryAll(sql + ' WHERE pl.mentor_id = ? ORDER BY pl.id DESC', [user.id])
    : await queryAll(sql + ' ORDER BY pl.id DESC');

  res.render('assessments/index', {
    title: 'Form E Assessment & Grading',
    rows,
  });
}

async function saveAssessment(req, res) {
  const placementId = Number(req.params.placementId);
  const placement = await placementModel.getPlacementById(placementId);
  if (!placement || !canAccessPlacement(req.user, placement)) {
    return res.status(403).render('errors/403', { title: 'Access Denied', message: 'Not authorised to grade this placement.' });
  }

  const num = (v) => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
  };

  const d2Row = await queryOne("SELECT total_pct, is_adverse FROM evaluations WHERE placement_id = ? AND form_type = 'D2'", [placementId]);

  const m1_form_d_pct = num(req.body.m1_form_d_pct);
  const m1_self_eval_pct = num(req.body.m1_self_eval_pct);
  const m1_logbook_pct = num(req.body.m1_logbook_pct);

  const m2_intro_pct = num(req.body.m2_intro_pct);
  const m2_org_pct = num(req.body.m2_org_pct);
  const m2_position_pct = num(req.body.m2_position_pct);
  const m2_difficulties_pct = num(req.body.m2_difficulties_pct);
  const m2_environment_pct = num(req.body.m2_environment_pct);
  const m2_evaluation_pct = num(req.body.m2_evaluation_pct);
  const m2_conclusion_pct = num(req.body.m2_conclusion_pct);
  const m2_layout_pct = num(req.body.m2_layout_pct);

  const m1_total_pct = calculateModule1({ form_d: m1_form_d_pct, self_eval: m1_self_eval_pct, logbook: m1_logbook_pct });
  const m2_total_pct = calculateModule2({
    intro: m2_intro_pct, org: m2_org_pct, position: m2_position_pct, difficulties: m2_difficulties_pct,
    environment: m2_environment_pct, evaluation: m2_evaluation_pct, conclusion: m2_conclusion_pct, layout: m2_layout_pct,
  });

  const result = determineOutcome({
    m1_total_pct,
    m2_total_pct,
    is_adverse: Boolean(d2Row && d2Row.is_adverse),
  });

  await execute(`
    INSERT INTO assessments (
      placement_id, m1_form_d_pct, m1_self_eval_pct, m1_logbook_pct, m1_total_pct,
      m2_intro_pct, m2_org_pct, m2_position_pct, m2_difficulties_pct, m2_environment_pct,
      m2_evaluation_pct, m2_conclusion_pct, m2_layout_pct, m2_total_pct,
      overall_outcome, fail_reason, graded_by, graded_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    ON CONFLICT(placement_id) DO UPDATE SET
      m1_form_d_pct=excluded.m1_form_d_pct, m1_self_eval_pct=excluded.m1_self_eval_pct, m1_logbook_pct=excluded.m1_logbook_pct, m1_total_pct=excluded.m1_total_pct,
      m2_intro_pct=excluded.m2_intro_pct, m2_org_pct=excluded.m2_org_pct, m2_position_pct=excluded.m2_position_pct, m2_difficulties_pct=excluded.m2_difficulties_pct,
      m2_environment_pct=excluded.m2_environment_pct, m2_evaluation_pct=excluded.m2_evaluation_pct, m2_conclusion_pct=excluded.m2_conclusion_pct, m2_layout_pct=excluded.m2_layout_pct,
      m2_total_pct=excluded.m2_total_pct, overall_outcome=excluded.overall_outcome, fail_reason=excluded.fail_reason,
      graded_by=excluded.graded_by, graded_at=datetime('now'), updated_at=datetime('now')
  `, [
    placementId, m1_form_d_pct, m1_self_eval_pct, m1_logbook_pct, m1_total_pct,
    m2_intro_pct, m2_org_pct, m2_position_pct, m2_difficulties_pct, m2_environment_pct,
    m2_evaluation_pct, m2_conclusion_pct, m2_layout_pct, m2_total_pct,
    result.outcome, result.reasons.join(' ') || null, req.user.id,
  ]);

  await logAudit({
    user: req.user,
    action: 'ASSESSMENT_GRADED',
    entity: 'assessments',
    entityId: placementId,
    details: `Form E saved for ${placement.student_name}: M1=${m1_total_pct}%, M2=${m2_total_pct}%, Outcome=${result.outcome}.`,
    ip: req.ip,
  });

  if (placement && placement.student_user_id) {
    await createNotification({
      userId: placement.student_user_id,
      title: `Form E Assessment Graded (${result.outcome})`,
      message: `Your LEAP Form E grade has been recorded: Module 1 = ${m1_total_pct ?? '—'}%, Module 2 = ${m2_total_pct ?? '—'}%, Outcome = ${result.outcome}.`,
      link: '/dashboard',
    });
  }

  setFlash(req, 'success', `Form E saved for ${placement.student_name} — Outcome: ${result.outcome} (M1: ${m1_total_pct ?? '—'}%, M2: ${m2_total_pct ?? '—'}%).`);
  res.redirect('/assessments');
}

module.exports = { listEvaluations, submitEvaluation, listAssessments, saveAssessment, D_CRITERIA, SELF_CRITERIA };
