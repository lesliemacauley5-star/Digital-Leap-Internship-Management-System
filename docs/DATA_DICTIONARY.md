# Data Dictionary — Digital-Leap-Internship-Management-System

**Database File:** `db/digital-leap-internship-management-system.db` (SQLite 3, WAL mode, `PRAGMA foreign_keys = ON`, 3NF)  
**Source Schema:** `db/schema.sql`

---

## 1. `faculties`
| Column | Type | Key | Null | Default | Constraint | Description |
|---|---|---|---|---|---|---|
| `id` | INTEGER | PK | NO | AUTO | Primary key | Unique faculty identifier |
| `code` | TEXT | UK | NO | — | UNIQUE | Short faculty code (e.g. `FICT`, `FBM`) |
| `name` | TEXT | UK | NO | — | UNIQUE | Full university faculty name |

## 2. `programmes`
| Column | Type | Key | Null | Default | Constraint | Description |
|---|---|---|---|---|---|---|
| `id` | INTEGER | PK | NO | AUTO | Primary key | Unique programme identifier |
| `faculty_id` | INTEGER | FK | NO | — | `REFERENCES faculties(id) ON DELETE RESTRICT` | Owning faculty |
| `code` | TEXT | UK | NO | — | UNIQUE | Programme code (e.g. `BSC-SE`) |
| `name` | TEXT | — | NO | — | NOT NULL | Programme title |
| `award` | TEXT | — | NO | — | `CHECK IN ('Diploma','Associate Degree','BA (Hons)','BSc (Hons)')` | Qualification level |

## 3. `organizations`
| Column | Type | Key | Null | Default | Constraint | Description |
|---|---|---|---|---|---|---|
| `id` | INTEGER | PK | NO | AUTO | Primary key | Host organisation identifier |
| `name` | TEXT | UK | NO | — | UNIQUE | Organisation legal/display name |
| `sector` | TEXT | — | NO | — | NOT NULL | Industry sector (e.g. Telecommunications) |
| `org_type` | TEXT | — | NO | — | `CHECK IN ('Private company','Public company','Government agency','NGO','University','Media house','Bank')` | Legal/organisational category |
| `address` | TEXT | — | NO | — | NOT NULL | Street address |
| `town` | TEXT | — | NO | `'Freetown'` | NOT NULL | City or town in Sierra Leone |
| `phone` | TEXT | — | NO | — | NOT NULL | Contact phone number |
| `fax` | TEXT | — | YES | NULL | — | Optional fax number (for Forms B/C) |
| `email` | TEXT | — | YES | NULL | — | Contact email |
| `contact_person` | TEXT | — | NO | — | NOT NULL | Primary liaison at the host agency |
| `status` | TEXT | — | NO | `'Approved'` | `CHECK IN ('Pending','Approved','Rejected')` | LEAP Office approval state |
| `created_at` | TEXT | — | NO | `datetime('now')` | NOT NULL | Creation timestamp (UTC) |

## 4. `users`
| Column | Type | Key | Null | Default | Constraint | Description |
|---|---|---|---|---|---|---|
| `id` | INTEGER | PK | NO | AUTO | Primary key | Unique user identifier |
| `email` | TEXT | UK | NO | — | `UNIQUE COLLATE NOCASE` | Institutional login email |
| `password_hash` | TEXT | — | NO | — | NOT NULL | `bcryptjs` salted password hash |
| `full_name` | TEXT | — | NO | — | NOT NULL | User's full display name |
| `role` | TEXT | — | NO | — | `CHECK IN ('student','coordinator','mentor','supervisor','admin')` | RBAC role |
| `phone` | TEXT | — | YES | NULL | — | Telephone number |
| `faculty_id` | INTEGER | FK | YES | NULL | `REFERENCES faculties(id) ON DELETE SET NULL` | Faculty link for students/academic staff |
| `organization_id` | INTEGER | FK | YES | NULL | `REFERENCES organizations(id) ON DELETE SET NULL` | Host organisation link for supervisors |
| `is_active` | INTEGER | — | NO | `1` | `CHECK IN (0,1)` | Account active flag |
| `failed_login_count` | INTEGER | — | NO | `0` | `CHECK >= 0` | Consecutive failed password counter |
| `locked_until` | TEXT | — | YES | NULL | — | UTC expiry timestamp for temporary lockout |
| `last_login_at` | TEXT | — | YES | NULL | — | Last successful login timestamp |
| `created_at` | TEXT | — | NO | `datetime('now')` | NOT NULL | Account creation timestamp |

## 5. `students`
| Column | Type | Key | Null | Default | Constraint | Description |
|---|---|---|---|---|---|---|
| `id` | INTEGER | PK | NO | AUTO | Primary key | Student record ID |
| `user_id` | INTEGER | FK, UK | NO | — | `UNIQUE REFERENCES users(id) ON DELETE CASCADE` | 1:1 link to authentication account |
| `student_no` | TEXT | UK | NO | — | UNIQUE | University Student ID (`90500****`, e.g. `905001001`) |
| `programme_id` | INTEGER | FK | NO | — | `REFERENCES programmes(id) ON DELETE RESTRICT` | Enrolled programme |
| `credits_completed` | INTEGER | — | NO | `0` | `CHECK BETWEEN 0 AND 200` | Completed credits (eligibility ≥ 78) |
| `gpa` | REAL | — | NO | `0.0` | `CHECK BETWEEN 0.0 AND 4.0` | Cumulative GPA (eligibility ≥ 2.00) |
| `on_probation` | INTEGER | — | NO | `0` | `CHECK IN (0,1)` | Academic probation flag (0 = clear) |
| `funding_status` | TEXT | — | NO | `'Self-sponsored'` | `CHECK IN ('Self-sponsored','Scholarship','Loan','Government grant')` | Scholarship/loan status (Forms B/C) |
| `permanent_address` | TEXT | — | YES | NULL | — | Permanent residential address |
| `postal_address` | TEXT | — | YES | NULL | — | Postal mailing address |
| `created_at` | TEXT | — | NO | `datetime('now')` | NOT NULL | Profile creation timestamp |

## 6. `placements`
| Column | Type | Key | Null | Default | Constraint | Description |
|---|---|---|---|---|---|---|
| `id` | INTEGER | PK | NO | AUTO | Primary key | Placement ID |
| `student_id` | INTEGER | FK | NO | — | `REFERENCES students(id) ON DELETE RESTRICT` | Intern student |
| `organization_id` | INTEGER | FK | NO | — | `REFERENCES organizations(id) ON DELETE RESTRICT` | Host organisation |
| `track` | TEXT | — | NO | — | `CHECK IN ('External','In-house')` | LEAP programme track |
| `placement_choice` | TEXT | — | NO | `'Committee'` | `CHECK IN ('Committee','Own')` | Form A3 placement mode |
| `position_title` | TEXT | — | NO | — | NOT NULL | Intern job title |
| `department` | TEXT | — | NO | — | NOT NULL | Assigned department |
| `mentor_id` | INTEGER | FK | YES | NULL | `REFERENCES users(id) ON DELETE SET NULL` | Assigned Academic Mentor |
| `supervisor_id` | INTEGER | FK | YES | NULL | `REFERENCES users(id) ON DELETE SET NULL` | Assigned Host Supervisor account |
| `supervisor_name` | TEXT | — | YES | NULL | — | Host supervisor full name (for PDFs) |
| `supervisor_position` | TEXT | — | YES | NULL | — | Host supervisor job title |
| `start_date` | TEXT | — | NO | — | ISO date `YYYY-MM-DD` | Week 1 Monday start date |
| `end_date` | TEXT | — | NO | — | `CHECK (end_date > start_date)` | Week 16 end date |
| `motivation` | TEXT | — | YES | NULL | — | Student application motivation |
| `status` | TEXT | — | NO | `'Pending'` | `CHECK IN ('Pending','Approved','Active','Completed','Rejected')` | Workflow state |
| `coordinator_comment` | TEXT | — | YES | NULL | — | Coordinator review note |
| `approved_by` | INTEGER | FK | YES | NULL | `REFERENCES users(id) ON DELETE SET NULL` | Approving coordinator/admin |
| `approved_at` | TEXT | — | YES | NULL | — | Decision timestamp |
| `created_at` | TEXT | — | NO | `datetime('now')` | NOT NULL | Application timestamp |

## 7. `forms`
| Column | Type | Key | Null | Default | Constraint | Description |
|---|---|---|---|---|---|---|
| `id` | INTEGER | PK | NO | AUTO | Primary key | Form record ID |
| `placement_id` | INTEGER | FK | NO | — | `REFERENCES placements(id) ON DELETE CASCADE` | Owning placement |
| `form_code` | TEXT | UK* | NO | — | `CHECK IN ('A2','A3','B','C')`, `UNIQUE(placement_id, form_code)` | Official form code |
| `data_json` | TEXT | — | NO | `'{}'` | NOT NULL | Structured JSON form payload |
| `status` | TEXT | — | NO | `'Draft'` | `CHECK IN ('Draft','Submitted','Certified')` | Form lifecycle status |
| `submitted_by` | INTEGER | FK | YES | NULL | `REFERENCES users(id) ON DELETE SET NULL` | Submitting user |
| `submitted_at` | TEXT | — | YES | NULL | — | Submission timestamp |
| `certified_by` | INTEGER | FK | YES | NULL | `REFERENCES users(id) ON DELETE SET NULL` | Host certifier (Form B) |
| `certified_at` | TEXT | — | YES | NULL | — | Certification timestamp |
| `updated_at` | TEXT | — | NO | `datetime('now')` | NOT NULL | Last update timestamp |

## 8. `daily_logs`
| Column | Type | Key | Null | Default | Constraint | Description |
|---|---|---|---|---|---|---|
| `id` | INTEGER | PK | NO | AUTO | Primary key | Daily log ID |
| `placement_id` | INTEGER | FK | NO | — | `REFERENCES placements(id) ON DELETE CASCADE` | Owning placement |
| `log_date` | TEXT | UK* | NO | — | `UNIQUE(placement_id, log_date)` | Working date (`YYYY-MM-DD`) |
| `week_no` | INTEGER | — | NO | — | `CHECK BETWEEN 1 AND 12` | Auto-calculated practical week |
| `hours_worked` | REAL | — | NO | `8.0` | `CHECK (> 0 AND <= 16)` | Hours worked on that day |
| `tasks_performed` | TEXT | — | NO | — | NOT NULL | Specific tasks performed |
| `lessons_learned` | TEXT | — | NO | `''` | NOT NULL | Lessons learned |
| `skills_gained` | TEXT | — | NO | `''` | NOT NULL | Technical/professional skills gained |
| `progress_notes` | TEXT | — | NO | `''` | NOT NULL | Development/progress notes |
| `challenges` | TEXT | — | NO | `''` | NOT NULL | Challenges experienced |
| `own_performance` | TEXT | — | NO | `''` | NOT NULL | Student self-review of performance |
| `strengths` | TEXT | — | NO | `''` | NOT NULL | Strengths applied |
| `weaknesses` | TEXT | — | NO | `''` | NOT NULL | Weaknesses identified |
| `improvements` | TEXT | — | NO | `''` | NOT NULL | Planned improvements |
| `meeting_notes` | TEXT | — | NO | `''` | NOT NULL | Mentor/supervisor meeting notes |
| `status` | TEXT | — | NO | `'Draft'` | `CHECK IN ('Draft','Submitted','Approved','Rejected')` | Locked by triggers when `'Approved'` |
| `supervisor_comment` | TEXT | — | YES | NULL | — | Host supervisor feedback |
| `signed_by` | INTEGER | FK | YES | NULL | `REFERENCES users(id) ON DELETE SET NULL` | Signing supervisor |
| `signed_at` | TEXT | — | YES | NULL | — | Sign-off timestamp |
| `created_at` / `updated_at` | TEXT | — | NO | `datetime('now')` | NOT NULL | Audit timestamps |

## 9. `weekly_summaries`
| Column | Type | Key | Null | Default | Constraint | Description |
|---|---|---|---|---|---|---|
| `id` | INTEGER | PK | NO | AUTO | Primary key | Weekly summary ID |
| `placement_id` | INTEGER | FK | NO | — | `REFERENCES placements(id) ON DELETE CASCADE` | Owning placement |
| `week_no` | INTEGER | UK* | NO | — | `CHECK BETWEEN 1 AND 12`, `UNIQUE(placement_id, week_no)` | Practical week number |
| `summary_text` | TEXT | — | NO | `''` | NOT NULL | Auto-compiled task summary |
| `total_hours` | REAL | — | NO | `0` | NOT NULL | Sum of hours logged in that week |
| `days_logged` | INTEGER | — | NO | `0` | NOT NULL | Count of working days logged |
| `updated_at` | TEXT | — | NO | `datetime('now')` | NOT NULL | Last compilation timestamp |

## 10. `supervision_records`
| Column | Type | Key | Null | Default | Constraint | Description |
|---|---|---|---|---|---|---|
| `id` | INTEGER | PK | NO | AUTO | Primary key | Supervision record ID |
| `placement_id` | INTEGER | FK | NO | — | `REFERENCES placements(id) ON DELETE CASCADE` | Supervised placement |
| `mentor_id` | INTEGER | FK | NO | — | `REFERENCES users(id) ON DELETE RESTRICT` | Academic Mentor |
| `record_type` | TEXT | — | NO | — | `CHECK IN ('Week3_Contact','Site_Visit')` | Week 3 contact or W7–11 site visit |
| `week_no` | INTEGER | — | NO | — | `CHECK BETWEEN 1 AND 16` | Programme week number |
| `record_date` | TEXT | — | NO | — | ISO date | Date of contact/visit |
| `method` | TEXT | — | NO | `'In person'` | `CHECK IN ('In person','Phone','Email','Video call')` | Interaction medium |
| `notes` | TEXT | — | NO | — | NOT NULL | Mentor observations |
| `score` | INTEGER | — | YES | NULL | `CHECK BETWEEN 1 AND 10` | Optional site visit rating |
| `created_at` | TEXT | — | NO | `datetime('now')` | NOT NULL | Creation timestamp |

## 11. `evaluations`
| Column | Type | Key | Null | Default | Constraint | Description |
|---|---|---|---|---|---|---|
| `id` | INTEGER | PK | NO | AUTO | Primary key | Evaluation ID |
| `placement_id` | INTEGER | FK | NO | — | `REFERENCES placements(id) ON DELETE CASCADE` | Evaluated placement |
| `form_type` | TEXT | UK* | NO | — | `CHECK IN ('D1','D2','SELF')`, `UNIQUE(placement_id, form_type)` | Form D1 (Wk 6), D2 (Wk 12), or Self |
| `evaluator_id` | INTEGER | FK | YES | NULL | `REFERENCES users(id) ON DELETE SET NULL` | Evaluating supervisor or student |
| `scores_json` | TEXT | — | NO | `'{}'` | NOT NULL | JSON map of criterion scores (1–5) |
| `total_pct` | REAL | — | NO | — | `CHECK BETWEEN 0 AND 100` | Percentage score |
| `is_adverse` | INTEGER | — | NO | `0` | `CHECK IN (0,1)` | Adverse evaluation flag (s4.9) |
| `comments` | TEXT | — | NO | `''` | NOT NULL | Evaluator remarks |
| `submitted_at` | TEXT | — | NO | `datetime('now')` | NOT NULL | Submission timestamp |

## 12. `assessments`
| Column | Type | Key | Null | Default | Constraint | Description |
|---|---|---|---|---|---|---|
| `id` | INTEGER | PK | NO | AUTO | Primary key | Form E assessment ID |
| `placement_id` | INTEGER | FK, UK | NO | — | `UNIQUE REFERENCES placements(id) ON DELETE RESTRICT` | 1:1 link to placement |
| `m1_form_d_pct`, `m1_self_eval_pct`, `m1_logbook_pct` | REAL | — | YES | NULL | `CHECK BETWEEN 0 AND 100` | Module 1 component marks (40%, 10%, 50%) |
| `m1_total_pct` | REAL | — | YES | NULL | `CHECK BETWEEN 0 AND 100` | Weighted Module 1 total |
| `m2_intro_pct` … `m2_layout_pct` (8 cols) | REAL | — | YES | NULL | `CHECK BETWEEN 0 AND 100` | Module 2 report rubric marks (5/15/20/10/10/20/5/15%) |
| `m2_total_pct` | REAL | — | YES | NULL | `CHECK BETWEEN 0 AND 100` | Weighted Module 2 total |
| `overall_outcome` | TEXT | — | NO | `'Pending'` | `CHECK IN ('Pending','Pass','Fail')` | Final outcome (50% pass mark each) |
| `fail_reason` | TEXT | — | YES | NULL | — | Plain-English reason(s) for Fail |
| `graded_by` | INTEGER | FK | YES | NULL | `REFERENCES users(id) ON DELETE SET NULL` | Grading mentor/coordinator |
| `graded_at` / `updated_at` | TEXT | — | YES/NO | — | — | Grading timestamps |

## 13. `reports`
| Column | Type | Key | Null | Default | Constraint | Description |
|---|---|---|---|---|---|---|
| `id` | INTEGER | PK | NO | AUTO | Primary key | Report upload ID |
| `placement_id` | INTEGER | FK, UK | NO | — | `UNIQUE REFERENCES placements(id) ON DELETE CASCADE` | 1:1 link to placement |
| `original_name` | TEXT | — | NO | — | NOT NULL | Student's original filename |
| `stored_name` | TEXT | UK | NO | — | UNIQUE | Randomised safe filename on disk |
| `mime_type` | TEXT | — | NO | — | `CHECK IN ('application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document')` | Verified MIME type |
| `size_bytes` | INTEGER | — | NO | — | `CHECK > 0` | File size (max 10 MB) |
| `deadline_date` | TEXT | — | NO | — | ISO date | Week 15 report deadline |
| `is_late` | INTEGER | — | NO | `0` | `CHECK IN (0,1)` | Automatic late-submission flag |
| `submitted_at` | TEXT | — | NO | `datetime('now')` | NOT NULL | Upload timestamp |
| `mentor_feedback` | TEXT | — | YES | NULL | — | Mentor review remarks |
| `reviewed_by` / `reviewed_at` | INTEGER / TEXT | FK / — | YES | NULL | `REFERENCES users(id) ON DELETE SET NULL` | Reviewing mentor |

## 14. `audit_logs` (Append-Only via SQLite Triggers)
| Column | Type | Key | Null | Default | Constraint | Description |
|---|---|---|---|---|---|---|
| `id` | INTEGER | PK | NO | AUTO | Primary key | Sequential audit event ID |
| `actor_user_id` | INTEGER | FK | YES | NULL | `REFERENCES users(id) ON DELETE SET NULL` | User who performed the action |
| `actor_role` | TEXT | — | YES | NULL | — | Role snapshot at time of action |
| `action` | TEXT | — | NO | — | NOT NULL | Event code (e.g. `LOGIN_SUCCESS`, `LOG_SIGNED_OFF`) |
| `entity` | TEXT | — | NO | — | NOT NULL | Affected table/module |
| `entity_id` | INTEGER | — | YES | NULL | — | Affected row ID |
| `details` | TEXT | — | YES | NULL | — | Human-readable event summary |
| `ip_address` | TEXT | — | YES | NULL | — | Client IP address |
| `created_at` | TEXT | — | NO | `datetime('now')` | NOT NULL | Immutable UTC timestamp |

## 15. `settings`
| Column | Type | Key | Null | Default | Constraint | Description |
|---|---|---|---|---|---|---|
| `key` | TEXT | PK | NO | — | Primary key | Configuration key (e.g. `semester_start_date`, `report_deadline`) |
| `value` | TEXT | — | NO | — | NOT NULL | Setting value |
| `description` | TEXT | — | NO | — | NOT NULL | Plain-English explanation |
| `updated_at` | TEXT | — | NO | `datetime('now')` | NOT NULL | Last update timestamp |
