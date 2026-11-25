# Digital-Leap-Internship-Management-System

**Official Title:** *Database and Technical Architecture Design for the Digital LEAP Internship Management System*  
**Display Name:** Digital LEAP Internship Management System  
**Module:** COMP 217 System Analysis and Design, Final Project  
**Institution:** Limkokwing University of Creative Technology, Sierra Leone  
**Author:** Designed and developed by Leslie M. Macauley

---

## Overview

The **Digital LEAP Internship Management System** is a self-contained, offline-ready web platform built with **Node.js, Express, EJS, and SQLite (`better-sqlite3`)** to manage the entire Limkokwing Entrepreneurship Acceleration Platform (LEAP) internship lifecycle — from student registration and automatic eligibility verification through placement approval, daily log book tracking, mentor supervision, official Forms A2–E PDF generation, Form E grading, final report uploads, management analytics, and security auditing.

All fonts (`@fontsource/fraunces`, `@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-mono`) and `Chart.js` are served locally from `node_modules` with zero external CDN dependencies.

---

## Quick Start (100% Offline After `npm install`)

```bash
npm install
npm run reset-db
npm start
```

Open **http://localhost:3000** in your browser.

### Available `package.json` Scripts
| Script | Purpose |
|---|---|
| `npm start` | Starts the web server (`server.js`) on `PORT` (default `3000`) |
| `npm run dev` | Starts the server with `nodemon` auto-reload |
| `npm run seed` | Seeds `db/digital-leap-internship-management-system.db` if empty |
| `npm run reset-db` | Rebuilds and re-seeds the SQLite database from scratch |
| `npm test` | Runs all Vitest unit, integration, and security tests |
| `npm run test:e2e` | Runs Playwright end-to-end tests across all 5 roles |
| `npm run screenshots` | Captures fresh browser screenshots into `docs/screenshots/` |

---

## Demo Accounts (Password for all accounts: `Leap@2026!`)

| Role | Email | Notes |
|---|---|---|
| **Student (Eligible, Active)** | `leslie.macauley@student.luct.sl` | 96 credits, GPA 3.68, placed at DSTI |
| **Student (Ineligible Demo)** | `hassan.tarawally@student.luct.sl` | 64 credits (< 78 minimum) — blocked from applying |
| **LEAP Coordinator** | `coordinator@limkokwing.edu.sl` | Reviews applications, assigns mentors & supervisors |
| **Academic Supervisor (Mentor)** | `mentor1@limkokwing.edu.sl` | Logs Week 3 contact, Weeks 7–11 visits & Form E grades |
| **Host Organisation Supervisor** | `supervisor@dsti.gov.example` | Signs off & locks daily logs, submits Forms D1 & D2 |
| **Admin / Management** | `admin@limkokwing.edu.sl` | Management Chart.js analytics, CSV/PDF export & Audit Log |

---

## Folder Structure

```text
Digital-Leap-Internship-Management-System/
├── app.js                     # Express app factory & security middleware
├── server.js                  # HTTP server entry point
├── assets/                    # Original & clean University + LEAP logos
├── db/
│   ├── schema.sql             # Normalised 3NF SQLite schema (15 tables + 4 triggers)
│   ├── database.js            # SQLite connection helper (WAL, FK ON)
│   ├── seed.js                # Realistic Sierra Leone seed data (12 students, 133 logs)
│   ├── reset.js               # Rebuild & re-seed script
│   └── digital-leap-internship-management-system.db
├── middleware/                # Helmet, CSRF, rate-limit, RBAC & ownership guards
├── models/                    # Eligibility, Form E math, log book, audit & PDF header
├── controllers/               # Auth, dashboards, placements, logs, forms, reports, admin
├── routes/                    # Express route definitions per module
├── views/                     # Black-and-white editorial EJS templates
├── public/                    # Local editorial CSS, JS, favicon & logos
├── tests/                     # Vitest unit, Supertest integration/security & Playwright E2E
└── docs/                      # ERDs, Data Dictionary, Architecture, STRIDE, DPG, Demo, Test Report
```

---

## Documentation Index (`/docs`)
- [ER Diagrams (Conceptual & Logical Mermaid)](docs/ER_DIAGRAMS.md)
- [Relationships & Cardinality Table](docs/RELATIONSHIPS.md)
- [Complete Data Dictionary](docs/DATA_DICTIONARY.md)
- [System Architecture](docs/ARCHITECTURE.md)
- [Security Design & STRIDE Table](docs/SECURITY_DESIGN.md)
- [Digital Public Goods (DPG) Alignment](docs/DPG_ALIGNMENT.md)
- [Automated Test Report (30/30 PASS)](docs/TEST_REPORT.md)
- [How It Works — Request Lifecycle Walkthrough](docs/HOW_IT_WORKS.md)
- [7-Minute Live Demo Script](docs/DEMO_SCRIPT.md)
- [COMP 217 Report Outline (3,000–4,000 Words)](docs/REPORT_OUTLINE.md)
- [Captured Screenshots](docs/screenshots/)

---

## License
Released under the [MIT License](LICENSE).
