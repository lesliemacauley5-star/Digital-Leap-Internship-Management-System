-- =====================================================================
-- Digital LEAP Internship Management System - database schema
-- Migration 001. SQLite (better-sqlite3). Third normal form (3NF).
-- Each table holds facts about ONE thing; repeating groups are split
-- into child tables; many-to-many links use junction tables.
-- ON DELETE rules:
--   CASCADE  = child rows mean nothing without the parent (e.g. a log's attachments)
--   RESTRICT = never silently lose academic records (e.g. a student with placements)
--   SET NULL = keep the record, forget who did it (e.g. a deleted staff account)
-- =====================================================================

PRAGMA foreign_keys = ON;

-- ---------- Reference / lookup tables ----------

CREATE TABLE roles (
  id          INTEGER PRIMARY KEY,
  code        TEXT    NOT NULL UNIQUE CHECK (code IN ('student','coordinator','mentor','industry_supervisor','head_of_faculty','management','admin')),
  name        TEXT    NOT NULL
);

CREATE TABLE faculties (
  id          INTEGER PRIMARY KEY,
  code        TEXT    NOT NULL UNIQUE,
  name        TEXT    NOT NULL UNIQUE
);

CREATE TABLE programmes (
  id          INTEGER PRIMARY KEY,
  faculty_id  INTEGER NOT NULL REFERENCES faculties(id) ON DELETE RESTRICT,
  code        TEXT    NOT NULL UNIQUE,
  name        TEXT    NOT NULL,
  award       TEXT    NOT NULL CHECK (award IN ('Diploma','Associate Degree','BA (Hons)','BSc (Hons)'))
);
CREATE INDEX idx_programmes_faculty ON programmes(faculty_id);

CREATE TABLE tracks (
  id          INTEGER PRIMARY KEY,
  code        TEXT    NOT NULL UNIQUE CHECK (code IN ('EXTERNAL','INHOUSE')),
  name        TEXT    NOT NULL,
  description TEXT    NOT NULL
);

-- ---------- People ----------

CREATE TABLE users (
  id                  INTEGER PRIMARY KEY,
  role_id             INTEGER NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  faculty_id          INTEGER REFERENCES faculties(id) ON DELETE SET NULL,
  email               TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  password_hash       TEXT    NOT NULL,
  full_name           TEXT    NOT NULL,
  phone               TEXT,
  is_active           INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  failed_login_count  INTEGER NOT NULL DEFAULT 0 CHECK (failed_login_count >= 0),
  locked_until        TEXT,
  conduct_ack_at      TEXT,
  last_login_at       TEXT,
  created_at          TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_users_role ON users(role_id);
CREATE INDEX idx_users_faculty ON users(faculty_id);

CREATE TABLE students (
  id                         INTEGER PRIMARY KEY,
  user_id                    INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  student_no                 TEXT    NOT NULL UNIQUE,
  programme_id               INTEGER NOT NULL REFERENCES programmes(id) ON DELETE RESTRICT,
  preferred_track_id         INTEGER REFERENCES tracks(id) ON DELETE SET NULL,
  credits_completed          INTEGER NOT NULL DEFAULT 0 CHECK (credits_completed BETWEEN 0 AND 200),
  gpa                        REAL    NOT NULL DEFAULT 0 CHECK (gpa BETWEEN 0 AND 4),
  on_probation               INTEGER NOT NULL DEFAULT 0 CHECK (on_probation IN (0,1)),
  retaking_pending_module    INTEGER NOT NULL DEFAULT 0 CHECK (retaking_pending_module IN (0,1)),
  failed_minor_modules       INTEGER NOT NULL DEFAULT 0 CHECK (failed_minor_modules >= 0),
  funding_status             TEXT    NOT NULL DEFAULT 'Self-sponsored' CHECK (funding_status IN ('Self-sponsored','Scholarship','Loan','Government grant')),
  permanent_address          TEXT,
  postal_address             TEXT,
  disability_disclosure      TEXT,
  objectives                 TEXT,
  personal_details_done      INTEGER NOT NULL DEFAULT 0 CHECK (personal_details_done IN (0,1)),
  academic_registration_done INTEGER NOT NULL DEFAULT 0 CHECK (academic_registration_done IN (0,1)),
  created_at                 TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_students_programme ON students(programme_id);

CREATE TABLE mentors (
  id              INTEGER PRIMARY KEY,
  user_id         INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  staff_no        TEXT    NOT NULL UNIQUE,
  specialisation  TEXT
);

-- ---------- Host organisations (agencies) ----------

CREATE TABLE organizations (
  id              INTEGER PRIMARY KEY,
  name            TEXT    NOT NULL UNIQUE,
  sector          TEXT    NOT NULL,
  org_type        TEXT    NOT NULL CHECK (org_type IN ('Private company','Public company','Government agency','NGO','University','Media house','Bank')),
  address         TEXT    NOT NULL,
  town            TEXT    NOT NULL DEFAULT 'Freetown',
  phone           TEXT    NOT NULL,
  email           TEXT,
  fax             TEXT,
  contact_person  TEXT    NOT NULL,
  status          TEXT    NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Approved','Rejected')),
  submitted_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_org_status ON organizations(status);

-- Each approval decision is kept (history), so an agency can be re-assessed later.
CREATE TABLE org_approvals (
  id                       INTEGER PRIMARY KEY,
  organization_id          INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  decided_by               INTEGER REFERENCES users(id) ON DELETE SET NULL,
  decision                 TEXT    NOT NULL CHECK (decision IN ('Approved','Rejected')),
  has_qualified_supervisor INTEGER NOT NULL CHECK (has_qualified_supervisor IN (0,1)),
  provides_workspace       INTEGER NOT NULL CHECK (provides_workspace IN (0,1)),
  relevant_to_programmes   INTEGER NOT NULL CHECK (relevant_to_programmes IN (0,1)),
  safe_environment         INTEGER NOT NULL CHECK (safe_environment IN (0,1)),
  agrees_to_evaluations    INTEGER NOT NULL CHECK (agrees_to_evaluations IN (0,1)),
  comments                 TEXT,
  decided_at               TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_org_approvals_org ON org_approvals(organization_id);

CREATE TABLE industry_supervisors (
  id               INTEGER PRIMARY KEY,
  user_id          INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  organization_id  INTEGER NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  position         TEXT    NOT NULL,
  department       TEXT
);
CREATE INDEX idx_indsup_org ON industry_supervisors(organization_id);

CREATE TABLE internship_positions (
  id               INTEGER PRIMARY KEY,
  organization_id  INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  track_id         INTEGER NOT NULL REFERENCES tracks(id) ON DELETE RESTRICT,
  title            TEXT    NOT NULL,
  department       TEXT,
  description      TEXT    NOT NULL,
  slots            INTEGER NOT NULL DEFAULT 1 CHECK (slots BETWEEN 1 AND 50),
  is_open          INTEGER NOT NULL DEFAULT 1 CHECK (is_open IN (0,1))
);
CREATE INDEX idx_positions_org ON internship_positions(organization_id);

-- ---------- Files ----------

CREATE TABLE uploads (
  id              INTEGER PRIMARY KEY,
  owner_user_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  purpose         TEXT    NOT NULL,
  original_name   TEXT    NOT NULL,
  stored_name     TEXT    NOT NULL UNIQUE,
  mime_type       TEXT    NOT NULL CHECK (mime_type IN ('application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/jpeg','image/png')),
  size_bytes      INTEGER NOT NULL CHECK (size_bytes > 0),
  sha256          TEXT    NOT NULL,
  created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_uploads_owner ON uploads(owner_user_id);

-- Section 3.3 checklist documents: offer letter, transcript, course advisory form.
CREATE TABLE student_documents (
  id           INTEGER PRIMARY KEY,
  student_id   INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  doc_type     TEXT    NOT NULL CHECK (doc_type IN ('OFFER_LETTER','TRANSCRIPT','COURSE_ADVISORY')),
  upload_id    INTEGER NOT NULL REFERENCES uploads(id) ON DELETE RESTRICT,
  status       TEXT    NOT NULL DEFAULT 'Submitted' CHECK (status IN ('Submitted','Verified','Rejected')),
  verified_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  verified_at  TEXT,
  submitted_at TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (student_id, doc_type)
);

-- ---------- Eligibility and approvals ----------

-- A snapshot each time eligibility is checked, so the decision can be defended later.
CREATE TABLE eligibility_checks (
  id                     INTEGER PRIMARY KEY,
  student_id             INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  credits_snapshot       INTEGER NOT NULL,
  gpa_snapshot           REAL    NOT NULL,
  on_probation_snapshot  INTEGER NOT NULL CHECK (on_probation_snapshot IN (0,1)),
  result                 TEXT    NOT NULL CHECK (result IN ('Eligible','Conditional','Ineligible','Exempted')),
  reasons                TEXT    NOT NULL,
  checked_by             INTEGER REFERENCES users(id) ON DELETE SET NULL,
  checked_at             TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_elig_student ON eligibility_checks(student_id, checked_at);

-- One table for the three guidebook approval workflows:
--   FAILED_MINOR_MODULE  -> Head of Faculty           (s4.1 b)
--   PROFESSIONAL_EXEMPTION -> Pro Vice Chancellor Acad. (s4.1 e)
--   PREVIOUS_EMPLOYER    -> Internship Supervisor      (s5 b, c)
CREATE TABLE approval_requests (
  id                 INTEGER PRIMARY KEY,
  student_id         INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  request_type       TEXT    NOT NULL CHECK (request_type IN ('FAILED_MINOR_MODULE','PROFESSIONAL_EXEMPTION','PREVIOUS_EMPLOYER')),
  approver_role      TEXT    NOT NULL CHECK (approver_role IN ('head_of_faculty','management','coordinator')),
  organization_id    INTEGER REFERENCES organizations(id) ON DELETE SET NULL,
  reason             TEXT    NOT NULL,
  evidence_upload_id INTEGER REFERENCES uploads(id) ON DELETE SET NULL,
  status             TEXT    NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Approved','Rejected')),
  decided_by         INTEGER REFERENCES users(id) ON DELETE SET NULL,
  decision_comment   TEXT,
  created_at         TEXT    NOT NULL DEFAULT (datetime('now')),
  decided_at         TEXT
);
CREATE INDEX idx_approval_student ON approval_requests(student_id);
CREATE INDEX idx_approval_status ON approval_requests(approver_role, status);

-- ---------- Orientation (compulsory, s5 a) ----------

CREATE TABLE orientations (
  id             INTEGER PRIMARY KEY,
  semester_label TEXT    NOT NULL,
  title          TEXT    NOT NULL,
  venue          TEXT    NOT NULL,
  scheduled_at   TEXT    NOT NULL,
  created_by     INTEGER REFERENCES users(id) ON DELETE SET NULL
);

-- Junction table: students M:N orientations.
CREATE TABLE orientation_attendance (
  orientation_id INTEGER NOT NULL REFERENCES orientations(id) ON DELETE CASCADE,
  student_id     INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  attended       INTEGER NOT NULL CHECK (attended IN (0,1)),
  recorded_by    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  recorded_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (orientation_id, student_id)
);
CREATE INDEX idx_orient_att_student ON orientation_attendance(student_id);

-- ---------- Applications and placements ----------

CREATE TABLE applications (
  id                   INTEGER PRIMARY KEY,
  student_id           INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  track_id             INTEGER NOT NULL REFERENCES tracks(id) ON DELETE RESTRICT,
  placement_choice     TEXT    NOT NULL CHECK (placement_choice IN ('COMMITTEE','OWN')),  -- Form A3
  position_id          INTEGER REFERENCES internship_positions(id) ON DELETE SET NULL,
  organization_id      INTEGER REFERENCES organizations(id) ON DELETE SET NULL,
  previously_employed  INTEGER NOT NULL DEFAULT 0 CHECK (previously_employed IN (0,1)),
  motivation           TEXT    NOT NULL,
  status               TEXT    NOT NULL DEFAULT 'Submitted' CHECK (status IN ('Submitted','Approved','Rejected','Withdrawn')),
  reviewed_by          INTEGER REFERENCES users(id) ON DELETE SET NULL,
  review_comment       TEXT,
  submitted_at         TEXT    NOT NULL DEFAULT (datetime('now')),
  reviewed_at          TEXT
);
CREATE INDEX idx_app_student ON applications(student_id);
CREATE INDEX idx_app_status ON applications(status);
-- A student may only have one application waiting for a decision.
CREATE UNIQUE INDEX uq_app_one_open ON applications(student_id) WHERE status = 'Submitted';

CREATE TABLE placements (
  id                      INTEGER PRIMARY KEY,
  application_id          INTEGER NOT NULL UNIQUE REFERENCES applications(id) ON DELETE RESTRICT,
  student_id              INTEGER NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  organization_id         INTEGER NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  track_id                INTEGER NOT NULL REFERENCES tracks(id) ON DELETE RESTRICT,
  mentor_id               INTEGER NOT NULL REFERENCES mentors(id) ON DELETE RESTRICT,
  industry_supervisor_id  INTEGER REFERENCES industry_supervisors(id) ON DELETE SET NULL,
  start_date              TEXT    NOT NULL,
  end_date                TEXT    NOT NULL,
  is_paid                 INTEGER NOT NULL DEFAULT 0 CHECK (is_paid IN (0,1)),
  monthly_stipend_sle     REAL    CHECK (monthly_stipend_sle IS NULL OR monthly_stipend_sle >= 0),
  learning_contract       TEXT,
  status                  TEXT    NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','Removed','Completed')),
  removed_reason          TEXT,
  removed_by              INTEGER REFERENCES users(id) ON DELETE SET NULL,
  removed_at              TEXT,
  created_by              INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at              TEXT    NOT NULL DEFAULT (datetime('now')),
  CHECK (end_date > start_date),
  CHECK (status <> 'Removed' OR removed_reason IS NOT NULL)
);
CREATE INDEX idx_place_student ON placements(student_id);
CREATE INDEX idx_place_org ON placements(organization_id);
CREATE INDEX idx_place_mentor ON placements(mentor_id);
CREATE INDEX idx_place_sup ON placements(industry_supervisor_id);
-- Only one live placement per student at a time.
CREATE UNIQUE INDEX uq_place_one_active ON placements(student_id) WHERE status = 'Active';

-- ---------- Timeline (Appendix X) ----------

CREATE TABLE milestones (
  id            INTEGER PRIMARY KEY,
  placement_id  INTEGER NOT NULL REFERENCES placements(id) ON DELETE CASCADE,
  week_no       INTEGER NOT NULL CHECK (week_no BETWEEN 1 AND 16),
  code          TEXT    NOT NULL,
  title         TEXT    NOT NULL,
  owner_role    TEXT    NOT NULL,
  due_date      TEXT    NOT NULL,
  completed_at  TEXT,
  UNIQUE (placement_id, code)
);
CREATE INDEX idx_milestone_due ON milestones(due_date);

-- ---------- Daily log (s4.8, Appendix II) ----------

CREATE TABLE daily_logs (
  id                      INTEGER PRIMARY KEY,
  placement_id            INTEGER NOT NULL REFERENCES placements(id) ON DELETE CASCADE,
  log_date                TEXT    NOT NULL,
  week_no                 INTEGER NOT NULL CHECK (week_no BETWEEN 1 AND 12),
  hours_worked            REAL    NOT NULL CHECK (hours_worked > 0 AND hours_worked <= 16),
  tasks_lessons           TEXT    NOT NULL,
  technical_skills        TEXT,
  job_progress            TEXT,
  challenges              TEXT,
  own_performance         TEXT,
  strengths_used          TEXT,
  weaknesses_improvements TEXT,
  perform_better          TEXT,
  appointment_notes       TEXT,
  meeting_decisions       TEXT,
  instructions_received   TEXT,
  instructions_given      TEXT,
  actions_taken           TEXT,
  supervisor_meeting_notes TEXT,
  status                  TEXT    NOT NULL DEFAULT 'Submitted' CHECK (status IN ('Submitted','Approved','Rejected')),
  supervisor_comment      TEXT,
  reviewed_by             INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at             TEXT,
  created_at              TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at              TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (placement_id, log_date),
  CHECK (status <> 'Rejected' OR supervisor_comment IS NOT NULL)
);
CREATE INDEX idx_logs_status ON daily_logs(status);
CREATE INDEX idx_logs_week ON daily_logs(placement_id, week_no);

-- Database-level guard: a signed-off (Approved) log can never be changed,
-- even if someone bypasses the web application.
CREATE TRIGGER trg_logs_lock_after_signoff
BEFORE UPDATE OF log_date, hours_worked, tasks_lessons, technical_skills, job_progress, challenges,
  own_performance, strengths_used, weaknesses_improvements, perform_better, appointment_notes,
  meeting_decisions, instructions_received, instructions_given, actions_taken, supervisor_meeting_notes
ON daily_logs
WHEN OLD.status = 'Approved'
BEGIN
  SELECT RAISE(ABORT, 'LOG_LOCKED: this entry was signed off by the industry supervisor and cannot be edited');
END;

CREATE TRIGGER trg_logs_no_delete_after_signoff
BEFORE DELETE ON daily_logs
WHEN OLD.status = 'Approved'
BEGIN
  SELECT RAISE(ABORT, 'LOG_LOCKED: signed-off entries cannot be deleted');
END;

CREATE TABLE log_attachments (
  id            INTEGER PRIMARY KEY,
  daily_log_id  INTEGER NOT NULL REFERENCES daily_logs(id) ON DELETE CASCADE,
  upload_id     INTEGER NOT NULL REFERENCES uploads(id) ON DELETE CASCADE,
  caption       TEXT    NOT NULL
);
CREATE INDEX idx_logatt_log ON log_attachments(daily_log_id);

CREATE TABLE weekly_summaries (
  id            INTEGER PRIMARY KEY,
  placement_id  INTEGER NOT NULL REFERENCES placements(id) ON DELETE CASCADE,
  week_no       INTEGER NOT NULL CHECK (week_no BETWEEN 1 AND 12),
  summary       TEXT    NOT NULL,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (placement_id, week_no)
);

-- ---------- Supervision (s3.1 i, s3.2, Appendix X) ----------

CREATE TABLE contact_logs (
  id             INTEGER PRIMARY KEY,
  placement_id   INTEGER NOT NULL REFERENCES placements(id) ON DELETE CASCADE,
  mentor_id      INTEGER NOT NULL REFERENCES mentors(id) ON DELETE RESTRICT,
  stage          TEXT    NOT NULL CHECK (stage IN ('Beginning','Midpoint','End')),
  method         TEXT    NOT NULL CHECK (method IN ('Phone','Email','In person','WhatsApp')),
  contacted      TEXT    NOT NULL CHECK (contacted IN ('Industry supervisor','Student','Both')),
  contact_date   TEXT    NOT NULL,
  notes          TEXT    NOT NULL,
  created_at     TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_contact_place ON contact_logs(placement_id);

CREATE TABLE visits (
  id                INTEGER PRIMARY KEY,
  placement_id      INTEGER NOT NULL REFERENCES placements(id) ON DELETE CASCADE,
  mentor_id         INTEGER NOT NULL REFERENCES mentors(id) ON DELETE RESTRICT,
  week_no           INTEGER NOT NULL CHECK (week_no BETWEEN 1 AND 16),
  scheduled_date    TEXT    NOT NULL,
  status            TEXT    NOT NULL DEFAULT 'Scheduled' CHECK (status IN ('Scheduled','Completed','Cancelled')),
  visit_notes       TEXT,
  score             INTEGER CHECK (score IS NULL OR score BETWEEN 1 AND 10),
  conference_notes  TEXT,
  completed_at      TEXT,
  CHECK (status <> 'Completed' OR visit_notes IS NOT NULL)
);
CREATE INDEX idx_visits_place ON visits(placement_id);
CREATE INDEX idx_visits_mentor ON visits(mentor_id, status);

-- Mid-term progress meeting (s3.3 m) and final evaluation meeting (s3.3 p).
CREATE TABLE progress_meetings (
  id            INTEGER PRIMARY KEY,
  placement_id  INTEGER NOT NULL REFERENCES placements(id) ON DELETE CASCADE,
  meeting_type  TEXT    NOT NULL CHECK (meeting_type IN ('Midpoint','Final')),
  meeting_date  TEXT    NOT NULL,
  attendees     TEXT    NOT NULL,
  notes         TEXT    NOT NULL,
  recorded_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (placement_id, meeting_type)
);

-- ---------- Evaluations: Form D1, Form D2 and the student self-evaluation ----------

CREATE TABLE evaluation_criteria (
  id          INTEGER PRIMARY KEY,
  form_group  TEXT    NOT NULL CHECK (form_group IN ('D','SELF')),
  code        TEXT    NOT NULL,
  label       TEXT    NOT NULL,
  sort_order  INTEGER NOT NULL,
  UNIQUE (form_group, code)
);

CREATE TABLE evaluations (
  id                 INTEGER PRIMARY KEY,
  placement_id       INTEGER NOT NULL REFERENCES placements(id) ON DELETE CASCADE,
  form_type          TEXT    NOT NULL CHECK (form_type IN ('D1','D2','SELF')),
  evaluator_user_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  is_adverse         INTEGER NOT NULL DEFAULT 0 CHECK (is_adverse IN (0,1)),
  overall_comment    TEXT    NOT NULL,
  stamped_upload_id  INTEGER REFERENCES uploads(id) ON DELETE SET NULL,
  submitted_at       TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (placement_id, form_type)
);

-- Junction table: evaluations M:N criteria, carrying the score.
CREATE TABLE evaluation_scores (
  evaluation_id  INTEGER NOT NULL REFERENCES evaluations(id) ON DELETE CASCADE,
  criterion_id   INTEGER NOT NULL REFERENCES evaluation_criteria(id) ON DELETE RESTRICT,
  score          INTEGER NOT NULL CHECK (score BETWEEN 1 AND 5),
  PRIMARY KEY (evaluation_id, criterion_id)
);

-- ---------- Forms A2, A3, B, C (E is generated from assessments) ----------

CREATE TABLE forms (
  id                     INTEGER PRIMARY KEY,
  student_id             INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  placement_id           INTEGER REFERENCES placements(id) ON DELETE CASCADE,
  form_code              TEXT    NOT NULL CHECK (form_code IN ('A2','A3','B','C')),
  acknowledged_at        TEXT,
  certifier_name         TEXT,
  certifier_designation  TEXT,
  certified_on           TEXT,
  signed_upload_id       INTEGER REFERENCES uploads(id) ON DELETE SET NULL,
  updated_at             TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (student_id, form_code)
);

-- ---------- Assessment (Form E) ----------

-- The weighting table from Form E. Admin may edit weight_pct; each module must total 100.
CREATE TABLE assessment_components (
  id          INTEGER PRIMARY KEY,
  module_no   INTEGER NOT NULL CHECK (module_no IN (1,2)),
  code        TEXT    NOT NULL UNIQUE,
  label       TEXT    NOT NULL,
  weight_pct  REAL    NOT NULL CHECK (weight_pct BETWEEN 0 AND 100),
  source      TEXT    NOT NULL CHECK (source IN ('D2','SELF','MANUAL')),
  sort_order  INTEGER NOT NULL
);

CREATE TABLE assessments (
  id                     INTEGER PRIMARY KEY,
  placement_id           INTEGER NOT NULL UNIQUE REFERENCES placements(id) ON DELETE RESTRICT,
  module1_pct            REAL CHECK (module1_pct IS NULL OR module1_pct BETWEEN 0 AND 100),
  module2_pct            REAL CHECK (module2_pct IS NULL OR module2_pct BETWEEN 0 AND 100),
  weeks_completed        INTEGER,
  outcome                TEXT    NOT NULL DEFAULT 'Pending' CHECK (outcome IN ('Pending','Pass','Fail')),
  fail_reasons           TEXT,
  supervisor_input       TEXT,
  stage                  TEXT    NOT NULL DEFAULT 'Marking' CHECK (stage IN ('Marking','Recommended','Determined')),
  updated_at             TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Junction table: assessments M:N components, carrying the mark (0-100).
CREATE TABLE assessment_marks (
  assessment_id  INTEGER NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  component_id   INTEGER NOT NULL REFERENCES assessment_components(id) ON DELETE RESTRICT,
  mark_pct       REAL    NOT NULL CHECK (mark_pct BETWEEN 0 AND 100),
  marked_by      INTEGER REFERENCES users(id) ON DELETE SET NULL,
  marked_at      TEXT    NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (assessment_id, component_id)
);

-- Grade approval trail: coordinator recommends (s3.1 e), mentor determines (s3.2 ii e).
CREATE TABLE grade_approvals (
  id             INTEGER PRIMARY KEY,
  assessment_id  INTEGER NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  step           TEXT    NOT NULL CHECK (step IN ('Recommended','Determined','Returned')),
  actor_user_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  outcome        TEXT    NOT NULL CHECK (outcome IN ('Pass','Fail')),
  comment        TEXT,
  created_at     TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_grade_appr ON grade_approvals(assessment_id);

-- ---------- Internship report (Appendix I) and presentation ----------

CREATE TABLE reports (
  id                     INTEGER PRIMARY KEY,
  placement_id           INTEGER NOT NULL UNIQUE REFERENCES placements(id) ON DELETE CASCADE,
  org_type               TEXT,
  department             TEXT,
  supervisor_name        TEXT,
  supervisor_position    TEXT,
  upload_id              INTEGER REFERENCES uploads(id) ON DELETE SET NULL,
  chk_font               INTEGER NOT NULL DEFAULT 0 CHECK (chk_font IN (0,1)),
  chk_spacing            INTEGER NOT NULL DEFAULT 0 CHECK (chk_spacing IN (0,1)),
  chk_margins            INTEGER NOT NULL DEFAULT 0 CHECK (chk_margins IN (0,1)),
  chk_page_numbers       INTEGER NOT NULL DEFAULT 0 CHECK (chk_page_numbers IN (0,1)),
  chk_cover_page         INTEGER NOT NULL DEFAULT 0 CHECK (chk_cover_page IN (0,1)),
  status                 TEXT    NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft','Submitted','Reviewed')),
  submitted_at           TEXT,
  mentor_feedback        TEXT,
  reviewed_by            INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at            TEXT
);

CREATE TABLE report_sections (
  id            INTEGER PRIMARY KEY,
  report_id     INTEGER NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  section_code  TEXT    NOT NULL CHECK (section_code IN ('INTRO','ORGANIZATION','POSITION','DIFFICULTIES','ENVIRONMENT','EVALUATION','CONCLUSION')),
  content       TEXT    NOT NULL DEFAULT '',
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (report_id, section_code)
);

CREATE TABLE presentations (
  id            INTEGER PRIMARY KEY,
  placement_id  INTEGER NOT NULL UNIQUE REFERENCES placements(id) ON DELETE CASCADE,
  scheduled_at  TEXT    NOT NULL,
  venue         TEXT    NOT NULL,
  panel         TEXT,
  attended      INTEGER CHECK (attended IS NULL OR attended IN (0,1)),
  recorded_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  recorded_at   TEXT
);

-- ---------- Cross-cutting ----------

CREATE TABLE notifications (
  id          INTEGER PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type        TEXT    NOT NULL,
  message     TEXT    NOT NULL,
  link        TEXT,
  is_read     INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0,1)),
  dedupe_key  TEXT,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_notif_user ON notifications(user_id, is_read);
CREATE UNIQUE INDEX uq_notif_dedupe ON notifications(user_id, dedupe_key) WHERE dedupe_key IS NOT NULL;

-- Append-only record of sensitive actions.
CREATE TABLE audit_logs (
  id             INTEGER PRIMARY KEY,
  actor_user_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action         TEXT    NOT NULL,
  entity         TEXT    NOT NULL,
  entity_id      INTEGER,
  details        TEXT,
  ip_address     TEXT,
  created_at     TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_audit_entity ON audit_logs(entity, entity_id);
CREATE INDEX idx_audit_time ON audit_logs(created_at);

CREATE TRIGGER trg_audit_no_update BEFORE UPDATE ON audit_logs
BEGIN SELECT RAISE(ABORT, 'audit_logs is append-only'); END;
CREATE TRIGGER trg_audit_no_delete BEFORE DELETE ON audit_logs
BEGIN SELECT RAISE(ABORT, 'audit_logs is append-only'); END;

CREATE TABLE settings (
  key          TEXT PRIMARY KEY,
  value        TEXT NOT NULL,
  description  TEXT NOT NULL,
  updated_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
