import type { AppLanguage } from './i18n';

export interface DateDialParts {
  year: number;
  month: number;
  day: number;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(year: number, month: number): number {
  const safeMonth = Math.max(1, Math.min(12, Math.trunc(month)));
  switch (safeMonth) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

export function parseYmdParts(ymd: string | null | undefined): DateDialParts | null {
  if (!ymd || typeof ymd !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isInteger(year) || month < 1 || month > 12) return null;
  const maxDay = getDaysInMonth(year, month);
  if (day < 1 || day > maxDay) return null;
  return { year, month, day };
}

export function formatYmdParts(parts: DateDialParts): string {
  const y = String(Math.trunc(parts.year)).padStart(4, '0');
  const m = String(Math.max(1, Math.min(12, Math.trunc(parts.month)))).padStart(2, '0');
  const maxDay = getDaysInMonth(parts.year, Number(m));
  const d = String(Math.max(1, Math.min(maxDay, Math.trunc(parts.day)))).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function compareDateParts(a: DateDialParts, b: DateDialParts): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

export function clampDateParts(
  parts: DateDialParts,
  options: {
    minYear?: number;
    maxYear?: number;
    minYmd?: string;
    maxYmd?: string;
  } = {}
): DateDialParts {
  const minBound = parseYmdParts(options.minYmd);
  const maxBound = parseYmdParts(options.maxYmd);
  const rawYear = Math.trunc(parts.year);
  const rawMonth = Math.max(1, Math.min(12, Math.trunc(parts.month)));
  const rawDay = Math.max(1, Math.min(getDaysInMonth(rawYear, rawMonth), Math.trunc(parts.day)));

  let candidate: DateDialParts = { year: rawYear, month: rawMonth, day: rawDay };

  if (minBound && compareDateParts(candidate, minBound) < 0) {
    candidate = { ...minBound };
  }
  if (maxBound && compareDateParts(candidate, maxBound) > 0) {
    candidate = { ...maxBound };
  }

  const minYear = minBound ? minBound.year : (options.minYear ?? 2018);
  const maxYear = maxBound ? maxBound.year : (options.maxYear ?? 2030);
  const clampedYear = Math.max(minYear, Math.min(maxYear, candidate.year));
  const clampedMonth = Math.max(1, Math.min(12, candidate.month));
  const clampedDay = Math.max(
    1,
    Math.min(getDaysInMonth(clampedYear, clampedMonth), candidate.day)
  );

  return { year: clampedYear, month: clampedMonth, day: clampedDay };
}

export function buildYearOptions(minYear: number, maxYear: number): number[] {
  const start = Math.min(minYear, maxYear);
  const end = Math.max(minYear, maxYear);
  const years: number[] = [];
  for (let y = start; y <= end; y++) {
    years.push(y);
  }
  return years;
}

export function buildMonthOptions(
  year: number,
  minYmd?: string,
  maxYmd?: string
): number[] {
  const minBound = parseYmdParts(minYmd);
  const maxBound = parseYmdParts(maxYmd);
  const startMonth = minBound && year === minBound.year ? minBound.month : 1;
  const endMonth = maxBound && year === maxBound.year ? maxBound.month : 12;
  const months: number[] = [];
  for (let m = startMonth; m <= endMonth; m++) {
    months.push(m);
  }
  return months.length > 0 ? months : [1];
}

export function buildDayOptions(
  year: number,
  month: number,
  minYmd?: string,
  maxYmd?: string
): number[] {
  const minBound = parseYmdParts(minYmd);
  const maxBound = parseYmdParts(maxYmd);
  const maxDaysInMonth = getDaysInMonth(year, month);
  const startDay =
    minBound && year === minBound.year && month === minBound.month ? minBound.day : 1;
  const endDay =
    maxBound && year === maxBound.year && month === maxBound.month
      ? Math.min(maxDaysInMonth, maxBound.day)
      : maxDaysInMonth;
  const days: number[] = [];
  for (let d = startDay; d <= endDay; d++) {
    days.push(d);
  }
  return days.length > 0 ? days : [1];
}

export function stepDialOption(options: number[], current: number, delta: number): number {
  if (options.length === 0) return current;
  const currentIndex = options.indexOf(current);
  const baseIndex = currentIndex >= 0 ? currentIndex : 0;
  const nextIndex = Math.max(0, Math.min(options.length - 1, baseIndex + delta));
  return options[nextIndex];
}

export function formatDialDateReadout(parts: DateDialParts, lang: AppLanguage): string {
  const mm = String(parts.month).padStart(2, '0');
  const dd = String(parts.day).padStart(2, '0');
  switch (lang) {
    case 'en':
      return `${parts.year}-${mm}-${dd}`;
    case 'ko':
      return `${parts.year}년 ${parts.month}월 ${parts.day}일`;
    case 'zh':
      return `${parts.year}年 ${parts.month}月 ${parts.day}日`;
    case 'ja':
    default:
      return `${parts.year}年${parts.month}月${parts.day}日`;
  }
}

export function formatDialTriggerValue(ymd: string, lang: AppLanguage): string {
  const parts = parseYmdParts(ymd);
  if (!parts) return '';
  const mm = String(parts.month).padStart(2, '0');
  const dd = String(parts.day).padStart(2, '0');
  if (lang === 'en') {
    return `${parts.year}-${mm}-${dd}`;
  }
  return `${parts.year}/${mm}/${dd}`;
}
