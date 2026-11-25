# COMP 217 Final Project Report — Structured Outline (3,000–4,000 Words)

**Official Title:** Database and Technical Architecture Design for the Digital LEAP Internship Management System  
**Project Folder / Name:** `Digital-Leap-Internship-Management-System`  
**Module:** COMP 217 System Analysis and Design, Final Project  
**Institution:** Limkokwing University of Creative Technology, Sierra Leone (Faculty of Information and Communication Technology)  
**Examiner:** Ing. Sheku Dinneh Kamara  
**Author:** Leslie M. Macauley  
**Submission Formatting:** 3,000–4,000 words, **12-point Tahoma**, **double-spaced**, **1-inch margins**, printed + soft copy with screenshots + flash drive.

> *Note: This file is an outline (headings, target word budgets, and bullet notes only) to guide writing the final Word report.*

---

## Cover Page (uncounted)
- Limkokwing University logo (top) and LEAP logo (beneath)
- Official project title, course code (`COMP 217`), student name & ID (`Leslie M. Macauley`), examiner (`Ing. Sheku Dinneh Kamara`), semester & date

## 1. Introduction & Problem Context (~350 words)
- Background of Limkokwing Entrepreneurship Acceleration Platform (LEAP) in Sierra Leone (External industry placement vs. In-house Acceleration Programme)
- Problems with the current manual process: spreadsheets, paper forms (A2–E), scattered emails, delayed supervisor feedback, and risk of lost log books
- Project aim & objectives: centralise registration, eligibility verification, placements, daily log book, supervision, Form E assessment, report submission, and management analytics
- Summary of stakeholders (Students, LEAP Coordinator, Academic Mentors, Host Organisation Supervisors, Admin/Management)

## 2. System Requirements & Business Rules (~400 words)
- Functional requirements derived from the LEAP Internship Guidebook:
  - Automatic eligibility rules (≥ 78 credits, GPA ≥ 2.00, not on probation)
  - Placement workflow (External/In-house, Form A3 Committee/Own choice, coordinator approval)
  - Official Forms A2, A3, B, C, D1 (Week 6), D2 (Week 12), and E with PDF letterhead export
  - Daily Log Book rules (1 entry per working day, auto Weeks 1–12, draft/submit, supervisor sign-off + permanent lock, auto weekly summaries, missing-entry warning)
  - Mentor supervision (Week 3 contact, Weeks 7–11 site visits)
  - Form E grading weights (Module 1: 40/10/50; Module 2: 5/15/20/10/10/20/5/15; 50% pass mark + adverse fail rule)
- Non-functional requirements: offline-first operation, security, auditability, responsive black-and-white editorial UI

## 3. Database Design — Parts A, B, C & D (~950 words + tables/diagrams)
- **Part A — Conceptual ERD** (insert diagram from `docs/ER_DIAGRAMS.md`): explain core entities and business scope
- **Part B — Logical ER Diagram (3NF)** (insert diagram from `docs/ER_DIAGRAMS.md`): explain primary keys, foreign keys, and 1NF → 2NF → 3NF normalisation decisions (e.g., separating `faculties`, `programmes`, `organizations`, `students`, and `weekly_summaries` to remove transitive dependencies)
- **Part C — Relationships & Cardinality** (summarise key 1:1 and 1:M relationships from `docs/RELATIONSHIPS.md`, including `ON DELETE RESTRICT/CASCADE/SET NULL` rationale)
- **Part D — Data Dictionary** (summarise core tables and move full 15-table dictionary from `docs/DATA_DICTIONARY.md` to Appendix if needed to stay within 3,000–4,000 words)
- Explain database-level integrity triggers (`trg_daily_logs_lock_update/delete` and `trg_audit_logs_no_update/delete`)

## 4. Technical & System Architecture — Part E (~500 words)
- Layered MVC architecture (insert diagram from `docs/ARCHITECTURE.md`)
- Request lifecycle walkthrough (summarise `docs/HOW_IT_WORKS.md`)
- Placement state transitions (insert state diagram from `docs/ARCHITECTURE.md`)
- Justification of stack choices: Node.js + Express, SQLite (`better-sqlite3`) single-file portability, EJS server rendering, local offline `@fontsource` fonts and `Chart.js`, PDFKit document generation

## 5. Security Design — Part F (~500 words)
- Defence-in-depth overview: `bcryptjs`, strong password policy, `express-rate-limit` + 5-attempt account lockout (`423`), `httpOnly`/`sameSite` SQLite sessions, `csrf-csrf`, `helmet` CSP (`default-src 'self'`), `express-validator`, parameterised SQL, RBAC + ownership guards, `multer` upload whitelisting, append-only audit log
- Insert **STRIDE Threat-to-Control Table** from `docs/SECURITY_DESIGN.md`

## 6. Testing & Verification (~350 words)
- Testing methodology: Vitest unit tests (11), Supertest integration tests (8), automated security tests (5), Playwright end-to-end browser tests (6) across all 5 roles
- Summarise real pass/fail metrics (**30/30 PASS — 100%**) from `docs/TEST_REPORT.md`
- Highlight key defects caught and fixed during testing (e.g., Express 5 `req.body` undefined on GET, HTTP 400/403 status preservation on rejected uploads and ineligible applications)

## 7. Digital Public Goods (DPG) Principles (~250 words)
- Mapping to SDG 4 (Quality Education) and SDG 8 (Decent Work and Economic Growth)
- Open-source MIT licence, open standards (SQLite, CSV, PDF), offline reusability, privacy-by-design, and do-no-harm architecture (from `docs/DPG_ALIGNMENT.md`)

## 8. System Screenshots & Walkthrough (~150 words + figures)
- Embed key captured screenshots from `docs/screenshots/`:
  - `01-login.png` (Logos & title), `02-student-dashboard.png` (Eligibility & 12-week ribbon), `03-student-dark-mode.png` (Dark mode contrast), `04-daily-logbook.png`, `05-forms-a2-e.png`, `07-coordinator-placements.png`, `10-mentor-form-e.png`, `12-supervisor-evaluations.png`, `13-management-analytics.png`, `14-admin-audit-log.png`

## 9. Conclusion & Future Enhancements (~200 words)
- Summary of how the system meets every COMP 217 objective and replaces manual LEAP records
- Limitations and future work (e.g., optional SMS/email notifications when internet is available, Registrar SIS integration, multi-campus deployment)

## 10. References (~100 words)
- Limkokwing University of Creative Technology (2026) *LEAP Internship Guidebook — Semester 8*. Sierra Leone.
- Kamara, S. D. (2026) *COMP 217 System Analysis and Design Project Brief*. Limkokwing University, Sierra Leone.
- OWASP Foundation (2025) *OWASP Top Ten & Cheat Sheet Series*.
- Digital Public Goods Alliance (2025) *Digital Public Goods Standard*.
- SQLite Documentation, Express.js Documentation, and Node.js Documentation.

---
*Target total body word count: **~3,650 words** (comfortably inside the 3,000–4,000 word requirement).*
