# Security Design & STRIDE Threat Model — Digital-Leap-Internship-Management-System

**Official Title:** Database and Technical Architecture Design for the Digital LEAP Internship Management System  
**Module:** COMP 217 System Analysis and Design, Final Project — Limkokwing University of Creative Technology, Sierra Leone

---

## 1. Implemented Security Controls

1. **Password Security**: All passwords are hashed with `bcryptjs` (salted adaptive hashing) and validated for strong complexity (minimum 8 characters, uppercase, lowercase, digit, symbol).
2. **Brute-Force & Lockout Protection**: `/login` is protected by `express-rate-limit` (15 attempts / 15 min per IP) plus per-account lockout after 5 consecutive failed logins (`HTTP 423 Locked` for 15 minutes).
3. **Session Hardening**: Persistent SQLite session store (`better-sqlite3-session-store`) with `httpOnly: true`, `sameSite: 'lax'`, 8-hour expiry, and `req.session.regenerate()` on sign-in to prevent session fixation.
4. **CSRF Protection**: `csrf-csrf` signed double-submit cookie pattern bound to `req.sessionID` on all state-changing `POST` routes (including multipart report uploads). Missing/invalid tokens return `HTTP 403`.
5. **Security Headers**: `helmet` enforces a strict Content Security Policy (`default-src 'self'`, `script-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`) and `X-Content-Type-Options: nosniff`.
6. **Input Validation & Parameterised Queries**: `express-validator` validates form payloads; all SQL statements use `better-sqlite3` parameterised `?` placeholders (zero string concatenation).
7. **RBAC & Ownership Enforcement**: `requireRole(...)` restricts every route by role (`student`, `coordinator`, `mentor`, `supervisor`, `admin`); `canAccessPlacement(...)` prevents horizontal privilege escalation (IDOR).
8. **Upload Validation**: `multer` strictly enforces `.pdf` and `.docx` MIME + extension whitelists, 10 MB size cap, and randomised cryptographic filenames outside `public/`.
9. **Database Tamper Resistance**: SQLite triggers lock `daily_logs` once `status = 'Approved'` and enforce append-only immutability on `audit_logs`.

---

## 2. STRIDE Threat-to-Control Table

| STRIDE Category | Concrete Threat | Control Implemented in Code | Verified By |
|---|---|---|---|
| **S — Spoofing** | Attacker guesses or brute-forces a student/admin password or hijacks a session cookie. | `bcryptjs` hashing, strong password rule, `express-rate-limit`, 5-attempt account lockout (`423`), `httpOnly`/`sameSite` cookies, session regeneration on login. | `ST-04`, `ST-05` |
| **T — Tampering** | Student edits a daily log entry after Host Supervisor sign-off, or alters audit history. | Controller rejects edits on `Approved` logs (`403`) **and** SQLite triggers `trg_daily_logs_lock_update/delete` + `trg_audit_logs_no_update/delete` abort tampering at DB level. | `IT-04`, DB triggers |
| **T — Tampering (CSRF)** | Malicious site tricks a signed-in coordinator into approving a placement via forged POST. | `csrf-csrf` double-submit token validation bound to session ID on every POST route. | `ST-03` |
| **R — Repudiation** | A coordinator or supervisor denies approving a placement, signing a log, or entering a grade. | Append-only `audit_logs` table (Admin-only `/audit`) records actor ID, role, action, entity, details, IP, and UTC timestamp. | `IT-02`, `E2E-06` |
| **I — Information Disclosure** | Student changes URL ID (`/logs/pdf/2`) to read another student's diary or report, or injects SQL. | `canAccessPlacement()` ownership guard returns `403`; parameterised SQL prevents SQL injection; uploads stored outside `public/` and served only via authenticated `/reports/:id/download`. | `IT-03`, `ST-01` |
| **D — Denial of Service** | Attacker floods `/login` or uploads oversized files to fill disk space. | `express-rate-limit` throttles login bursts; `multer` enforces a 10 MB file size cap; Express body parsers cap payloads at 2 MB. | `IT-08`, `ST-04` |
| **E — Elevation of Privilege** | Student or Coordinator attempts to access `/audit`, `/management`, or `/assessments`, or injects XSS script into a log entry to hijack an admin session. | `requireRole(...)` enforces RBAC on every route (`403`); EJS `<%= %>` auto-escapes all output; Helmet CSP blocks inline scripts (`script-src 'self'`). | `IT-02`, `ST-02` |
