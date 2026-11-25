# Digital Public Goods (DPG) Alignment — Digital-Leap-Internship-Management-System

**Official Title:** Database and Technical Architecture Design for the Digital LEAP Internship Management System  
**Module:** COMP 217 System Analysis and Design, Final Project — Limkokwing University of Creative Technology, Sierra Leone

---

## 1. Sustainable Development Goals (SDG) Relevance
- **SDG 4 — Quality Education (Targets 4.3 & 4.4):** Standardises practical work-integrated learning across degree and diploma programmes, ensuring fair eligibility checks, documented academic mentoring, and structured rubric-based assessment.
- **SDG 8 — Decent Work and Economic Growth (Targets 8.5 & 8.6):** Connects Sierra Leonean university students to vetted host organisations in Freetown (and the on-campus LEAP Innovation Hub), building verified workplace skills and reducing youth unemployment.

## 2. Alignment with Digital Public Goods Standard Principles

| DPG Principle | How This System Complies |
|---|---|
| **Open Source Licensing** | Released under the permissive **MIT Licence** (`LICENSE`), allowing any university or public polytechnic in Sierra Leone or West Africa to adopt, adapt, and deploy it at zero licensing cost. |
| **Open Standards & Interoperability** | Uses open, non-proprietary formats everywhere: standard HTML5/CSS3, SQLite 3 (ISO/IEC-documented public-domain file format), CSV (RFC 4180) and PDF (ISO 32000) exports, and Mermaid text diagrams. |
| **Platform Independence & Reusability** | Runs on Windows, macOS, or Linux using only Node.js 20+. Zero proprietary cloud lock-in, zero external CDNs, and all fonts/charts bundled locally — runs cleanly in low-connectivity or offline campus labs. |
| **Data Extraction & Portability** | Authorised Management/Coordinators can export the full internship & assessment register as open **CSV** (`/management/export/csv`) and **PDF** (`/management/export/pdf`), and students can export their complete Typed Log Book and Forms A2–E as PDFs. |
| **Privacy & Data Protection** | Strict least-privilege RBAC and ownership guards ensure students only see their own academic/log records; passwords are never stored in plain text (`bcryptjs`); uploaded reports are stored outside public web roots with randomised filenames. |
| **Do No Harm by Design** | No tracking pixels, no third-party analytics, no advertising, no unverified external scripts (enforced via Helmet CSP `default-src 'self'`). Append-only audit logs protect students and staff against undocumented grade or log alterations. |
| **Clear Documentation** | Complete documentation in `/docs` (ERDs, relationships, data dictionary, architecture, STRIDE security design, test report, demo script, and `HOW_IT_WORKS.md`). |
