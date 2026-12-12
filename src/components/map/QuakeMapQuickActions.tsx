import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Loader2,
  SlidersHorizontal,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { EEW556, JMAQuake551, P2PQuakeRecord } from '../../types/quake';
import type { ColorVisionMode } from '../../utils/colorVision';
import type { AppLanguage } from '../../utils/i18n';
import {
  buildMapImageFilename,
  copyPngBlobToClipboard,
  downloadPngBlob,
  notifyMapImageAction,
} from '../../utils/mapImageClipboard';
import {
  renderQuakeMapToCanvas,
  renderQuakeMapToPngAsync,
} from '../../utils/quakeMapCanvas';
import {
  type MapGenerationMode,
  type MapGeneratorSettings,
  buildMapRenderDocument,
  findMatchingEewForQuake,
  findMatchingQuakeForEew,
  isMapImageTriggerRecord,
  resolveEffectiveImageLanguage,
  resolveOutputDimensions,
} from '../../utils/quakeMapGenerator';

interface QuakeMapQuickActionsProps {
  lang: AppLanguage;
  record: JMAQuake551 | EEW556;
  records: P2PQuakeRecord[];
  settings: MapGeneratorSettings;
  colorVisionMode?: ColorVisionMode;
  onOpenGenerator: (record: JMAQuake551 | EEW556, mode: MapGenerationMode) => void;
  compact?: boolean;
}

const COPY: Record<
  AppLanguage,
  {
    sectionTitle: string;
    generateBtn: string;
    hidePreviewBtn: string;
    copyBtn: string;
    copiedBtn: string;
    downloadBtn: string;
    settingsBtn: string;
    copyFallbackHint: string;
    modeObserved: string;
    modeEew: string;
    modeCombined: string;
  }
> = {
  ja: {
    sectionTitle: '共有用 地震・速報マップ画像（NEiN MAP GENERATOR）',
    generateBtn: '地図画像を生成',
    hidePreviewBtn: 'プレビューを閉じる',
    copyBtn: '地図画像をコピー',
    copiedBtn: '画像をコピーしました',
    downloadBtn: 'PNGダウンロード',
    settingsBtn: '画像生成設定',
    copyFallbackHint:
      'この環境ではPNGクリップボードコピーに非対応のため、PNGダウンロードをご利用ください。',
    modeObserved: '観測震度',
    modeEew: 'EEW警報',
    modeCombined: '複合表示',
  },
  en: {
    sectionTitle: 'Shareable Seismic / EEW Map Image (NEiN MAP GENERATOR)',
    generateBtn: 'Generate Map Image',
    hidePreviewBtn: 'Hide Preview',
    copyBtn: 'Copy Map Image',
    copiedBtn: 'Image Copied',
    downloadBtn: 'Download PNG',
    settingsBtn: 'Image Settings',
    copyFallbackHint:
      'Clipboard PNG copy is unavailable in this environment — use Download PNG instead.',
    modeObserved: 'Observed',
    modeEew: 'EEW Warning',
    modeCombined: 'Combined',
  },
  zh: {
    sectionTitle: '可分享地震・速报地图图像（NEiN MAP GENERATOR）',
    generateBtn: '生成地图图像',
    hidePreviewBtn: '隐藏预览',
    copyBtn: '复制地图图像',
    copiedBtn: '已复制图像',
    downloadBtn: '下载PNG',
    settingsBtn: '图像生成设置',
    copyFallbackHint: '当前环境不支持PNG图像复制，请改用“下载PNG”。',
    modeObserved: '观测震度',
    modeEew: 'EEW警报',
    modeCombined: '复合显示',
  },
  ko: {
    sectionTitle: '공유용 지진·속보 지도 이미지 (NEiN MAP GENERATOR)',
    generateBtn: '지도 이미지 생성',
    hidePreviewBtn: '미리보기 닫기',
    copyBtn: '지도 이미지 복사',
    copiedBtn: '이미지 복사됨',
    downloadBtn: 'PNG 다운로드',
    settingsBtn: '이미지 생성 설정',
    copyFallbackHint:
      '현재 환경에서는 PNG 이미지 복사가 지원되지 않습니다. PNG 다운로드를 이용해 주세요.',
    modeObserved: '관측 진도',
    modeEew: 'EEW 경보',
    modeCombined: '복합 표시',
  },
};

export function QuakeMapQuickActions({
  lang,
  record,
  records,
  settings,
  colorVisionMode = 'standard',
  onOpenGenerator,
  compact = false,
}: QuakeMapQuickActionsProps) {
  const c = COPY[lang];
  const eligibleRecords = useMemo(
    () => records.filter(isMapImageTriggerRecord),
    [records],
  );
  const hasPairedEvent = useMemo(() => {
    if (record.code === 551) return Boolean(findMatchingEewForQuake(record, eligibleRecords));
    return Boolean(findMatchingQuakeForEew(record, eligibleRecords));
  }, [record, eligibleRecords]);

  const defaultMode: MapGenerationMode =
    record.code === 556 ? 'eew' : hasPairedEvent ? 'combined' : 'observed';

  const [mode, setMode] = useState<MapGenerationMode>(defaultMode);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<'idle' | 'copy' | 'download'>('idle');
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'fallback'>('idle');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setMode(record.code === 556 ? 'eew' : hasPairedEvent ? 'combined' : 'observed');
    setCopyState('idle');
  }, [record.id, record.code, hasPairedEvent]);

  const effectiveImageLang = useMemo(
    () => resolveEffectiveImageLanguage(settings, lang),
    [settings, lang],
  );

  const doc = useMemo(
    () =>
      buildMapRenderDocument({
        primaryRecord: record,
        records: eligibleRecords,
        requestedMode: mode,
        lang: effectiveImageLang,
      }),
    [record, eligibleRecords, mode, effectiveImageLang],
  );

  const docRef = useRef(doc);
  docRef.current = doc;

  const dims = useMemo(() => resolveOutputDimensions(settings), [settings]);

  useEffect(() => {
    if (!previewOpen || !canvasRef.current) return;
    renderQuakeMapToCanvas({
      canvas: canvasRef.current,
      doc: docRef.current,
      settings,
      appLang: lang,
      colorVisionMode,
    });
  }, [previewOpen, doc.fingerprint, settings, lang, effectiveImageLang, colorVisionMode]);

  const handleCopyImage = async () => {
    if (busyAction !== 'idle') return;
    setBusyAction('copy');
    setCopyState('idle');
    try {
      const rendered = await renderQuakeMapToPngAsync({
        doc,
        settings,
        appLang: lang,
        colorVisionMode,
      });
      URL.revokeObjectURL(rendered.dataUrl);
      const result = await copyPngBlobToClipboard(rendered.blob);
      if (result.ok) {
        setCopyState('copied');
        notifyMapImageAction('copied', lang, `${doc.hypocenterName} (${dims.width}×${dims.height})`);
        window.setTimeout(() => setCopyState('idle'), 2800);
      } else {
        setCopyState('fallback');
        notifyMapImageAction('copy_fallback', lang, doc.hypocenterName);
      }
    } finally {
      setBusyAction('idle');
    }
  };

  const handleDownloadPng = async () => {
    if (busyAction !== 'idle') return;
    setBusyAction('download');
    try {
      const rendered = await renderQuakeMapToPngAsync({
        doc,
        settings,
        appLang: lang,
        colorVisionMode,
      });
      URL.revokeObjectURL(rendered.dataUrl);
      const filename = buildMapImageFilename({
        mode: doc.mode,
        width: rendered.width,
        height: rendered.height,
        isTraining: doc.isTraining,
        date: rendered.generatedAt,
      });
      downloadPngBlob(rendered.blob, filename);
      notifyMapImageAction('downloaded', lang, filename);
    } finally {
      setBusyAction('idle');
    }
  };

  if (compact) {
    return (
      <div
        data-testid="eew-modal-map-actions"
        className="rounded-md border border-slate-700/80 bg-slate-900/90 p-3 text-slate-100"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
            <ImageIcon className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            <span>{c.sectionTitle}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="eew-map-generate-btn"
              onClick={() => setPreviewOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 hover:bg-slate-700 whitespace-nowrap cursor-pointer"
            >
              <ImageIcon className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              <span>{previewOpen ? c.hidePreviewBtn : c.generateBtn}</span>
            </button>
            <button
              type="button"
              data-testid="eew-map-copy-btn"
              disabled={busyAction !== 'idle'}
              onClick={() => void handleCopyImage()}
              className="inline-flex items-center gap-1.5 rounded-md bg-sky-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-sky-400 whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {busyAction === 'copy' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : copyState === 'copied' ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copyState === 'copied' ? c.copiedBtn : c.copyBtn}</span>
            </button>
            <button
              type="button"
              data-testid="eew-map-download-btn"
              disabled={busyAction !== 'idle'}
              onClick={() => void handleDownloadPng()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 hover:bg-slate-700 whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{c.downloadBtn}</span>
            </button>
            <button
              type="button"
              data-testid="eew-map-settings-btn"
              onClick={() => onOpenGenerator(record, mode)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 whitespace-nowrap cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{c.settingsBtn}</span>
            </button>
          </div>
        </div>

        {copyState === 'fallback' && (
          <p className="mt-2 text-[11px] text-amber-300">{c.copyFallbackHint}</p>
        )}

        {previewOpen && (
          <div className="mt-3 overflow-hidden rounded-md border border-slate-700 bg-slate-950 p-2">
            <canvas
              ref={canvasRef}
              data-testid="eew-map-preview-canvas"
              className="mx-auto max-h-[340px] w-auto max-w-full rounded"
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <section
      data-testid="quake-detail-map-generator-bar"
      aria-label={c.sectionTitle}
      className="rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)] p-4 sm:p-5"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <ImageIcon className="h-4 w-4 shrink-0 text-[var(--nein-accent-text)]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {c.sectionTitle}
            </h2>
            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {dims.width} × {dims.height}
            </span>
          </div>

          {hasPairedEvent && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'observed' as const, label: c.modeObserved },
                  { id: 'eew' as const, label: c.modeEew },
                  { id: 'combined' as const, label: c.modeCombined },
                ]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    mode === tab.id
                      ? 'border-[var(--nein-accent-border)] bg-[var(--nein-accent-soft)] text-[var(--nein-accent-text)]'
                      : 'border-[var(--nein-border)] bg-[var(--nein-sub)] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="detail-map-generate-btn"
            onClick={() => setPreviewOpen((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[var(--nein-border)] bg-[var(--nein-sub)] px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-[var(--nein-accent-border)] hover:text-[var(--nein-accent-text)] dark:text-slate-100 whitespace-nowrap cursor-pointer"
          >
            <ImageIcon className="h-4 w-4 text-[var(--nein-accent-text)]" aria-hidden="true" />
            <span>{previewOpen ? c.hidePreviewBtn : c.generateBtn}</span>
          </button>

          <button
            type="button"
            data-testid="detail-map-copy-btn"
            disabled={busyAction !== 'idle'}
            onClick={() => void handleCopyImage()}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-md px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
              copyState === 'copied'
                ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950'
                : 'bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)] hover:bg-[var(--nein-accent-hover)]'
            }`}
          >
            {busyAction === 'copy' ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : copyState === 'copied' ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{copyState === 'copied' ? c.copiedBtn : c.copyBtn}</span>
          </button>

          <button
            type="button"
            data-testid="detail-map-download-btn"
            disabled={busyAction !== 'idle'}
            onClick={() => void handleDownloadPng()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[var(--nein-border)] bg-[var(--nein-sub)] px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-[var(--nein-accent-border)] dark:text-slate-100 whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {busyAction === 'download' ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4 text-[var(--nein-accent-text)]" aria-hidden="true" />
            )}
            <span>{c.downloadBtn}</span>
          </button>

          <button
            type="button"
            data-testid="detail-map-settings-btn"
            onClick={() => onOpenGenerator(record, mode)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[var(--nein-border)] bg-[var(--nein-sub)] px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[var(--nein-accent-border)] hover:text-[var(--nein-accent-text)] dark:text-slate-200 whitespace-nowrap cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>{c.settingsBtn}</span>
          </button>
        </div>
      </div>

      {copyState === 'fallback' && (
        <p
          role="status"
          className="mt-2.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200"
        >
          {c.copyFallbackHint}
        </p>
      )}

      {previewOpen && (
        <div className="mt-4 overflow-hidden rounded-lg border border-[var(--nein-border)] bg-[var(--nein-sub)] p-3">
          <canvas
            ref={canvasRef}
            data-testid="detail-map-preview-canvas"
            className="mx-auto max-h-[520px] w-auto max-w-full rounded shadow-sm"
          />
        </div>
      )}
    </section>
  );
}
