import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, ExternalLink, Search, Volume2, X } from 'lucide-react';
import { DISASTER_GLOSSARY, type GlossaryEntry } from '../../utils/easyJapanese';
import type { AppLanguage } from '../../utils/i18n';

interface DisasterGlossaryDrawerProps {
  open: boolean;
  initialTermId?: string | null;
  lang: AppLanguage;
  hasActiveEmergency: boolean;
  onClose: () => void;
  onSpeakText?: (text: string) => void;
}

const CATEGORY_LABELS: Record<'all' | GlossaryEntry['category'], Record<AppLanguage, string>> = {
  all: { ja: 'すべて', en: 'All', zh: '全部', ko: '전체' },
  quake: { ja: '地震', en: 'Earthquake', zh: '地震', ko: '지진' },
  tsunami: { ja: '津波', en: 'Tsunami', zh: '海啸', ko: '쓰나미' },
  weather: { ja: '気象・大雨', en: 'Weather', zh: '气象/暴雨', ko: '기상/호우' },
  volcano: { ja: '火山', en: 'Volcano', zh: '火山', ko: '화산' },
  evacuation: { ja: '避難行動', en: 'Evacuation', zh: '避难行动', ko: '대피 행동' },
};

const DRAWER_COPY: Record<
  AppLanguage,
  {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    easyLabel: string;
    detailLabel: string;
    sourceLabel: string;
    speakBtn: string;
    emergencyYieldNote: string;
    empty: string;
  }
> = {
  ja: {
    title: '防災用語解説（公式基準）',
    subtitle: '気象庁・内閣府・消防庁の定義に基づく防災用語ガイド',
    searchPlaceholder: '用語を検索（例：震度、キキクル、線状降水帯）',
    easyLabel: 'やさしい解説',
    detailLabel: '補足・行動のポイント',
    sourceLabel: '参照元',
    speakBtn: '読み上げる',
    emergencyYieldNote: '緊急情報が表示中のため、解説パネルは緊急アラートを覆わない位置に配置しています。',
    empty: '一致する防災用語が見つかりませんでした。',
  },
  en: {
    title: 'Disaster Glossary (Official Definitions)',
    subtitle: 'Authoritative Japanese disaster terminology from JMA & Cabinet Office',
    searchPlaceholder: 'Search terms (e.g., Shindo, Kikikuru, Tsunami)',
    easyLabel: 'Plain Explanation',
    detailLabel: 'Context & Guidance',
    sourceLabel: 'Official Source',
    speakBtn: 'Read Aloud',
    emergencyYieldNote: 'An emergency alert is active; this glossary is docked so it never blocks critical alerts.',
    empty: 'No matching glossary entries found.',
  },
  zh: {
    title: '防灾术语词典（官方标准）',
    subtitle: '依据日本气象厅・内阁府・消防厅官方定义整理的防灾术语',
    searchPlaceholder: '搜索术语（如：震度、Kikikuru、海啸）',
    easyLabel: '简明说明',
    detailLabel: '补充与应对要点',
    sourceLabel: '官方来源',
    speakBtn: '朗读',
    emergencyYieldNote: '当前有紧急警报生效，词典已避让显示以防遮挡关键信息。',
    empty: '未找到匹配的防灾术语。',
  },
  ko: {
    title: '방재 용어 해설 (공식 기준)',
    subtitle: '일본 기상청・내각부・소방청 정의 기반 방재 용어 가이드',
    searchPlaceholder: '용어 검색 (예: 진도, 키키쿠루, 쓰나미)',
    easyLabel: '쉬운 설명',
    detailLabel: '보충 및 행동 요령',
    sourceLabel: '공식 출처',
    speakBtn: '음성 읽기',
    emergencyYieldNote: '긴급 경보가 활성화되어 있어 중요 알림을 가리지 않는 위치에 표시됩니다.',
    empty: '일치하는 방재 용어가 없습니다.',
  },
};

export const DisasterGlossaryDrawer: React.FC<DisasterGlossaryDrawerProps> = ({
  open,
  initialTermId,
  lang,
  hasActiveEmergency,
  onClose,
  onSpeakText,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | GlossaryEntry['category']>('all');
  const [selectedId, setSelectedId] = useState<string>(initialTermId || DISASTER_GLOSSARY[0].id);

  useEffect(() => {
    if (open && initialTermId) {
      setSelectedId(initialTermId);
      setCategory('all');
      setQuery('');
    }
  }, [open, initialTermId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DISASTER_GLOSSARY.filter((entry) => {
      if (category !== 'all' && entry.category !== category) return false;
      if (!q) return true;
      return (
        entry.term.toLowerCase().includes(q) ||
        entry.reading.toLowerCase().includes(q) ||
        entry.shortLabel[lang].toLowerCase().includes(q) ||
        entry.easyExplanation[lang].toLowerCase().includes(q)
      );
    });
  }, [query, category, lang]);

  const activeEntry = useMemo(
    () => filtered.find((e) => e.id === selectedId) || DISASTER_GLOSSARY.find((e) => e.id === selectedId) || filtered[0] || null,
    [filtered, selectedId],
  );

  if (!open) return null;

  const copy = DRAWER_COPY[lang];

  // Lower z-index than emergency focus/EEW modals (z-[9000+]) so glossary NEVER obscures critical alerts
  return (
    <div
      className={`fixed inset-x-0 bottom-0 sm:inset-auto sm:right-4 sm:bottom-4 z-[3500] w-full sm:w-[680px] max-w-[100vw] max-h-[82vh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-[var(--nein-border)] bg-[var(--nein-surface)] shadow-2xl overflow-hidden`}
      role="dialog"
      aria-modal="false"
      aria-label={copy.title}
      data-testid="disaster-glossary-drawer"
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--nein-border-subtle)] bg-[var(--nein-sub)]">
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className="w-5 h-5 text-[var(--nein-accent)] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">{copy.title}</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{copy.subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center justify-center p-1.5 rounded-lg border border-[var(--nein-border)] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {hasActiveEmergency && (
        <div className="px-4 py-2 text-xs font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-b border-amber-300 dark:border-amber-800">
          {copy.emergencyYieldNote}
        </div>
      )}

      <div className="px-4 py-2.5 border-b border-[var(--nein-border-subtle)] space-y-2 bg-[var(--nein-surface)]">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.searchPlaceholder}
            className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-[var(--nein-border)] bg-[var(--nein-sub)] text-slate-900 dark:text-slate-100"
          />
        </div>
        <div className="flex flex-wrap gap-1.5" role="tablist">
          {(['all', 'quake', 'tsunami', 'weather', 'volcano', 'evacuation'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              onClick={() => setCategory(cat)}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors ${
                category === cat
                  ? 'bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)] border-[var(--nein-accent)]'
                  : 'bg-[var(--nein-sub)] text-slate-700 dark:text-slate-300 border-[var(--nein-border)] hover:border-[var(--nein-accent)]'
              }`}
            >
              {CATEGORY_LABELS[cat][lang]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 flex-1 min-h-0 overflow-hidden">
        <div className="sm:col-span-5 border-b sm:border-b-0 sm:border-r border-[var(--nein-border-subtle)] overflow-y-auto max-h-48 sm:max-h-none divide-y divide-[var(--nein-border-subtle)]">
          {filtered.length === 0 ? (
            <div className="p-4 text-xs text-slate-500">{copy.empty}</div>
          ) : (
            filtered.map((entry) => {
              const isSelected = activeEntry?.id === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setSelectedId(entry.id)}
                  className={`w-full text-left px-3.5 py-2.5 transition-colors ${
                    isSelected
                      ? 'bg-[var(--nein-accent-soft)] border-l-4 border-l-[var(--nein-accent)]'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {entry.term}
                    <span className="ml-1.5 text-[11px] font-normal text-slate-500 dark:text-slate-400">
                      （{entry.reading}）
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                    {entry.shortLabel[lang]}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="sm:col-span-7 p-4 overflow-y-auto space-y-3">
          {activeEntry && (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                    <ruby>
                      {activeEntry.term}
                      <rp>（</rp>
                      <rt className="text-slate-500">{activeEntry.reading}</rt>
                      <rp>）</rp>
                    </ruby>
                  </h3>
                  <p className="text-xs font-semibold text-[var(--nein-accent-text)] mt-0.5">
                    {activeEntry.shortLabel[lang]}
                  </p>
                </div>
                {onSpeakText && (
                  <button
                    type="button"
                    onClick={() =>
                      onSpeakText(`${activeEntry.term}。${activeEntry.easyExplanation[lang]} ${activeEntry.detail[lang]}`)
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[var(--nein-border)] bg-[var(--nein-sub)] text-slate-800 dark:text-slate-100 hover:border-[var(--nein-accent)] shrink-0"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    {copy.speakBtn}
                  </button>
                )}
              </div>

              <div className="p-3 rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {copy.easyLabel}
                </div>
                <p className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
                  {activeEntry.easyExplanation[lang]}
                </p>
              </div>

              <div className="p-3 rounded-xl border border-[var(--nein-border-subtle)] space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {copy.detailLabel}
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {activeEntry.detail[lang]}
                </p>
              </div>

              <div className="pt-1 flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span>
                  {copy.sourceLabel}: <strong>{activeEntry.sourceLabel}</strong>
                </span>
                <a
                  href={activeEntry.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--nein-accent-text)] hover:underline shrink-0"
                >
                  JMA / Official
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
