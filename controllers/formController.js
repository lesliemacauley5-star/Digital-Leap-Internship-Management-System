// Digital LEAP Forms (A2, A3, B, C) + PDF exports for A2, A3, B, C, D1, D2, and E.
const PDFDocument = require('pdfkit');
const { queryOne, queryAll, execute } = require('../db/database');
const userModel = require('../models/userModel');
const placementModel = require('../models/placementModel');
const { drawPdfHeader, drawPdfFooter } = require('../models/pdfHeader');
const { logAudit } = require('../models/auditModel');
const { setFlash, canAccessPlacement } = require('../middleware/auth');

const A2_RULES = [
  'Observe strict discipline and professional conduct under the University and host organisation.',
  'Take initiative and make productive use of your time throughout the placement.',
  'Exercise workplace safety and obtain permission before operating unfamiliar equipment.',
  'Offer suggestions politely and constructively when invited.',
  'Do not remove company software, hardware, stationery, or confidential information.',
  'Do not use company facilities for personal use; maintain strict confidentiality.',
  'Be punctual and wear proper professional attire at all times.',
  'Contact the LEAP Office / Academic Mentor promptly if any placement issue arises.',
  'Do not terminate your training without consulting the LEAP Office first.',
  'Submit an individual Internship Training Report at the end of the programme.',
  'Submit your typed Internship Log Book (Diary) to your Academic Mentor.',
  'Bind all required forms (A2–D2) and log book cleanly with your final submission.',
];

async function resolvePlacementForUser(req) {
  const user = req.user;
  const reqId = Number(req.query.placement_id || req.params.placementId || 0);

  if (user.role === 'student') {
    const stu = await userModel.findStudentByUserId(user.id);
    const p = stu ? await placementModel.getPlacementByStudentId(stu.id) : null;
    if (!p) return { placement: null, allPlacements: [] };
    if (reqId && reqId !== p.id) return { forbidden: true };
    return { placement: await placementModel.getPlacementById(p.id), allPlacements: [p] };
  }

  const sql = `
    SELECT pl.id, pl.track, pl.status, u.full_name AS student_name, s.student_no, o.name AS org_name
    FROM placements pl
    JOIN students s ON s.id = pl.student_id
    JOIN users u ON u.id = s.user_id
    JOIN organizations o ON o.id = pl.organization_id
  `;
  let all = [];
  if (user.role === 'mentor') all = await queryAll(sql + ' WHERE pl.mentor_id = ? ORDER BY pl.id DESC', [user.id]);
  else if (user.role === 'supervisor') all = user.organization_id
    ? await queryAll(sql + ' WHERE pl.supervisor_id = ? OR pl.organization_id = ? ORDER BY pl.id DESC', [user.id, user.organization_id])
    : await queryAll(sql + ' WHERE pl.supervisor_id = ? ORDER BY pl.id DESC', [user.id]);
  else all = await queryAll(sql + ' ORDER BY pl.id DESC');

  if (reqId) {
    const p = await placementModel.getPlacementById(reqId);
    if (!p) return { placement: null, allPlacements: all };
    if (!canAccessPlacement(user, p)) return { forbidden: true };
    return { placement: p, allPlacements: all };
  }
  return { placement: all[0] ? await placementModel.getPlacementById(all[0].id) : null, allPlacements: all };
}

async function showFormsPage(req, res) {
  const resolved = await resolvePlacementForUser(req);
  if (resolved.forbidden) {
    return res.status(403).render('errors/403', { title: 'Access Denied', message: 'You cannot view another student\'s forms.' });
  }
  const { placement, allPlacements } = resolved;

  const formMap = {};
  const evalMap = {};
  let assessment = null;
  if (placement) {
    const [forms, evals, assess] = await Promise.all([
      queryAll('SELECT * FROM forms WHERE placement_id = ?', [placement.id]),
      queryAll('SELECT * FROM evaluations WHERE placement_id = ?', [placement.id]),
      queryOne('SELECT * FROM assessments WHERE placement_id = ?', [placement.id]),
    ]);
    for (const f of forms) formMap[f.form_code] = { ...f, data: JSON.parse(f.data_json || '{}') };
    for (const ev of evals) evalMap[ev.form_type] = { ...ev, scores: JSON.parse(ev.scores_json || '{}') };
    assessment = assess;
  }

  res.render('forms/index', {
    title: 'LEAP Digital Forms (A2–E)',
    placement,
    allPlacements,
    formMap,
    evalMap,
    assessment,
    A2_RULES,
  });
}

async function saveForm(req, res) {
  const placementId = Number(req.params.placementId);
  const code = String(req.params.code || '').toUpperCase();
  if (!['A2', 'A3', 'B', 'C'].includes(code)) {
    return res.status(400).render('errors/404', { title: 'Invalid Form', message: 'Unknown form code.' });
  }

  const placement = await placementModel.getPlacementById(placementId);
  if (!placement || !canAccessPlacement(req.user, placement)) {
    return res.status(403).render('errors/403', { title: 'Access Denied', message: 'Not authorised to submit this form.' });
  }

  let data = {};
  let status = 'Submitted';

  if (code === 'A2') {
    if (!req.body.agreed_rules) {
      setFlash(req, 'error', 'You must acknowledge all 12 Industrial Training Agreement rules before submitting Form A2.');
      return res.redirect(`/forms?placement_id=${placementId}`);
    }
    data = {
      agreed_rules: true,
      student_name: placement.student_name,
      student_no: placement.student_no,
      signed_date: req.body.signed_date || new Date().toISOString().slice(0, 10),
    };
  } else if (code === 'A3') {
    const choice = req.body.choice === 'Own' ? 'Own' : 'Committee';
    if (!req.body.acknowledged) {
      setFlash(req, 'error', 'Please tick the Form A3 guidebook acknowledgement box.');
      return res.redirect(`/forms?placement_id=${placementId}`);
    }
    data = { choice, acknowledged: true, signed_date: req.body.signed_date || new Date().toISOString().slice(0, 10) };
  } else if (code === 'B') {
    const certName = String(req.body.certifier_name || '').trim();
    const certDesig = String(req.body.certifier_designation || '').trim();
    const commDate = String(req.body.commencing_date || placement.start_date).trim();
    data = { commencing_date: commDate, certifier_name: certName, certifier_designation: certDesig };
    if (req.user.role === 'supervisor' || req.user.role === 'coordinator' || req.user.role === 'admin') {
      status = 'Certified';
    }
  } else if (code === 'C') {
    const hostSup = String(req.body.host_supervisor || placement.supervisor_name || '').trim();
    const desig = String(req.body.designation || placement.supervisor_position || '').trim();
    if (!hostSup) {
      setFlash(req, 'error', 'Host Supervisor name is required for Form C.');
      return res.redirect(`/forms?placement_id=${placementId}`);
    }
    data = { host_supervisor: hostSup, designation: desig, department: placement.department };
  }

  await execute(`
    INSERT INTO forms (placement_id, form_code, data_json, status, submitted_by, submitted_at, certified_by, certified_at, updated_at)
    VALUES (?, ?, ?, ?, ?, datetime('now'), ?, ?, datetime('now'))
    ON CONFLICT(placement_id, form_code) DO UPDATE SET
      data_json = excluded.data_json,
      status = excluded.status,
      certified_by = COALESCE(excluded.certified_by, forms.certified_by),
      certified_at = COALESCE(excluded.certified_at, forms.certified_at),
      updated_at = datetime('now')
  `, [
    placementId,
    code,
    JSON.stringify(data),
    status,
    req.user.id,
    status === 'Certified' ? req.user.id : null,
    status === 'Certified' ? new Date().toISOString().replace('T', ' ').slice(0, 19) : null,
  ]);

  await logAudit({ user: req.user, action: `FORM_${code}_SAVED`, entity: 'forms', entityId: placementId, details: `Saved Form ${code} (${status}).`, ip: req.ip });
  setFlash(req, 'success', `Form ${code} saved (${status}).`);
  res.redirect(`/forms?placement_id=${placementId}`);
}

async function exportFormPdf(req, res) {
  const placementId = Number(req.params.placementId);
  const code = String(req.params.code || '').toUpperCase();
  if (!['A2', 'A3', 'B', 'C', 'D1', 'D2', 'E'].includes(code)) {
    return res.status(404).render('errors/404', { title: 'Unknown Form', message: 'Requested form does not exist.' });
  }

  const placement = await placementModel.getPlacementById(placementId);
  if (!placement) return res.status(404).render('errors/404', { title: 'Not Found', message: 'Placement not found.' });
  if (!canAccessPlacement(req.user, placement)) {
    return res.status(403).render('errors/403', { title: 'Access Denied', message: 'Not authorised to export this form.' });
  }

  const formRow = ['A2', 'A3', 'B', 'C'].includes(code)
    ? await queryOne('SELECT * FROM forms WHERE placement_id = ? AND form_code = ?', [placementId, code])
    : null;
  const evalRow = ['D1', 'D2'].includes(code)
    ? await queryOne('SELECT * FROM evaluations WHERE placement_id = ? AND form_type = ?', [placementId, code])
    : null;
  const assessRow = code === 'E'
    ? await queryOne('SELECT * FROM assessments WHERE placement_id = ?', [placementId])
    : null;

  const titles = {
    A2: 'FORM A2 — INDUSTRIAL TRAINING AGREEMENT FORM',
    A3: 'FORM A3 — PLACEMENT AGREEMENT FORM',
    B: 'FORM B — INDUSTRIAL TRAINING NOTIFICATION 2',
    C: 'FORM C — STUDENT\'S REPORT DETAILS',
    D1: 'FORM D1 — STUDENT EVALUATION FORM (WEEK 6)',
    D2: 'FORM D2 — STUDENT EVALUATION FORM (WEEK 12)',
    E: 'FORM E — ASSESSMENT (SEMESTER 8 INTERNSHIP)',
  };

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="LEAP-Form-${code}-${placement.student_no.replace(/[^A-Za-z0-9]/g, '-')}.pdf"`);

  const doc = new PDFDocument({ size: 'A4', margin: 48, bufferPages: true });
  doc.pipe(res);

  drawPdfHeader(doc, { documentTitle: titles[code], subtitle: `Student ID: ${placement.student_no} · Track: ${placement.track}` });

  doc.font('Helvetica-Bold').fontSize(9.5).text('Student Name: ', { continued: true }).font('Helvetica').text(placement.student_name);
  doc.font('Helvetica-Bold').text('Student ID: ', { continued: true }).font('Helvetica').text(`${placement.student_no}   |   Credits: ${placement.credits_completed}   |   GPA: ${Number(placement.gpa).toFixed(2)}`);
  doc.font('Helvetica-Bold').text('Programme: ', { continued: true }).font('Helvetica').text(`${placement.programme_name} (${placement.faculty_name})`);
  doc.font('Helvetica-Bold').text('Host Organisation: ', { continued: true }).font('Helvetica').text(`${placement.org_name} — ${placement.org_address}, ${placement.org_town}`);
  doc.font('Helvetica-Bold').text('Department / Role: ', { continued: true }).font('Helvetica').text(`${placement.department} — ${placement.position_title}`);
  doc.font('Helvetica-Bold').text('Placement Period: ', { continued: true }).font('Helvetica').text(`${placement.start_date} to ${placement.end_date}`);
  doc.moveDown(0.8);

  if (code === 'A2') {
    const data = formRow ? JSON.parse(formRow.data_json || '{}') : {};
    doc.font('Helvetica-Bold').fontSize(10.5).text('Industrial Training Rules & Conduct');
    doc.moveDown(0.3);
    A2_RULES.forEach((rule, i) => {
      doc.font('Helvetica').fontSize(9).text(`${i + 1}. ${rule}`);
      doc.moveDown(0.2);
    });
    doc.moveDown(0.6);
    doc.font('Helvetica-Bold').fontSize(9.5)
      .text(`Acknowledgement: ${data.agreed_rules ? 'SIGNED & ACKNOWLEDGED' : 'Pending student signature'}`);
    doc.font('Helvetica').text(`Date: ${data.signed_date || '____________________'}`);
  } else if (code === 'A3') {
    const data = formRow ? JSON.parse(formRow.data_json || '{}') : {};
    doc.font('Helvetica').fontSize(10)
      .text(`I, ${placement.student_name} (${placement.student_no}), hereby acknowledge that I have read and understood the contents of the LEAP Internship Guidebook.`);
    doc.moveDown(0.6);
    doc.text(`[ ${data.choice === 'Committee' ? 'X' : ' '} ]  I allow the industrial training committee to decide on the organisation for my industrial placement.`);
    doc.moveDown(0.3);
    doc.text(`[ ${data.choice === 'Own' ? 'X' : ' '} ]  I choose to determine my own placement and agree to inform the committee before commencement.`);
    doc.moveDown(1);
    doc.font('Helvetica-Bold').text(`Date Signed: ${data.signed_date || '____________________'}`);
  } else if (code === 'B' || code === 'C') {
    const data = formRow ? JSON.parse(formRow.data_json || '{}') : {};
    doc.font('Helvetica').fontSize(9.5);
    doc.text(`Scholarship / Loan Status: ${placement.funding_status}`);
    doc.text(`Permanent Address: ${placement.permanent_address || '—'}`);
    doc.text(`Postal Address: ${placement.postal_address || '—'}`);
    doc.text(`Telephone: ${placement.student_phone || '—'}`);
    doc.moveDown(0.5);
    doc.font('Helvetica-Bold').text('Training Organisation Details');
    doc.font('Helvetica').text(`Organisation: ${placement.org_name} (${placement.org_phone})`);
    doc.text(`Host Supervisor: ${data.certifier_name || data.host_supervisor || placement.supervisor_name || '—'}`);
    doc.text(`Designation: ${data.certifier_designation || data.designation || placement.supervisor_position || '—'}`);
    if (code === 'B') {
      doc.moveDown(0.7);
      doc.text(`Certification: I certify that the above named student has registered for industrial training commencing ${data.commencing_date || placement.start_date}.`);
      doc.text(`Status: ${formRow ? formRow.status : 'Not yet submitted'}   |   Certified At: ${formRow && formRow.certified_at ? formRow.certified_at : 'Pending'}`);
    }
  } else if (code === 'D1' || code === 'D2') {
    if (!evalRow) {
      doc.font('Helvetica').fontSize(10).text(`Form ${code} has not yet been submitted by the Host Organisation Supervisor.`);
    } else {
      const scores = JSON.parse(evalRow.scores_json || '{}');
      doc.font('Helvetica-Bold').fontSize(10.5).text(`Evaluation Criteria (1 = Poor to 5 = Excellent)`);
      doc.moveDown(0.4);
      Object.entries(scores).forEach(([k, v]) => {
        doc.font('Helvetica').fontSize(9.5).text(`• ${k.charAt(0).toUpperCase() + k.slice(1)}: ${v} / 5`);
      });
      doc.moveDown(0.6);
      doc.font('Helvetica-Bold').fontSize(11).text(`Overall Score: ${evalRow.total_pct}%   |   Adverse Evaluation Flag: ${evalRow.is_adverse ? 'YES (ADVERSE)' : 'NO (SATISFACTORY)'}`);
      doc.moveDown(0.4);
      doc.font('Helvetica').fontSize(9.5).text(`Supervisor Comments: ${evalRow.comments || '—'}`);
      doc.text(`Submitted At: ${evalRow.submitted_at}`);
    }
  } else if (code === 'E') {
    const a = assessRow;
    doc.font('Helvetica-Bold').fontSize(10.5).text('Module 1 (4 Credits): Practical Internship');
    doc.font('Helvetica').fontSize(9.5);
    doc.text(`• Form D Evaluation (40%): ${a && a.m1_form_d_pct != null ? a.m1_form_d_pct + '%' : 'Pending'}`);
    doc.text(`• Student Self Evaluation (10%): ${a && a.m1_self_eval_pct != null ? a.m1_self_eval_pct + '%' : 'Pending'}`);
    doc.text(`• Log Book / Diary (50%): ${a && a.m1_logbook_pct != null ? a.m1_logbook_pct + '%' : 'Pending'}`);
    doc.font('Helvetica-Bold').text(`Module 1 Weighted Total: ${a && a.m1_total_pct != null ? a.m1_total_pct + '%' : 'Pending'} (Pass mark: 50%)`);
    doc.moveDown(0.7);

    doc.font('Helvetica-Bold').fontSize(10.5).text('Module 2 (2 Credits): Internship Report');
    doc.font('Helvetica').fontSize(9.5);
    const m2Rows = [
      ['Introduction (5%)', a && a.m2_intro_pct],
      ['The Organisation — Background (15%)', a && a.m2_org_pct],
      ['Internship Position & Knowledge Gained (20%)', a && a.m2_position_pct],
      ['Difficulties & Problems (10%)', a && a.m2_difficulties_pct],
      ['The Work Environment (10%)', a && a.m2_environment_pct],
      ['Evaluation of the Internship (20%)', a && a.m2_evaluation_pct],
      ['Conclusion (5%)', a && a.m2_conclusion_pct],
      ['Layout, Grammar & Visuals (15%)', a && a.m2_layout_pct],
    ];
    m2Rows.forEach(([label, val]) => doc.text(`• ${label}: ${val != null ? val + '%' : 'Pending'}`));
    doc.font('Helvetica-Bold').text(`Module 2 Weighted Total: ${a && a.m2_total_pct != null ? a.m2_total_pct + '%' : 'Pending'} (Pass mark: 50%)`);
    doc.moveDown(0.8);

    doc.font('Helvetica-Bold').fontSize(12).fillColor(a && a.overall_outcome === 'Fail' ? '#E10600' : '#0B0B0C')
      .text(`FINAL OUTCOME: ${a ? a.overall_outcome.toUpperCase() : 'PENDING'}`);
    if (a && a.fail_reason) {
      doc.font('Helvetica').fontSize(9.5).fillColor('#E10600').text(`Reason: ${a.fail_reason}`);
    }
  }

  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    drawPdfFooter(doc);
  }
  doc.end();
}

module.exports = { showFormsPage, saveForm, exportFormPdf, A2_RULES };
