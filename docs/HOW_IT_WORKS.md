# How It Works — One Request From Browser to SQLite and Back

This walkthrough traces a single real user action — **a student submitting a Daily Log Book entry (`POST /logs`)** — so you can explain every layer of the system clearly during the COMP 217 viva.

---

## Step 1 · The Browser Submits the Form
On `/logs/new` (`views/logs/form.ejs`), the student fills in `log_date`, `hours_worked`, `tasks_performed`, and reflection fields, then clicks **Submit for Supervisor Sign-Off**.
- The HTML form includes a hidden CSRF token: `<input type="hidden" name="_csrf" value="...">`.
- The browser sends an HTTP `POST /logs` request carrying both the form fields and the session/CSRF cookies (`leap.sid`, `leap.csrf`).

## Step 2 · Express Security & Session Middleware (`app.js`)
Before any route code runs, the request passes through a strict middleware pipeline:
1. **`helmetMiddleware`** (`middleware/security.js`) attaches HTTP security headers (`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options`).
2. **`express.urlencoded`** parses the form body into `req.body`.
3. **`express-session` + `better-sqlite3-session-store`** reads the `httpOnly` `leap.sid` cookie and loads the user's session from SQLite.
4. **`attachUser`** (`middleware/auth.js`) looks up `req.session.userId` in the `users` table and sets `req.user`.
5. **`doubleCsrfProtection`** (`csrf-csrf`) verifies that `req.body._csrf` matches the signed `leap.csrf` cookie bound to `req.sessionID`. If missing or tampered, Express stops immediately and returns **HTTP 403**.

## Step 3 · Route & RBAC Guard (`routes/logRoutes.js`)
```js
router.post('/logs', requireAuth, requireRole('student'), logController.saveLogEntry);
```
- `requireAuth` confirms `req.user` exists (otherwise redirects to `/login`).
- `requireRole('student')` confirms `req.user.role === 'student'` (otherwise returns **HTTP 403**).

## Step 4 · Controller & Domain Validation (`controllers/logController.js` + `models/logModel.js`)
1. `saveLogEntry` fetches the signed-in student's own placement (`userModel.findStudentByUserId` → `placementModel.getPlacementByStudentId`) — the student cannot supply another student's `placement_id`.
2. `logModel.validateLogDate(placement.start_date, log_date)` checks that the date is a working day (Monday–Friday) and auto-calculates `week_no` (`1..12`).
3. If validation fails, the controller re-renders `views/logs/form.ejs` with HTTP `400` and a plain-English error message.

## Step 5 · Parameterised SQL Write & Automatic Summary (`db/database.js` + SQLite)
1. `better-sqlite3` runs a **parameterised `INSERT INTO daily_logs (...) VALUES (?, ?, ...)`**. Because placeholders (`?`) are used, any SQL characters in the student's text are treated strictly as data (preventing SQL injection).
2. SQLite checks the `UNIQUE (placement_id, log_date)` and `CHECK` constraints automatically.
3. `logModel.syncWeeklySummary(placement.id, weekNo)` recalculates the week's total hours, logged days, and compiled summary in `weekly_summaries`.
4. `logAudit(...)` appends an immutable `LOG_CREATED` row to `audit_logs`.

## Step 6 · Post/Redirect/Get & EJS Rendering
1. The controller stores a confirmation flash message in `req.session.flash` and replies with `res.redirect('/logs')` (`HTTP 302`).
2. The browser follows the redirect with `GET /logs`, `logController.showLogBook` queries the updated `daily_logs` and `weekly_summaries`, and renders `views/logs/index.ejs`.
3. EJS `<%= ... %>` automatically HTML-escapes every field (blocking XSS), returning the finished black-and-white editorial HTML page to the browser.
