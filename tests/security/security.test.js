import { describe, it, expect, beforeEach } from 'vitest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const request = require('supertest');
const { openDatabase, setDb, closeDb } = require('../../db/database');
const { seedDatabase } = require('../../db/seed');
const { createApp } = require('../../app');

let app;

beforeEach(() => {
  process.env.NODE_ENV = 'test';
  closeDb();
  const conn = openDatabase(':memory:');
  setDb(conn);
  seedDatabase(conn);
  app = createApp();
});

describe('Security — Injection, XSS, CSRF, Lockout & Auth Guards', () => {
  it('ST-01: blocks SQL injection attempt on login form', async () => {
    const agent = request.agent(app);
    const g = await agent.get('/login');
    const csrf = (g.text.match(/name="_csrf" value="([^"]+)"/) || [])[1];
    const res = await agent.post('/login').type('form').send({
      _csrf: csrf,
      email: "admin@limkokwing.edu.sl' OR '1'='1' --",
      password: 'anything',
    });
    expect(res.status).toBe(401);
  });

  it('ST-02: escapes XSS payloads in Daily Log Book output (never rendered as raw script)', async () => {
    const agent = request.agent(app);
    const g = await agent.get('/login');
    const csrfLogin = (g.text.match(/name="_csrf" value="([^"]+)"/) || [])[1];
    await agent.post('/login').type('form').send({ _csrf: csrfLogin, email: 'leslie.macauley@student.luct.sl', password: 'Leap@2026!' });

    const newPage = await agent.get('/logs/new');
    const csrf = (newPage.text.match(/name="_csrf" value="([^"]+)"/) || [])[1];
    const xssPayload = '<script>window.__xss=1</script>';
    await agent.post('/logs').type('form').send({
      _csrf: csrf,
      log_date: '2026-10-13',
      hours_worked: '8',
      tasks_performed: xssPayload,
      submit_action: 'draft',
    });

    const logs = await agent.get('/logs');
    expect(logs.status).toBe(200);
    expect(logs.text).not.toContain(xssPayload);
    expect(logs.text).toContain('&lt;script&gt;window.__xss=1&lt;/script&gt;');
  });

  it('ST-03: rejects POST requests missing a valid CSRF token with HTTP 403', async () => {
    const agent = request.agent(app);
    await agent.get('/login');
    const res = await agent.post('/login').type('form').send({
      email: 'leslie.macauley@student.luct.sl',
      password: 'Leap@2026!',
    });
    expect(res.status).toBe(403);
  });

  it('ST-04: locks account after 5 consecutive failed sign-in attempts (HTTP 423)', async () => {
    const agent = request.agent(app);
    const g = await agent.get('/login');
    const csrf = (g.text.match(/name="_csrf" value="([^"]+)"/) || [])[1];
    let lastStatus = 0;
    for (let i = 0; i < 5; i++) {
      const r = await agent.post('/login').type('form').send({
        _csrf: csrf,
        email: 'leslie.macauley@student.luct.sl',
        password: 'WrongPassword1!',
      });
      lastStatus = r.status;
    }
    expect(lastStatus).toBe(423);

    // Even the correct password is blocked while locked
    const retry = await agent.post('/login').type('form').send({
      _csrf: csrf,
      email: 'leslie.macauley@student.luct.sl',
      password: 'Leap@2026!',
    });
    expect(retry.status).toBe(423);
  });

  it('ST-05: blocks unauthenticated access to all protected routes and sets Helmet & httpOnly cookies', async () => {
    for (const url of ['/dashboard', '/placements', '/logs', '/forms', '/reports', '/management', '/audit']) {
      const r = await request(app).get(url);
      expect(r.status).toBe(302);
      expect(r.headers.location).toBe('/login');
    }
    const login = await request(app).get('/login');
    expect(login.headers['x-content-type-options']).toBe('nosniff');
    expect(login.headers['content-security-policy']).toContain("default-src 'self'");
    const cookies = (login.headers['set-cookie'] || []).join(';');
    expect(cookies).toContain('HttpOnly');
  });
});
