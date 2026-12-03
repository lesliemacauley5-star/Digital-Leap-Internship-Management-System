-- ============================================================================
-- Digital-Leap-Internship-Management-System
-- Database Schema (SQLite / better-sqlite3) — Third Normal Form (3NF)
-- Module: COMP 217 System Analysis and Design, Final Project
-- Limkokwing University of Creative Technology, Sierra Leone
-- ============================================================================

PRAGMA foreign_keys = ON;

-- 1. Faculties
CREATE TABLE IF NOT EXISTS faculties (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  code        TEXT    NOT NULL UNIQUE,
  name        TEXT    NOT NULL UNIQUE
);

-- 2. Academic Programmes (depends on faculties)
CREATE TABLE IF NOT EXISTS programmes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  faculty_id  INTEGER NOT NULL REFERENCES faculties(id) ON DELETE RESTRICT,
  code        TEXT    NOT NULL UNIQUE,
  name        TEXT    NOT NULL,
  award       TEXT    NOT NULL CHECK (award IN ('Diploma', 'Associate Degree', 'BA (Hons)', 'BSc (Hons)'))
);
CREATE INDEX IF NOT EXISTS idx_programmes_faculty ON programmes(faculty_id);

-- 3. Users (all five RBAC roles share one authentication table)
CREATE TABLE IF NOT EXISTS users (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  email               TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  password_hash       TEXT    NOT NULL,
  full_name           TEXT    NOT NULL,
  role                TEXT    NOT NULL CHECK (role IN ('student', 'coordinator', 'mentor', 'supervisor', 'admin')),
  phone               TEXT,
  avatar_path         TEXT,
  headline            TEXT,
  bio                 TEXT,
  skills              TEXT,
  interests           TEXT,
  location            TEXT,
  website_url         TEXT,
  faculty_id          INTEGER REFERENCES faculties(id) ON DELETE SET NULL,
  organization_id     INTEGER REFERENCES organizations(id) ON DELETE SET NULL,
  is_active           INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  failed_login_count  INTEGER NOT NULL DEFAULT 0 CHECK (failed_login_count >= 0),
  locked_until        TEXT,
  last_login_at       TEXT,
  created_at          TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_org ON users(organization_id);

-- 4. Host Organisations (external companies / agencies and the on-campus LEAP hub)
CREATE TABLE IF NOT EXISTS organizations (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  name            TEXT    NOT NULL UNIQUE,
  sector          TEXT    NOT NULL,
  org_type        TEXT    NOT NULL CHECK (org_type IN ('Private company', 'Public company', 'Government agency', 'NGO', 'University', 'Media house', 'Bank')),
  address         TEXT    NOT NULL,
  town            TEXT    NOT NULL DEFAULT 'Freetown',
  phone           TEXT    NOT NULL,
  fax             TEXT,
  email           TEXT,
  contact_person  TEXT    NOT NULL,
  status          TEXT    NOT NULL DEFAULT 'Approved' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
  created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_organizations_status ON organizations(status);

-- 5. Students (1:1 extension of users for role='student')
CREATE TABLE IF NOT EXISTS students (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id             INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  student_no          TEXT    NOT NULL UNIQUE,
  programme_id        INTEGER NOT NULL REFERENCES programmes(id) ON DELETE RESTRICT,
  credits_completed   INTEGER NOT NULL DEFAULT 0 CHECK (credits_completed BETWEEN 0 AND 200),
  gpa                 REAL    NOT NULL DEFAULT 0.0 CHECK (gpa BETWEEN 0.0 AND 4.0),
  on_probation        INTEGER NOT NULL DEFAULT 0 CHECK (on_probation IN (0, 1)),
  funding_status      TEXT    NOT NULL DEFAULT 'Self-sponsored' CHECK (funding_status IN ('Self-sponsored', 'Scholarship', 'Loan', 'Government grant')),
  permanent_address   TEXT,
  postal_address      TEXT,
  created_at          TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_students_programme ON students(programme_id);

-- 6. Internship Placements (application + coordinator approval + active placement)
CREATE TABLE IF NOT EXISTS placements (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id           INTEGER NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  organization_id      INTEGER NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  track                TEXT    NOT NULL CHECK (track IN ('External', 'In-house')),
  placement_choice     TEXT    NOT NULL DEFAULT 'Committee' CHECK (placement_choice IN ('Committee', 'Own')),
  position_title       TEXT    NOT NULL,
  department           TEXT    NOT NULL,
  mentor_id            INTEGER REFERENCES users(id) ON DELETE SET NULL,
  supervisor_id        INTEGER REFERENCES users(id) ON DELETE SET NULL,
  supervisor_name      TEXT,
  supervisor_position  TEXT,
  start_date           TEXT    NOT NULL,
  end_date             TEXT    NOT NULL,
  motivation           TEXT,
  status               TEXT    NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Active', 'Completed', 'Rejected')),
  coordinator_comment  TEXT,
  approved_by          INTEGER REFERENCES users(id) ON DELETE SET NULL,
  approved_at          TEXT,
  created_at           TEXT    NOT NULL DEFAULT (datetime('now')),
  CHECK (end_date > start_date)
);
CREATE INDEX IF NOT EXISTS idx_placements_student ON placements(student_id);
CREATE INDEX IF NOT EXISTS idx_placements_org ON placements(organization_id);
CREATE INDEX IF NOT EXISTS idx_placements_mentor ON placements(mentor_id);
CREATE INDEX IF NOT EXISTS idx_placements_supervisor ON placements(supervisor_id);
CREATE INDEX IF NOT EXISTS idx_placements_status ON placements(status);

-- 7. Digital LEAP Forms (A2, A3, B, C)
CREATE TABLE IF NOT EXISTS forms (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  placement_id  INTEGER NOT NULL REFERENCES placements(id) ON DELETE CASCADE,
  form_code     TEXT    NOT NULL CHECK (form_code IN ('A2', 'A3', 'B', 'C')),
  data_json     TEXT    NOT NULL DEFAULT '{}',
  status        TEXT    NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Submitted', 'Certified')),
  submitted_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  submitted_at  TEXT,
  certified_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  certified_at  TEXT,
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (placement_id, form_code)
);
CREATE INDEX IF NOT EXISTS idx_forms_placement ON forms(placement_id);

-- 8. Daily Log Book Entries (one per working day, weeks 1-12)
CREATE TABLE IF NOT EXISTS daily_logs (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  placement_id        INTEGER NOT NULL REFERENCES placements(id) ON DELETE CASCADE,
  log_date            TEXT    NOT NULL,
  week_no             INTEGER NOT NULL CHECK (week_no BETWEEN 1 AND 12),
  hours_worked        REAL    NOT NULL DEFAULT 8.0 CHECK (hours_worked > 0 AND hours_worked <= 16),
  tasks_performed     TEXT    NOT NULL,
  lessons_learned     TEXT    NOT NULL DEFAULT '',
  skills_gained       TEXT    NOT NULL DEFAULT '',
  progress_notes      TEXT    NOT NULL DEFAULT '',
  challenges          TEXT    NOT NULL DEFAULT '',
  own_performance     TEXT    NOT NULL DEFAULT '',
  strengths           TEXT    NOT NULL DEFAULT '',
  weaknesses          TEXT    NOT NULL DEFAULT '',
  improvements        TEXT    NOT NULL DEFAULT '',
  meeting_notes       TEXT    NOT NULL DEFAULT '',
  status              TEXT    NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Submitted', 'Approved', 'Rejected')),
  supervisor_comment  TEXT,
  signed_by           INTEGER REFERENCES users(id) ON DELETE SET NULL,
  signed_at           TEXT,
  created_at          TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at          TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (placement_id, log_date)
);
CREATE INDEX IF NOT EXISTS idx_daily_logs_placement_week ON daily_logs(placement_id, week_no);
CREATE INDEX IF NOT EXISTS idx_daily_logs_status ON daily_logs(status);

-- Database-level tamper protection: once signed off (Approved), a log cannot be edited or deleted.
CREATE TRIGGER IF NOT EXISTS trg_daily_logs_lock_update
BEFORE UPDATE OF log_date, week_no, hours_worked, tasks_performed, lessons_learned,
  skills_gained, progress_notes, challenges, own_performance, strengths, weaknesses,
  improvements, meeting_notes
ON daily_logs
WHEN OLD.status = 'Approved'
BEGIN
  SELECT RAISE(ABORT, 'LOG_LOCKED: signed-off log entries cannot be edited');
END;

CREATE TRIGGER IF NOT EXISTS trg_daily_logs_lock_delete
BEFORE DELETE ON daily_logs
WHEN OLD.status = 'Approved'
BEGIN
  SELECT RAISE(ABORT, 'LOG_LOCKED: signed-off log entries cannot be deleted');
END;

-- 9. Weekly Summaries (auto-compiled + student editable notes for weeks 1-12)
CREATE TABLE IF NOT EXISTS weekly_summaries (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  placement_id  INTEGER NOT NULL REFERENCES placements(id) ON DELETE CASCADE,
  week_no       INTEGER NOT NULL CHECK (week_no BETWEEN 1 AND 12),
  summary_text  TEXT    NOT NULL DEFAULT '',
  total_hours   REAL    NOT NULL DEFAULT 0,
  days_logged   INTEGER NOT NULL DEFAULT 0,
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (placement_id, week_no)
);

-- 10. Supervision Records (Week 3 mentor contact + Weeks 7-11 site visits)
CREATE TABLE IF NOT EXISTS supervision_records (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  placement_id  INTEGER NOT NULL REFERENCES placements(id) ON DELETE CASCADE,
  mentor_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  record_type   TEXT    NOT NULL CHECK (record_type IN ('Week3_Contact', 'Site_Visit')),
  week_no       INTEGER NOT NULL CHECK (week_no BETWEEN 1 AND 16),
  record_date   TEXT    NOT NULL,
  method        TEXT    NOT NULL DEFAULT 'In person' CHECK (method IN ('In person', 'Phone', 'Email', 'Video call')),
  notes         TEXT    NOT NULL,
  score         INTEGER CHECK (score IS NULL OR score BETWEEN 1 AND 10),
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_supervision_placement ON supervision_records(placement_id);
CREATE INDEX IF NOT EXISTS idx_supervision_mentor ON supervision_records(mentor_id);

-- 11. Evaluations (Form D1 at Week 6, Form D2 at Week 12, and Student Self-Evaluation)
CREATE TABLE IF NOT EXISTS evaluations (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  placement_id  INTEGER NOT NULL REFERENCES placements(id) ON DELETE CASCADE,
  form_type     TEXT    NOT NULL CHECK (form_type IN ('D1', 'D2', 'SELF')),
  evaluator_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  scores_json   TEXT    NOT NULL DEFAULT '{}',
  total_pct     REAL    NOT NULL CHECK (total_pct BETWEEN 0 AND 100),
  is_adverse    INTEGER NOT NULL DEFAULT 0 CHECK (is_adverse IN (0, 1)),
  comments      TEXT    NOT NULL DEFAULT '',
  submitted_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (placement_id, form_type)
);
CREATE INDEX IF NOT EXISTS idx_evaluations_placement ON evaluations(placement_id);

-- 12. Form E Assessments (Module 1 Practical + Module 2 Report, 50% pass mark each)
CREATE TABLE IF NOT EXISTS assessments (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  placement_id         INTEGER NOT NULL UNIQUE REFERENCES placements(id) ON DELETE RESTRICT,
  m1_form_d_pct        REAL    CHECK (m1_form_d_pct IS NULL OR m1_form_d_pct BETWEEN 0 AND 100),
  m1_self_eval_pct     REAL    CHECK (m1_self_eval_pct IS NULL OR m1_self_eval_pct BETWEEN 0 AND 100),
  m1_logbook_pct       REAL    CHECK (m1_logbook_pct IS NULL OR m1_logbook_pct BETWEEN 0 AND 100),
  m1_total_pct         REAL    CHECK (m1_total_pct IS NULL OR m1_total_pct BETWEEN 0 AND 100),
  m2_intro_pct         REAL    CHECK (m2_intro_pct IS NULL OR m2_intro_pct BETWEEN 0 AND 100),
  m2_org_pct           REAL    CHECK (m2_org_pct IS NULL OR m2_org_pct BETWEEN 0 AND 100),
  m2_position_pct      REAL    CHECK (m2_position_pct IS NULL OR m2_position_pct BETWEEN 0 AND 100),
  m2_difficulties_pct  REAL    CHECK (m2_difficulties_pct IS NULL OR m2_difficulties_pct BETWEEN 0 AND 100),
  m2_environment_pct   REAL    CHECK (m2_environment_pct IS NULL OR m2_environment_pct BETWEEN 0 AND 100),
  m2_evaluation_pct    REAL    CHECK (m2_evaluation_pct IS NULL OR m2_evaluation_pct BETWEEN 0 AND 100),
  m2_conclusion_pct    REAL    CHECK (m2_conclusion_pct IS NULL OR m2_conclusion_pct BETWEEN 0 AND 100),
  m2_layout_pct        REAL    CHECK (m2_layout_pct IS NULL OR m2_layout_pct BETWEEN 0 AND 100),
  m2_total_pct         REAL    CHECK (m2_total_pct IS NULL OR m2_total_pct BETWEEN 0 AND 100),
  overall_outcome      TEXT    NOT NULL DEFAULT 'Pending' CHECK (overall_outcome IN ('Pending', 'Pass', 'Fail')),
  fail_reason          TEXT,
  graded_by            INTEGER REFERENCES users(id) ON DELETE SET NULL,
  graded_at            TEXT,
  updated_at           TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- 13. Uploaded Final Internship Reports
CREATE TABLE IF NOT EXISTS reports (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  placement_id     INTEGER NOT NULL UNIQUE REFERENCES placements(id) ON DELETE CASCADE,
  original_name    TEXT    NOT NULL,
  stored_name      TEXT    NOT NULL UNIQUE,
  mime_type        TEXT    NOT NULL CHECK (mime_type IN ('application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')),
  size_bytes       INTEGER NOT NULL CHECK (size_bytes > 0),
  deadline_date    TEXT    NOT NULL,
  is_late          INTEGER NOT NULL DEFAULT 0 CHECK (is_late IN (0, 1)),
  submitted_at     TEXT    NOT NULL DEFAULT (datetime('now')),
  mentor_feedback  TEXT,
  reviewed_by      INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at      TEXT
);

-- 14. Append-only Security & Compliance Audit Log (Admin only)
CREATE TABLE IF NOT EXISTS audit_logs (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_user_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  actor_role     TEXT,
  action         TEXT    NOT NULL,
  entity         TEXT    NOT NULL,
  entity_id      INTEGER,
  details        TEXT,
  ip_address     TEXT,
  created_at     TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_logs(action);

CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_update
BEFORE UPDATE ON audit_logs
BEGIN
  SELECT RAISE(ABORT, 'audit_logs is append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_audit_logs_no_delete
BEFORE DELETE ON audit_logs
BEGIN
  SELECT RAISE(ABORT, 'audit_logs is append-only');
END;

-- 15. System Settings (semester dates and policy thresholds)
CREATE TABLE IF NOT EXISTS settings (
  key          TEXT PRIMARY KEY,
  value        TEXT NOT NULL,
  description  TEXT NOT NULL,
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 16. In-App Notifications (all five RBAC roles)
CREATE TABLE IF NOT EXISTS notifications (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title       TEXT    NOT NULL,
  message     TEXT    NOT NULL,
  link        TEXT    NOT NULL DEFAULT '/dashboard',
  is_read     INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read);

-- 17. Placement Check-In & Messaging Thread (Student <-> Mentor <-> Supervisor)
CREATE TABLE IF NOT EXISTS placement_messages (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  placement_id  INTEGER NOT NULL REFERENCES placements(id) ON DELETE CASCADE,
  sender_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body          TEXT    NOT NULL,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_placement_messages_placement ON placement_messages(placement_id, created_at);
