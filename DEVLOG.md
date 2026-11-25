# Development Diary — Digital LEAP Internship Management System

COMP 217 System Analysis and Design · Limkokwing University of Creative Technology, Sierra Leone

---

## 2026-11-25 — Day 1: reading the sources, setting up the machine

**Work done**
- Copied the two reference PDFs into `docs/reference/` and the logo into `assets/`.
- Guidebook: extracted text from all 25 pages (`docs/reference/LEAP_Guidebook.txt`).
- Project Brief: it is a scanned image with no text layer. Extracted the three embedded JPEG pages and read them visually. All three pages are legible.
- Installed Node.js v26.13.1 LTS with winget (Node was not on the machine).
- Cropped the blurred background off the logo using .NET System.Drawing (`scripts/make-logo-assets.ps1`). Produced the sidebar logo, login mark, favicon and letterhead image in `public/img/`.

**Problems**
- Internet speed is around 18 kB/s. A pip install of Pillow timed out. Downloading browsers for Playwright and Mermaid would take hours.
- No Visual Studio C++ build tools are installed, so native npm modules cannot be compiled locally.
- PowerShell blocks `npm.ps1` (execution policy), so we call `npm.cmd` directly.

**Fixes**
- Read the brief without Pillow by writing the raw DCT (JPEG) streams straight out of the PDF.
- Playwright and Mermaid CLI are configured to use the Chrome already installed instead of downloading their own browsers.

**Where the guidebook differs from the project prompt (guidebook wins)**
1. Forms D1 and D2 (Appendices VII and VIII) are listed in the contents but are missing from the PDF. I designed a 10-criterion attitude-and-performance form based on §4.9(a) and marked it as an assumption.
2. Form E weights a "Student Self Evaluation" at 10%, but the guidebook has no self-evaluation form. I designed a short 8-criterion form.
3. Form E says "Form D evaluation 40% (week 12)". Only D2 is weighted; D1 is a formative mid-point check.
4. §3.3(j) says the logbook is filled "on a weekly basis", but §4.8 and Appendix II require a daily record plus a weekly summary. I implemented both.
5. "Adverse evaluation" is undefined. It is an explicit flag on D2 (supervisor or mentor), with an extra automatic trigger when D2 is below 40%. The threshold is a setting.
6. The "University's grading system" is not given. The system shows the percentage and Pass/Fail at 50%. Letter bands are editable settings.
7. §5 jumps from item (c) to item (f). The policies that are present, (b) (c) (g) (h) (k), are enforced.
8. The Appendix I deadline date (16/09/2024) is out of date. All dates derive from the `semester_start_date` setting.

**Next steps**
- Install npm dependencies and check that better-sqlite3 and bcrypt load on Node 26.
- Write the database schema and migration runner.
