import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  HelpCircle,
  Loader2,
  RefreshCw,
  ServerCrash,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { FeedHealthStatus, SourceHealthRecord } from '../../types/disaster';
import type { ColorVisionMode } from '../../utils/colorVision';
import type { AppLanguage } from '../../utils/i18n';
import { getExtendedMessages } from '../../utils/i18nExtended';
import {
  type FreshnessLevel,
  clearClientErrorLogs,
  collectSystemDiagnostics,
  evaluateCategoryFreshness,
  formatDiagnosticsAsJson,
  formatDiagnosticsAsText,
} from '../../utils/systemDiagnostics';
import { formatJstClock, formatJstTimestamp } from '../../utils/weatherParser';

interface SystemStatusPanelProps {
  lang: AppLanguage;
  sources: SourceHealthRecord[];
  onRecheckAll: () => void;
  isOnline?: boolean;
  measuredFps?: number | null;
  autoLightweightLevel?: 0 | 1 | 2;
  safeModeEnabled?: boolean;
  uiStyle?: string;
  colorVisionMode?: ColorVisionMode;
  hasCachedQuakes?: boolean;
  hasCachedWeather?: boolean;
}

const STATUS_STYLE: Record<FeedHealthStatus, string> = {
  normal: 'bg-emerald-500/15 text-emerald-800 border-emerald-500/50 dark:text-emerald-300',
  connecting: 'bg-sky-500/15 text-sky-800 border-sky-500/50 dark:text-sky-300',
  updating: 'bg-sky-500/15 text-sky-800 border-sky-500/50 dark:text-sky-300',
  delayed: 'bg-amber-500/15 text-amber-900 border-amber-500/60 dark:text-amber-200',
  disconnected: 'bg-red-500/15 text-red-800 border-red-500/60 dark:text-red-300',
  fetch_failed: 'bg-red-500/15 text-red-800 border-red-500/60 dark:text-red-300',
  unfetched: 'bg-slate-500/15 text-slate-700 border-slate-500/50 dark:text-slate-300',
  unsupported: 'bg-amber-500/15 text-amber-900 border-amber-500/60 dark:text-amber-200',
  maintenance: 'bg-purple-500/15 text-purple-800 border-purple-500/50 dark:text-purple-300',
  expired: 'bg-amber-500/15 text-amber-900 border-amber-500/60 dark:text-amber-200',
};

const FRESHNESS_BADGE: Record<FreshnessLevel, { cls: string; label: Record<AppLanguage, string> }> = {
  fresh: {
    cls: 'bg-emerald-500/15 text-emerald-800 border-emerald-500/50 dark:text-emerald-300',
    label: { ja: '最新', en: 'Fresh', zh: '最新', ko: '최신' },
  },
  aging: {
    cls: 'bg-amber-500/15 text-amber-900 border-amber-500/60 dark:text-amber-200',
    label: { ja: 'やや経過', en: 'Aging', zh: '稍有延迟', ko: '경과 주의' },
  },
  stale: {
    cls: 'bg-red-500/15 text-red-800 border-red-500/60 dark:text-red-300',
    label: { ja: '遅延 / 未更新', en: 'Stale / Error', zh: '过期/异常', ko: '지연/오류' },
  },
  unknown: {
    cls: 'bg-slate-500/15 text-slate-700 border-slate-500/50 dark:text-slate-300',
    label: { ja: '未取得', en: 'Pending', zh: '未获取', ko: '미수신' },
  },
};

function renderStatusIcon(status: FeedHealthStatus) {
  switch (status) {
    case 'normal':
      return <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'connecting':
    case 'updating':
      return <Loader2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'delayed':
    case 'unsupported':
    case 'expired':
      return <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case 'disconnected':
    case 'fetch_failed':
      return <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    default:
      return <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
}

export function SystemStatusPanel({
  lang,
  sources,
  onRecheckAll,
  isOnline = true,
  measuredFps = null,
  autoLightweightLevel = 0,
  safeModeEnabled = false,
  uiStyle = 'classic',
  colorVisionMode = 'standard',
  hasCachedQuakes = false,
  hasCachedWeather = false,
}: SystemStatusPanelProps) {
  const ext = getExtendedMessages(lang);
  const [diagNonce, setDiagNonce] = useState(0);

  const freshnessRows = useMemo(
    () => evaluateCategoryFreshness(sources),
    [sources, diagNonce],
  );

  const diagnostics = useMemo(
    () =>
      collectSystemDiagnostics({
        sources,
        isOnline,
        measuredFps,
        autoLightweightLevel,
        safeModeEnabled,
        uiStyle,
        colorVisionMode,
        hasCachedQuakes,
        hasCachedWeather,
      }),
    [
      sources,
      isOnline,
      measuredFps,
      autoLightweightLevel,
      safeModeEnabled,
      uiStyle,
      colorVisionMode,
      hasCachedQuakes,
      hasCachedWeather,
      diagNonce,
    ],
  );

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5" data-testid="system-status-panel">
      {/* 1. API Connection Monitor (Section 17) */}
      <section
        aria-label={ext.statusPanel.title}
        className="rounded-xl border border-[var(--nein-border)] bg-[var(--nein-surface)] p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--nein-border-subtle)] pb-3">
          <div>
            <div className="flex items-center gap-2">
              <ServerCrash className="h-4 w-4 text-[var(--nein-accent-text)]" aria-hidden="true" />
              <h1 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                {ext.statusPanel.title}
              </h1>
            </div>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {ext.statusPanel.subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              onRecheckAll();
              setDiagNonce((n) => n + 1);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--nein-accent-border)] bg-[var(--nein-accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--nein-accent-text)] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{ext.statusPanel.recheckAll}</span>
          </button>
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/60 bg-amber-500/10 p-3 text-xs text-amber-950 dark:text-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <span>{ext.statusPanel.noSafeFallbackWarning}</span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--nein-border)] text-[11px] text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3 font-semibold">{ext.statusPanel.colSource}</th>
                <th className="py-2 px-2 font-semibold">{ext.statusPanel.colStatus}</th>
                <th className="py-2 px-2 font-semibold">{ext.statusPanel.colPublished}</th>
                <th className="py-2 px-2 font-semibold">{ext.statusPanel.colFetched}</th>
                <th className="py-2 px-2 font-semibold">{ext.statusPanel.colInterval}</th>
                <th className="py-2 pl-2 font-semibold">{ext.statusPanel.colLatency}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--nein-border-subtle)]">
              {sources.map((src) => (
                <tr key={src.id} className="align-top">
                  <td className="py-2.5 pr-3">
                    <div className="font-bold text-slate-900 dark:text-slate-100">
                      {src.name[lang]}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {src.provider} ·{' '}
                      <a
                        href={src.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--nein-accent-text)] hover:underline"
                      >
                        {ext.common.openOfficialSite}
                      </a>
                    </div>
                    {src.errorMessage && (
                      <div className="mt-1 text-[11px] font-medium text-red-600 dark:text-red-400">
                        {src.errorMessage}
                      </div>
                    )}
                    {src.note && (
                      <div className="mt-1 text-[11px] text-amber-800 dark:text-amber-200">
                        {src.note[lang]}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-2 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-bold ${STATUS_STYLE[src.status]}`}
                    >
                      {renderStatusIcon(src.status)}
                      <span>{ext.statusLabels[src.status]}</span>
                    </span>
                  </td>
                  <td className="py-2.5 px-2 font-mono text-[11px] text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {src.publishedAt ? formatJstTimestamp(src.publishedAt) : '--'}
                  </td>
                  <td className="py-2.5 px-2 font-mono text-[11px] text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {src.lastFetchedAt ? `${formatJstClock(src.lastFetchedAt)} JST` : '--'}
                  </td>
                  <td className="py-2.5 px-2 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {src.intervalSec ? `${src.intervalSec}s` : 'Event'}
                  </td>
                  <td className="py-2.5 pl-2 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {src.latencyMs !== null ? `${src.latencyMs}ms` : '--'}
                    {src.cacheHit ? ` (${ext.common.cacheHit})` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. Data Freshness Monitor (Section 18) */}
      <section
        aria-label="Data Freshness Monitor"
        data-testid="data-freshness-monitor"
        className="rounded-xl border border-[var(--nein-border)] bg-[var(--nein-surface)] p-4 sm:p-5 space-y-3"
      >
        <div className="flex items-center gap-2 border-b border-[var(--nein-border-subtle)] pb-2.5">
          <Clock className="h-4 w-4 text-[var(--nein-accent-text)]" aria-hidden="true" />
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
            {lang === 'ja' ? 'データ鮮度モニター（種別別経過時間・キャッシュ判定）' : 'Data Freshness Monitor'}
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--nein-border)] text-[11px] text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3 font-semibold">{lang === 'ja' ? 'カテゴリ' : 'Category'}</th>
                <th className="py-2 px-2 font-semibold">{lang === 'ja' ? '鮮度状態' : 'Freshness'}</th>
                <th className="py-2 px-2 font-semibold">{lang === 'ja' ? '最終受信' : 'Last Received'}</th>
                <th className="py-2 px-2 font-semibold">{lang === 'ja' ? '経過時間' : 'Elapsed'}</th>
                <th className="py-2 px-2 font-semibold">{lang === 'ja' ? 'データ元 / キャッシュ' : 'Source / Cache'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--nein-border-subtle)]">
              {freshnessRows.map((row) => {
                const badge = FRESHNESS_BADGE[row.freshness];
                return (
                  <tr key={row.id}>
                    <td className="py-2 pr-3 font-bold text-slate-900 dark:text-slate-100">
                      {row.label[lang]}
                    </td>
                    <td className="py-2 px-2 whitespace-nowrap">
                      <span className={`inline-block rounded border px-2 py-0.5 text-[11px] font-bold ${badge.cls}`}>
                        {badge.label[lang]}
                      </span>
                    </td>
                    <td className="py-2 px-2 font-mono text-[11px]">
                      {row.receivedAt ? formatJstTimestamp(row.receivedAt) : '未取得'}
                    </td>
                    <td className="py-2 px-2 font-mono text-[11px] tabular-nums">
                      {row.ageSec !== null ? `${row.ageSec}s` : '--'}
                    </td>
                    <td className="py-2 px-2 text-[11px] text-slate-600 dark:text-slate-300">
                      {row.sourceName}
                      {row.cacheHit && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-800 dark:text-amber-200 font-bold">
                          CACHE
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Real System Diagnostics & Local Export (Section 24) */}
      <section
        aria-label="System Diagnostics"
        data-testid="system-diagnostics-panel"
        className="rounded-xl border border-[var(--nein-border)] bg-[var(--nein-surface)] p-4 sm:p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--nein-border-subtle)] pb-2.5">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
              <Activity className="h-4 w-4 text-[var(--nein-accent-text)]" aria-hidden="true" />
              {lang === 'ja' ? 'システム診断情報（実測値のみ・外部送信なし）' : 'System Diagnostics (Measured Browser Data Only)'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              {lang === 'ja'
                ? '個人情報を含まず、端末内で実測可能な項目のみを表示します（取得不可項目は「取得不可」と明示）。'
                : 'Displays real measurable runtime diagnostics locally with zero PII or automatic upload.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="download-diag-txt-btn"
              onClick={() =>
                downloadFile(
                  formatDiagnosticsAsText(diagnostics),
                  `nein-diagnostics-${new Date().toISOString().slice(0, 10)}.txt`,
                  'text/plain;charset=utf-8',
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)] text-xs font-bold"
            >
              <Download className="w-3.5 h-3.5" />
              TXT
            </button>
            <button
              type="button"
              data-testid="download-diag-json-btn"
              onClick={() =>
                downloadFile(
                  formatDiagnosticsAsJson(diagnostics),
                  `nein-diagnostics-${new Date().toISOString().slice(0, 10)}.json`,
                  'application/json;charset=utf-8',
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-sub)] text-xs font-bold"
            >
              <Download className="w-3.5 h-3.5" />
              JSON
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {[
            ['NEiN Version', diagnostics.appVersion],
            ['Network', diagnostics.online ? 'ONLINE' : 'OFFLINE'],
            ['UI / Color Vision', `${diagnostics.uiStyle}${diagnostics.safeModeEnabled ? ' (SAFE)' : ''} / ${diagnostics.colorVisionMode}`],
            ['WebGL Support', diagnostics.webglSupport],
            ['Speech Synthesis', diagnostics.speechSupport],
            ['Notification Perm', diagnostics.notificationPermission],
            ['Vibration API', diagnostics.vibrationSupport],
            ['localStorage Usage', diagnostics.localStorageUsage],
            ['Local Cache', diagnostics.cacheState],
            ['Measured FPS', diagnostics.measuredFps !== null ? `${diagnostics.measuredFps} fps (Auto-Light Lv.${diagnostics.autoLightweightLevel})` : '計測中 / 取得不可'],
            ['Viewport / DPR', `${diagnostics.viewport} (DPR: ${diagnostics.devicePixelRatio ?? '取得不可'})`],
            ['API Summary', `Normal ${diagnostics.apiSummary.normal} / Error ${diagnostics.apiSummary.error} / Total ${diagnostics.apiSummary.total}`],
          ].map(([label, value]) => (
            <div
              key={label}
              className="p-2.5 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-sub)]"
            >
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{label}</div>
              <div className="mt-0.5 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 break-words">
                {value}
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-[var(--nein-border)] bg-[var(--nein-sub)] p-3 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="font-bold flex items-center gap-1.5 text-slate-900 dark:text-slate-100">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
              <span>
                {lang === 'ja'
                  ? `最近のクライアントエラーログ（${diagnostics.recentErrors.length}件）`
                  : `Recent Client Error Log (${diagnostics.recentErrors.length})`}
              </span>
            </div>
            {diagnostics.recentErrors.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearClientErrorLogs();
                  setDiagNonce((n) => n + 1);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline"
              >
                <Trash2 className="w-3 h-3" />
                {lang === 'ja' ? 'ログを消去' : 'Clear'}
              </button>
            )}
          </div>
          {diagnostics.recentErrors.length === 0 ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {lang === 'ja' ? 'クライアントエラーは記録されていません。' : 'No client errors recorded.'}
            </p>
          ) : (
            <ul className="space-y-1 font-mono text-[11px] max-h-36 overflow-y-auto">
              {diagnostics.recentErrors.map((err, i) => (
                <li key={i} className="text-red-700 dark:text-red-300 break-all">
                  [{err.timestampIso}] ({err.source}) {err.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
