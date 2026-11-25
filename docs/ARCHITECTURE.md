# System Architecture — Digital-Leap-Internship-Management-System

**Official Title:** Database and Technical Architecture Design for the Digital LEAP Internship Management System  
**Module:** COMP 217 System Analysis and Design, Final Project — Limkokwing University of Creative Technology, Sierra Leone

---

## 1. Layered Architecture Overview

The system follows a classic **Model–View–Controller (MVC)** server-rendered web architecture designed for reliability, low bandwidth, and **100% offline portability** (runs directly from a USB flash drive with zero external CDNs or cloud databases).

```mermaid
flowchart TB
    Browser["Web Browser (Desktop & Mobile)\nHTML/CSS · Local Fonts · Local Chart.js"]
    subgraph Express["Node.js + Express Application"]
        Sec["Security Middleware\nHelmet CSP · Sessions · csrf-csrf · Rate Limiter"]
        Auth["Auth & RBAC Middleware\nrequireAuth · requireRole · Ownership Guards"]
        Routes["Express Routes\nauth · dashboard · placements · logs · supervision · forms · evaluations · reports · management"]
        Ctrl["Controllers\nValidation · Business Workflows · Audit Logging"]
        Views["EJS View Engine\nBlack-and-White Editorial Templates"]
        Models["Domain Models & PDFKit\neligibility · assessment · logModel · pdfHeader"]
    end
    DB[("SQLite Database (better-sqlite3)\ndb/digital-leap-internship-management-system.db\n3NF Schema · WAL · Foreign Keys · Triggers")]
    FS[("Local Storage\nuploads/ (PDF/DOCX Reports)\nassets/ (Logos)")]

    Browser -->|HTTP + Cookies + CSRF| Sec
    Sec --> Auth --> Routes --> Ctrl
    Ctrl --> Models
    Ctrl --> Views
    Views -->|Server-Rendered HTML| Browser
    Models -->|Parameterised SQL| DB
    Models -->|PDFKit Streams| Browser
    Ctrl -->|Multer Validated Files| FS
```

---

## 2. Placement & Internship Lifecycle State Diagram

```mermaid
stateDiagram-v2
    [*] --> Registered : Student Registers
    Registered --> Eligible : Credits >= 78, GPA >= 2.00, No Probation
    Registered --> Ineligible : Fails Any Criterion
    Eligible --> Pending : Submits Placement Application
    Pending --> Approved : Coordinator Approves & Assigns Mentor
    Pending --> Rejected : Coordinator Rejects with Comment
    Approved --> Active : Week 1 Begins (Daily Logs + Forms A2-C)
    Active --> Active : Week 3 Contact · Week 6 D1 · W7-11 Visits · Week 12 D2
    Active --> Completed : Week 15 Report Upload & Form E Grading
    Completed --> Pass : Module 1 >= 50% AND Module 2 >= 50%
    Completed --> Fail : Either Module < 50% OR Adverse D2
```

---

## 3. Technology Stack Justifications

| Technology | Role | Why Chosen for LUCT Sierra Leone |
|---|---|---|
| **Node.js + Express 5** | Web server & routing | Lightweight, fast startup, single language (JavaScript) across server and tests, easy for a second-year student to explain and maintain. |
| **SQLite (`better-sqlite3`)** | Relational database | Single portable file (`db/digital-leap-internship-management-system.db`) that copies cleanly onto a flash drive with zero database server setup, while supporting full 3NF foreign keys, CHECK constraints, transactions, and triggers. |
| **EJS + Plain Editorial CSS** | Presentation layer | Server-side rendering eliminates fragile frontend build pipelines, auto-escapes HTML (`<%= %>`) against XSS, and works smoothly on low-spec devices. |
| **Local `@fontsource/*` & `chart.js`** | Typography & charts | Served directly from `node_modules` so the entire application works **completely offline** during live university demonstrations. |
| **PDFKit** | Institutional PDFs | Generates official Forms A2–E, the Typed Log Book, and Management Summary PDFs directly on the server with crisp, undistorted University and LEAP logos. |
| **Vitest, Supertest, Playwright** | Verification | Provides repeatable, real automated proof across unit logic, HTTP/RBAC/security flows, and browser UI screenshots. |
