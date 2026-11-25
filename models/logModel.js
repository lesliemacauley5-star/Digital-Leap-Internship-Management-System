// Daily Log Book model: working-day validation, auto week calculation,
// missing-entry detection, and automatic weekly summary compilation.
const { getDb } = require('../db/database');
const { calculateWeekNumber } = require('./assessment');

function isoWeekday(iso) {
  const d = new Date(iso + 'T00:00:00Z');
  const day = d.getUTCDay();
  return day === 0 ? 7 : day; // 1 = Mon ... 7 = Sun
}

function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function listLogsForPlacement(placementId) {
  return getDb().prepare(`
    SELECT dl.*, u.full_name AS signed_by_name
    FROM daily_logs dl
    LEFT JOIN users u ON u.id = dl.signed_by
    WHERE dl.placement_id = ?
    ORDER BY dl.log_date DESC
  `).all(placementId);
}

function getLogById(id) {
  return getDb().prepare('SELECT * FROM daily_logs WHERE id = ?').get(id);
}

function listWeeklySummaries(placementId) {
  return getDb().prepare('SELECT * FROM weekly_summaries WHERE placement_id = ? ORDER BY week_no ASC').all(placementId);
}

// Rebuilds the automatic weekly summary record for a given placement and week (1..12).
function syncWeeklySummary(placementId, weekNo) {
  const db = getDb();
  const rows = db.prepare(`
    SELECT log_date, hours_worked, tasks_performed, skills_gained
    FROM daily_logs
    WHERE placement_id = ? AND week_no = ?
    ORDER BY log_date ASC
  `).all(placementId, weekNo);

  const days = rows.length;
  const totalHours = Math.round(rows.reduce((s, r) => s + Number(r.hours_worked || 0), 0) * 10) / 10;
  const compiled = rows.map((r) => `${r.log_date}: ${r.tasks_performed}`).join(' | ');
  const summaryText = days
    ? `Week ${weekNo} (${days} working day${days === 1 ? '' : 's'}, ${totalHours} hrs): ${compiled}`
    : '';

  db.prepare(`
    INSERT INTO weekly_summaries (placement_id, week_no, summary_text, total_hours, days_logged, updated_at)
    VALUES (?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(placement_id, week_no) DO UPDATE SET
      summary_text = excluded.summary_text,
      total_hours = excluded.total_hours,
      days_logged = excluded.days_logged,
      updated_at = datetime('now')
  `).run(placementId, weekNo, summaryText, totalHours, days);
}

// Finds working days (Mon-Fri) between placement start and a reference date (capped at Week 12)
// that do not yet have a daily log entry.
function findMissingWorkingDays(placementStart, existingDates, referenceDateIso) {
  const logged = new Set(existingDates);
  const practicalEnd = addDays(placementStart, 12 * 7 - 1);
  const cap = referenceDateIso < practicalEnd ? referenceDateIso : practicalEnd;
  const missing = [];
  for (let d = placementStart; d <= cap; d = addDays(d, 1)) {
    const wd = isoWeekday(d);
    if (wd >= 1 && wd <= 5 && !logged.has(d)) {
      missing.push(d);
    }
  }
  return missing;
}

function validateLogDate(startDate, logDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(logDate || ''))) {
    return { valid: false, error: 'Enter a valid date (YYYY-MM-DD).' };
  }
  const wd = isoWeekday(logDate);
  if (wd === 6 || wd === 7) {
    return { valid: false, error: 'Daily logs are recorded for working days (Monday to Friday) only.' };
  }
  const weekNo = calculateWeekNumber(startDate, logDate);
  if (weekNo === null) {
    return { valid: false, error: `Log date must fall within Weeks 1 to 12 starting from ${startDate}.` };
  }
  return { valid: true, weekNo };
}

module.exports = {
  listLogsForPlacement,
  getLogById,
  listWeeklySummaries,
  syncWeeklySummary,
  findMissingWorkingDays,
  validateLogDate,
};
