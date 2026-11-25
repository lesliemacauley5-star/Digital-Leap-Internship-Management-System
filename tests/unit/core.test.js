import { describe, it, expect } from 'vitest';
import { checkEligibility, validatePasswordStrength } from '../../models/eligibility';
import { calculateModule1, calculateModule2, determineOutcome, calculateWeekNumber } from '../../models/assessment';

describe('Unit — Eligibility Rules (s4.1–4.3)', () => {
  it('UT-01: approves student with >= 78 credits, GPA >= 2.00, not on probation', () => {
    const res = checkEligibility({ credits_completed: 78, gpa: 2.0, on_probation: 0 });
    expect(res.eligible).toBe(true);
    expect(res.status).toBe('Eligible');
    expect(res.reasons).toHaveLength(0);
  });

  it('UT-02: rejects student with fewer than 78 credits', () => {
    const res = checkEligibility({ credits_completed: 77, gpa: 3.5, on_probation: 0 });
    expect(res.eligible).toBe(false);
    expect(res.reasons[0]).toMatch(/78 credits/i);
  });

  it('UT-03: rejects student with GPA below 2.00', () => {
    const res = checkEligibility({ credits_completed: 90, gpa: 1.99, on_probation: 0 });
    expect(res.eligible).toBe(false);
    expect(res.reasons[0]).toMatch(/2\.00/);
  });

  it('UT-04: rejects student on academic probation even with high credits and GPA', () => {
    const res = checkEligibility({ credits_completed: 96, gpa: 3.4, on_probation: 1 });
    expect(res.eligible).toBe(false);
    expect(res.reasons[0]).toMatch(/probation/i);
  });

  it('UT-05: validates strong password complexity rules', () => {
    expect(validatePasswordStrength('weak').valid).toBe(false);
    expect(validatePasswordStrength('Leap@2026!').valid).toBe(true);
  });
});

describe('Unit — Form E Weighted Marks & Pass/Fail Logic', () => {
  it('UT-06: computes Module 1 weighted total (40% Form D + 10% Self + 50% Log Book)', () => {
    // 80*0.4 + 90*0.1 + 70*0.5 = 32 + 9 + 35 = 76
    expect(calculateModule1({ form_d: 80, self_eval: 90, logbook: 70 })).toBe(76);
  });

  it('UT-07: computes Module 2 weighted total (5+15+20+10+10+20+5+15 = 100%)', () => {
    const m2 = calculateModule2({
      intro: 80, org: 70, position: 90, difficulties: 60,
      environment: 70, evaluation: 80, conclusion: 80, layout: 90,
    });
    // 4 + 10.5 + 18 + 6 + 7 + 16 + 4 + 13.5 = 79
    expect(m2).toBe(79);
  });

  it('UT-08: passes only when both modules are >= 50% and not adverse', () => {
    expect(determineOutcome({ m1_total_pct: 50, m2_total_pct: 50 }).outcome).toBe('Pass');
    expect(determineOutcome({ m1_total_pct: 49.9, m2_total_pct: 80 }).outcome).toBe('Fail');
    expect(determineOutcome({ m1_total_pct: 80, m2_total_pct: 48 }).outcome).toBe('Fail');
  });

  it('UT-09: fails automatically on adverse Host Supervisor evaluation', () => {
    const res = determineOutcome({ m1_total_pct: 75, m2_total_pct: 75, is_adverse: true });
    expect(res.outcome).toBe('Fail');
    expect(res.reasons[0]).toMatch(/Adverse/i);
  });
});

describe('Unit — Internship Week Calculation (Weeks 1–12)', () => {
  it('UT-10: computes exact week number 1..12 from placement start_date', () => {
    expect(calculateWeekNumber('2026-09-07', '2026-09-07')).toBe(1);
    expect(calculateWeekNumber('2026-09-07', '2026-09-14')).toBe(2);
    expect(calculateWeekNumber('2026-09-07', '2026-10-12')).toBe(6);
    expect(calculateWeekNumber('2026-09-07', '2026-11-27')).toBe(12);
  });

  it('UT-11: returns null for dates before Week 1 or after Week 12', () => {
    expect(calculateWeekNumber('2026-09-07', '2026-09-06')).toBeNull();
    expect(calculateWeekNumber('2026-09-07', '2026-11-30')).toBeNull();
  });
});
