import { describe, it, expect, beforeEach } from 'vitest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const request = require('supertest');
const { openDatabase, setDb, closeDb } = require('../../db/database');
const { seedDatabase } = require('../../db/seed');
const { createApp } = require('../../app');

let app;

async function loginAs(email, password = 'Leap@2026!') {
  const agent = request.agent(app);
  const g = await agent.get('/login');
  const csrf = (g.text.match(/name="_csrf" value="([^"]+)"/) || [])[1];
  const res = await agent.post('/login').type('form').send({ _csrf: csrf, email, password });
  return { agent, res };
}

beforeEach(() => {
  process.env.NODE_ENV = 'test';
  closeDb();
  const conn = openDatabase(':memory:');
  setDb(conn);
  seedDatabase(conn);
  app = createApp();
});

describe('Integration — Authentication & RBAC across all 5 roles', () => {
  it('IT-01: signs in all 5 roles and loads their respective dashboards', async () => {
    const accounts = [
      ['leslie.macauley@student.luct.sl', 'Student Workspace'],
      ['coordinator@limkokwing.edu.sl', 'Internship Coordination Overview'],
      ['mentor1@limkokwing.edu.sl', 'Assigned Interns'],
      ['supervisor@dsti.gov.example', 'Supervised Interns'],
      ['admin@limkokwing.edu.sl', 'LEAP Executive Overview'],
    ];
    for (const [email, heading] of accounts) {
      const { agent, res } = await loginAs(email);
      expect(res.status).toBe(302);
      const dash = await agent.get('/dashboard');
      expect(dash.status).toBe(200);
      expect(dash.text).toContain(heading);
    }
  });

  it('IT-02: enforces RBAC (non-Admin blocked from /audit; Student blocked from coordinator/mentor/supervisor routes)', async () => {
    const { agent: stu } = await loginAs('leslie.macauley@student.luct.sl');
    expect((await stu.get('/audit')).status).toBe(403);
    expect((await stu.get('/management')).status).toBe(403);
    expect((await stu.get('/supervision')).status).toBe(403);
    expect((await stu.get('/evaluations')).status).toBe(403);
    expect((await stu.get('/assessments')).status).toBe(403);

    const { agent: coord } = await loginAs('coordinator@limkokwing.edu.sl');
    expect((await coord.get('/management')).status).toBe(200);
    expect((await coord.get('/audit')).status).toBe(403);

    const { agent: admin } = await loginAs('admin@limkokwing.edu.sl');
    expect((await admin.get('/audit')).status).toBe(200);
  });

  it('IT-03: enforces ownership check (student cannot view another student\'s log book PDF)', async () => {
    const { agent: stu } = await loginAs('leslie.macauley@student.luct.sl');
    expect((await stu.get('/logs/pdf/1')).status).toBe(200);
    expect((await stu.get('/logs/pdf/2')).status).toBe(403);
  });
});

describe('Integration — Full Daily Log Book Lifecycle', () => {
  it('IT-04: draft -> submit -> supervisor sign-off -> locked against edits -> typed PDF export', async () => {
    const { agent: stu } = await loginAs('leslie.macauley@student.luct.sl');
    const newPage = await stu.get('/logs/new');
    const csrfStu = (newPage.text.match(/name="_csrf" value="([^"]+)"/) || [])[1];

    // 1. Create draft for Week 6 Monday
    const draftRes = await stu.post('/logs').type('form').send({
      _csrf: csrfStu,
      log_date: '2026-10-12',
      hours_worked: '8',
      tasks_performed: 'Initial draft of architecture review.',
      submit_action: 'draft',
    });
    expect(draftRes.status).toBe(302);

    // Find created log ID from student logs page
    const logsHtml = (await stu.get('/logs')).text;
    const idMatch = logsHtml.match(/href="\/logs\/(\d+)\/edit"/);
    expect(idMatch).toBeTruthy();
    const logId = idMatch[1];

    // 2. Edit and submit
    const editRes = await stu.post(`/logs/${logId}/edit`).type('form').send({
      _csrf: csrfStu,
      log_date: '2026-10-12',
      hours_worked: '8',
      tasks_performed: 'Finalised architecture review and submitted for sign-off.',
      submit_action: 'submit',
    });
    expect(editRes.status).toBe(302);

    // 3. Host supervisor signs off
    const { agent: sup } = await loginAs('supervisor@dsti.gov.example');
    const supHtml = (await sup.get('/logs?placement_id=1')).text;
    const csrfSup = (supHtml.match(/name="_csrf" value="([^"]+)"/) || [])[1];
    const signRes = await sup.post(`/logs/${logId}/review`).type('form').send({
      _csrf: csrfSup,
      decision: 'Approved',
      supervisor_comment: 'Verified and approved.',
    });
    expect(signRes.status).toBe(302);

    // 4. Student attempt to edit signed-off entry is blocked (403)
    const lockedRes = await stu.post(`/logs/${logId}/edit`).type('form').send({
      _csrf: csrfStu,
      log_date: '2026-10-12',
      hours_worked: '8',
      tasks_performed: 'Attempting post-approval edit',
    });
    expect(lockedRes.status).toBe(403);

    // 5. Typed Log Book PDF export returns valid PDF bytes
    const pdf = await stu.get('/logs/pdf/1');
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    expect(pdf.body.slice(0, 5).toString()).toBe('%PDF-');
  });
});

describe('Integration — Placement, Evaluations, Form E & Report Upload', () => {
  it('IT-05: blocks ineligible student from applying for placement', async () => {
    const { agent: inelig } = await loginAs('hassan.tarawally@student.luct.sl');
    const page = await inelig.get('/placements');
    const csrf = (page.text.match(/name="_csrf" value="([^"]+)"/) || [])[1];
    const apply = await inelig.post('/placements/apply').type('form').send({
      _csrf: csrf, organization_id: '1', track: 'External', position_title: 'Intern', department: 'IT',
      start_date: '2026-09-07', end_date: '2026-12-27',
    });
    expect(apply.status).toBe(403);
  });

  it('IT-06: coordinator approves pending placement and assigns mentor', async () => {
    const { agent: coord } = await loginAs('coordinator@limkokwing.edu.sl');
    const page = await coord.get('/placements');
    const csrf = (page.text.match(/name="_csrf" value="([^"]+)"/) || [])[1];
    const dec = await coord.post('/placements/8/decide').type('form').send({
      _csrf: csrf, status: 'Approved', mentor_id: '3', coordinator_comment: 'Approved for AYV.',
    });
    expect(dec.status).toBe(302);
  });

  it('IT-07: supervisor submits Form D2, mentor grades Form E, and Form E PDF exports cleanly', async () => {
    const { agent: sup } = await loginAs('supervisor@dsti.gov.example');
    const evPage = await sup.get('/evaluations');
    const csrfSup = (evPage.text.match(/name="_csrf" value="([^"]+)"/) || [])[1];
    const d2 = await sup.post('/evaluations').type('form').send({
      _csrf: csrfSup, placement_id: '1', form_type: 'D2',
      score_punctuality: '5', score_attitude: '5', score_initiative: '5', score_instructions: '5', score_quality: '5',
      score_knowledge: '4', score_communication: '5', score_teamwork: '5', score_conduct: '5', score_learning: '5',
      comments: 'Strong performance.',
    });
    expect(d2.status).toBe(302);

    const { agent: mentor } = await loginAs('mentor1@limkokwing.edu.sl');
    const aPage = await mentor.get('/assessments');
    const csrfM = (aPage.text.match(/name="_csrf" value="([^"]+)"/) || [])[1];
    const grade = await mentor.post('/assessments/1').type('form').send({
      _csrf: csrfM,
      m1_form_d_pct: '98', m1_self_eval_pct: '90', m1_logbook_pct: '92',
      m2_intro_pct: '85', m2_org_pct: '85', m2_position_pct: '90', m2_difficulties_pct: '80',
      m2_environment_pct: '85', m2_evaluation_pct: '88', m2_conclusion_pct: '84', m2_layout_pct: '90',
    });
    expect(grade.status).toBe(302);

    const pdf = await mentor.get('/forms/1/E/pdf');
    expect(pdf.status).toBe(200);
    expect(pdf.body.slice(0, 5).toString()).toBe('%PDF-');
  });

  it('IT-08: accepts valid PDF report upload and rejects disallowed .exe file', async () => {
    const { agent: stu } = await loginAs('leslie.macauley@student.luct.sl');
    const rPage = await stu.get('/reports');
    const csrf = (rPage.text.match(/action="\/reports\/upload\?_csrf=([^"]+)"/) || [])[1];

    const bad = await stu
      .post(`/reports/upload?_csrf=${csrf}`)
      .attach('report_file', Buffer.from('MZ'), { filename: 'payload.exe', contentType: 'application/x-msdownload' });
    expect(bad.status).toBe(400);

    const ok = await stu
      .post(`/reports/upload?_csrf=${csrf}`)
      .attach('report_file', Buffer.from('%PDF-1.4\nValid Report'), { filename: 'Final_Report.pdf', contentType: 'application/pdf' });
    expect(ok.status).toBe(302);
  });
});
