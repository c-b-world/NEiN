import type { FeedHealthStatus, SourceHealthRecord } from '../types/disaster';
import { NEIN_APP_VERSION } from './accessibilitySettings';
import type { AppLanguage } from './i18n';

export type FreshnessLevel = 'fresh' | 'aging' | 'stale' | 'unknown';

export interface CategoryFreshnessEntry {
  id: string;
  label: Record<AppLanguage, string>;
  sourceName: string;
  status: FeedHealthStatus;
  publishedAt: string | null;
  receivedAt: string | null;
  ageSec: number | null;
  freshness: FreshnessLevel;
  cacheHit: boolean;
  errorMessage: string | null;
}

export interface ClientErrorLogEntry {
  timestampIso: string;
  source: 'window.error' | 'unhandledrejection' | 'api' | 'runtime';
  message: string;
}

export interface SystemDiagnosticsReport {
  generatedAtIso: string;
  appVersion: string;
  online: boolean;
  browserInfo: string;
  platform: string;
  viewport: string;
  devicePixelRatio: number | null;
  webglSupport: string;
  speechSupport: string;
  speechVoiceCount: number | null;
  notificationPermission: string;
  vibrationSupport: string;
  localStorageUsage: string;
  localStorageKeyCount: number | null;
  cacheState: string;
  measuredFps: number | null;
  autoLightweightLevel: 0 | 1 | 2;
  safeModeEnabled: boolean;
  uiStyle: string;
  colorVisionMode: string;
  apiSummary: {
    total: number;
    normal: number;
    error: number;
    unsupported: number;
    records: Array<{
      id: string;
      provider: string;
      status: FeedHealthStatus;
      latencyMs: number | null;
      lastFetchedAt: string | null;
      publishedAt: string | null;
      cacheHit: boolean;
      errorMessage: string | null;
    }>;
  };
  recentErrors: ClientErrorLogEntry[];
}

const MAX_CLIENT_ERROR_LOGS = 30;
const clientErrorRingBuffer: ClientErrorLogEntry[] = [];

function sanitizeErrorMessage(raw: unknown): string {
  const str = String(raw ?? 'Unknown error')
    .replace(/https?:\/\/[^\s]*?(key|token|secret)=[^\s&]+/gi, '[redacted-url]')
    .slice(0, 240);
  return str || 'Unknown error';
}

export function recordClientError(
  source: ClientErrorLogEntry['source'],
  message: unknown,
): void {
  clientErrorRingBuffer.unshift({
    timestampIso: new Date().toISOString(),
    source,
    message: sanitizeErrorMessage(message),
  });
  if (clientErrorRingBuffer.length > MAX_CLIENT_ERROR_LOGS) {
    clientErrorRingBuffer.length = MAX_CLIENT_ERROR_LOGS;
  }
}

export function getClientErrorLogs(): ClientErrorLogEntry[] {
  return [...clientErrorRingBuffer];
}

export function clearClientErrorLogs(): void {
  clientErrorRingBuffer.length = 0;
}

/**
 * Evaluates data freshness per disaster category based on real SourceHealthRecord telemetry.
 * Strictly distinguishes between "healthy / no active bulletin" vs "fetch failed / disconnected".
 */
export function evaluateCategoryFreshness(
  sources: SourceHealthRecord[],
  nowMs: number = Date.now(),
): CategoryFreshnessEntry[] {
  const byId = new Map(sources.map((s) => [s.id, s]));

  const groups: Array<{
    id: string;
    label: Record<AppLanguage, string>;
    sourceIds: string[];
    staleThresholdSec: number;
  }> = [
    {
      id: 'quake',
      label: { ja: '地震情報', en: 'Earthquakes', zh: '地震信息', ko: '지진 정보' },
      sourceIds: ['p2p_rest', 'jma_quake'],
      staleThresholdSec: 180,
    },
    {
      id: 'eew',
      label: { ja: '緊急地震速報 (WS)', en: 'EEW Stream (WS)', zh: '紧急地震速报 (WS)', ko: '긴급지진속보 (WS)' },
      sourceIds: ['p2p_ws'],
      staleThresholdSec: 120,
    },
    {
      id: 'tsunami',
      label: { ja: '津波情報', en: 'Tsunami Bulletins', zh: '海啸信息', ko: '쓰나미 정보' },
      sourceIds: ['jma_tsunami'],
      staleThresholdSec: 300,
    },
    {
      id: 'weather',
      label: { ja: '天気予報・気象警報', en: 'Weather & Warnings', zh: '天气与气象警报', ko: '날씨・기상특보' },
      sourceIds: ['jma_forecast_warning', 'jma_amedas'],
      staleThresholdSec: 600,
    },
    {
      id: 'radar',
      label: { ja: '雨雲レーダー・キキクル', en: 'Radar & Kikikuru', zh: '雷达与危险度分布', ko: '레이더・키키쿠루' },
      sourceIds: ['jma_radar_kikikuru'],
      staleThresholdSec: 600,
    },
    {
      id: 'volcano_typhoon',
      label: { ja: '火山・台風・JMAXML', en: 'Volcano, Typhoon & XML', zh: '火山・台风・XML', ko: '화산・태풍・XML' },
      sourceIds: ['jma_typhoon_volcano', 'jma_xml_feeds'],
      staleThresholdSec: 600,
    },
    {
      id: 'environment',
      label: { ja: '大気質・海洋波浪', en: 'Air Quality & Marine', zh: '空气质量与海洋', ko: '대기질・해양' },
      sourceIds: ['openmeteo_suite'],
      staleThresholdSec: 900,
    },
  ];

  return groups.map((group) => {
    const matched = group.sourceIds
      .map((sid) => byId.get(sid))
      .filter((s): s is SourceHealthRecord => Boolean(s));

    const primary = matched[0];
    if (!primary) {
      return {
        id: group.id,
        label: group.label,
        sourceName: '取得不可',
        status: 'unfetched',
        publishedAt: null,
        receivedAt: null,
        ageSec: null,
        freshness: 'unknown',
        cacheHit: false,
        errorMessage: null,
      };
    }

    // Pick freshest fetched timestamp across group sources
    let latestFetch: Date | null = null;
    let publishedAt: string | null = null;
    let cacheHit = false;
    let errorMessage: string | null = null;
    let effectiveStatus: FeedHealthStatus = primary.status;

    for (const src of matched) {
      if (src.lastFetchedAt && (!latestFetch || src.lastFetchedAt.getTime() > latestFetch.getTime())) {
        latestFetch = src.lastFetchedAt;
      }
      if (src.publishedAt && !publishedAt) {
        publishedAt = src.publishedAt;
      }
      if (src.cacheHit) cacheHit = true;
      if (src.errorMessage && !errorMessage) errorMessage = src.errorMessage;
      if (src.status === 'normal' && effectiveStatus !== 'normal') {
        effectiveStatus = 'normal';
      }
    }

    const ageSec = latestFetch ? Math.max(0, Math.round((nowMs - latestFetch.getTime()) / 1000)) : null;

    let freshness: FreshnessLevel = 'unknown';
    if (effectiveStatus === 'fetch_failed' || effectiveStatus === 'disconnected') {
      freshness = 'stale';
    } else if (ageSec !== null) {
      if (ageSec <= group.staleThresholdSec) freshness = 'fresh';
      else if (ageSec <= group.staleThresholdSec * 2) freshness = 'aging';
      else freshness = 'stale';
    } else if (effectiveStatus === 'normal') {
      freshness = 'fresh';
    }

    return {
      id: group.id,
      label: group.label,
      sourceName: matched.map((m) => m.attribution).join(' / '),
      status: effectiveStatus,
      publishedAt,
      receivedAt: latestFetch ? latestFetch.toISOString() : null,
      ageSec,
      freshness,
      cacheHit,
      errorMessage,
    };
  });
}

export function detectWebGLSupport(): string {
  if (typeof document === 'undefined') return '取得不可';
  try {
    const canvas = document.createElement('canvas');
    const gl2 = canvas.getContext('webgl2');
    if (gl2) return 'WebGL2 対応';
    const gl1 = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (gl1) return 'WebGL1 対応';
    return '利用不可（CSS代替で動作）';
  } catch {
    return '利用不可（CSS代替で動作）';
  }
}

export function measureLocalStorageUsage(): { text: string; keyCount: number | null; bytes: number | null } {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { text: '取得不可', keyCount: null, bytes: null };
  }
  try {
    let totalBytes = 0;
    const len = window.localStorage.length;
    for (let i = 0; i < len; i += 1) {
      const k = window.localStorage.key(i);
      if (!k) continue;
      const v = window.localStorage.getItem(k) ?? '';
      totalBytes += (k.length + v.length) * 2;
    }
    const kb = (totalBytes / 1024).toFixed(1);
    return { text: `${kb} KB (${len} keys)`, keyCount: len, bytes: totalBytes };
  } catch {
    return { text: '取得不可', keyCount: null, bytes: null };
  }
}

/**
 * Collects ONLY real, browser-measurable diagnostics (Section 24).
 * Never emits synthetic/placeholder measurements; marks unavailable fields as "取得不可".
 */
export function collectSystemDiagnostics(input: {
  sources: SourceHealthRecord[];
  isOnline: boolean;
  measuredFps: number | null;
  autoLightweightLevel: 0 | 1 | 2;
  safeModeEnabled: boolean;
  uiStyle: string;
  colorVisionMode: string;
  hasCachedQuakes: boolean;
  hasCachedWeather: boolean;
}): SystemDiagnosticsReport {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const win = typeof window !== 'undefined' ? window : null;

  const speechAvailable =
    win !== null && 'speechSynthesis' in win && typeof win.SpeechSynthesisUtterance !== 'undefined';
  let speechVoiceCount: number | null = null;
  if (speechAvailable && win?.speechSynthesis) {
    try {
      speechVoiceCount = win.speechSynthesis.getVoices().length;
    } catch {
      speechVoiceCount = null;
    }
  }

  let notificationPermission = '非対応 / 取得不可';
  if (win && 'Notification' in win && typeof win.Notification !== 'undefined') {
    notificationPermission = win.Notification.permission;
  }

  const vibrationSupported = nav !== null && typeof nav.vibrate === 'function';
  const storage = measureLocalStorageUsage();

  const normalCount = input.sources.filter((s) => s.status === 'normal').length;
  const errorCount = input.sources.filter(
    (s) => s.status === 'fetch_failed' || s.status === 'disconnected',
  ).length;
  const unsupportedCount = input.sources.filter((s) => s.status === 'unsupported').length;

  return {
    generatedAtIso: new Date().toISOString(),
    appVersion: NEIN_APP_VERSION,
    online: input.isOnline,
    browserInfo: nav?.userAgent ? nav.userAgent.slice(0, 140) : '取得不可',
    platform: nav?.platform || '取得不可',
    viewport: win ? `${win.innerWidth}×${win.innerHeight}` : '取得不可',
    devicePixelRatio: win && Number.isFinite(win.devicePixelRatio) ? win.devicePixelRatio : null,
    webglSupport: detectWebGLSupport(),
    speechSupport: speechAvailable
      ? `利用可能 (${speechVoiceCount !== null ? `${speechVoiceCount} voices` : '取得不可'})`
      : '利用不可',
    speechVoiceCount,
    notificationPermission,
    vibrationSupport: vibrationSupported ? 'API対応（端末依存）' : '非対応',
    localStorageUsage: storage.text,
    localStorageKeyCount: storage.keyCount,
    cacheState: `QuakeCache: ${input.hasCachedQuakes ? 'あり' : 'なし'} / WeatherCache: ${
      input.hasCachedWeather ? 'あり' : 'なし'
    }`,
    measuredFps: input.measuredFps,
    autoLightweightLevel: input.autoLightweightLevel,
    safeModeEnabled: input.safeModeEnabled,
    uiStyle: input.uiStyle,
    colorVisionMode: input.colorVisionMode,
    apiSummary: {
      total: input.sources.length,
      normal: normalCount,
      error: errorCount,
      unsupported: unsupportedCount,
      records: input.sources.map((s) => ({
        id: s.id,
        provider: s.provider,
        status: s.status,
        latencyMs: s.latencyMs,
        lastFetchedAt: s.lastFetchedAt ? s.lastFetchedAt.toISOString() : null,
        publishedAt: s.publishedAt,
        cacheHit: s.cacheHit,
        errorMessage: s.errorMessage,
      })),
    },
    recentErrors: getClientErrorLogs(),
  };
}

export function formatDiagnosticsAsText(report: SystemDiagnosticsReport): string {
  const lines = [
    '========================================',
    'NEiN System Diagnostics Report',
    '========================================',
    `Generated At      : ${report.generatedAtIso}`,
    `NEiN Version      : ${report.appVersion}`,
    `Network Online    : ${report.online ? 'ONLINE' : 'OFFLINE'}`,
    `UI Style          : ${report.uiStyle}${report.safeModeEnabled ? ' (SAFE MODE ACTIVE)' : ''}`,
    `Color Vision Mode : ${report.colorVisionMode}`,
    `Browser           : ${report.browserInfo}`,
    `Platform          : ${report.platform}`,
    `Viewport / DPR    : ${report.viewport} (DPR: ${report.devicePixelRatio ?? '取得不可'})`,
    `WebGL             : ${report.webglSupport}`,
    `Speech Synthesis  : ${report.speechSupport}`,
    `Notification Perm : ${report.notificationPermission}`,
    `Vibration API     : ${report.vibrationSupport}`,
    `localStorage      : ${report.localStorageUsage}`,
    `Local Cache       : ${report.cacheState}`,
    `Measured FPS      : ${report.measuredFps !== null ? `${report.measuredFps} fps` : '取得不可'}`,
    `Auto-Lightweight  : Level ${report.autoLightweightLevel}`,
    '',
    `API Health Summary: Normal=${report.apiSummary.normal} / Error=${report.apiSummary.error} / Unsupported=${report.apiSummary.unsupported} / Total=${report.apiSummary.total}`,
    ...report.apiSummary.records.map(
      (r) =>
        `  - ${r.id} [${r.status}] latency=${r.latencyMs ?? 'N/A'}ms cache=${r.cacheHit} last=${
          r.lastFetchedAt ?? 'N/A'
        }${r.errorMessage ? ` err="${r.errorMessage}"` : ''}`,
    ),
    '',
    `Recent Client Errors (${report.recentErrors.length}):`,
    ...(report.recentErrors.length === 0
      ? ['  (none)']
      : report.recentErrors.map((e) => `  - [${e.timestampIso}] (${e.source}) ${e.message}`)),
  ];
  return lines.join('\n');
}

export function formatDiagnosticsAsJson(report: SystemDiagnosticsReport): string {
  return JSON.stringify(report, null, 2);
}
