import { Check, Eye, Globe, ShieldAlert, Sparkles, Type, Volume2, X } from 'lucide-react';
import { useEffect } from 'react';
import {
  ACCESSIBILITY_PRESETS,
  type AccessibilityPresetId,
  FONT_SCALE_OPTIONS,
  type FontScalePercent,
  type MotionReductionMode,
} from '../utils/accessibilitySettings';
import {
  COLOR_VISION_OPTIONS,
  COLOR_VISION_SCALES,
  type ColorVisionMode,
  getAccessibleAlertStyle,
  getAccessibleMapPalette,
  getPatternCssClass,
} from '../utils/colorVision';
import type { AppLanguage } from '../utils/i18n';
import { getScalePresentation } from '../utils/quakeParser';

interface AccessibilityOnboardingModalProps {
  isOpen: boolean;
  lang: AppLanguage;
  colorVisionMode: ColorVisionMode;
  onSelectMode: (mode: ColorVisionMode) => void;
  onComplete: () => void;
  // Extended first-launch controls (Section 25)
  onSelectLang?: (lang: AppLanguage) => void;
  fontScale?: FontScalePercent;
  onSelectFontScale?: (scale: FontScalePercent) => void;
  speechEnabled?: boolean;
  onToggleSpeech?: (enabled: boolean) => void;
  motionMode?: MotionReductionMode;
  onSelectMotionMode?: (mode: MotionReductionMode) => void;
  activePreset?: AccessibilityPresetId;
  onQuickApplyPreset?: (presetId: Exclude<AccessibilityPresetId, 'custom'>) => void;
}

const LANG_CHOICES: Array<{ id: AppLanguage; label: string }> = [
  { id: 'ja', label: '日本語' },
  { id: 'en', label: 'English' },
  { id: 'zh', label: '中文' },
  { id: 'ko', label: '한국어' },
];

const ONBOARDING_COPY: Record<
  AppLanguage,
  {
    badge: string;
    title: string;
    subtitle: string;
    langHeading: string;
    presetHeading: string;
    fontSizeHeading: string;
    speechMotionHeading: string;
    speechLabel: string;
    motionLabel: string;
    colorHeading: string;
    previewHeading: string;
    intensityLabel: string;
    alertLabel: string;
    specialAlert: string;
    eewAlert: string;
    advisoryAlert: string;
    confirmBtn: string;
    keepStandardBtn: string;
    laterNote: string;
    closeAria: string;
  }
> = {
  ja: {
    badge: '初回アクセシビリティ・補助設定',
    title: '見やすく使いやすいNEiN設定を選択してください',
    subtitle:
      '言語・文字サイズ・色覚モード・音声読み上げ・アニメーション軽減・プリセットを初回から選択できます。スキップ可能で、いつでも設定画面から変更できます。',
    langHeading: '1. 表示言語',
    presetHeading: '4. クイックプリセット（ワンクリック構成）',
    fontSizeHeading: '2. 文字サイズ',
    speechMotionHeading: '3. 音声読み上げ・アニメーション軽減',
    speechLabel: '防災情報の音声読み上げを有効にする',
    motionLabel: 'アニメーション',
    colorHeading: '5. 色覚多様性対応モード（6種類）',
    previewHeading: 'リアルタイム配色プレビュー（震度・警報）',
    intensityLabel: '震度 1〜7',
    alertLabel: '主な防災警報',
    specialAlert: '特別警報・大津波',
    eewAlert: '緊急地震速報 (警報)',
    advisoryAlert: '注意報・火山Lv2',
    confirmBtn: 'この設定でNEiNを開始',
    keepStandardBtn: 'スキップ（標準のまま開始）',
    laterNote: '※ 緊急地震速報などの本番警報を受信した場合は、この画面より優先して直ちに警報が表示されます。',
    closeAria: '初回設定を閉じる',
  },
  en: {
    badge: 'FIRST-LAUNCH ACCESSIBILITY SETUP',
    title: 'Configure NEiN for Comfortable Viewing',
    subtitle:
      'Optionally choose your language, font size, color vision palette, voice readout, motion reduction, or preset. Skippable anytime and editable in Settings.',
    langHeading: '1. Language',
    presetHeading: '4. Quick Accessibility Presets',
    fontSizeHeading: '2. Font Size',
    speechMotionHeading: '3. Voice Readout & Motion Reduction',
    speechLabel: 'Enable disaster voice readout',
    motionLabel: 'Motion',
    colorHeading: '5. Color Vision Palette (6 Modes)',
    previewHeading: 'Live Preview (Seismic Intensity & Alerts)',
    intensityLabel: 'Intensity 1–7',
    alertLabel: 'Key Alerts',
    specialAlert: 'Special / Major Tsunami',
    eewAlert: 'EEW Warning',
    advisoryAlert: 'Advisory / Volcano Lv2',
    confirmBtn: 'Start NEiN with These Settings',
    keepStandardBtn: 'Skip (Use Standard)',
    laterNote: 'Note: Active Earthquake Early Warnings always take immediate priority over this dialog.',
    closeAria: 'Close onboarding dialog',
  },
  zh: {
    badge: '首次启动无障碍设置',
    title: '选择最适合您的 NEiN 防灾显示方式',
    subtitle:
      '可按需选择语言、字体大小、色觉模式、语音播报、动画减弱或预设方案。可随时跳过或在设置中修改。',
    langHeading: '1. 显示语言',
    presetHeading: '4. 快捷无障碍预设',
    fontSizeHeading: '2. 字体大小',
    speechMotionHeading: '3. 语音播报与动画减弱',
    speechLabel: '开启防灾信息语音播报',
    motionLabel: '动画模式',
    colorHeading: '5. 色觉多样性配色（6种）',
    previewHeading: '实时预览（震度・警报）',
    intensityLabel: '震度 1–7',
    alertLabel: '主要防灾警报',
    specialAlert: '特别警报・大海啸',
    eewAlert: '紧急地震速报 (警报)',
    advisoryAlert: '注意报・火山Lv2',
    confirmBtn: '使用此配置开始 NEiN',
    keepStandardBtn: '跳过（保持标准）',
    laterNote: '※ 收到紧急地震速报时，系统将优先显示警报而不会被本窗口阻挡。',
    closeAria: '关闭首次引导窗口',
  },
  ko: {
    badge: '최초 실행 접근성 설정',
    title: '가장 보기 편한 NEiN 환경을 선택해 주세요',
    subtitle:
      '언어・글자 크기・색각 배색・음성 읽기・애니메이션 경감・프리셋을 처음부터 설정할 수 있으며 언제든 건너뛰거나 변경할 수 있습니다.',
    langHeading: '1. 표시 언어',
    presetHeading: '4. 빠른 접근성 프리셋',
    fontSizeHeading: '2. 글자 크기',
    speechMotionHeading: '3. 음성 읽기 및 애니메이션 경감',
    speechLabel: '방재 정보 음성 읽기 활성화',
    motionLabel: '애니메이션',
    colorHeading: '5. 색각 다양성 배색 (6종)',
    previewHeading: '실시간 미리보기 (진도・경보)',
    intensityLabel: '진도 1–7',
    alertLabel: '주요 방재 경보',
    specialAlert: '특별경보・대해일',
    eewAlert: '긴급지진속보 (경보)',
    advisoryAlert: '주의보・화산Lv2',
    confirmBtn: '이 설정으로 NEiN 시작',
    keepStandardBtn: '건너뛰기 (표준 시작)',
    laterNote: '※ 긴급지진속보 수신 시 이 창보다 우선하여 경보가 즉시 표시됩니다.',
    closeAria: '초기 설정 닫기',
  },
};

export function AccessibilityOnboardingModal({
  isOpen,
  lang,
  colorVisionMode,
  onSelectMode,
  onComplete,
  onSelectLang,
  fontScale = 100,
  onSelectFontScale,
  speechEnabled = false,
  onToggleSpeech,
  motionMode = 'standard',
  onSelectMotionMode,
  activePreset = 'standard',
  onQuickApplyPreset,
}: AccessibilityOnboardingModalProps) {
  const copy = ONBOARDING_COPY[lang] ?? ONBOARDING_COPY.ja;
  const palette = getAccessibleMapPalette(colorVisionMode);
  const specialAlert = getAccessibleAlertStyle('special_warning', colorVisionMode);
  const eewAlert = getAccessibleAlertStyle('eew_warning', colorVisionMode);
  const advisoryAlert = getAccessibleAlertStyle('advisory', colorVisionMode);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onComplete();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onComplete]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="a11y-onboarding-title"
      data-testid="a11y-onboarding-modal"
      className="fixed inset-0 z-[105] flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-sm sm:p-5"
    >
      <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border-2 border-[var(--nein-border)] bg-[var(--nein-surface)] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--nein-border-subtle)] bg-[var(--nein-sub)] px-5 py-4 sm:px-6">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded border border-[var(--nein-accent-border)] bg-[var(--nein-accent-soft)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--nein-accent-text)]">
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.badge}</span>
            </div>
            <h2
              id="a11y-onboarding-title"
              className="mt-2 text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-50 sm:text-xl"
            >
              {copy.title}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {copy.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onComplete}
            aria-label={copy.closeAria}
            className="rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)] p-1.5 text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto px-5 py-4 sm:px-6 space-y-4">
          {/* 1. Language + 3. Font Size + 4. Speech & Motion Row */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {onSelectLang && (
              <div className="rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                  <Globe className="w-3.5 h-3.5 text-[var(--nein-accent)]" />
                  <span>{copy.langHeading}</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {LANG_CHOICES.map((lc) => (
                    <button
                      key={lc.id}
                      type="button"
                      onClick={() => onSelectLang(lc.id)}
                      className={`px-2 py-1.5 rounded-lg text-xs font-bold border ${
                        lang === lc.id
                          ? 'bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)] border-[var(--nein-accent)]'
                          : 'bg-[var(--nein-surface)] text-slate-800 dark:text-slate-200 border-[var(--nein-border)]'
                      }`}
                    >
                      {lc.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {onSelectFontScale && (
              <div className="rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-slate-100">
                  <span className="flex items-center gap-1.5">
                    <Type className="w-3.5 h-3.5 text-[var(--nein-accent)]" />
                    {copy.fontSizeHeading}
                  </span>
                  <span className="font-mono text-[var(--nein-accent-text)]">{fontScale}%</span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {FONT_SCALE_OPTIONS.filter((s) => [85, 100, 125, 150, 175, 200].includes(s)).map((scale) => (
                    <button
                      key={scale}
                      type="button"
                      onClick={() => onSelectFontScale(scale)}
                      className={`px-2 py-1 rounded text-[11px] font-bold border tabular-nums ${
                        fontScale === scale
                          ? 'bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)] border-[var(--nein-accent)]'
                          : 'bg-[var(--nein-surface)] text-slate-800 dark:text-slate-200 border-[var(--nein-border)]'
                      }`}
                    >
                      {scale}%
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(onToggleSpeech || onSelectMotionMode) && (
              <div className="rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] p-3 space-y-2 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100">
                  <Volume2 className="w-3.5 h-3.5 text-[var(--nein-accent)]" />
                  <span>{copy.speechMotionHeading}</span>
                </div>
                {onToggleSpeech && (
                  <label className="flex items-center gap-2 cursor-pointer font-semibold">
                    <input
                      type="checkbox"
                      checked={speechEnabled}
                      onChange={(e) => onToggleSpeech(e.target.checked)}
                    />
                    <span>{copy.speechLabel}</span>
                  </label>
                )}
                {onSelectMotionMode && (
                  <div className="flex items-center gap-1.5 pt-0.5">
                    <span className="text-[11px] text-slate-500">{copy.motionLabel}:</span>
                    {(['standard', 'reduced', 'off'] as const).map((mm) => (
                      <button
                        key={mm}
                        type="button"
                        onClick={() => onSelectMotionMode(mm)}
                        className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                          motionMode === mm
                            ? 'bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)] border-[var(--nein-accent)]'
                            : 'bg-[var(--nein-surface)] border-[var(--nein-border)]'
                        }`}
                      >
                        {mm === 'standard' ? (lang === 'ja' ? '標準' : 'Std') : mm === 'reduced' ? (lang === 'ja' ? '軽減' : 'Low') : (lang === 'ja' ? '停止' : 'Off')}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. Quick Presets */}
          {onQuickApplyPreset && (
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                {copy.presetHeading}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
                {ACCESSIBILITY_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onQuickApplyPreset(preset.id)}
                    className={`p-2 rounded-lg border text-left transition-colors ${
                      activePreset === preset.id
                        ? 'border-[var(--nein-accent)] bg-[var(--nein-accent-soft)]'
                        : 'border-[var(--nein-border)] bg-[var(--nein-sub)] hover:border-[var(--nein-accent)]'
                    }`}
                  >
                    <div className="text-[11px] font-extrabold text-slate-900 dark:text-slate-100">
                      {preset.name[lang].split('—')[0].trim()}
                    </div>
                    <div className="text-[10px] text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                      {preset.tagline[lang]}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 5. Color Vision 6 Modes */}
          <div className="space-y-2">
            <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
              {copy.colorHeading}
            </div>
            <div
              role="radiogroup"
              aria-label={copy.colorHeading}
              className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3"
            >
              {COLOR_VISION_OPTIONS.map((opt) => {
                const isSelected = opt.id === colorVisionMode;
                const optPalette = getAccessibleMapPalette(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    data-testid={`a11y-onboarding-opt-${opt.id}`}
                    onClick={() => onSelectMode(opt.id)}
                    className={`flex flex-col justify-between rounded-xl border-2 p-2.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[var(--nein-accent)] bg-[var(--nein-accent-soft)]'
                        : 'border-[var(--nein-border)] bg-[var(--nein-sub)] hover:border-slate-400 dark:hover:border-slate-500'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-900 dark:text-slate-50">
                          {opt.label[lang]}
                        </span>
                        {isSelected && (
                          <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)]">
                            <Check className="h-3 w-3" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                        {opt.description[lang]}
                      </p>
                    </div>
                    <div
                      aria-hidden="true"
                      className="mt-2 flex h-3.5 w-full overflow-hidden rounded border border-slate-400/60 dark:border-slate-600"
                    >
                      {COLOR_VISION_SCALES.map((s) => {
                        const st = optPalette.intensities[s];
                        return (
                          <span
                            key={s}
                            className={`flex-1 ${getPatternCssClass(st.pattern)}`}
                            style={{ backgroundColor: st.fill }}
                          />
                        );
                      })}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Compact Preview Strip */}
          <div className="rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                <Sparkles className="h-3.5 w-3.5 text-[var(--nein-accent-text)]" aria-hidden="true" />
                {copy.previewHeading}
              </span>
              <span className="font-mono text-[11px] font-semibold text-[var(--nein-accent-text)]">
                {COLOR_VISION_OPTIONS.find((o) => o.id === colorVisionMode)?.mapDisclosure[lang]}
              </span>
            </div>

            <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <div className="mb-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {copy.intensityLabel}
                </div>
                <div className="grid grid-cols-9 gap-1">
                  {COLOR_VISION_SCALES.map((s) => {
                    const st = palette.intensities[s];
                    const shortTxt = getScalePresentation(s, lang).short;
                    return (
                      <div
                        key={s}
                        className={`flex flex-col items-center justify-center rounded border-2 py-0.5 font-mono text-[11px] font-extrabold ${getPatternCssClass(st.pattern)}`}
                        style={{
                          backgroundColor: st.fill,
                          color: st.text,
                          borderColor: st.border,
                        }}
                      >
                        <span aria-hidden="true" className="text-[9px] leading-none">
                          {st.tierSymbol}
                        </span>
                        <span className="leading-tight">{shortTxt}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {copy.alertLabel}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { style: specialAlert, text: copy.specialAlert },
                    { style: eewAlert, text: copy.eewAlert },
                    { style: advisoryAlert, text: copy.advisoryAlert },
                  ].map((item, idx) => (
                    <span
                      key={idx}
                      className={`inline-flex items-center gap-1 rounded border-2 px-2 py-0.5 text-[11px] font-bold ${getPatternCssClass(item.style.pattern)}`}
                      style={{
                        backgroundColor: item.style.bg,
                        color: item.style.fg,
                        borderColor: item.style.border,
                      }}
                    >
                      <span aria-hidden="true">{item.style.symbol}</span>
                      {item.text}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <p className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[var(--nein-accent-text)]" aria-hidden="true" />
            <span>{copy.laterNote}</span>
          </p>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[var(--nein-border-subtle)] bg-[var(--nein-sub)] px-5 py-3.5 sm:px-6">
          <button
            type="button"
            data-testid="a11y-onboarding-skip-btn"
            onClick={onComplete}
            className="rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)] px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-400 dark:text-slate-200 cursor-pointer"
          >
            {copy.keepStandardBtn}
          </button>
          <button
            type="button"
            data-testid="a11y-onboarding-confirm-btn"
            onClick={onComplete}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--nein-accent)] px-5 py-2 text-xs font-bold text-[var(--nein-accent-contrast)] shadow-sm transition-opacity hover:opacity-95 cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.confirmBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
