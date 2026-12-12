import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Check,
  Download,
  Ear,
  Eye,
  FlaskConical,
  Keyboard,
  RotateCcw,
  Shield,
  Sliders,
  Sparkles,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  ACCESSIBILITY_PRESETS,
  type AccessibilityAssistSettings as A11ySettings,
  type AccessibilityCategoryId,
  type AccessibilityPresetId,
  type BackupValidationResult,
  DEFAULT_ACCESSIBILITY_SETTINGS,
  DEFAULT_KEYBOARD_SHORTCUTS,
  FONT_MODE_META,
  FONT_SCALE_OPTIONS,
  type FontModeId,
  type FontWeightMode,
  type FuriganaMode,
  type KeyboardShortcutMap,
  type LetterSpacingMode,
  type LineHeightMode,
  type MotionReductionMode,
  type PresetBundleResult,
  type PresetDiffItem,
  type SpeechTargetsConfig,
  buildSettingsBackupJson,
  computePresetApplication,
  computePresetDiff,
  isSafeCustomShortcut,
  normalizeShortcutString,
  parseAndValidateSettingsBackup,
  resetAccessibilityCategory,
} from '../../utils/accessibilitySettings';
import type { BgmSettings } from '../../utils/bgmManager';
import type { ColorVisionMode } from '../../utils/colorVision';
import type { EewSpeechSettings } from '../../utils/eewSpeech';
import type { AppLanguage } from '../../utils/i18n';
import type { ThemeSettings } from '../../utils/themeSettings';
import { ColorVisionSettingsSection } from '../ColorVisionSettingsSection';
import { AssistText } from './AssistText';

interface AccessibilityAssistSettingsProps {
  lang: AppLanguage;
  a11y: A11ySettings;
  onChangeA11y: (next: A11ySettings) => void;
  colorVisionMode: ColorVisionMode;
  onChangeColorVision: (mode: ColorVisionMode) => void;
  theme: ThemeSettings;
  onChangeTheme: (next: ThemeSettings) => void;
  eewSpeech: EewSpeechSettings;
  onChangeEewSpeech: (next: EewSpeechSettings) => void;
  bgm: BgmSettings;
  soundEnabled: boolean;
  autoUpdateEnabled: boolean;
  pollIntervalSec: number;
  measuredFps: number | null;
  autoLightweightLevel: 0 | 1 | 2;
  onApplyImportedBackup: (payload: NonNullable<BackupValidationResult['payload']>) => void;
  onOpenGlossary: () => void;
  onOpenTestHub: () => void;
  onOpenDiagnostics: () => void;
  onReopenOnboarding: () => void;
  onSpeakSample: (text: string) => void;
}

const SUBCAT_META: Array<{
  id: AccessibilityCategoryId;
  icon: React.FC<{ className?: string }>;
  label: Record<AppLanguage, string>;
}> = [
  { id: 'visual', icon: Eye, label: { ja: '視覚補助', en: 'Visual Assist', zh: '视觉辅助', ko: '시각 보조' } },
  { id: 'hearing', icon: Ear, label: { ja: '聴覚補助', en: 'Hearing & Speech', zh: '听觉辅助', ko: '청각 보조' } },
  { id: 'reading', icon: BookOpen, label: { ja: '読解補助', en: 'Reading Assist', zh: '阅读辅助', ko: '독해 보조' } },
  { id: 'operation', icon: Keyboard, label: { ja: '操作補助', en: 'Operation & SR', zh: '操作辅助', ko: '조작 보조' } },
  { id: 'presets', icon: Sparkles, label: { ja: 'プリセット', en: 'Presets', zh: '辅助预设', ko: '프리셋' } },
  { id: 'emergency', icon: Shield, label: { ja: '緊急時支援', en: 'Emergency Assist', zh: '紧急支援', ko: '긴급 지원' } },
  { id: 'system', icon: Sliders, label: { ja: 'システム補助', en: 'System Assist', zh: '系统辅助', ko: '시스템 보조' } },
];

const FURIGANA_OPTIONS: Array<{ id: FuriganaMode; label: Record<AppLanguage, string> }> = [
  { id: 'off', label: { ja: 'オフ', en: 'Off', zh: '关闭', ko: '끄기' } },
  { id: 'hard_places', label: { ja: '難読地名のみ', en: 'Hard Place Names', zh: '仅难读地名', ko: '난독 지명만' } },
  { id: 'disaster_terms', label: { ja: '防災用語のみ', en: 'Disaster Terms', zh: '仅防灾术语', ko: '방재 용어만' } },
  { id: 'places_and_terms', label: { ja: '地名＋防災用語', en: 'Places + Terms', zh: '地名+防灾术语', ko: '지명+방재 용어' } },
  { id: 'all_known', label: { ja: '辞書登録語すべて', en: 'All Verified Words', zh: '词典内全部词汇', ko: '사전 등록어 전체' } },
];

const MOTION_OPTIONS: Array<{ id: MotionReductionMode; label: Record<AppLanguage, string>; desc: Record<AppLanguage, string> }> = [
  {
    id: 'standard',
    label: { ja: '標準', en: 'Standard', zh: '标准', ko: '표준' },
    desc: { ja: '通常のアニメーション表示', en: 'Normal transitions & seasonal motion', zh: '正常动画与背景效果', ko: '일반 애니메이션 표시' },
  },
  {
    id: 'reduced',
    label: { ja: '軽減', en: 'Reduced', zh: '减弱', ko: '경감' },
    desc: { ja: '揺れ・遷移演出を大幅に軽減', en: 'Dampens motion & slows background particles', zh: '大幅减弱界面动效与背景粒子速度', ko: '움직임과 전환 효과를 크게 줄임' },
  },
  {
    id: 'off',
    label: { ja: '装飾アニメーション停止', en: 'Decorative Motion Off', zh: '停用装饰动画', ko: '장식 애니메이션 정지' },
    desc: { ja: '季節背景を静止画化（情報更新・地図は維持）', en: 'Static seasonal frame (live feeds & maps stay active)', zh: '背景改为静止画面（保持实时信息更新）', ko: '계절 배경 정지화(실시간 수신 유지)' },
  },
];

const SHORTCUT_LABELS: Record<keyof KeyboardShortcutMap, Record<AppLanguage, string>> = {
  home: { ja: 'HOME画面', en: 'Home View', zh: '首页', ko: '홈 화면' },
  quake: { ja: '地震情報 (QUAKE)', en: 'Quake View', zh: '地震信息', ko: '지진 정보' },
  weather: { ja: '気象情報 (WEATHER)', en: 'Weather View', zh: '气象信息', ko: '기상 정보' },
  map: { ja: '全国防災マップ', en: 'National Map', zh: '防灾地图', ko: '전국 방재 지도' },
  status: { ja: '稼働状況・診断', en: 'Status & Diagnostics', zh: '运行状态与诊断', ko: '가동 현황・진단' },
  settings: { ja: '設定画面', en: 'Settings', zh: '系统设置', ko: '설정 화면' },
  glossary: { ja: '防災用語解説を開く', en: 'Open Disaster Glossary', zh: '打开防灾词典', ko: '방재 용어 해설 열기' },
  readLatest: { ja: '最新情報を読み上げ', en: 'Read Latest Bulletin', zh: '朗读最新通报', ko: '최신 정보 음성 읽기' },
};

export const AccessibilityAssistSettings: React.FC<AccessibilityAssistSettingsProps> = ({
  lang,
  a11y,
  onChangeA11y,
  colorVisionMode,
  onChangeColorVision,
  theme,
  onChangeTheme,
  eewSpeech,
  onChangeEewSpeech,
  bgm,
  soundEnabled,
  autoUpdateEnabled,
  pollIntervalSec,
  measuredFps,
  autoLightweightLevel,
  onApplyImportedBackup,
  onOpenGlossary,
  onOpenTestHub,
  onOpenDiagnostics,
  onReopenOnboarding,
  onSpeakSample,
}) => {
  const [activeCat, setActiveCat] = useState<AccessibilityCategoryId>('visual');
  const [pendingPreset, setPendingPreset] = useState<{
    id: Exclude<AccessibilityPresetId, 'custom'>;
    result: PresetBundleResult;
    diffs: PresetDiffItem[];
  } | null>(null);
  const [shortcutDrafts, setShortcutDrafts] = useState<Record<string, string>>({});
  const [shortcutError, setShortcutError] = useState<string | null>(null);
  const [importValidation, setImportValidation] = useState<BackupValidationResult | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmResetScope, setConfirmResetScope] = useState<AccessibilityCategoryId | 'all' | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const vibrationSupported = useMemo(
    () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function',
    [],
  );

  const updateA11y = (patch: Partial<A11ySettings>, keepPreset = false) => {
    onChangeA11y({
      ...a11y,
      ...patch,
      activePreset: keepPreset ? (patch.activePreset ?? a11y.activePreset) : 'custom',
    });
  };

  const handleRequestPreset = (presetId: Exclude<AccessibilityPresetId, 'custom'>) => {
    const currentBundle = {
      a11y,
      theme,
      colorVisionMode,
      eewSpeechEnabled: eewSpeech.enabled,
    };
    const result = computePresetApplication(presetId, currentBundle);
    const diffs = computePresetDiff(currentBundle, result);
    setPendingPreset({ id: presetId, result, diffs });
  };

  const handleConfirmPreset = () => {
    if (!pendingPreset) return;
    onChangeA11y(pendingPreset.result.a11y);
    onChangeTheme(pendingPreset.result.theme);
    onChangeColorVision(pendingPreset.result.colorVisionMode);
    if (pendingPreset.result.eewSpeechEnabled !== eewSpeech.enabled) {
      onChangeEewSpeech({ ...eewSpeech, enabled: pendingPreset.result.eewSpeechEnabled });
    }
    setStatusMessage(
      lang === 'ja'
        ? `プリセット「${pendingPreset.id}」を適用しました（通知条件・音量は保持）。`
        : `Preset "${pendingPreset.id}" applied (alert thresholds & volume preserved).`,
    );
    setPendingPreset(null);
  };

  const handleExportBackup = () => {
    const json = buildSettingsBackupJson({
      lang,
      theme,
      colorVisionMode,
      accessibility: a11y,
      soundEnabled,
      autoUpdateEnabled,
      pollIntervalSec,
      eewSpeech,
      bgm,
    });
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nein-settings-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage(
      lang === 'ja'
        ? '設定バックアップJSONをエクスポートしました（個人情報・認証情報は含まれません）。'
        : 'Exported NEiN settings backup JSON (excludes secrets & personal data).',
    );
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      const result = parseAndValidateSettingsBackup(raw, {
        lang,
        theme,
        colorVisionMode,
        accessibility: a11y,
        eewSpeechEnabled: eewSpeech.enabled,
      });
      setImportValidation(result);
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleCommitShortcut = (key: keyof KeyboardShortcutMap) => {
    const raw = shortcutDrafts[key] ?? a11y.shortcuts[key];
    const norm = normalizeShortcutString(raw);
    if (!isSafeCustomShortcut(norm)) {
      setShortcutError(
        lang === 'ja'
          ? `「${raw}」はブラウザ標準操作と競合するため設定できません。Alt+英数字（例: Alt+1, Alt+G）を使用してください。`
          : `"${raw}" conflicts with browser/OS shortcuts. Use Alt+Key (e.g., Alt+1, Alt+G).`,
      );
      return;
    }
    setShortcutError(null);
    updateA11y({
      shortcuts: { ...a11y.shortcuts, [key]: norm },
    });
    setShortcutDrafts((prev) => {
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  const handleConfirmReset = () => {
    if (!confirmResetScope) return;
    if (confirmResetScope === 'all') {
      onChangeA11y({ ...DEFAULT_ACCESSIBILITY_SETTINGS });
      onChangeColorVision('standard');
      setStatusMessage(
        lang === 'ja'
          ? 'アクセシビリティ・補助機能をすべて標準設定へ初期化しました。'
          : 'All Accessibility & Assist settings reset to defaults.',
      );
    } else {
      onChangeA11y(resetAccessibilityCategory(a11y, confirmResetScope));
      setStatusMessage(
        lang === 'ja'
          ? '選択したカテゴリの設定を標準へ戻しました。'
          : 'Selected category settings restored to defaults.',
      );
    }
    setConfirmResetScope(null);
  };

  const sampleReadingSentence = '相模湾で地震がありました。最大震度5弱。津波警報と長周期地震動に注意してください。';

  return (
    <section
      className="rounded-xl border border-[var(--nein-border)] bg-[var(--nein-surface)] p-4 sm:p-5 space-y-4"
      aria-labelledby="a11y-assist-hub-title"
      data-testid="a11y-assist-hub"
    >
      {/* Header + Current State Summary */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--nein-border-subtle)] pb-3">
        <div>
          <h2 id="a11y-assist-hub-title" className="text-base font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--nein-accent)]" aria-hidden="true" />
            {lang === 'ja'
              ? 'アクセシビリティ・補助機能'
              : lang === 'zh'
              ? '无障碍与辅助功能中心'
              : lang === 'ko'
              ? '접근성・보조 기능'
              : 'Accessibility & Assist System'}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            {lang === 'ja'
              ? '視覚・聴覚・読解・操作・緊急時支援・軽量化を統合管理します。設定変更中も防災情報の受信は中断されません。'
              : 'Unified visual, hearing, reading, operation, emergency focus, and lightweight system controls. Live feeds never pause when changing settings.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-md border border-[var(--nein-border)] bg-[var(--nein-sub)] font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
            {lang === 'ja' ? '文字' : 'Text'}: {a11y.fontScale}%
          </span>
          <span className="px-2.5 py-1 rounded-md border border-[var(--nein-border)] bg-[var(--nein-sub)] font-semibold text-slate-800 dark:text-slate-200">
            {lang === 'ja' ? 'プリセット' : 'Preset'}: {a11y.activePreset}
          </span>
          {a11y.safeModeEnabled && (
            <span className="px-2.5 py-1 rounded-md bg-amber-600 text-white font-bold">
              SAFE MODE
            </span>
          )}
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-emerald-400/60 bg-emerald-50 dark:bg-emerald-950/50 text-xs font-semibold text-emerald-900 dark:text-emerald-200"
        >
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-xs underline shrink-0"
          >
            {lang === 'ja' ? '閉じる' : 'Dismiss'}
          </button>
        </div>
      )}

      {/* 7 Subcategory Tabs */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Accessibility subcategories">
        {SUBCAT_META.map((cat) => {
          const Icon = cat.icon;
          const active = activeCat === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`a11y-tab-${cat.id}`}
              onClick={() => setActiveCat(cat.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border transition-colors ${
                active
                  ? 'bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)] border-[var(--nein-accent)]'
                  : 'bg-[var(--nein-sub)] text-slate-700 dark:text-slate-300 border-[var(--nein-border)] hover:border-[var(--nein-accent)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{cat.label[lang]}</span>
            </button>
          );
        })}
      </div>

      {/* =====================================================================
          1. VISUAL ASSIST (Color Vision, Font Scale, Font Mode, Spacing, Liquid Glass, Motion)
         ===================================================================== */}
      {activeCat === 'visual' && (
        <div className="space-y-5" data-testid="a11y-panel-visual">
          {/* Font Scale (75% - 200%) */}
          <div className="p-4 rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {lang === 'ja' ? '文字サイズ調整（75%〜200%）' : 'Font Size Scaling (75%–200%)'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {lang === 'ja'
                    ? 'リアルタイムに文字サイズを変更します。175%〜200%では画面はみ出しや重なりを防ぐためレイアウトを自動再構成します。'
                    : 'Scales typography in real time. At 175%–200%, grids automatically reflow to prevent overlap or horizontal clipping.'}
                </p>
              </div>
              <span className="text-sm font-extrabold text-[var(--nein-accent-text)] tabular-nums">
                {a11y.fontScale}%
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Font scale">
              {FONT_SCALE_OPTIONS.map((scale) => (
                <button
                  key={scale}
                  type="button"
                  role="radio"
                  aria-checked={a11y.fontScale === scale}
                  data-testid={`font-scale-${scale}`}
                  onClick={() => updateA11y({ fontScale: scale })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border tabular-nums ${
                    a11y.fontScale === scale
                      ? 'bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)] border-[var(--nein-accent)]'
                      : 'bg-[var(--nein-surface)] text-slate-800 dark:text-slate-200 border-[var(--nein-border)] hover:border-[var(--nein-accent)]'
                  }`}
                >
                  {scale}%{scale === 100 ? (lang === 'ja' ? ' (標準)' : ' (Std)') : ''}
                </button>
              ))}
            </div>
          </div>

          {/* Font Family & Typography Controls */}
          <div className="p-4 rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] space-y-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {lang === 'ja' ? 'フォント・文字間隔・行間・文字の太さ' : 'Font Family, Spacing, Line Height & Weight'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {lang === 'ja'
                  ? 'UDフォント（BIZ UDPGothic / SIL OFL）を含む5書体から選択可能。読込失敗時はOS代替フォントへ自動切替します。'
                  : 'Choose from 5 open-licensed & OS font stacks including BIZ UDPGothic (SIL OFL) with automatic fallback.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {(Object.keys(FONT_MODE_META) as FontModeId[]).map((modeId) => {
                const meta = FONT_MODE_META[modeId];
                const active = a11y.fontMode === modeId;
                return (
                  <button
                    key={modeId}
                    type="button"
                    onClick={() => updateA11y({ fontMode: modeId })}
                    className={`text-left p-3 rounded-lg border transition-colors ${
                      active
                        ? 'border-[var(--nein-accent)] bg-[var(--nein-accent-soft)]'
                        : 'border-[var(--nein-border)] bg-[var(--nein-surface)] hover:border-[var(--nein-accent)]'
                    }`}
                    style={{ fontFamily: meta.stack }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{meta.labels[lang]}</span>
                      {active && <Check className="w-3.5 h-3.5 text-[var(--nein-accent)] shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">{meta.descriptions[lang]}</p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 font-mono">{meta.license}</p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <label className="space-y-1 text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {lang === 'ja' ? '文字間隔' : 'Letter Spacing'}
                </span>
                <select
                  value={a11y.letterSpacing}
                  onChange={(e) => updateA11y({ letterSpacing: e.target.value as LetterSpacingMode })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)] text-slate-900 dark:text-slate-100"
                >
                  <option value="normal">{lang === 'ja' ? '標準 (0em)' : 'Normal'}</option>
                  <option value="wide">{lang === 'ja' ? '広め (+0.035em)' : 'Wide'}</option>
                  <option value="wider">{lang === 'ja' ? 'さらに広め (+0.075em)' : 'Wider'}</option>
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {lang === 'ja' ? '行間' : 'Line Height'}
                </span>
                <select
                  value={a11y.lineHeight}
                  onChange={(e) => updateA11y({ lineHeight: e.target.value as LineHeightMode })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)] text-slate-900 dark:text-slate-100"
                >
                  <option value="compact">{lang === 'ja' ? '詰める (1.45)' : 'Compact (1.45)'}</option>
                  <option value="normal">{lang === 'ja' ? '標準 (1.62)' : 'Normal (1.62)'}</option>
                  <option value="relaxed">{lang === 'ja' ? 'ゆったり (1.82)' : 'Relaxed (1.82)'}</option>
                  <option value="loose">{lang === 'ja' ? '広い (2.02)' : 'Loose (2.02)'}</option>
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {lang === 'ja' ? '文字の太さ' : 'Font Weight'}
                </span>
                <select
                  value={a11y.fontWeightMode}
                  onChange={(e) => updateA11y({ fontWeightMode: e.target.value as FontWeightMode })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)] text-slate-900 dark:text-slate-100"
                >
                  <option value="normal">{lang === 'ja' ? '標準 (400)' : 'Normal (400)'}</option>
                  <option value="medium">{lang === 'ja' ? 'やや太字 (500)' : 'Medium (500)'}</option>
                  <option value="bold">{lang === 'ja' ? '太字強調 (600)' : 'Semi-Bold (600)'}</option>
                </select>
              </label>
            </div>

            {/* Live Typography Preview */}
            <div
              className="p-3 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)] text-slate-900 dark:text-slate-100"
              style={{ fontFamily: FONT_MODE_META[a11y.fontMode].stack }}
            >
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                {lang === 'ja' ? 'ライブ書体プレビュー' : 'Live Typography Preview'}
              </div>
              <p className="text-sm">
                【緊急地震速報】相模湾で地震発生。最大震度5弱（M5.8 / 深さ30km）。落ち着いて頭を守ってください。
              </p>
            </div>
          </div>

          {/* Liquid Glass Visibility Tuning (Section 6) */}
          <div className="p-4 rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {lang === 'ja' ? 'Liquid Glass 視認性調整' : 'Liquid Glass Visibility Tuning'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {lang === 'ja'
                    ? '不透明度・ぼかし・光沢・屈折・枠線・文字背景の不透明化を調整できます（緊急アラートの可読性は常に保護されます）。WebGL非対応時はCSS代替で動作します。'
                    : 'Tune glass opacity, blur, sheen, refraction, borders, and opaque text backdrop. Emergency alerts always keep high readability.'}
                </p>
              </div>
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-[var(--nein-surface)] border border-[var(--nein-border)]">
                UI: {theme.uiStyle === 'liquid_glass' ? 'Liquid Glass' : 'Classic UI'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span className="font-semibold">{lang === 'ja' ? 'ガラスの不透明度' : 'Glass Opacity'}</span>
                  <span className="tabular-nums font-bold">{a11y.liquidGlass.opacity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={a11y.liquidGlass.opacity}
                  onChange={(e) =>
                    updateA11y({ liquidGlass: { ...a11y.liquidGlass, opacity: Number(e.target.value) } })
                  }
                  className="w-full accent-[var(--nein-accent)]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between">
                  <span className="font-semibold">{lang === 'ja' ? '背景ぼかし強度' : 'Blur Strength'}</span>
                  <span className="tabular-nums font-bold">{a11y.liquidGlass.blurStrength}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={a11y.liquidGlass.blurStrength}
                  onChange={(e) =>
                    updateA11y({ liquidGlass: { ...a11y.liquidGlass, blurStrength: Number(e.target.value) } })
                  }
                  className="w-full accent-[var(--nein-accent)]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between">
                  <span className="font-semibold">{lang === 'ja' ? '光沢の強度' : 'Sheen Strength'}</span>
                  <span className="tabular-nums font-bold">{a11y.liquidGlass.sheenStrength}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={a11y.liquidGlass.sheenStrength}
                  onChange={(e) =>
                    updateA11y({ liquidGlass: { ...a11y.liquidGlass, sheenStrength: Number(e.target.value) } })
                  }
                  className="w-full accent-[var(--nein-accent)]"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-3 text-xs pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={a11y.liquidGlass.refractionEnabled}
                  onChange={(e) =>
                    updateA11y({
                      liquidGlass: { ...a11y.liquidGlass, refractionEnabled: e.target.checked },
                    })
                  }
                />
                <span className="font-semibold">{lang === 'ja' ? '屈折・光沢レイヤー有効' : 'Refraction / Sheen Layer'}</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={a11y.liquidGlass.emphasizeBorders}
                  onChange={(e) =>
                    updateA11y({
                      liquidGlass: { ...a11y.liquidGlass, emphasizeBorders: e.target.checked },
                    })
                  }
                />
                <span className="font-semibold">{lang === 'ja' ? '境界線の強調' : 'Emphasize Borders'}</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={a11y.liquidGlass.opaqueTextBackdrop}
                  onChange={(e) =>
                    updateA11y({
                      liquidGlass: { ...a11y.liquidGlass, opaqueTextBackdrop: e.target.checked },
                    })
                  }
                />
                <span className="font-semibold">{lang === 'ja' ? '文字背景の不透明化' : 'Opaque Text Backdrop'}</span>
              </label>
            </div>
          </div>

          {/* Animation Reduction (Section 7) */}
          <div className="p-4 rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {lang === 'ja' ? 'アニメーション軽減設定（prefers-reduced-motion連動）' : 'Motion Reduction (prefers-reduced-motion)'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {MOTION_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateA11y({ motionMode: opt.id })}
                  className={`text-left p-3 rounded-lg border ${
                    a11y.motionMode === opt.id
                      ? 'border-[var(--nein-accent)] bg-[var(--nein-accent-soft)]'
                      : 'border-[var(--nein-border)] bg-[var(--nein-surface)]'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{opt.label[lang]}</div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{opt.desc[lang]}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Existing 6-Mode Color Vision Section Embedded Directly Here (Zero Duplication!) */}
          <ColorVisionSettingsSection
            lang={lang}
            colorVisionMode={colorVisionMode}
            onChangeColorVision={onChangeColorVision}
            onReopenOnboarding={onReopenOnboarding}
          />
        </div>
      )}

      {/* =====================================================================
          2. HEARING & SPEECH ASSIST (Sections 11 & 12)
         ===================================================================== */}
      {activeCat === 'hearing' && (
        <div className="space-y-4" data-testid="a11y-panel-hearing">
          <div className="p-4 rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {lang === 'ja' ? '防災情報 音声読み上げ拡張（優先度キュー・繰り返し対応）' : 'Extended Disaster Voice Readout'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {lang === 'ja'
                    ? '緊急地震速報・津波警報など優先度の高い発表は自動的に割り込み、BGMより優先再生します。'
                    : 'High-priority alerts (EEW/Tsunami) automatically preempt lower-priority speech and duck BGM.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onSpeakSample(
                    lang === 'ja'
                      ? 'テスト読み上げです。緊急地震速報などの防災情報を、優先度に応じてはっきりお知らせします。'
                      : 'Test voice readout. High-priority disaster bulletins will automatically take precedence.',
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)] text-xs font-bold"
              >
                <Volume2 className="w-3.5 h-3.5" />
                {lang === 'ja' ? '読み上げ・字幕テスト' : 'Test Speech & Subtitles'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer font-bold">
                <input
                  type="checkbox"
                  checked={eewSpeech.enabled}
                  onChange={(e) => onChangeEewSpeech({ ...eewSpeech, enabled: e.target.checked })}
                />
                <span>{lang === 'ja' ? '音声読み上げ機能を有効化' : 'Enable Disaster Speech Engine'}</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={a11y.speechAutoRead}
                  onChange={(e) => updateA11y({ speechAutoRead: e.target.checked })}
                />
                <span>{lang === 'ja' ? '新着時に自動読み上げ' : 'Auto-Read Incoming Alerts'}</span>
              </label>

              <label className="inline-flex items-center gap-2 font-semibold">
                <span>{lang === 'ja' ? '繰り返し回数:' : 'Repeat:'}</span>
                <select
                  value={a11y.speechRepeatCount}
                  onChange={(e) => updateA11y({ speechRepeatCount: Number(e.target.value) as 1 | 2 | 3 })}
                  className="px-2 py-1 rounded border border-[var(--nein-border)] bg-[var(--nein-surface)]"
                >
                  <option value={1}>1{lang === 'ja' ? '回' : 'x'}</option>
                  <option value={2}>2{lang === 'ja' ? '回' : 'x'}</option>
                  <option value={3}>3{lang === 'ja' ? '回' : 'x'}</option>
                </select>
              </label>
            </div>

            <div className="pt-1">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
                {lang === 'ja' ? '読み上げ対象カテゴリ' : 'Readout Categories'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                {(
                  [
                    ['eew', { ja: '緊急地震速報', en: 'EEW' }],
                    ['quake', { ja: '地震情報', en: 'Earthquakes' }],
                    ['tsunami', { ja: '津波情報', en: 'Tsunami' }],
                    ['weatherWarning', { ja: '気象警報・特別警報', en: 'Weather Warnings' }],
                    ['volcano', { ja: '火山情報', en: 'Volcano Alerts' }],
                    ['other', { ja: 'その他の重要通知', en: 'Other Notices' }],
                  ] as Array<[keyof SpeechTargetsConfig, { ja: string; en: string }]>
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-2 p-2 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={a11y.speechTargets[key]}
                      onChange={(e) =>
                        updateA11y({
                          speechTargets: { ...a11y.speechTargets, [key]: e.target.checked },
                        })
                      }
                    />
                    <span className="font-semibold">{lang === 'ja' ? label.ja : label.en}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Hearing Assist (Visual Alert, Subtitles, Text Banner, Card Emphasis, Vibration) */}
          <div className="p-4 rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {lang === 'ja' ? '聴覚補助（非点滅視覚通知・リアルタイム字幕・振動）' : 'Hearing Assist (Non-Flashing Visual Alerts, Subtitles & Vibration)'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {lang === 'ja'
                ? '音声に依存せず緊急情報を把握できるよう、激しい点滅を避けた視覚通知と正確な字幕表示を提供します。'
                : 'Communicates emergencies without audio using calm non-flashing visual cues and exact live captions.'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={a11y.subtitleEnabled}
                  onChange={(e) => updateA11y({ subtitleEnabled: e.target.checked })}
                  className="mt-0.5"
                />
                <div>
                  <div className="font-bold">{lang === 'ja' ? '読み上げ内容のリアルタイム字幕表示' : 'Live Speech Subtitles Bar'}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'ja' ? '読み上げ内容を正確に画面下部バーへ同時表示' : 'Displays exact spoken text simultaneously'}
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={a11y.visualAlertEnabled}
                  onChange={(e) => updateA11y({ visualAlertEnabled: e.target.checked })}
                  className="mt-0.5"
                />
                <div>
                  <div className="font-bold">{lang === 'ja' ? '視覚アラート通知（安全・非点滅）' : 'Safe Non-Flashing Visual Alerts'}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'ja' ? '光過敏発作に配慮し、激しい点滅なしで視覚強調' : 'Clear visual highlight without dangerous flashing'}
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={a11y.emphasizeEmergencyCards}
                  onChange={(e) => updateA11y({ emphasizeEmergencyCards: e.target.checked })}
                  className="mt-0.5"
                />
                <div>
                  <div className="font-bold">{lang === 'ja' ? '緊急情報カードの枠強調' : 'Emphasize Emergency Cards'}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'ja' ? '緊急アラート領域に高視認性アンバー枠線を付与' : 'Adds high-visibility border frame to alert banners'}
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={a11y.vibrationEnabled}
                  disabled={!vibrationSupported}
                  onChange={(e) => updateA11y({ vibrationEnabled: e.target.checked })}
                  className="mt-0.5"
                />
                <div>
                  <div className="font-bold flex items-center gap-1.5">
                    <span>{lang === 'ja' ? '振動通知 (Vibration API)' : 'Vibration Alert'}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700">
                      {vibrationSupported ? (lang === 'ja' ? 'API対応' : 'API Ready') : (lang === 'ja' ? 'この端末は非対応' : 'Unsupported')}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'ja'
                      ? '対応スマートフォン等で緊急受信時に振動（非対応ブラウザでは安全に無効）'
                      : 'Vibrates on supported mobile devices; safely ignored elsewhere'}
                  </div>
                </div>
              </label>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          3. READING & COMPREHENSION ASSIST (Sections 8, 9, 10)
         ===================================================================== */}
      {activeCat === 'reading' && (
        <div className="space-y-4" data-testid="a11y-panel-reading">
          <div className="p-4 rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {lang === 'ja' ? 'やさしい日本語モード' : 'Easy Japanese Mode (やさしい日本語)'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {lang === 'ja'
                    ? '数値・地名・公式危険度を一切改変せず、安全な定型テンプレートで短く分かりやすく補助表示します。ワンクリックで公式原文へ切替可能です。'
                    : 'Displays plain-language Japanese templates while strictly keeping exact numbers, places, and official severity levels, with 1-click official original text toggle.'}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="toggle-easy-japanese"
                  checked={a11y.easyJapanese}
                  onChange={(e) => updateA11y({ easyJapanese: e.target.checked })}
                />
                <span>{a11y.easyJapanese ? 'ON' : 'OFF'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)]">
                <div className="text-[11px] font-bold text-slate-500 mb-1">公式原文（例）</div>
                <p className="text-slate-800 dark:text-slate-200">
                  震源地：相模湾 / 最大震度：5弱 / 深さ：約30km / 津波の心配なし
                </p>
              </div>
              <div className="p-3 rounded-lg border border-[var(--nein-accent)] bg-[var(--nein-accent-soft)]">
                <div className="text-[11px] font-bold text-[var(--nein-accent-text)] mb-1">やさしい日本語表示（例）</div>
                <p className="text-slate-900 dark:text-slate-100 font-medium">
                  相模湾（さがみわん）で地震がありました。一番強く揺れた場所は震度5弱（しんど5じゃく）でした。地震が起きた場所は地下約30kmです。この地震による津波（つなみ）の心配はありません。
                </p>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {lang === 'ja' ? 'ふりがな（ルビ）表示設定' : 'Verified Furigana (<ruby>) Display'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {lang === 'ja'
                ? '検証済み辞書に登録された地名・防災用語のみに<ruby>タグで正確なふりがなを付与します（未登録の難読地名に推測読みは付けません）。'
                : 'Applies <ruby> readings exclusively from verified JMA place & disaster dictionaries—never guessing unknown kanji.'}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {FURIGANA_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`furigana-${opt.id}`}
                  onClick={() => updateA11y({ furiganaMode: opt.id })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                    a11y.furiganaMode === opt.id
                      ? 'bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)] border-[var(--nein-accent)]'
                      : 'bg-[var(--nein-surface)] text-slate-800 dark:text-slate-200 border-[var(--nein-border)]'
                  }`}
                >
                  {opt.label[lang]}
                </button>
              ))}
            </div>

            <div className="p-3 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)] text-sm">
              <div className="text-[11px] font-bold text-slate-500 mb-1.5">
                {lang === 'ja' ? 'ルビ・用語リンク ライブプレビュー' : 'Live Furigana & Glossary Preview'}
              </div>
              <AssistText
                text={sampleReadingSentence}
                furiganaMode={a11y.furiganaMode}
                glossaryEnabled={a11y.glossaryEnabled}
                onSelectGlossaryTerm={() => onOpenGlossary()}
              />
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {lang === 'ja' ? '防災用語解説（気象庁・内閣府公式基準 16用語）' : 'Interactive Disaster Glossary (16 Official Terms)'}
              </h3>
              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={a11y.glossaryEnabled}
                  onChange={(e) => updateA11y({ glossaryEnabled: e.target.checked })}
                />
                <span>{lang === 'ja' ? '本文中の防災用語をクリック可能にする' : 'Enable clickable glossary links inside bulletins'}</span>
              </label>
            </div>
            <button
              type="button"
              data-testid="open-glossary-btn"
              onClick={onOpenGlossary}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)] text-xs font-bold"
            >
              <BookOpen className="w-4 h-4" />
              {lang === 'ja' ? '防災用語解説を開く' : 'Open Disaster Glossary'}
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          4. OPERATION & SCREEN READER ASSIST (Sections 13 & 14)
         ===================================================================== */}
      {activeCat === 'operation' && (
        <div className="space-y-4" data-testid="a11y-panel-operation">
          <div className="p-4 rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {lang === 'ja' ? 'キーボード操作・カスタムショートカット' : 'Keyboard Navigation & Custom Shortcuts'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {lang === 'ja'
                    ? 'Tab / Enter / Space / Esc / 矢印キーおよび「メインコンテンツへスキップ」に対応。ショートカットはブラウザ競合を防ぐAlt+キー形式を採用しています。'
                    : 'Full Tab/Enter/Esc/Arrow support + Skip-to-Main link. Shortcuts require Alt+Key to prevent OS/browser conflicts.'}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={a11y.keyboardShortcutsEnabled}
                  onChange={(e) => updateA11y({ keyboardShortcutsEnabled: e.target.checked })}
                />
                <span>{a11y.keyboardShortcutsEnabled ? 'ON' : 'OFF'}</span>
              </label>
            </div>

            {shortcutError && (
              <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-300 dark:border-red-800 text-xs font-semibold text-red-800 dark:text-red-200">
                {shortcutError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {(Object.keys(DEFAULT_KEYBOARD_SHORTCUTS) as Array<keyof KeyboardShortcutMap>).map((key) => (
                <div
                  key={key}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)]"
                >
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{SHORTCUT_LABELS[key][lang]}</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={shortcutDrafts[key] ?? a11y.shortcuts[key]}
                      onChange={(e) => setShortcutDrafts((prev) => ({ ...prev, [key]: e.target.value }))}
                      onBlur={() => handleCommitShortcut(key)}
                      className="w-24 px-2 py-1 text-center font-mono text-xs rounded border border-[var(--nein-border)] bg-[var(--nein-sub)]"
                      aria-label={SHORTCUT_LABELS[key][lang]}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] space-y-2.5 text-xs">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {lang === 'ja' ? 'スクリーンリーダー支援・地図テキスト要約' : 'Screen Reader & Map Text Alternatives'}
            </h3>
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={a11y.screenReaderAnnouncements}
                onChange={(e) => updateA11y({ screenReaderAnnouncements: e.target.checked })}
                className="mt-0.5"
              />
              <span>
                <strong>{lang === 'ja' ? 'ARIAライブリージョン自動通知（過剰読み上げ抑制付き）' : 'Throttled ARIA Live Region Announcements'}</strong>
                <span className="block text-slate-500 dark:text-slate-400">
                  {lang === 'ja' ? '重要な状態変化や新着警報を適切な間隔でスクリーンリーダーへ通知します。' : 'Announces key alert changes without flooding screen readers.'}
                </span>
              </span>
            </label>
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={a11y.showMapTextSummary}
                onChange={(e) => updateA11y({ showMapTextSummary: e.target.checked })}
                className="mt-0.5"
              />
              <span>
                <strong>{lang === 'ja' ? '地図パネルに構造化テキスト一覧を常時表示' : 'Always Show Structured Text Summary Table on Maps'}</strong>
                <span className="block text-slate-500 dark:text-slate-400">
                  {lang === 'ja' ? '震度分布や対象都道府県を画像だけでなく表形式テキストでも確認できます。' : 'Provides prefecture-by-prefecture tables alongside every disaster map.'}
                </span>
              </span>
            </label>
          </div>
        </div>
      )}

      {/* =====================================================================
          5. ACCESSIBILITY PRESETS (Section 15 — With Diff Confirmation)
         ===================================================================== */}
      {activeCat === 'presets' && (
        <div className="space-y-4" data-testid="a11y-panel-presets">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {lang === 'ja'
              ? '目的に応じたアクセシビリティ設定を一括適用できます。適用前に変更内容を確認でき、ユーザーが設定済みの緊急通知条件・音量は変更しません。'
              : 'Apply curated accessibility bundles with a before/after preview. User alert thresholds and volumes are always preserved.'}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {ACCESSIBILITY_PRESETS.map((preset) => {
              const isCurrent = a11y.activePreset === preset.id;
              return (
                <div
                  key={preset.id}
                  className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 ${
                    isCurrent
                      ? 'border-[var(--nein-accent)] bg-[var(--nein-accent-soft)]'
                      : 'border-[var(--nein-border)] bg-[var(--nein-sub)]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">{preset.name[lang]}</h3>
                      {isCurrent && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)]">
                          {lang === 'ja' ? '適用中' : 'Active'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-[var(--nein-accent-text)] mt-0.5">{preset.tagline[lang]}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{preset.summary[lang]}</p>
                  </div>
                  <button
                    type="button"
                    data-testid={`preset-select-${preset.id}`}
                    onClick={() => handleRequestPreset(preset.id)}
                    className="self-start px-3 py-1.5 rounded-lg text-xs font-bold border border-[var(--nein-border)] bg-[var(--nein-surface)] hover:border-[var(--nein-accent)]"
                  >
                    {lang === 'ja' ? '変更内容を確認して適用' : 'Preview & Apply'}
                  </button>
                </div>
              );
            })}
          </div>

          {pendingPreset && (
            <div
              role="dialog"
              aria-label="Preset change confirmation"
              data-testid="preset-diff-confirm"
              className="p-4 rounded-xl border-2 border-[var(--nein-accent)] bg-[var(--nein-surface)] space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  {lang === 'ja'
                    ? `プリセット「${pendingPreset.id}」の変更内容確認`
                    : `Confirm Changes for Preset "${pendingPreset.id}"`}
                </h4>
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  {lang === 'ja' ? '※ 緊急通知条件・音量は維持されます' : 'Alert thresholds & volume preserved'}
                </span>
              </div>

              {pendingPreset.diffs.length === 0 ? (
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {lang === 'ja' ? '現在の設定と同一です。' : 'Already matches your current settings.'}
                </p>
              ) : (
                <ul className="divide-y divide-[var(--nein-border-subtle)] text-xs border border-[var(--nein-border)] rounded-lg overflow-hidden">
                  {pendingPreset.diffs.map((d, idx) => (
                    <li key={idx} className="flex items-center justify-between gap-2 px-3 py-1.5 bg-[var(--nein-sub)]">
                      <span className="font-bold">{d.label[lang]}</span>
                      <span className="font-mono">
                        <span className="text-slate-500 line-through mr-2">{d.before}</span>→{' '}
                        <span className="font-bold text-[var(--nein-accent-text)] ml-1">{d.after}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="preset-confirm-apply"
                  onClick={handleConfirmPreset}
                  className="px-4 py-1.5 rounded-lg bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)] text-xs font-bold"
                >
                  {lang === 'ja' ? 'この内容で適用する' : 'Apply Preset'}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingPreset(null)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--nein-border)] text-xs font-semibold"
                >
                  {lang === 'ja' ? 'キャンセル' : 'Cancel'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          6. EMERGENCY ASSIST (Sections 16, 21, 22)
         ===================================================================== */}
      {activeCat === 'emergency' && (
        <div className="space-y-4" data-testid="a11y-panel-emergency">
          <div className="p-4 rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {lang === 'ja' ? '緊急時フォーカスモード（自動起動）' : 'Emergency Focus Mode (Auto-Trigger)'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {lang === 'ja'
                    ? '緊急地震速報・津波警報・大津波警報・特別警報の受信時にBGMを一時停止し、装飾演出を止めて緊急情報と避難行動を最優先表示します。色覚モードは維持され、解除時に通常表示へ戻ります。'
                    : 'On EEW, Tsunami Warning, Major Tsunami, or Special Warnings, pauses BGM, halts decorative motion, and prioritizes critical action guidance while preserving Color Vision mode.'}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={a11y.emergencyFocusAutoEnabled}
                  onChange={(e) => updateA11y({ emergencyFocusAutoEnabled: e.target.checked })}
                />
                <span>{a11y.emergencyFocusAutoEnabled ? 'ON' : 'OFF'}</span>
              </label>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-amber-400/70 bg-amber-50/70 dark:bg-amber-950/30 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-amber-950 dark:text-amber-100 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  {lang === 'ja' ? 'セーフモード（安全軽量フォールバック）' : 'Safe Mode (Minimal Fail-Safe UI)'}
                </h3>
                <p className="text-xs text-amber-900/90 dark:text-amber-200/90 mt-0.5">
                  {lang === 'ja'
                    ? 'Liquid Glass・背景アニメーション・BGM・装飾をすべて無効化しClassic UIで安定動作させます。通常設定は削除せず保持され、いつでも通常モードへ戻せます。'
                    : 'Forces Classic UI and disables glass, background motion, BGM, and decorative effects without erasing your normal settings. Switch back anytime.'}
                </p>
              </div>
              <button
                type="button"
                data-testid="toggle-safe-mode-btn"
                onClick={() => updateA11y({ safeModeEnabled: !a11y.safeModeEnabled }, true)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold shrink-0 ${
                  a11y.safeModeEnabled
                    ? 'bg-emerald-700 text-white'
                    : 'bg-amber-600 text-white hover:bg-amber-700'
                }`}
              >
                {a11y.safeModeEnabled
                  ? lang === 'ja'
                    ? '通常モードへ復帰'
                    : 'Return to Normal Mode'
                  : lang === 'ja'
                  ? 'セーフモードを起動'
                  : 'Enable Safe Mode'}
              </button>
            </div>
          </div>

          <div className="p-4 rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {lang === 'ja' ? '訓練・動作確認ハブ（12項目テスト）' : 'Verification & Test Hub (12 Checks)'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {lang === 'ja'
                  ? '通知・EEW・津波・気象警報・音声・字幕・視覚通知・振動・緊急フォーカス・色覚・オフライン表示を安全に検証します（TEST表示付き・実履歴分離）。'
                  : 'Safely verify alerts, EEW, Tsunami, Weather, speech, subtitles, visual cues, vibration, Focus Mode, Color Vision, and Offline banner.'}
              </p>
            </div>
            <button
              type="button"
              data-testid="open-test-hub-btn"
              onClick={onOpenTestHub}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)] text-xs font-bold"
            >
              <FlaskConical className="w-4 h-4" />
              {lang === 'ja' ? 'テストハブを開く' : 'Open Test Hub'}
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          7. SYSTEM ASSIST (Auto-Lightweight, JSON Backup/Restore, Diagnostics, Reset)
         ===================================================================== */}
      {activeCat === 'system' && (
        <div className="space-y-4" data-testid="a11y-panel-system">
          {/* Auto-Lightweight */}
          <div className="p-4 rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-[var(--nein-accent)]" />
                {lang === 'ja' ? '自動軽量化（フレームレート監視）' : 'Auto-Lightweight (Real FPS Monitor)'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {lang === 'ja'
                  ? '描画負荷が高い端末では装飾アニメーションやぼかし強度のみを段階的に軽量化し、防災情報の受信・通知・音声・地図精度は維持します。'
                  : 'Gradually lowers decorative motion & blur under sustained low FPS without ever degrading feeds, alerts, speech, or map accuracy.'}
              </p>
              <div className="text-xs font-mono text-slate-700 dark:text-slate-300">
                FPS: {measuredFps !== null ? `${measuredFps} fps` : '計測中 / N/A'} | Level: {autoLightweightLevel}
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={a11y.autoLightweightEnabled}
                onChange={(e) => updateA11y({ autoLightweightEnabled: e.target.checked })}
              />
              <span>{a11y.autoLightweightEnabled ? 'ON' : 'OFF'}</span>
            </label>
          </div>

          {/* JSON Backup & Restore (Section 23) */}
          <div className="p-4 rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] space-y-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {lang === 'ja' ? '設定のエクスポート・インポート（JSONバックアップ）' : 'Settings Backup Export & Validated Import (JSON)'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {lang === 'ja'
                  ? 'テーマ・色覚・アクセシビリティ・読み上げ・BGM設定をJSON保存。APIキー・個人情報・音声ファイルは含みません。読込時は構造検証と差分確認を行います。'
                  : 'Saves theme, color vision, accessibility, speech, and BGM preferences to JSON (excludes secrets/PII/uploads). Validates schema & shows diff before import.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="export-settings-json-btn"
                onClick={handleExportBackup}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)] text-xs font-bold"
              >
                <Download className="w-3.5 h-3.5" />
                {lang === 'ja' ? 'JSONを書き出す' : 'Export JSON'}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)] text-xs font-bold"
              >
                <Upload className="w-3.5 h-3.5" />
                {lang === 'ja' ? 'JSONを読み込む' : 'Import JSON'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFileChange}
                className="hidden"
              />
            </div>

            {importValidation && (
              <div className="p-3 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)] space-y-2 text-xs">
                {!importValidation.valid ? (
                  <p className="font-bold text-red-700 dark:text-red-300">{importValidation.error}</p>
                ) : (
                  <>
                    <div className="font-bold text-emerald-700 dark:text-emerald-300">
                      {lang === 'ja'
                        ? `検証OK（変更項目 ${importValidation.changes.length}件）。以下の内容で復元しますか？`
                        : `Validated (${importValidation.changes.length} changes). Apply this backup?`}
                    </div>
                    {importValidation.changes.length > 0 && (
                      <ul className="space-y-1 font-mono text-[11px]">
                        {importValidation.changes.map((c, idx) => (
                          <li key={idx}>
                            {c.label[lang]}: {c.before} → <strong>{c.after}</strong>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (importValidation.payload) {
                            onApplyImportedBackup(importValidation.payload);
                            setStatusMessage(
                              lang === 'ja' ? 'バックアップ設定を適用しました。' : 'Backup settings applied.',
                            );
                          }
                          setImportValidation(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)] font-bold"
                      >
                        {lang === 'ja' ? '復元を適用' : 'Apply Backup'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setImportValidation(null)}
                        className="px-3 py-1.5 rounded-lg border border-[var(--nein-border)]"
                      >
                        {lang === 'ja' ? 'キャンセル' : 'Cancel'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Diagnostics Jump + Category & Full Reset (Section 24 & 27) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-4 rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] space-y-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {lang === 'ja' ? 'システム診断・接続監視' : 'System Diagnostics & Feed Monitor'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {lang === 'ja'
                  ? 'API接続状態・データ鮮度・WebGL・音声機能・ストレージ容量・エラーログを確認しTXT/JSON保存できます。'
                  : 'Inspect real API status, freshness, WebGL, Speech, storage usage, and client error logs with TXT/JSON export.'}
              </p>
              <button
                type="button"
                onClick={onOpenDiagnostics}
                className="px-3 py-1.5 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)] text-xs font-bold hover:border-[var(--nein-accent)]"
              >
                {lang === 'ja' ? '稼働状況・システム診断を開く' : 'Open Status & Diagnostics'}
              </button>
            </div>

            <div className="p-4 rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] space-y-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <RotateCcw className="w-4 h-4" />
                {lang === 'ja' ? 'カテゴリ別・一括リセット' : 'Reset Settings'}
              </h3>
              <div className="flex flex-wrap gap-1.5 text-xs">
                {(['visual', 'hearing', 'reading', 'operation'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setConfirmResetScope(cat)}
                    className="px-2.5 py-1 rounded border border-[var(--nein-border)] bg-[var(--nein-surface)] font-semibold hover:border-red-500"
                  >
                    {SUBCAT_META.find((m) => m.id === cat)?.label[lang]}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setConfirmResetScope('all')}
                  className="px-2.5 py-1 rounded border border-red-400 text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 font-bold"
                >
                  {lang === 'ja' ? 'すべて初期化' : 'Reset All A11y'}
                </button>
              </div>
              {confirmResetScope && (
                <div className="p-2.5 rounded-lg border border-red-400 bg-red-50 dark:bg-red-950/40 text-xs space-y-2">
                  <div className="font-bold text-red-900 dark:text-red-200">
                    {lang === 'ja'
                      ? '本当に標準設定へ戻しますか？（防災情報の受信設定は維持されます）'
                      : 'Restore defaults for this scope? (Feed & notification settings are kept.)'}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleConfirmReset}
                      className="px-3 py-1 rounded bg-red-600 text-white font-bold"
                    >
                      {lang === 'ja' ? 'リセット実行' : 'Confirm Reset'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetScope(null)}
                      className="px-3 py-1 rounded border border-[var(--nein-border)] bg-[var(--nein-surface)]"
                    >
                      {lang === 'ja' ? 'キャンセル' : 'Cancel'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
