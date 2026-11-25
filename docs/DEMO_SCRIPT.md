# 7-Minute Live Demonstration Script — Digital-Leap-Internship-Management-System

**Presenter:** Leslie M. Macauley · **Examiner:** Ing. Sheku Dinneh Kamara  
**Preparation (before stepping up):** Run `npm run reset-db && npm start` and open `http://localhost:3000`. All demo accounts use password **`Leap@2026!`**.

---

## Minute 0:00 – 1:00 · Login, Brand Identity & Automatic Eligibility
1. Show `/login`: point out the Limkokwing University logo, trimmed LEAP logo, official COMP 217 title, black-and-white editorial theme, and offline operation (zero internet needed).
2. Click **Register & Check Eligibility** (`/register`) briefly to show the 78-credit, 2.00 GPA, and probation rules, then return to `/login`.
3. Sign in as **`hassan.tarawally@student.luct.sl`** (64 credits) — show the red **Ineligible** verdict and blocked placement application, then click **Sign out**.

## Minute 1:00 – 2:30 · Student Workspace, 12-Week Ribbon & Daily Log Book
1. Sign in as **`leslie.macauley@student.luct.sl`** (96 credits, GPA 3.68).
2. Point out the **Automatic Eligibility Verification** (all PASS), the **12-Segment Week Ribbon**, and the **Calendar Heat-Strip**. Toggle **Dark mode** in the sidebar to show the university logo stays crisp on its white panel, then toggle back to light mode.
3. Click **Daily Log Book** (`/logs`): highlight the **Missing-Entry Warning**, automatic **Weekly Summaries**, and locked `APPROVED` entries.
4. Click **+ New Daily Entry**, enter `2026-10-12` (Week 6 auto-calculated), fill tasks, and click **Submit for Supervisor Sign-Off**.
5. Click **Export Typed Log Book (PDF)** — show the generated PDF with both logos and footer.

## Minute 2:30 – 3:30 · Forms A2–E & Final Report Upload
1. Click **Forms (A2–E)** (`/forms`): show Forms A2, A3, B, C and click **Form A2 PDF** to demonstrate instant letterhead PDF generation.
2. Click **Final Report** (`/reports`): note the Week 15 deadline check and `.pdf`/`.docx` validation (mention `.exe` files are rejected with HTTP 400). Sign out.

## Minute 3:30 – 4:30 · Host Organisation Supervisor (Sign-Off Locking & Form D2)
1. Sign in as **`supervisor@dsti.gov.example`**.
2. Click **Sign Off Daily Logs** (`/logs`): find the entry Leslie just submitted, add a comment, and click **Sign Off**. Explain that it is now **permanently locked** in both Express and SQLite triggers.
3. Click **Evaluations (D1 / D2)** (`/evaluations`): show the 10-criterion Form D1/D2 form and adverse-evaluation flag. Sign out.

## Minute 4:30 – 5:30 · Academic Mentor (Supervision & Form E Assessment)
1. Sign in as **`mentor1@limkokwing.edu.sl`**.
2. Open **Supervision & Visits** (`/supervision`): show Week 3 contacts and Weeks 7–11 site visits.
3. Open **Form E Grading** (`/assessments`): show the exact Form E weights (Module 1: 40/10/50; Module 2: 5/15/20/10/10/20/5/15; 50% pass mark) and click **Form E PDF** on Fatmata Jalloh (Pass) or Abubakarr Koroma (Fail). Sign out.

## Minute 5:30 – 6:30 · LEAP Coordinator & Admin / Management
1. Briefly sign in as **`coordinator@limkokwing.edu.sl`** → **Applications & Placements** (`/placements`) to show pending application approval & mentor assignment. Sign out.
2. Sign in as **`admin@limkokwing.edu.sl`**:
   - Open **Management Analytics** (`/management`): show the offline **Chart.js** charts, click **Export CSV** and **Export Summary PDF**.
   - Open **Audit Log** (`/audit`): show the live entries created during this exact demo (login, log submit, log sign-off) and note that non-Admin roles receive HTTP `403`.

## Minute 6:30 – 7:00 · Proof of Testing & Closing
1. In the terminal, mention `npm test` (**24/24 Vitest unit, integration & security tests PASS**) and `npm run test:e2e` (**6/6 Playwright browser tests PASS**), backed by `docs/TEST_REPORT.md`.
2. Invite examiner questions!
