# Database Relationships & Cardinality — Digital-Leap-Internship-Management-System

**Official Title:** Database and Technical Architecture Design for the Digital LEAP Internship Management System  
**Module:** COMP 217 System Analysis and Design, Final Project — Limkokwing University of Creative Technology, Sierra Leone

| # | Parent Entity | Child Entity | Type | Cardinality | Foreign Key | ON DELETE | Participation (Parent : Child) | Business Rule (LEAP Guidebook) |
|---|---|---|---|---|---|---|---|---|
| 1 | `faculties` | `programmes` | 1:M | 1 : 0..* | `programmes.faculty_id` | `RESTRICT` | Optional : Mandatory | Each academic faculty offers one or more degree or diploma programmes. |
| 2 | `faculties` | `users` | 1:M | 0..1 : 0..* | `users.faculty_id` | `SET NULL` | Optional : Optional | University staff and students may belong to a faculty; host supervisors belong to an external organisation instead. |
| 3 | `organizations` | `users` | 1:M | 0..1 : 0..* | `users.organization_id` | `SET NULL` | Optional : Optional | A host organisation can have one or more Host Organisation Supervisor accounts. |
| 4 | `users` | `students` | 1:1 | 1 : 0..1 | `students.user_id` (UNIQUE) | `CASCADE` | Optional : Mandatory | Every student account has exactly one academic profile storing Student ID, credits, GPA, and probation flag. |
| 5 | `programmes` | `students` | 1:M | 1 : 0..* | `students.programme_id` | `RESTRICT` | Optional : Mandatory | Every registered student is enrolled in exactly one academic programme. |
| 6 | `students` | `placements` | 1:M | 1 : 0..* | `placements.student_id` | `RESTRICT` | Optional : Mandatory | An eligible student may apply for a placement (and repeat in a later semester if they fail). |
| 7 | `organizations` | `placements` | 1:M | 1 : 0..* | `placements.organization_id` | `RESTRICT` | Optional : Mandatory | An approved host organisation (or the on-campus LEAP Hub) hosts zero or more interns. |
| 8 | `users` (Mentor) | `placements` | 1:M | 0..1 : 0..* | `placements.mentor_id` | `SET NULL` | Optional : Optional | One Academic Supervisor (Mentor) oversees multiple placements; a placement has one assigned mentor. |
| 9 | `users` (Supervisor) | `placements` | 1:M | 0..1 : 0..* | `placements.supervisor_id` | `SET NULL` | Optional : Optional | A Host Organisation Supervisor oversees one or more interns placed at their organisation. |
| 10 | `placements` | `forms` | 1:M | 1 : 0..4 | `forms.placement_id` | `CASCADE` | Optional : Mandatory | Each placement tracks up to four administrative forms (`A2`, `A3`, `B`, `C`), unique per `(placement_id, form_code)`. |
| 11 | `placements` | `daily_logs` | 1:M | 1 : 0..* | `daily_logs.placement_id` | `CASCADE` | Optional : Mandatory | Each placement records one daily log entry per working day across Weeks 1–12, unique per `(placement_id, log_date)`. |
| 12 | `placements` | `weekly_summaries` | 1:M | 1 : 0..12 | `weekly_summaries.placement_id` | `CASCADE` | Optional : Mandatory | Daily entries for a placement are automatically aggregated into up to 12 weekly summary rows. |
| 13 | `placements` | `supervision_records` | 1:M | 1 : 0..* | `supervision_records.placement_id` | `CASCADE` | Optional : Mandatory | Mentors record Week 3 contact logs and Weeks 7–11 site visits against each placement. |
| 14 | `placements` | `evaluations` | 1:M | 1 : 0..3 | `evaluations.placement_id` | `CASCADE` | Optional : Mandatory | Each placement receives Form `D1` (Week 6), Form `D2` (Week 12), and Student `SELF` evaluation, unique per `(placement_id, form_type)`. |
| 15 | `placements` | `assessments` | 1:1 | 1 : 0..1 | `assessments.placement_id` (UNIQUE) | `RESTRICT` | Optional : Mandatory | Each placement has at most one Form E final assessment holding Module 1 and Module 2 weighted marks and Pass/Fail outcome. |
| 16 | `placements` | `reports` | 1:1 | 1 : 0..1 | `reports.placement_id` (UNIQUE) | `CASCADE` | Optional : Mandatory | Each placement has one uploaded final internship report file with deadline compliance status. |
| 17 | `users` | `audit_logs` | 1:M | 0..1 : 0..* | `audit_logs.actor_user_id` | `SET NULL` | Optional : Optional | Sensitive actions by any user (or anonymous failed login) append an immutable audit event. |
