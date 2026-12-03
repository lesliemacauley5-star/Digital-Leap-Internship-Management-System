# Test Report — Digital-Leap-Internship-Management-System

**Official Title:** Database and Technical Architecture Design for the Digital LEAP Internship Management System  
**Module:** COMP 217 System Analysis and Design, Final Project — Limkokwing University of Creative Technology, Sierra Leone  
**Generated:** 2026-11-29T02:23:57.730Z  
**Author:** Leslie M. Macauley

## Executive Summary

| Metric | Value |
|---|---|
| Total Test Cases Executed | **31** |
| Passed | **31** |
| Failed | **0** |
| Pass Rate | **100.0%** |

## Detailed Test Results (Real Automated Output)

| ID | Suite | Description | Expected | Actual | Result |
|---|---|---|---|---|---|
| IT-01 | `tests/integration/app.test.js` | signs in all 5 roles and loads their respective dashboards | All assertions succeed | Passed (653.2114000000001 ms) | **PASS** |
| IT-02 | `tests/integration/app.test.js` | enforces RBAC (non-Admin blocked from /audit; Student blocked from coordinator/mentor/supervisor routes) | All assertions succeed | Passed (387.39800000000105 ms) | **PASS** |
| IT-03 | `tests/integration/app.test.js` | enforces ownership check (student cannot view another student's log book PDF) | All assertions succeed | Passed (331.6419999999998 ms) | **PASS** |
| IT-04 | `tests/integration/app.test.js` | draft -> submit -> supervisor sign-off -> locked against edits -> typed PDF export | All assertions succeed | Passed (377.2464 ms) | **PASS** |
| IT-05 | `tests/integration/app.test.js` | blocks ineligible student from applying for placement | All assertions succeed | Passed (108.74670000000151 ms) | **PASS** |
| IT-06 | `tests/integration/app.test.js` | coordinator approves pending placement and assigns mentor | All assertions succeed | Passed (104.63030000000072 ms) | **PASS** |
| IT-07 | `tests/integration/app.test.js` | supervisor submits Form D2, mentor grades Form E, and Form E PDF exports cleanly | All assertions succeed | Passed (212.20720000000074 ms) | **PASS** |
| IT-08 | `tests/integration/app.test.js` | accepts valid PDF report upload and rejects disallowed .exe file | All assertions succeed | Passed (142.8122000000003 ms) | **PASS** |
| ST-01 | `tests/security/security.test.js` | blocks SQL injection attempt on login form | All assertions succeed | Passed (203.0487999999998 ms) | **PASS** |
| ST-02 | `tests/security/security.test.js` | escapes XSS payloads in Daily Log Book output (never rendered as raw script) | All assertions succeed | Passed (116.93280000000004 ms) | **PASS** |
| ST-03 | `tests/security/security.test.js` | rejects POST requests missing a valid CSRF token with HTTP 403 | All assertions succeed | Passed (39.06790000000001 ms) | **PASS** |
| ST-04 | `tests/security/security.test.js` | locks account after 5 consecutive failed sign-in attempts (HTTP 423) | All assertions succeed | Passed (105.35129999999981 ms) | **PASS** |
| ST-05 | `tests/security/security.test.js` | blocks unauthenticated access to all protected routes and sets Helmet & httpOnly cookies | All assertions succeed | Passed (71.66850000000022 ms) | **PASS** |
| UT-01 | `tests/unit/core.test.js` | approves student with >= 78 credits, GPA >= 2.00, not on probation | All assertions succeed | Passed (5.262399999999957 ms) | **PASS** |
| UT-02 | `tests/unit/core.test.js` | rejects student with fewer than 78 credits | All assertions succeed | Passed (0.6802999999999884 ms) | **PASS** |
| UT-03 | `tests/unit/core.test.js` | rejects student with GPA below 2.00 | All assertions succeed | Passed (0.6116999999999848 ms) | **PASS** |
| UT-04 | `tests/unit/core.test.js` | rejects student on academic probation even with high credits and GPA | All assertions succeed | Passed (0.4159000000000219 ms) | **PASS** |
| UT-05 | `tests/unit/core.test.js` | validates strong password complexity rules | All assertions succeed | Passed (0.5371000000000095 ms) | **PASS** |
| UT-06 | `tests/unit/core.test.js` | computes Module 1 weighted total (40% Form D + 10% Self + 50% Log Book) | All assertions succeed | Passed (0.4866000000000099 ms) | **PASS** |
| UT-07 | `tests/unit/core.test.js` | computes Module 2 weighted total (5+15+20+10+10+20+5+15 = 100%) | All assertions succeed | Passed (0.488900000000001 ms) | **PASS** |
| UT-08 | `tests/unit/core.test.js` | passes only when both modules are >= 50% and not adverse | All assertions succeed | Passed (0.4859000000000151 ms) | **PASS** |
| UT-09 | `tests/unit/core.test.js` | fails automatically on adverse Host Supervisor evaluation | All assertions succeed | Passed (0.39409999999998035 ms) | **PASS** |
| UT-10 | `tests/unit/core.test.js` | computes exact week number 1..12 from placement start_date | All assertions succeed | Passed (1.7454999999999927 ms) | **PASS** |
| UT-11 | `tests/unit/core.test.js` | returns null for dates before Week 1 or after Week 12 | All assertions succeed | Passed (0.7198999999999955 ms) | **PASS** |
| E2E-01 | `tests/e2e/run-e2e.js` | Login page displays both logos, official title, and footer | Logos visible, official title and Leslie M. Macauley footer rendered | Login rendered with both logos and saved 01-login.png | **PASS** |
| E2E-02 | `tests/e2e/run-e2e.js` | Student signs in, views eligibility & 12-week ribbon, switches dark mode, opens Daily Log Book & Forms | Student dashboard, dark mode, logs, and forms render cleanly | Student dashboard, dark mode, log book, and forms verified (4 screenshots saved) | **PASS** |
| E2E-03 | `tests/e2e/run-e2e.js` | LEAP Coordinator reviews pending placement applications | Coordinator dashboard and placements table render | Coordinator dashboard and placement approval screen verified | **PASS** |
| E2E-04 | `tests/e2e/run-e2e.js` | Academic Mentor views assigned interns, supervision visits, and Form E grading | Mentor dashboard, supervision, and Form E screens render | Mentor dashboard, Week 3/7-11 supervision, and Form E grading verified | **PASS** |
| E2E-05 | `tests/e2e/run-e2e.js` | Host Supervisor views supervised interns and Form D1/D2 evaluations | Supervisor dashboard and evaluation screen render | Host Supervisor dashboard and Form D1/D2 evaluation page verified | **PASS** |
| E2E-06 | `tests/e2e/run-e2e.js` | Admin views Management Analytics (local Chart.js) and Admin-only Audit Log | Charts canvas and append-only audit log render cleanly | Management charts and Admin-only audit log verified | **PASS** |
| E2E-07 | `tests/e2e/run-e2e.js` | Mobile (390px) layout renders cleanly across Login, Student, Daily Log, Wizard, Mentor, Supervisor & Management | Mobile bottom nav, FAB, cards and forms fit 390px width without overflow | 7 phone-size (390px) screenshots saved in docs/screenshots/mobile/ | **PASS** |

## Captured Playwright Screenshots (`docs/screenshots/`)

- `docs/screenshots/01-login.png`
- `docs/screenshots/02-student-dashboard.png`
- `docs/screenshots/03-student-dark-mode.png`
- `docs/screenshots/04-daily-logbook.png`
- `docs/screenshots/05-forms-a2-e.png`
- `docs/screenshots/06-coordinator-dashboard.png`
- `docs/screenshots/07-coordinator-placements.png`
- `docs/screenshots/08-mentor-dashboard.png`
- `docs/screenshots/09-mentor-supervision.png`
- `docs/screenshots/10-mentor-form-e.png`
- `docs/screenshots/11-supervisor-dashboard.png`
- `docs/screenshots/12-supervisor-evaluations.png`
- `docs/screenshots/13-management-analytics.png`
- `docs/screenshots/14-admin-audit-log.png`
