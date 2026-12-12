import { Calendar, ChevronDown, ChevronUp, RotateCcw, X } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, type WheelEvent, useEffect, useMemo, useRef } from 'react';
import { getJstTodayParts } from '../utils/archiveApi';
import {
  type DateDialParts,
  buildDayOptions,
  buildMonthOptions,
  buildYearOptions,
  clampDateParts,
  formatDialDateReadout,
  formatDialTriggerValue,
  formatYmdParts,
  parseYmdParts,
  stepDialOption,
} from '../utils/dateDial';
import type { AppLanguage } from '../utils/i18n';

const ITEM_HEIGHT = 36;
const VISIBLE_ROWS = 5;
const WHEEL_HEIGHT = ITEM_HEIGHT * VISIBLE_ROWS; // 180px
const SPACER_HEIGHT = ITEM_HEIGHT * Math.floor(VISIBLE_ROWS / 2); // 72px

const DIAL_COPY: Record<
  AppLanguage,
  {
    yearLabel: string;
    monthLabel: string;
    dayLabel: string;
    yearSuffix: string;
    monthSuffix: string;
    daySuffix: string;
    today: string;
    clear: string;
    apply: string;
    close: string;
    unsetPlaceholder: string;
    scrollHint: string;
    prevAria: (unit: string) => string;
    nextAria: (unit: string) => string;
    clearDateAria: string;
  }
> = {
  ja: {
    yearLabel: '年',
    monthLabel: '月',
    dayLabel: '日',
    yearSuffix: '年',
    monthSuffix: '月',
    daySuffix: '日',
    today: '今日',
    clear: 'クリア',
    apply: '決定',
    close: '閉じる',
    unsetPlaceholder: '年 / 月 / 日',
    scrollHint: 'スクロール・クリック・▲▼で選択',
    prevAria: (u) => `前の${u}`,
    nextAria: (u) => `次の${u}`,
    clearDateAria: '日付をクリア',
  },
  en: {
    yearLabel: 'Year',
    monthLabel: 'Month',
    dayLabel: 'Day',
    yearSuffix: '',
    monthSuffix: '',
    daySuffix: '',
    today: 'Today',
    clear: 'Clear',
    apply: 'Apply',
    close: 'Close',
    unsetPlaceholder: 'YYYY-MM-DD',
    scrollHint: 'Scroll, click, or use arrows',
    prevAria: (u) => `Previous ${u}`,
    nextAria: (u) => `Next ${u}`,
    clearDateAria: 'Clear date',
  },
  zh: {
    yearLabel: '年',
    monthLabel: '月',
    dayLabel: '日',
    yearSuffix: '年',
    monthSuffix: '月',
    daySuffix: '日',
    today: '今天',
    clear: '清除',
    apply: '确定',
    close: '关闭',
    unsetPlaceholder: '年 / 月 / 日',
    scrollHint: '滚动、点击或使用上下箭头选择',
    prevAria: (u) => `上一${u}`,
    nextAria: (u) => `下一${u}`,
    clearDateAria: '清除日期',
  },
  ko: {
    yearLabel: '년',
    monthLabel: '월',
    dayLabel: '일',
    yearSuffix: '년',
    monthSuffix: '월',
    daySuffix: '일',
    today: '오늘',
    clear: '초기화',
    apply: '적용',
    close: '닫기',
    unsetPlaceholder: '년 / 월 / 일',
    scrollHint: '스크롤・클릭・▲▼로 선택',
    prevAria: (u) => `이전 ${u}`,
    nextAria: (u) => `다음 ${u}`,
    clearDateAria: '날짜 지우기',
  },
};

interface DialWheelColumnProps {
  label: string;
  options: number[];
  value: number;
  suffix: string;
  padTwo?: boolean;
  onChange: (next: number) => void;
  prevAria: string;
  nextAria: string;
  testIdPrefix?: string;
  unitKey: 'year' | 'month' | 'day';
}

function DialWheelColumn({
  label,
  options,
  value,
  suffix,
  padTwo = false,
  onChange,
  prevAria,
  nextAria,
  testIdPrefix,
  unitKey,
}: DialWheelColumnProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const programmaticScrollUntilRef = useRef<number>(0);
  const scrollEndTimerRef = useRef<number | null>(null);
  const wheelAccumRef = useRef<number>(0);

  const activeIndex = useMemo(() => {
    const idx = options.indexOf(value);
    return idx >= 0 ? idx : 0;
  }, [options, value]);

  // Synchronize scroll position when value or options list changes programmatically
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const targetTop = activeIndex * ITEM_HEIGHT;
    if (Math.abs(el.scrollTop - targetTop) > 1) {
      programmaticScrollUntilRef.current = Date.now() + 260;
      el.scrollTo({
        top: targetTop,
        behavior: 'smooth',
      });
    }
  }, [activeIndex, options.length]);

  useEffect(() => {
    return () => {
      if (scrollEndTimerRef.current !== null) {
        window.clearTimeout(scrollEndTimerRef.current);
      }
    };
  }, []);

  const commitIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(options.length - 1, idx));
    const nextVal = options[clamped];
    if (nextVal !== undefined && nextVal !== value) {
      onChange(nextVal);
    }
    const el = scrollRef.current;
    if (el) {
      programmaticScrollUntilRef.current = Date.now() + 260;
      el.scrollTo({
        top: clamped * ITEM_HEIGHT,
        behavior: 'smooth',
      });
    }
  };

  const handleScroll = () => {
    if (Date.now() < programmaticScrollUntilRef.current) return;
    const el = scrollRef.current;
    if (!el) return;

    if (scrollEndTimerRef.current !== null) {
      window.clearTimeout(scrollEndTimerRef.current);
    }
    scrollEndTimerRef.current = window.setTimeout(() => {
      const nearestIdx = Math.round(el.scrollTop / ITEM_HEIGHT);
      const clamped = Math.max(0, Math.min(options.length - 1, nearestIdx));
      const nextVal = options[clamped];
      if (nextVal !== undefined && nextVal !== value) {
        onChange(nextVal);
      }
    }, 65);
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    wheelAccumRef.current += e.deltaY;
    const threshold = 24;
    if (Math.abs(wheelAccumRef.current) >= threshold) {
      const steps = wheelAccumRef.current > 0 ? 1 : -1;
      wheelAccumRef.current = 0;
      const nextVal = stepDialOption(options, value, steps);
      if (nextVal !== value) {
        onChange(nextVal);
      }
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      onChange(stepDialOption(options, value, -1));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      onChange(stepDialOption(options, value, 1));
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      onChange(stepDialOption(options, value, -5));
    } else if (e.key === 'PageDown') {
      e.preventDefault();
      onChange(stepDialOption(options, value, 5));
    } else if (e.key === 'Home') {
      e.preventDefault();
      if (options[0] !== undefined) onChange(options[0]);
    } else if (e.key === 'End') {
      e.preventDefault();
      if (options.length > 0) onChange(options[options.length - 1]);
    }
  };

  const isFirst = activeIndex <= 0;
  const isLast = activeIndex >= options.length - 1;

  return (
    <div className="flex min-w-0 flex-1 flex-col items-center">
      {/* Column Unit Header + Step Up */}
      <div className="mb-1 flex w-full items-center justify-between px-1">
        <span className="text-[10px] font-semibold tracking-wider text-slate-600 dark:text-slate-400">
          {label}
        </span>
        <button
          type="button"
          disabled={isFirst}
          aria-label={prevAria}
          data-testid={testIdPrefix ? `${testIdPrefix}-${unitKey}-prev` : undefined}
          onClick={() => onChange(stepDialOption(options, value, -1))}
          className="nein-lg-dial-step-btn inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-600 transition-colors hover:text-slate-950 disabled:opacity-30 disabled:cursor-not-allowed dark:text-slate-300 dark:hover:text-white cursor-pointer"
        >
          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Cylindrical Scroll-Snap Wheel */}
      <div
        ref={scrollRef}
        role="listbox"
        tabIndex={0}
        aria-label={label}
        data-testid={testIdPrefix ? `${testIdPrefix}-${unitKey}-wheel` : undefined}
        onScroll={handleScroll}
        onWheel={handleWheel}
        onKeyDown={handleKeyDown}
        style={{ height: `${WHEEL_HEIGHT}px` }}
        className="nein-lg-dial-wheel relative z-10 w-full overflow-y-auto scroll-smooth focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--nein-accent)]"
      >
        <div style={{ height: `${SPACER_HEIGHT}px` }} aria-hidden="true" />
        {options.map((opt, idx) => {
          const offset = idx - activeIndex;
          const dist = Math.abs(offset);
          const isSelected = dist === 0;
          const formatted = padTwo ? String(opt).padStart(2, '0') : String(opt);

          // 3D cylindrical drum perspective
          const rotateX = Math.max(-42, Math.min(42, offset * -17));
          const scale = dist === 0 ? 1.06 : dist === 1 ? 0.93 : dist === 2 ? 0.84 : 0.76;
          const opacity = dist === 0 ? 1 : dist === 1 ? 0.62 : dist === 2 ? 0.3 : 0.12;

          return (
            <button
              key={opt}
              type="button"
              role="option"
              aria-selected={isSelected}
              data-dial-value={opt}
              onClick={() => commitIndex(idx)}
              style={{
                height: `${ITEM_HEIGHT}px`,
                opacity,
                transform: `perspective(260px) rotateX(${rotateX}deg) scale(${scale})`,
              }}
              className={`nein-lg-dial-item flex w-full items-center justify-center font-mono tabular-nums select-none cursor-pointer transition-transform duration-150 ${
                isSelected
                  ? 'text-[14px] font-bold text-slate-950 dark:text-white'
                  : 'text-[12px] font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <span>{formatted}</span>
              {suffix && (
                <span
                  className={`ml-0.5 text-[10px] font-sans ${
                    isSelected
                      ? 'font-semibold text-[var(--nein-accent-text)]'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {suffix}
                </span>
              )}
            </button>
          );
        })}
        <div style={{ height: `${SPACER_HEIGHT}px` }} aria-hidden="true" />
      </div>

      {/* Step Down */}
      <div className="mt-1 flex w-full justify-end px-1">
        <button
          type="button"
          disabled={isLast}
          aria-label={nextAria}
          data-testid={testIdPrefix ? `${testIdPrefix}-${unitKey}-next` : undefined}
          onClick={() => onChange(stepDialOption(options, value, 1))}
          className="nein-lg-dial-step-btn inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-600 transition-colors hover:text-slate-950 disabled:opacity-30 disabled:cursor-not-allowed dark:text-slate-300 dark:hover:text-white cursor-pointer"
        >
          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export interface LiquidGlassDateDialProps {
  lang: AppLanguage;
  value: string;
  onChange: (ymd: string) => void;
  onConfirm?: (ymd: string) => void;
  onClear?: () => void;
  onClose?: () => void;
  minYmd?: string;
  maxYmd?: string;
  minYear?: number;
  maxYear?: number;
  title?: string;
  confirmLabel?: string;
  showFooterActions?: boolean;
  statusBadge?: ReactNode;
  testIdPrefix?: string;
}

export function LiquidGlassDateDial({
  lang,
  value,
  onChange,
  onConfirm,
  onClear,
  onClose,
  minYmd,
  maxYmd,
  minYear = 2019,
  maxYear,
  title,
  confirmLabel,
  showFooterActions = true,
  statusBadge,
  testIdPrefix = 'lg-date-dial',
}: LiquidGlassDateDialProps) {
  const c = DIAL_COPY[lang] ?? DIAL_COPY.ja;
  const today = useMemo(() => getJstTodayParts(), []);
  const resolvedMaxYear = maxYear ?? today.year;

  const activeParts: DateDialParts = useMemo(() => {
    const parsed = parseYmdParts(value);
    const seed = parsed ?? { year: today.year, month: today.month, day: today.day };
    return clampDateParts(seed, {
      minYear,
      maxYear: resolvedMaxYear,
      minYmd,
      maxYmd,
    });
  }, [value, today.year, today.month, today.day, minYear, resolvedMaxYear, minYmd, maxYmd]);

  const effectiveMinYear = useMemo(() => {
    const minBound = parseYmdParts(minYmd);
    return minBound ? minBound.year : minYear;
  }, [minYmd, minYear]);

  const effectiveMaxYear = useMemo(() => {
    const maxBound = parseYmdParts(maxYmd);
    return maxBound ? maxBound.year : resolvedMaxYear;
  }, [maxYmd, resolvedMaxYear]);

  const yearOptions = useMemo(
    () => buildYearOptions(effectiveMinYear, effectiveMaxYear),
    [effectiveMinYear, effectiveMaxYear]
  );
  const monthOptions = useMemo(
    () => buildMonthOptions(activeParts.year, minYmd, maxYmd),
    [activeParts.year, minYmd, maxYmd]
  );
  const dayOptions = useMemo(
    () => buildDayOptions(activeParts.year, activeParts.month, minYmd, maxYmd),
    [activeParts.year, activeParts.month, minYmd, maxYmd]
  );

  const emitParts = (next: DateDialParts) => {
    const clamped = clampDateParts(next, {
      minYear: effectiveMinYear,
      maxYear: effectiveMaxYear,
      minYmd,
      maxYmd,
    });
    onChange(formatYmdParts(clamped));
  };

  const activeYmd = formatYmdParts(activeParts);

  return (
    <div
      data-testid={testIdPrefix}
      className="nein-lg-dial-shell rounded-[22px] p-3.5 text-slate-900 dark:text-slate-100"
    >
      {/* Top Header Strip */}
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          {title && (
            <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              {title}
            </div>
          )}
          <div
            data-testid={`${testIdPrefix}-readout`}
            className="font-mono text-sm font-bold tabular-nums text-slate-950 dark:text-white"
          >
            {formatDialDateReadout(activeParts, lang)}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {statusBadge}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={c.close}
              className="nein-lg-dial-step-btn inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Liquid Glass 3-Column Optical Drum Chamber */}
      <div className="nein-lg-dial-chamber relative rounded-[18px] px-2.5 py-2">
        {/* Centered Floating Liquid Glass Refraction Lens Bar */}
        <div
          aria-hidden="true"
          style={{
            top: `${8 + 28 + SPACER_HEIGHT}px`,
            height: `${ITEM_HEIGHT}px`,
          }}
          className="nein-lg-dial-lens pointer-events-none absolute inset-x-2 z-0 rounded-full"
        />

        <div className="relative z-10 grid grid-cols-3 gap-1.5">
          <DialWheelColumn
            label={c.yearLabel}
            options={yearOptions}
            value={activeParts.year}
            suffix={c.yearSuffix}
            onChange={(year) => emitParts({ ...activeParts, year })}
            prevAria={c.prevAria(c.yearLabel)}
            nextAria={c.nextAria(c.yearLabel)}
            testIdPrefix={testIdPrefix}
            unitKey="year"
          />

          <DialWheelColumn
            label={c.monthLabel}
            options={monthOptions}
            value={activeParts.month}
            suffix={c.monthSuffix}
            padTwo={lang === 'en'}
            onChange={(month) => emitParts({ ...activeParts, month })}
            prevAria={c.prevAria(c.monthLabel)}
            nextAria={c.nextAria(c.monthLabel)}
            testIdPrefix={testIdPrefix}
            unitKey="month"
          />

          <DialWheelColumn
            label={c.dayLabel}
            options={dayOptions}
            value={activeParts.day}
            suffix={c.daySuffix}
            padTwo={lang === 'en'}
            onChange={(day) => emitParts({ ...activeParts, day })}
            prevAria={c.prevAria(c.dayLabel)}
            nextAria={c.nextAria(c.dayLabel)}
            testIdPrefix={testIdPrefix}
            unitKey="day"
          />
        </div>
      </div>

      <p className="mt-2 text-center text-[10px] text-slate-500 dark:text-slate-400">
        {c.scrollHint}
      </p>

      {/* Footer Actions */}
      {showFooterActions && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/10 pt-2.5 dark:border-white/10">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid={`${testIdPrefix}-today-btn`}
              onClick={() =>
                emitParts({ year: today.year, month: today.month, day: today.day })
              }
              className="nein-lg-dial-pill-btn inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap cursor-pointer"
            >
              {c.today}
            </button>

            {onClear && (
              <button
                type="button"
                data-testid={`${testIdPrefix}-clear-btn`}
                onClick={onClear}
                className="nein-lg-dial-pill-btn inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>{c.clear}</span>
              </button>
            )}
          </div>

          {onConfirm && (
            <button
              type="button"
              data-testid={`${testIdPrefix}-confirm-btn`}
              onClick={() => onConfirm(activeYmd)}
              className="nein-lg-dial-primary-btn inline-flex items-center justify-center rounded-full bg-[var(--nein-accent)] px-4 py-1.5 text-[11px] font-bold text-[var(--nein-accent-contrast)] whitespace-nowrap cursor-pointer"
            >
              {confirmLabel ?? c.apply}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

interface LiquidGlassDateFieldProps {
  id: string;
  label: string;
  value: string;
  lang: AppLanguage;
  isOpen: boolean;
  onToggle: () => void;
  onClear?: () => void;
  testId?: string;
}

export function LiquidGlassDateField({
  id,
  label,
  value,
  lang,
  isOpen,
  onToggle,
  onClear,
  testId,
}: LiquidGlassDateFieldProps) {
  const c = DIAL_COPY[lang] ?? DIAL_COPY.ja;
  const formatted = formatDialTriggerValue(value, lang);

  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="mb-1 block text-[10px] font-medium text-slate-600 dark:text-slate-400"
      >
        {label}
      </label>
      <div className="relative flex items-center">
        <button
          id={id}
          type="button"
          data-testid={testId}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          onClick={onToggle}
          className={`nein-lg-date-trigger flex w-full items-center justify-between gap-1.5 rounded-full px-2.5 py-1.5 font-mono text-[11px] tabular-nums transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--nein-accent)] ${
            isOpen
              ? 'nein-lg-date-trigger-active text-[var(--nein-accent-text)] font-bold'
              : formatted
                ? 'text-slate-900 dark:text-slate-100 font-semibold'
                : 'text-slate-500 dark:text-slate-400'
          } ${formatted && onClear ? 'pr-7' : ''}`}
        >
          <span className="truncate">{formatted || c.unsetPlaceholder}</span>
          {!formatted && (
            <Calendar className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
          )}
        </button>

        {formatted && onClear && (
          <button
            type="button"
            aria-label={c.clearDateAria}
            onClick={(e) => {
              e.stopPropagation();
              onClear();
            }}
            className="absolute right-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/15 dark:hover:text-white cursor-pointer"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
