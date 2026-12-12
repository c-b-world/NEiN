import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDayOptions,
  buildMonthOptions,
  buildYearOptions,
  clampDateParts,
  formatDialDateReadout,
  formatDialTriggerValue,
  formatYmdParts,
  getDaysInMonth,
  isLeapYear,
  parseYmdParts,
  stepDialOption,
} from './dateDial';

test('dateDial handles leap years and days-in-month accurately', () => {
  assert.equal(isLeapYear(2024), true);
  assert.equal(isLeapYear(2026), false);
  assert.equal(isLeapYear(2000), true);
  assert.equal(isLeapYear(1900), false);

  assert.equal(getDaysInMonth(2024, 2), 29);
  assert.equal(getDaysInMonth(2026, 2), 28);
  assert.equal(getDaysInMonth(2026, 4), 30);
  assert.equal(getDaysInMonth(2026, 12), 31);
});

test('dateDial parses, formats, and clamps dates across month transitions and min/max bounds', () => {
  assert.deepEqual(parseYmdParts('2026-12-12'), { year: 2026, month: 12, day: 12 });
  assert.equal(parseYmdParts('2026-02-30'), null);
  assert.equal(parseYmdParts('invalid'), null);
  assert.equal(formatYmdParts({ year: 2026, month: 2, day: 31 }), '2026-02-28');

  // Stepping from Jan 31 into Feb clamps cleanly to Feb 28 (or Feb 29 in leap year)
  assert.deepEqual(clampDateParts({ year: 2026, month: 2, day: 31 }), {
    year: 2026,
    month: 2,
    day: 28,
  });
  assert.deepEqual(clampDateParts({ year: 2024, month: 2, day: 31 }), {
    year: 2024,
    month: 2,
    day: 29,
  });

  // Bounds clamping
  assert.deepEqual(
    clampDateParts(
      { year: 2026, month: 12, day: 25 },
      { minYmd: '2026-01-10', maxYmd: '2026-12-12' }
    ),
    { year: 2026, month: 12, day: 12 }
  );
  assert.deepEqual(
    clampDateParts(
      { year: 2025, month: 5, day: 1 },
      { minYmd: '2026-01-10', maxYmd: '2026-12-12' }
    ),
    { year: 2026, month: 1, day: 10 }
  );
});

test('dateDial builds bounded year/month/day ranges and steps safely', () => {
  assert.deepEqual(buildYearOptions(2023, 2026), [2023, 2024, 2025, 2026]);
  assert.deepEqual(buildMonthOptions(2026, '2026-03-15', '2026-06-20'), [3, 4, 5, 6]);
  assert.deepEqual(buildDayOptions(2026, 6, '2026-03-15', '2026-06-05'), [1, 2, 3, 4, 5]);
  assert.deepEqual(buildDayOptions(2026, 3, '2026-03-29', '2026-06-05'), [29, 30, 31]);

  assert.equal(stepDialOption([1, 2, 3, 4], 2, 1), 3);
  assert.equal(stepDialOption([1, 2, 3, 4], 1, -1), 1);
  assert.equal(stepDialOption([1, 2, 3, 4], 4, 5), 4);
});

test('dateDial formats localized readouts and compact trigger labels for all 4 languages', () => {
  const sample = { year: 2026, month: 12, day: 5 };
  assert.equal(formatDialDateReadout(sample, 'ja'), '2026年12月5日');
  assert.equal(formatDialDateReadout(sample, 'en'), '2026-12-05');
  assert.equal(formatDialDateReadout(sample, 'zh'), '2026年 12月 5日');
  assert.equal(formatDialDateReadout(sample, 'ko'), '2026년 12월 5일');

  assert.equal(formatDialTriggerValue('2026-12-05', 'ja'), '2026/12/05');
  assert.equal(formatDialTriggerValue('2026-12-05', 'en'), '2026-12-05');
  assert.equal(formatDialTriggerValue('', 'ja'), '');
});
