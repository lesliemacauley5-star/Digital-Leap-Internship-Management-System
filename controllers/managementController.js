// Management Analytics (local Chart.js + CSV/PDF export) and Admin-only Audit Log.
const PDFDocument = require('pdfkit');
const { queryAll } = require('../db/database');
const placementModel = require('../models/placementModel');
const { listAuditLogs } = require('../models/auditModel');
const { drawPdfHeader, drawPdfFooter } = require('../models/pdfHeader');

async function getAnalyticsData() {
  const [stats, byOrg, byTrack, logsByWeek, summaryRows] = await Promise.all([
    placementModel.getDashboardStats(),
    queryAll(`
      SELECT o.name, COUNT(pl.id) AS count
      FROM organizations o
      LEFT JOIN placements pl ON pl.organization_id = o.id
      GROUP BY o.id, o.name ORDER BY count DESC
    `),
    queryAll('SELECT track, COUNT(*) AS count FROM placements GROUP BY track'),
    queryAll('SELECT week_no, COUNT(*) AS count FROM daily_logs GROUP BY week_no ORDER BY week_no ASC'),
    queryAll(`
      SELECT s.student_no, u.full_name AS student_name, p.code AS programme,
             o.name AS org_name, pl.track, pl.status,
             (SELECT COUNT(*) FROM daily_logs dl WHERE dl.placement_id = pl.id) AS logs_count,
             a.m1_total_pct, a.m2_total_pct, a.overall_outcome
      FROM placements pl
      JOIN students s ON s.id = pl.student_id
      JOIN users u ON u.id = s.user_id
      JOIN programmes p ON p.id = s.programme_id
      JOIN organizations o ON o.id = pl.organization_id
      LEFT JOIN assessments a ON a.placement_id = pl.id
      ORDER BY s.student_no ASC
    `),
  ]);
  return { stats, byOrg, byTrack, logsByWeek, summaryRows };
}

async function showManagement(req, res) {
  const data = await getAnalyticsData();
  res.render('management/index', {
    title: 'Management Dashboard & Exports',
    ...data,
    chartPayload: JSON.stringify({
      orgLabels: data.byOrg.map((o) => o.name),
      orgCounts: data.byOrg.map((o) => Number(o.count || 0)),
      weekLabels: data.logsByWeek.map((w) => `Week ${w.week_no}`),
      weekCounts: data.logsByWeek.map((w) => Number(w.count || 0)),
      outcomes: [data.stats.passCount, data.stats.failCount, Math.max(0, data.summaryRows.length - data.stats.passCount - data.stats.failCount)],
    }),
  });
}

async function exportCsv(req, res) {
  const { summaryRows } = await getAnalyticsData();
  const esc = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const header = ['Student ID', 'Student Name', 'Programme', 'Host Organisation', 'Track', 'Placement Status', 'Logs Recorded', 'Module 1 (%)', 'Module 2 (%)', 'Outcome'];
  const lines = [header.map(esc).join(',')];
  for (const r of summaryRows) {
    lines.push([
      r.student_no, r.student_name, r.programme, r.org_name, r.track,
      r.status, r.logs_count, r.m1_total_pct ?? '', r.m2_total_pct ?? '', r.overall_outcome || 'Pending',
    ].map(esc).join(','));
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="digital-leap-internship-management-system-report.csv"');
  res.send(lines.join('\r\n'));
}

async function exportPdf(req, res) {
  const { stats, summaryRows } = await getAnalyticsData();
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'inline; filename="digital-leap-internship-management-system-summary.pdf"');

  const doc = new PDFDocument({ size: 'A4', margin: 45, bufferPages: true });
  doc.pipe(res);

  drawPdfHeader(doc, {
    documentTitle: 'LEAP MANAGEMENT SUMMARY REPORT',
    subtitle: 'Placements, Log Book Activity & Form E Assessment Outcomes',
  });

  doc.font('Helvetica-Bold').fontSize(10).text('Key Programme Indicators');
  doc.font('Helvetica').fontSize(9.5)
    .text(`Registered Students: ${stats.totalStudents}   |   Active Placements: ${stats.activePlacements}   |   Pending Applications: ${stats.pendingApplications}`)
    .text(`Total Daily Logs: ${stats.totalLogs}   |   Completed: ${stats.completedPlacements}   |   Passed: ${stats.passCount}   |   Failed: ${stats.failCount}`);
  doc.moveDown(0.8);

  doc.font('Helvetica-Bold').fontSize(10).text('Placement & Assessment Register');
  doc.moveDown(0.3);
  summaryRows.forEach((r) => {
    if (doc.y > 740) { doc.addPage(); drawPdfHeader(doc, { documentTitle: 'LEAP MANAGEMENT SUMMARY REPORT (CONTINUED)' }); }
    doc.font('Helvetica-Bold').fontSize(9).text(`${r.student_no} — ${r.student_name} (${r.programme})`);
    doc.font('Helvetica').fontSize(8.5).fillColor('#333333')
      .text(`   ${r.org_name} [${r.track}] · Status: ${r.status} · Logs: ${r.logs_count} · M1: ${r.m1_total_pct ?? '—'}% · M2: ${r.m2_total_pct ?? '—'}% · Outcome: ${r.overall_outcome || 'Pending'}`);
    doc.fillColor('#0B0B0C').moveDown(0.25);
  });

  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    drawPdfFooter(doc);
  }
  doc.end();
}

async function showAuditLog(req, res) {
  const search = String(req.query.search || '').trim();
  const action = String(req.query.action || '').trim();
  const logs = await listAuditLogs({ limit: 150, action, search });
  const actionRows = await queryAll('SELECT DISTINCT action FROM audit_logs ORDER BY action ASC');
  const actions = actionRows.map((r) => r.action);
  res.render('audit/index', {
    title: 'Security & Compliance Audit Log',
    logs,
    actions,
    search,
    action,
  });
}

module.exports = { showManagement, exportCsv, exportPdf, showAuditLog };
