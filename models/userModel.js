// User and student data-access functions.
// Every SQL query uses parameterised placeholders (?) to prevent SQL injection.
const bcrypt = require('bcryptjs');
const { getDb } = require('../db/database');

const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_MINUTES = 15;

function findUserByEmail(email) {
  return getDb().prepare('SELECT * FROM users WHERE email = ?').get(String(email || '').trim());
}

function findUserById(id) {
  return getDb().prepare('SELECT id, email, full_name, role, phone, faculty_id, organization_id, is_active, last_login_at, created_at FROM users WHERE id = ?').get(id);
}

function findStudentByUserId(userId) {
  return getDb().prepare(`
    SELECT s.*, p.code AS programme_code, p.name AS programme_name, p.award,
           f.code AS faculty_code, f.name AS faculty_name
    FROM students s
    JOIN programmes p ON p.id = s.programme_id
    JOIN faculties f ON f.id = p.faculty_id
    WHERE s.user_id = ?
  `).get(userId);
}

function listProgrammes() {
  return getDb().prepare(`
    SELECT p.id, p.code, p.name, p.award, f.name AS faculty_name, f.id AS faculty_id
    FROM programmes p
    JOIN faculties f ON f.id = p.faculty_id
    ORDER BY f.name, p.name
  `).all();
}

function isAccountLocked(user) {
  if (!user || !user.locked_until) return false;
  return new Date(user.locked_until + 'Z').getTime() > Date.now();
}

function recordFailedLogin(userId) {
  const db = getDb();
  const row = db.prepare('SELECT failed_login_count FROM users WHERE id = ?').get(userId);
  const nextCount = (row ? row.failed_login_count : 0) + 1;
  if (nextCount >= LOCKOUT_THRESHOLD) {
    const lockedUntil = new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000).toISOString().replace('T', ' ').slice(0, 19);
    db.prepare('UPDATE users SET failed_login_count = ?, locked_until = ? WHERE id = ?').run(nextCount, lockedUntil, userId);
    return { locked: true, lockedUntil, attempts: nextCount };
  }
  db.prepare('UPDATE users SET failed_login_count = ? WHERE id = ?').run(nextCount, userId);
  return { locked: false, attempts: nextCount };
}

function recordSuccessfulLogin(userId) {
  getDb().prepare("UPDATE users SET failed_login_count = 0, locked_until = NULL, last_login_at = datetime('now') WHERE id = ?").run(userId);
}

function registerStudent({ email, password, full_name, phone, student_no, programme_id, credits_completed, gpa, on_probation, funding_status, permanent_address, postal_address }) {
  const db = getDb();
  const rounds = process.env.NODE_ENV === 'test' ? 4 : 10;
  const hash = bcrypt.hashSync(password, rounds);
  const prog = db.prepare('SELECT faculty_id FROM programmes WHERE id = ?').get(programme_id);

  return db.transaction(() => {
    const userRes = db.prepare(`
      INSERT INTO users (email, password_hash, full_name, role, phone, faculty_id)
      VALUES (?, ?, ?, 'student', ?, ?)
    `).run(email.trim().toLowerCase(), hash, full_name.trim(), phone || null, prog ? prog.faculty_id : null);

    const userId = userRes.lastInsertRowid;
    const stuRes = db.prepare(`
      INSERT INTO students (user_id, student_no, programme_id, credits_completed, gpa, on_probation, funding_status, permanent_address, postal_address)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      userId,
      student_no.trim().toUpperCase(),
      Number(programme_id),
      Number(credits_completed),
      Number(gpa),
      on_probation ? 1 : 0,
      funding_status || 'Self-sponsored',
      permanent_address || null,
      postal_address || null
    );
    return { userId, studentId: stuRes.lastInsertRowid };
  })();
}

module.exports = {
  LOCKOUT_THRESHOLD,
  LOCKOUT_MINUTES,
  findUserByEmail,
  findUserById,
  findStudentByUserId,
  listProgrammes,
  isAccountLocked,
  recordFailedLogin,
  recordSuccessfulLogin,
  registerStudent,
};
