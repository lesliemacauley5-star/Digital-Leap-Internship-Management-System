// Eligibility rules (LEAP Guidebook s4.1 - 4.3) and strong password validation.
// Kept as pure functions so unit tests can verify every edge case directly.

const MIN_CREDITS = 78;
const MIN_GPA = 2.0;

function checkEligibility({ credits_completed, gpa, on_probation }, rules = {}) {
  const minCredits = Number(rules.minCredits ?? MIN_CREDITS);
  const minGpa = Number(rules.minGpa ?? MIN_GPA);

  const credits = Number(credits_completed ?? 0);
  const gpaVal = Number(gpa ?? 0);
  const probation = Boolean(Number(on_probation));

  const checks = [
    {
      code: 'CREDITS',
      label: `Completed credits (minimum ${minCredits})`,
      passed: credits >= minCredits,
      detail: credits >= minCredits
        ? `${credits} credits completed.`
        : `Only ${credits} credits completed; at least ${minCredits} credits are required.`,
    },
    {
      code: 'GPA',
      label: `Cumulative GPA (minimum ${minGpa.toFixed(2)})`,
      passed: gpaVal >= minGpa,
      detail: gpaVal >= minGpa
        ? `GPA is ${gpaVal.toFixed(2)}.`
        : `GPA is ${gpaVal.toFixed(2)}; a minimum of ${minGpa.toFixed(2)} is required.`,
    },
    {
      code: 'PROBATION',
      label: 'Academic standing (not on probation)',
      passed: !probation,
      detail: !probation
        ? 'In good academic standing.'
        : 'Students on academic probation cannot enrol for internship.',
    },
  ];

  const eligible = checks.every((c) => c.passed);
  const reasons = checks.filter((c) => !c.passed).map((c) => c.detail);

  return { eligible, status: eligible ? 'Eligible' : 'Ineligible', checks, reasons };
}

// Strong password rule: at least 8 characters, with uppercase, lowercase, number, and symbol.
function validatePasswordStrength(password) {
  const p = String(password || '');
  const errors = [];
  if (p.length < 8) errors.push('at least 8 characters');
  if (!/[A-Z]/.test(p)) errors.push('one uppercase letter');
  if (!/[a-z]/.test(p)) errors.push('one lowercase letter');
  if (!/[0-9]/.test(p)) errors.push('one number');
  if (!/[^A-Za-z0-9]/.test(p)) errors.push('one symbol (e.g. @, #, !)');
  return {
    valid: errors.length === 0,
    message: errors.length ? `Password must contain ${errors.join(', ')}.` : '',
  };
}

module.exports = { checkEligibility, validatePasswordStrength, MIN_CREDITS, MIN_GPA };
