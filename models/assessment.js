// Form E assessment calculations and 12-week internship week calculation.
// Pure functions so Vitest unit tests can verify every formula cleanly.

const PASS_MARK = 50;

const MODULE1_WEIGHTS = {
  form_d: 40,
  self_eval: 10,
  logbook: 50,
};

const MODULE2_WEIGHTS = {
  intro: 5,
  org: 15,
  position: 20,
  difficulties: 10,
  environment: 10,
  evaluation: 20,
  conclusion: 5,
  layout: 15,
};

function round2(n) {
  return Math.round(Number(n) * 100) / 100;
}

function calculateModule1({ form_d, self_eval, logbook }) {
  const vals = [form_d, self_eval, logbook];
  if (vals.some((v) => v === null || v === undefined || v === '' || Number.isNaN(Number(v)))) {
    return null;
  }
  const total =
    (Number(form_d) * MODULE1_WEIGHTS.form_d +
      Number(self_eval) * MODULE1_WEIGHTS.self_eval +
      Number(logbook) * MODULE1_WEIGHTS.logbook) / 100;
  return round2(total);
}

function calculateModule2({ intro, org, position, difficulties, environment, evaluation, conclusion, layout }) {
  const entries = [
    [intro, MODULE2_WEIGHTS.intro],
    [org, MODULE2_WEIGHTS.org],
    [position, MODULE2_WEIGHTS.position],
    [difficulties, MODULE2_WEIGHTS.difficulties],
    [environment, MODULE2_WEIGHTS.environment],
    [evaluation, MODULE2_WEIGHTS.evaluation],
    [conclusion, MODULE2_WEIGHTS.conclusion],
    [layout, MODULE2_WEIGHTS.layout],
  ];
  if (entries.some(([v]) => v === null || v === undefined || v === '' || Number.isNaN(Number(v)))) {
    return null;
  }
  const total = entries.reduce((sum, [v, w]) => sum + (Number(v) * w) / 100, 0);
  return round2(total);
}

function determineOutcome({ m1_total_pct, m2_total_pct, is_adverse = false, passMark = PASS_MARK }) {
  const reasons = [];
  if (is_adverse) {
    reasons.push('Adverse evaluation from Host Organisation Supervisor.');
  }
  if (m1_total_pct !== null && m1_total_pct !== undefined && Number(m1_total_pct) < passMark) {
    reasons.push(`Module 1 (Practical Internship) mark ${m1_total_pct}% is below ${passMark}%.`);
  }
  if (m2_total_pct !== null && m2_total_pct !== undefined && Number(m2_total_pct) < passMark) {
    reasons.push(`Module 2 (Internship Report) mark ${m2_total_pct}% is below ${passMark}%.`);
  }
  if (reasons.length > 0) {
    return { outcome: 'Fail', reasons };
  }
  if (m1_total_pct === null || m1_total_pct === undefined || m2_total_pct === null || m2_total_pct === undefined) {
    return { outcome: 'Pending', reasons: [] };
  }
  return { outcome: 'Pass', reasons: [] };
}

// Calculates which internship week (1..12) a given ISO date falls in.
// Returns null if the date is before start_date or after Week 12.
function calculateWeekNumber(startDateIso, entryDateIso) {
  const start = new Date(startDateIso + 'T00:00:00Z');
  const entry = new Date(entryDateIso + 'T00:00:00Z');
  if (Number.isNaN(start.getTime()) || Number.isNaN(entry.getTime())) return null;
  const diffDays = Math.floor((entry - start) / (24 * 60 * 60 * 1000));
  if (diffDays < 0) return null;
  const week = Math.floor(diffDays / 7) + 1;
  if (week > 12) return null;
  return week;
}

module.exports = {
  PASS_MARK,
  MODULE1_WEIGHTS,
  MODULE2_WEIGHTS,
  calculateModule1,
  calculateModule2,
  determineOutcome,
  calculateWeekNumber,
  round2,
};
