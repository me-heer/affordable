'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

require('../../src/core/time.js');
const { earnTime } = globalThis.Affordable;

// Because one hour's pay here is 1, amounts below are also hours of work.
const base = { salary: 176, workDays: 22, workHours: 8 };

test('labels compact work time across every unit boundary', () => {
  const cases = [
    [0.01, 'under 1 min', 'under 1 minute of work'],
    [0.25, '15 min', '15 minutes of work'],
    [25 / 60, '25 min', '25 minutes of work'],
    [0.02, '1 min', '1 minute of work'],
    [0.995, '1 hour', '1 hour of work'],
    [1, '1 hour', '1 hour of work'],
    [3.5, '3.5 hours', '3.5 hours of work'],
    [7.9, '7.9 hours', '7.9 hours of work'],
    [7.98, '1 day', '1 day of work'],
    [8, '1 day', '1 day of work'],
    [11.2, '1.4 days', '1.4 days of work'],
    [83.2, '10 days', '10 days of work'],
    [32, '4 days', '4 days of work'],
    [349.6, '2 months', '2 months of work'],
    [192, '1.1 months', '1 month 2 days of work'],
    [392, '2.2 months', '2 months 5 days of work'],
    [1264, '7.2 months', '7 months 4 days of work'],
    [2016, '11 months', '11 months 10 days of work'],
    [2041.6, '1 year', '1 year of work'],
    [2112, '1 year', '1 year of work'],
    [2288, '1.1 years', '1 year 1 month of work'],
    [2640, '1.3 years', '1 year 3 months of work'],
    [4224, '2 years', '2 years of work'],
  ];
  for (const [amount, label, phrase] of cases) {
    const result = earnTime(amount, base);
    assert.equal(result.label, label, `amount ${amount}`);
    assert.equal(result.phrase, phrase, `amount ${amount}`);
  }
});

test('never leaves a whole month in the days slot or twelve in the months slot', () => {
  assert.equal(earnTime(349.6, base).label, '2 months'); // 43.7 days rounds to 44 days, not 1 month 22 days
  assert.equal(earnTime(2112, base).label, '1 year'); // 264 days is 12 months, not "12 months"
  assert.equal(earnTime(2090.4, base).label, '1 year');
  assert.equal(earnTime(175, base).label, '1 month');
});

test('formats the salary percentage and tier', () => {
  const percents = [
    [0, '0%'],
    [0.1, '<0.1%'],
    [0.7, '0.4%'],
    [1, '0.6%'],
    [8.8, '5%'],
    [17.6, '10%'],
    [21.12, '12%'],
    [440, '250%'],
  ];
  for (const [amount, expected] of percents) {
    assert.equal(earnTime(amount, base).percent, expected, `amount ${amount}`);
  }

  const tiers = [
    [0, 0],
    [8.8, 1],
    [17.6, 1],
    [88, 5],
    [176, 10],
    [1760, 10],
  ];
  for (const [amount, expected] of tiers) {
    assert.equal(earnTime(amount, base).tier, expected, `amount ${amount}`);
  }
});

test('uses the configured work day and work week', () => {
  const standard = earnTime(100, { salary: 30000, workDays: 22, workHours: 8 });
  assert.ok(Math.abs(standard.minutes - 35.2) < 1e-9);
  assert.equal(standard.label, '35 min');
  assert.equal(standard.phrase, '35 minutes of work');
  assert.equal(standard.percent, '0.3%');
  assert.equal(standard.tier, 0);

  const legacyThirtyDayMonth = earnTime(240, { salary: 240, workDays: 30, workHours: 8 });
  assert.equal(legacyThirtyDayMonth.label, '1 month');

  const fourHourDay = earnTime(4, { salary: 88, workDays: 22, workHours: 4 });
  assert.equal(fourHourDay.label, '1 day');

  const tenHourDay = { salary: 220, workDays: 22, workHours: 10 };
  assert.equal(earnTime(7, tenHourDay).label, '7 hours');
  assert.equal(earnTime(18.5, tenHourDay).label, '1.9 days');
  assert.equal(earnTime(184, { ...base, workDays: 21.5 }).phrase, '1 month 1 day of work');
});

test('returns a neutral result when salary is missing', () => {
  const result = earnTime(500, { salary: null, workDays: 22, workHours: 8 });
  assert.equal(result.label, '');
  assert.equal(result.percent, '');
  assert.equal(result.tier, 0);
});
