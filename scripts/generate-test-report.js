// Builds docs/TEST_REPORT.md directly from the real JSON outputs of Vitest and Playwright.
// Never invents or hardcodes test outcomes.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const vitestPath = path.join(ROOT, 'test-results', 'vitest-results.json');
const e2ePath = path.join(ROOT, 'test-results', 'e2e-results.json');
const outPath = path.join(ROOT, 'docs', 'TEST_REPORT.md');

const vitest = fs.existsSync(vitestPath) ? JSON.parse(fs.readFileSync(vitestPath, 'utf8')) : null;
const e2e = fs.existsSync(e2ePath) ? JSON.parse(fs.readFileSync(e2ePath, 'utf8')) : null;

const rows = [];
if (vitest && Array.isArray(vitest.testResults)) {
  for (const suite of vitest.testResults) {
    for (const t of suite.assertionResults || []) {
      const m = t.title.match(/^([A-Z]+-\d+):\s*(.+)$/);
      const id = m ? m[1] : t.ancestorTitles.join(' / ');
      const desc = m ? m[2] : t.title;
      const pass = t.status === 'passed';
      rows.push({
        id,
        suite: path.relative(ROOT, suite.name).replace(/\\/g, '/'),
        description: desc,
        expected: 'All assertions succeed',
        actual: pass ? `Passed (${t.duration ?? 0} ms)` : (t.failureMessages || ['Failed']).join(' ').slice(0, 120),
        status: pass ? 'PASS' : 'FAIL',
      });
    }
  }
}

if (e2e && Array.isArray(e2e.results)) {
  for (const r of e2e.results) {
    rows.push({
      id: r.id,
      suite: 'tests/e2e/run-e2e.js',
      description: r.description,
      expected: r.expected,
      actual: r.actual,
      status: r.status,
    });
  }
}

const total = rows.length;
const passed = rows.filter((r) => r.status === 'PASS').length;
const failed = total - passed;

const lines = [
  '# Test Report — Digital-Leap-Internship-Management-System',
  '',
  '**Official Title:** Database and Technical Architecture Design for the Digital LEAP Internship Management System  ',
  '**Module:** COMP 217 System Analysis and Design, Final Project — Limkokwing University of Creative Technology, Sierra Leone  ',
  `**Generated:** ${new Date().toISOString()}  `,
  '**Author:** Leslie M. Macauley',
  '',
  '## Executive Summary',
  '',
  '| Metric | Value |',
  '|---|---|',
  `| Total Test Cases Executed | **${total}** |`,
  `| Passed | **${passed}** |`,
  `| Failed | **${failed}** |`,
  `| Pass Rate | **${total ? ((passed / total) * 100).toFixed(1) : '0.0'}%** |`,
  '',
  '## Detailed Test Results (Real Automated Output)',
  '',
  '| ID | Suite | Description | Expected | Actual | Result |',
  '|---|---|---|---|---|---|',
  ...rows.map((r) => `| ${r.id} | \`${r.suite}\` | ${r.description} | ${r.expected} | ${r.actual} | **${r.status}** |`),
  '',
  '## Captured Playwright Screenshots (`docs/screenshots/`)',
  '',
];

const shotDir = path.join(ROOT, 'docs', 'screenshots');
if (fs.existsSync(shotDir)) {
  const shots = fs.readdirSync(shotDir).filter((f) => f.endsWith('.png')).sort();
  for (const s of shots) {
    lines.push(`- \`docs/screenshots/${s}\``);
  }
}
lines.push('');

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
console.log(`Generated docs/TEST_REPORT.md (${passed}/${total} PASS).`);
