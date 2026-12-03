// User and student data-access functions (dual SQLite / PostgreSQL).
const bcrypt = require('bcryptjs');
const { queryOne, queryAll, execute, withTransaction } = require('../db/database');

const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_MINUTES = 15;

async function findUserByEmail(email) {
  return queryOne('SELECT * FROM users WHERE LOWER(email) = LOWER(?)', [String(email || '').trim()]);
}

async function findUserById(id) {
  return queryOne(`
    SELECT u.id, u.email, u.full_name, u.role, u.phone,
           u.avatar_path, u.headline, u.bio, u.skills, u.interests, u.location, u.website_url,
           u.faculty_id, u.organization_id, u.is_active, u.last_login_at, u.created_at,
           f.name AS faculty_name, f.code AS faculty_code,
           o.name AS organization_name
    FROM users u
    LEFT JOIN faculties f ON f.id = u.faculty_id
    LEFT JOIN organizations o ON o.id = u.organization_id
    WHERE u.id = ?
  `, [id]);
}

async function updateUserProfile(userId, { full_name, phone, headline, bio, skills, interests, location, website_url }) {
  await execute(`
    UPDATE users
    SET full_name = ?,
        phone = ?,
        headline = ?,
        bio = ?,
        skills = ?,
        interests = ?,
        location = ?,
        website_url = ?
    WHERE id = ?
  `, [
    full_name.trim(),
    phone ? phone.trim() : null,
    headline ? headline.trim() : null,
    bio ? bio.trim() : null,
    skills ? skills.trim() : null,
    interests ? interests.trim() : null,
    location ? location.trim() : null,
    website_url ? website_url.trim() : null,
    userId,
  ]);
}

async function updateUserAvatar(userId, avatarPath) {
  const prev = await queryOne('SELECT avatar_path FROM users WHERE id = ?', [userId]);
  await execute('UPDATE users SET avatar_path = ? WHERE id = ?', [avatarPath || null, userId]);
  return prev ? prev.avatar_path : null;
}

async function listParticipants(roleFilter = null, searchQuery = '') {
  let sql = `
    SELECT u.id, u.email, u.full_name, u.role, u.phone,
           u.avatar_path, u.headline, u.bio, u.skills, u.interests, u.location, u.website_url,
           f.name AS faculty_name, f.code AS faculty_code,
           o.name AS organization_name,
           s.student_no, p.name AS programme_name, p.code AS programme_code
    FROM users u
    LEFT JOIN faculties f ON f.id = u.faculty_id
    LEFT JOIN organizations o ON o.id = u.organization_id
    LEFT JOIN students s ON s.user_id = u.id
    LEFT JOIN programmes p ON p.id = s.programme_id
    WHERE u.is_active = 1
  `;
  const params = [];
  if (roleFilter && ['student', 'coordinator', 'mentor', 'supervisor', 'admin'].includes(roleFilter)) {
    sql += ' AND u.role = ?';
    params.push(roleFilter);
  }
  const q = String(searchQuery || '').trim();
  if (q) {
    const like = `%${q}%`;
    sql += ` AND (
      u.full_name LIKE ? OR u.email LIKE ? OR COALESCE(u.headline, '') LIKE ?
      OR COALESCE(u.skills, '') LIKE ? OR COALESCE(u.bio, '') LIKE ?
      OR COALESCE(o.name, '') LIKE ? OR COALESCE(s.student_no, '') LIKE ?
    )`;
    params.push(like, like, like, like, like, like, like);
  }
  sql += `
    ORDER BY
      CASE u.role
        WHEN 'admin' THEN 1
        WHEN 'coordinator' THEN 2
        WHEN 'mentor' THEN 3
        WHEN 'supervisor' THEN 4
        WHEN 'student' THEN 5
        ELSE 6
      END,
      u.full_name ASC
  `;
  return queryAll(sql, params);
}

async function changeUserPassword(userId, newPassword) {
  const rounds = process.env.NODE_ENV === 'test' ? 4 : 10;
  const hash = bcrypt.hashSync(newPassword, rounds);
  await execute('UPDATE users SET password_hash = ?, failed_login_count = 0, locked_until = NULL WHERE id = ?', [hash, userId]);
}

async function listAllUsersForAdmin() {
  return queryAll(`
    SELECT u.id, u.email, u.full_name, u.role, u.phone, u.is_active,
           u.failed_login_count, u.locked_until, u.last_login_at, u.created_at,
           f.code AS faculty_code, o.name AS organization_name, s.student_no
    FROM users u
    LEFT JOIN faculties f ON f.id = u.faculty_id
    LEFT JOIN organizations o ON o.id = u.organization_id
    LEFT JOIN students s ON s.user_id = u.id
    ORDER BY u.role ASC, u.full_name ASC
  `);
}

async function createStaffUser({ email, password, full_name, role, phone, faculty_id, organization_id }) {
  const rounds = process.env.NODE_ENV === 'test' ? 4 : 10;
  const hash = bcrypt.hashSync(password, rounds);
  const res = await execute(`
    INSERT INTO users (email, password_hash, full_name, role, phone, faculty_id, organization_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `, [
    email.trim().toLowerCase(),
    hash,
    full_name.trim(),
    role,
    phone ? phone.trim() : null,
    faculty_id ? Number(faculty_id) : null,
    organization_id ? Number(organization_id) : null,
  ]);
  await ensureDefaultProfile(res.lastInsertRowid);
  return res.lastInsertRowid;
}

async function toggleUserActive(userId, isActive) {
  await execute('UPDATE users SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, userId]);
}

async function unlockUserAccount(userId) {
  await execute('UPDATE users SET failed_login_count = 0, locked_until = NULL WHERE id = ?', [userId]);
}

async function listFaculties() {
  return queryAll('SELECT * FROM faculties ORDER BY name ASC');
}

async function listAllOrganizations() {
  return queryAll('SELECT * FROM organizations ORDER BY name ASC');
}

async function createOrganization({ name, sector, org_type, address, town, phone, email, contact_person }) {
  const res = await execute(`
    INSERT INTO organizations (name, sector, org_type, address, town, phone, email, contact_person, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Approved')
  `, [
    name.trim(),
    sector.trim(),
    org_type,
    address.trim(),
    (town || 'Freetown').trim(),
    phone.trim(),
    email ? email.trim().toLowerCase() : null,
    contact_person.trim(),
  ]);
  return res.lastInsertRowid;
}

async function getAllSettings() {
  return queryAll('SELECT * FROM settings ORDER BY key ASC');
}

async function updateSettings(entries) {
  await withTransaction(async (tx) => {
    for (const [key, value] of Object.entries(entries)) {
      await tx.execute("UPDATE settings SET value = ?, updated_at = datetime('now') WHERE key = ?", [String(value).trim(), key]);
    }
  });
}

async function findStudentByUserId(userId) {
  return queryOne(`
    SELECT s.*, p.code AS programme_code, p.name AS programme_name, p.award,
           f.code AS faculty_code, f.name AS faculty_name
    FROM students s
    JOIN programmes p ON p.id = s.programme_id
    JOIN faculties f ON f.id = p.faculty_id
    WHERE s.user_id = ?
  `, [userId]);
}

async function listProgrammes() {
  return queryAll(`
    SELECT p.id, p.code, p.name, p.award, f.name AS faculty_name, f.id AS faculty_id
    FROM programmes p
    JOIN faculties f ON f.id = p.faculty_id
    ORDER BY f.name, p.name
  `);
}

function isAccountLocked(user) {
  if (!user || !user.locked_until) return false;
  return new Date(user.locked_until + 'Z').getTime() > Date.now();
}

async function recordFailedLogin(userId) {
  const row = await queryOne('SELECT failed_login_count FROM users WHERE id = ?', [userId]);
  const nextCount = (row ? Number(row.failed_login_count || 0) : 0) + 1;
  if (nextCount >= LOCKOUT_THRESHOLD) {
    const lockedUntil = new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000).toISOString().replace('T', ' ').slice(0, 19);
    await execute('UPDATE users SET failed_login_count = ?, locked_until = ? WHERE id = ?', [nextCount, lockedUntil, userId]);
    return { locked: true, lockedUntil, attempts: nextCount };
  }
  await execute('UPDATE users SET failed_login_count = ? WHERE id = ?', [nextCount, userId]);
  return { locked: false, attempts: nextCount };
}

function buildDefaultProfile(user, studentRecord, placement) {
  const name = user.full_name || 'LEAP Participant';
  const faculty = user.faculty_name || 'Limkokwing University of Creative Technology, Sierra Leone';
  const org = user.organization_name || (placement && placement.org_name) || 'Partner Host Organisation';

  if (user.role === 'admin') {
    return {
      headline: `System Administrator & Academic Management · ${faculty}`,
      bio: `${name} oversees platform governance, institutional analytics, and quality assurance for the Digital LEAP Internship Management System at Limkokwing University of Creative Technology, Sierra Leone. Focused on transparent reporting, security auditing, and continuous improvement of student work-integrated learning outcomes.`,
      skills: 'Academic Governance, Quality Assurance, Institutional Analytics, Data Security, Policy Oversight',
      interests: 'Higher Education Innovation, Digital Transformation, Mentorship',
      location: 'Hill Station Campus, Freetown',
    };
  }
  if (user.role === 'coordinator') {
    return {
      headline: `LEAP Internship Coordinator · ${faculty}`,
      bio: `${name} coordinates the Limkokwing Entrepreneurship Acceleration Platform (LEAP) internship programme, verifying student eligibility, vetting host organisations across Sierra Leone, and matching Semester 8 interns with academic mentors and industry supervisors.`,
      skills: 'Internship Coordination, Industry Partnerships, Eligibility Verification, Student Advising, Programme Management',
      interests: 'Youth Employability, Entrepreneurship, Career Coaching',
      location: 'Hill Station Campus, Freetown',
    };
  }
  if (user.role === 'mentor') {
    return {
      headline: `Academic Supervisor (Mentor) · ${faculty}`,
      bio: `${name} serves as an Academic Supervisor (Mentor) in the ${faculty}, guiding LEAP interns through Week 3 check-ins, Weeks 7–11 on-site supervision visits, daily log book reviews, and final Form E competency assessments.`,
      skills: 'Academic Supervision, Competency Assessment, Research Guidance, Systems Design, Technical Mentoring',
      interests: 'Applied Research, Student Development, Industry-Academia Collaboration',
      location: 'Hill Station Campus, Freetown',
    };
  }
  if (user.role === 'supervisor') {
    const pos = (placement && placement.supervisor_position) ? `${placement.supervisor_position} at ${org}` : `Host Organisation Supervisor at ${org}`;
    return {
      headline: pos,
      bio: `${name} is a Host Organisation Supervisor at ${org}, mentoring Limkokwing LEAP interns on real-world projects, verifying daily log books, and completing midpoint (Form D1) and final (Form D2) workplace performance evaluations.`,
      skills: 'Workplace Supervision, Team Leadership, Performance Evaluation, Operational Delivery, Coaching',
      interests: 'Talent Development, Industry Innovation, Community Impact',
      location: 'Freetown, Sierra Leone',
    };
  }

  const progName = (studentRecord && studentRecord.programme_name) || 'Undergraduate Programme';
  if (placement && placement.position_title && placement.org_name) {
    return {
      headline: `${placement.position_title} · ${placement.org_name}`,
      bio: `${name} is a ${progName} student at Limkokwing University of Creative Technology, Sierra Leone, currently participating in the LEAP internship programme as a ${placement.position_title} in the ${placement.department || 'host'} department at ${placement.org_name}. Passionate about applying classroom theory to practical enterprise challenges.`,
      skills: 'Problem Solving, Documentation, Teamwork, Technical Communication, Project Delivery',
      interests: 'Software & Digital Innovation, Continuous Learning, Professional Growth',
      location: 'Freetown, Sierra Leone',
    };
  }
  return {
    headline: `${progName} Student · Limkokwing University, Sierra Leone`,
    bio: `${name} is a ${progName} student at Limkokwing University of Creative Technology, Sierra Leone, preparing for work-integrated learning through the Digital LEAP Internship Management System. Eager to build practical industry skills, collaborate with mentors, and contribute to impactful projects.`,
    skills: 'Analytical Thinking, Communication, Teamwork, Digital Literacy',
    interests: 'Career Readiness, Technology & Innovation, Lifelong Learning',
    location: 'Freetown, Sierra Leone',
  };
}

async function ensureDefaultProfile(userId) {
  const user = await findUserById(userId);
  if (!user || (user.bio && user.bio.trim())) return false;

  const studentRecord = user.role === 'student' ? await findStudentByUserId(userId) : null;
  let placement = null;
  if (studentRecord) {
    placement = await queryOne(`
      SELECT pl.position_title, pl.department, pl.supervisor_position, o.name AS org_name
      FROM placements pl
      JOIN organizations o ON o.id = pl.organization_id
      WHERE pl.student_id = ?
      ORDER BY pl.id DESC LIMIT 1
    `, [studentRecord.id]);
  } else if (user.role === 'supervisor') {
    placement = await queryOne(`
      SELECT pl.supervisor_position, o.name AS org_name
      FROM placements pl
      JOIN organizations o ON o.id = pl.organization_id
      WHERE pl.supervisor_id = ?
      ORDER BY pl.id DESC LIMIT 1
    `, [userId]);
  }

  const defaults = buildDefaultProfile(user, studentRecord, placement);
  await execute(`
    UPDATE users
    SET headline = COALESCE(NULLIF(TRIM(headline), ''), ?),
        bio = COALESCE(NULLIF(TRIM(bio), ''), ?),
        skills = COALESCE(NULLIF(TRIM(skills), ''), ?),
        interests = COALESCE(NULLIF(TRIM(interests), ''), ?),
        location = COALESCE(NULLIF(TRIM(location), ''), ?)
    WHERE id = ?
  `, [defaults.headline, defaults.bio, defaults.skills, defaults.interests, defaults.location, userId]);
  return true;
}

async function recordSuccessfulLogin(userId) {
  await execute("UPDATE users SET failed_login_count = 0, locked_until = NULL, last_login_at = datetime('now') WHERE id = ?", [userId]);
  await ensureDefaultProfile(userId);
}

async function registerStudent({ email, password, full_name, phone, student_no, programme_id, credits_completed, gpa, on_probation, funding_status, permanent_address, postal_address }) {
  const rounds = process.env.NODE_ENV === 'test' ? 4 : 10;
  const hash = bcrypt.hashSync(password, rounds);
  const prog = await queryOne('SELECT faculty_id FROM programmes WHERE id = ?', [programme_id]);

  const created = await withTransaction(async (tx) => {
    const userRes = await tx.execute(`
      INSERT INTO users (email, password_hash, full_name, role, phone, faculty_id)
      VALUES (?, ?, ?, 'student', ?, ?)
    `, [email.trim().toLowerCase(), hash, full_name.trim(), phone || null, prog ? prog.faculty_id : null]);

    const userId = userRes.lastInsertRowid;
    const stuRes = await tx.execute(`
      INSERT INTO students (user_id, student_no, programme_id, credits_completed, gpa, on_probation, funding_status, permanent_address, postal_address)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      userId,
      student_no.trim().toUpperCase(),
      Number(programme_id),
      Number(credits_completed),
      Number(gpa),
      on_probation ? 1 : 0,
      funding_status || 'Self-sponsored',
      permanent_address || null,
      postal_address || null,
    ]);
    return { userId, studentId: stuRes.lastInsertRowid };
  });

  await ensureDefaultProfile(created.userId);
  return created;
}

module.exports = {
  LOCKOUT_THRESHOLD,
  LOCKOUT_MINUTES,
  findUserByEmail,
  findUserById,
  updateUserProfile,
  updateUserAvatar,
  listParticipants,
  changeUserPassword,
  listAllUsersForAdmin,
  createStaffUser,
  toggleUserActive,
  unlockUserAccount,
  listFaculties,
  listAllOrganizations,
  createOrganization,
  getAllSettings,
  updateSettings,
  findStudentByUserId,
  listProgrammes,
  isAccountLocked,
  recordFailedLogin,
  recordSuccessfulLogin,
  ensureDefaultProfile,
  registerStudent,
};
