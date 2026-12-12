import type { BgmSettings } from './bgmManager';
import {
  type ColorVisionMode,
  DEFAULT_COLOR_VISION_MODE,
  isValidColorVisionMode,
} from './colorVision';
import type { EewSpeechSettings } from './eewSpeech';
import type { AppLanguage } from './i18n';
import {
  DEFAULT_THEME_SETTINGS,
  type ThemeSettings,
  isValidBackgroundMotion,
  isValidColorTheme,
  isValidThemeMode,
  isValidUiStyle,
} from './themeSettings';

export const ACCESSIBILITY_SETTINGS_STORAGE_KEY = 'nein_a11y_assist_settings_v1';
export const ACCESSIBILITY_BACKUP_SCHEMA_VERSION = 1;
export const NEIN_APP_VERSION = '2.5.0-assist';

export const FONT_SCALE_OPTIONS = [75, 85, 100, 110, 125, 150, 175, 200] as const;
export type FontScalePercent = (typeof FONT_SCALE_OPTIONS)[number];

export type FontModeId = 'standard' | 'gothic' | 'mincho' | 'ud' | 'system';
export type LetterSpacingMode = 'normal' | 'wide' | 'wider';
export type LineHeightMode = 'compact' | 'normal' | 'relaxed' | 'loose';
export type FontWeightMode = 'normal' | 'medium' | 'bold';
export type MotionReductionMode = 'standard' | 'reduced' | 'off';

export type FuriganaMode =
  | 'off'
  | 'hard_places'
  | 'disaster_terms'
  | 'places_and_terms'
  | 'all_known';

export type AccessibilityPresetId =
  | 'standard'
  | 'visibility'
  | 'voice_assist'
  | 'visual_assist'
  | 'easy_read'
  | 'performance'
  | 'custom';

export type AccessibilityCategoryId =
  | 'visual'
  | 'hearing'
  | 'reading'
  | 'operation'
  | 'presets'
  | 'emergency'
  | 'system';

export interface LiquidGlassTuning {
  opacity: number; // 0..100 (higher = more opaque glass for legibility)
  blurStrength: number; // 0..100
  sheenStrength: number; // 0..100
  refractionEnabled: boolean;
  emphasizeBorders: boolean;
  opaqueTextBackdrop: boolean;
}

export interface SpeechTargetsConfig {
  eew: boolean;
  quake: boolean;
  tsunami: boolean;
  weatherWarning: boolean;
  volcano: boolean;
  other: boolean;
}

export interface KeyboardShortcutMap {
  home: string;
  quake: string;
  weather: string;
  map: string;
  status: string;
  settings: string;
  glossary: string;
  readLatest: string;
}

export interface AccessibilityAssistSettings {
  // Visual Assist
  fontScale: FontScalePercent;
  fontMode: FontModeId;
  letterSpacing: LetterSpacingMode;
  lineHeight: LineHeightMode;
  fontWeightMode: FontWeightMode;
  liquidGlass: LiquidGlassTuning;
  motionMode: MotionReductionMode;

  // Hearing & Speech Assist
  speechTargets: SpeechTargetsConfig;
  speechAutoRead: boolean;
  speechRepeatCount: 1 | 2 | 3;
  visualAlertEnabled: boolean;
  subtitleEnabled: boolean;
  textNotificationBanner: boolean;
  emphasizeEmergencyCards: boolean;
  vibrationEnabled: boolean;

  // Reading & Comprehension Assist
  easyJapanese: boolean;
  furiganaMode: FuriganaMode;
  glossaryEnabled: boolean;

  // Operation & Screen Reader Assist
  keyboardShortcutsEnabled: boolean;
  shortcuts: KeyboardShortcutMap;
  screenReaderAnnouncements: boolean;
  showMapTextSummary: boolean;

  // Preset Tracking
  activePreset: AccessibilityPresetId;

  // Emergency & System Assist
  emergencyFocusAutoEnabled: boolean;
  autoLightweightEnabled: boolean;
  safeModeEnabled: boolean;
}

export const DEFAULT_LIQUID_GLASS_TUNING: LiquidGlassTuning = {
  opacity: 68,
  blurStrength: 65,
  sheenStrength: 60,
  refractionEnabled: true,
  emphasizeBorders: false,
  opaqueTextBackdrop: false,
};

export const DEFAULT_SPEECH_TARGETS: SpeechTargetsConfig = {
  eew: true,
  quake: true,
  tsunami: true,
  weatherWarning: true,
  volcano: true,
  other: false,
};

export const DEFAULT_KEYBOARD_SHORTCUTS: KeyboardShortcutMap = {
  home: 'Alt+1',
  quake: 'Alt+2',
  weather: 'Alt+3',
  map: 'Alt+4',
  status: 'Alt+5',
  settings: 'Alt+6',
  glossary: 'Alt+G',
  readLatest: 'Alt+R',
};

export const DEFAULT_ACCESSIBILITY_SETTINGS: AccessibilityAssistSettings = {
  fontScale: 100,
  fontMode: 'standard',
  letterSpacing: 'normal',
  lineHeight: 'normal',
  fontWeightMode: 'normal',
  liquidGlass: { ...DEFAULT_LIQUID_GLASS_TUNING },
  motionMode: 'standard',

  speechTargets: { ...DEFAULT_SPEECH_TARGETS },
  speechAutoRead: true,
  speechRepeatCount: 1,
  visualAlertEnabled: true,
  subtitleEnabled: false,
  textNotificationBanner: true,
  emphasizeEmergencyCards: false,
  vibrationEnabled: false,

  easyJapanese: false,
  furiganaMode: 'off',
  glossaryEnabled: true,

  keyboardShortcutsEnabled: true,
  shortcuts: { ...DEFAULT_KEYBOARD_SHORTCUTS },
  screenReaderAnnouncements: true,
  showMapTextSummary: false,

  activePreset: 'standard',

  emergencyFocusAutoEnabled: true,
  autoLightweightEnabled: true,
  safeModeEnabled: false,
};

export const FONT_MODE_META: Record<
  FontModeId,
  {
    stack: string;
    license: string;
    labels: Record<AppLanguage, string>;
    descriptions: Record<AppLanguage, string>;
  }
> = {
  standard: {
    stack: "'Plus Jakarta Sans', 'Noto Sans JP', system-ui, -apple-system, sans-serif",
    license: 'SIL OFL 1.1 (Plus Jakarta Sans / Noto Sans JP)',
    labels: {
      ja: '標準フォント (NEiN)',
      en: 'Standard (NEiN)',
      zh: '标准字体 (NEiN)',
      ko: '표준 글꼴 (NEiN)',
    },
    descriptions: {
      ja: 'Plus Jakarta Sans + Noto Sans JP の標準構成',
      en: 'Default Plus Jakarta Sans + Noto Sans JP pairing',
      zh: '默认的 Plus Jakarta Sans + Noto Sans JP 组合',
      ko: '기본 Plus Jakarta Sans + Noto Sans JP 조합',
    },
  },
  gothic: {
    stack:
      "'Noto Sans JP', 'Hiragino Kaku Gothic ProN', 'Yu Gothic UI', 'Meiryo', sans-serif",
    license: 'SIL OFL 1.1 (Noto Sans JP) + OS Gothic fallback',
    labels: {
      ja: 'ゴシック体',
      en: 'Gothic (Sans-Serif)',
      zh: '黑体 (Gothic)',
      ko: '고딕체',
    },
    descriptions: {
      ja: '均一な線幅で画面表示に適したサンセリフ系書体',
      en: 'Clean uniform-stroke sans-serif for screen clarity',
      zh: '笔画均匀、适合屏幕阅读的无衬线体',
      ko: '균일한 선 두께로 화면 가독성이 높은 고딕 서체',
    },
  },
  mincho: {
    stack:
      "'Noto Serif JP', 'Hiragino Mincho ProN', 'Yu Mincho', 'MS PMincho', Georgia, serif",
    license: 'SIL OFL 1.1 (Noto Serif JP) + OS Serif fallback',
    labels: {
      ja: '明朝体',
      en: 'Mincho (Serif)',
      zh: '明朝体 (宋体)',
      ko: '명조체',
    },
    descriptions: {
      ja: '長文の防災解説や電文を読みやすい明朝・セリフ書体',
      en: 'Editorial serif suited for long bulletins and guidance',
      zh: '适合长篇防灾解说与通报的衬线字体',
      ko: '긴 방재 안내문 읽기에 적합한 명조 서체',
    },
  },
  ud: {
    stack:
      "'BIZ UDPGothic', 'UD Digi Kyokasho NK-R', 'Noto Sans JP', 'Hiragino Kaku Gothic ProN', sans-serif",
    license: 'SIL OFL 1.1 (Morisawa BIZ UDPGothic)',
    labels: {
      ja: 'ユニバーサルデザインフォント (UD)',
      en: 'Universal Design Font (BIZ UDPGothic)',
      zh: '通用设计字体 (UD)',
      ko: '유니버설 디자인 글꼴 (UD)',
    },
    descriptions: {
      ja: '文字の形・濁点・数字の誤認を抑える BIZ UDPGothic（SIL OFL）',
      en: 'Morisawa BIZ UDPGothic (SIL OFL) designed to prevent character misreading',
      zh: '降低数字与相似字形误读率的 BIZ UDPGothic（SIL OFL）',
      ko: '숫자와 유사 글자 오독을 줄이는 BIZ UDPGothic (SIL OFL)',
    },
  },
  system: {
    stack: "system-ui, -apple-system, 'Segoe UI', 'Hiragino Sans', 'Yu Gothic UI', sans-serif",
    license: 'OS Built-in System Font (Zero external font download)',
    labels: {
      ja: 'システム標準フォント',
      en: 'System Default Font',
      zh: '系统默认字体',
      ko: '시스템 기본 글꼴',
    },
    descriptions: {
      ja: '端末OSの標準書体を使用し、高速・軽量に表示',
      en: 'Uses native OS font stack with zero extra webfont load',
      zh: '使用设备系统原生字体，加载迅速轻量',
      ko: '기기 OS 기본 서체를 사용하여 빠르고 가볍게 표시',
    },
  },
};

export function isValidFontScale(value: unknown): value is FontScalePercent {
  return typeof value === 'number' && (FONT_SCALE_OPTIONS as readonly number[]).includes(value);
}

export function isValidFontMode(value: unknown): value is FontModeId {
  return value === 'standard' || value === 'gothic' || value === 'mincho' || value === 'ud' || value === 'system';
}

export function isValidLetterSpacing(value: unknown): value is LetterSpacingMode {
  return value === 'normal' || value === 'wide' || value === 'wider';
}

export function isValidLineHeight(value: unknown): value is LineHeightMode {
  return value === 'compact' || value === 'normal' || value === 'relaxed' || value === 'loose';
}

export function isValidFontWeight(value: unknown): value is FontWeightMode {
  return value === 'normal' || value === 'medium' || value === 'bold';
}

export function isValidMotionMode(value: unknown): value is MotionReductionMode {
  return value === 'standard' || value === 'reduced' || value === 'off';
}

export function isValidFuriganaMode(value: unknown): value is FuriganaMode {
  return (
    value === 'off' ||
    value === 'hard_places' ||
    value === 'disaster_terms' ||
    value === 'places_and_terms' ||
    value === 'all_known'
  );
}

export function isValidPresetId(value: unknown): value is AccessibilityPresetId {
  return (
    value === 'standard' ||
    value === 'visibility' ||
    value === 'voice_assist' ||
    value === 'visual_assist' ||
    value === 'easy_read' ||
    value === 'performance' ||
    value === 'custom'
  );
}

function clampPercent(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Validates that a keyboard shortcut uses safe Alt/Alt+Shift combinations
 * and never conflicts with reserved browser/OS shortcuts (Ctrl/Meta+C/V/W/T/R/L/N/Q/P/F, F5, F12).
 */
const RESERVED_BROWSER_KEYS = new Set([
  'CTRL+C',
  'CTRL+V',
  'CTRL+X',
  'CTRL+A',
  'CTRL+W',
  'CTRL+T',
  'CTRL+N',
  'CTRL+R',
  'CTRL+L',
  'CTRL+F',
  'CTRL+P',
  'CTRL+S',
  'CTRL+Q',
  'CTRL+Z',
  'META+C',
  'META+V',
  'META+W',
  'META+T',
  'META+Q',
  'META+R',
  'F5',
  'F11',
  'F12',
]);

export function normalizeShortcutString(raw: string): string {
  return raw
    .trim()
    .split('+')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const up = part.toUpperCase();
      if (up === 'ALT') return 'Alt';
      if (up === 'SHIFT') return 'Shift';
      if (up === 'CTRL' || up === 'CONTROL') return 'Ctrl';
      if (up === 'META' || up === 'CMD') return 'Meta';
      return up.length === 1 ? up : part;
    })
    .join('+');
}

export function isSafeCustomShortcut(raw: string): boolean {
  const norm = normalizeShortcutString(raw);
  if (!norm) return false;
  const upper = norm.toUpperCase();
  if (RESERVED_BROWSER_KEYS.has(upper)) return false;
  // Require Alt modifier so plain typing and browser Ctrl/Cmd shortcuts never collide
  if (!upper.startsWith('ALT+')) return false;
  const parts = upper.split('+');
  const key = parts[parts.length - 1];
  return /^[A-Z0-9]$/.test(key);
}

export function sanitizeAccessibilitySettings(
  input: Partial<AccessibilityAssistSettings> | null | undefined,
): AccessibilityAssistSettings {
  const src = input && typeof input === 'object' ? input : {};
  const lgIn = (src.liquidGlass && typeof src.liquidGlass === 'object' ? src.liquidGlass : {}) as Partial<LiquidGlassTuning>;
  const stIn = (src.speechTargets && typeof src.speechTargets === 'object' ? src.speechTargets : {}) as Partial<SpeechTargetsConfig>;
  const scIn = (src.shortcuts && typeof src.shortcuts === 'object' ? src.shortcuts : {}) as Partial<KeyboardShortcutMap>;

  const sanitizeShortcut = (val: unknown, fallback: string): string => {
    if (typeof val !== 'string') return fallback;
    const norm = normalizeShortcutString(val);
    return isSafeCustomShortcut(norm) ? norm : fallback;
  };

  const repeatRaw = src.speechRepeatCount;
  const speechRepeatCount: 1 | 2 | 3 = repeatRaw === 2 ? 2 : repeatRaw === 3 ? 3 : 1;

  return {
    fontScale: isValidFontScale(src.fontScale) ? src.fontScale : DEFAULT_ACCESSIBILITY_SETTINGS.fontScale,
    fontMode: isValidFontMode(src.fontMode) ? src.fontMode : DEFAULT_ACCESSIBILITY_SETTINGS.fontMode,
    letterSpacing: isValidLetterSpacing(src.letterSpacing)
      ? src.letterSpacing
      : DEFAULT_ACCESSIBILITY_SETTINGS.letterSpacing,
    lineHeight: isValidLineHeight(src.lineHeight)
      ? src.lineHeight
      : DEFAULT_ACCESSIBILITY_SETTINGS.lineHeight,
    fontWeightMode: isValidFontWeight(src.fontWeightMode)
      ? src.fontWeightMode
      : DEFAULT_ACCESSIBILITY_SETTINGS.fontWeightMode,
    liquidGlass: {
      opacity: clampPercent(lgIn.opacity, DEFAULT_LIQUID_GLASS_TUNING.opacity),
      blurStrength: clampPercent(lgIn.blurStrength, DEFAULT_LIQUID_GLASS_TUNING.blurStrength),
      sheenStrength: clampPercent(lgIn.sheenStrength, DEFAULT_LIQUID_GLASS_TUNING.sheenStrength),
      refractionEnabled:
        typeof lgIn.refractionEnabled === 'boolean'
          ? lgIn.refractionEnabled
          : DEFAULT_LIQUID_GLASS_TUNING.refractionEnabled,
      emphasizeBorders:
        typeof lgIn.emphasizeBorders === 'boolean'
          ? lgIn.emphasizeBorders
          : DEFAULT_LIQUID_GLASS_TUNING.emphasizeBorders,
      opaqueTextBackdrop:
        typeof lgIn.opaqueTextBackdrop === 'boolean'
          ? lgIn.opaqueTextBackdrop
          : DEFAULT_LIQUID_GLASS_TUNING.opaqueTextBackdrop,
    },
    motionMode: isValidMotionMode(src.motionMode)
      ? src.motionMode
      : DEFAULT_ACCESSIBILITY_SETTINGS.motionMode,

    speechTargets: {
      eew: typeof stIn.eew === 'boolean' ? stIn.eew : DEFAULT_SPEECH_TARGETS.eew,
      quake: typeof stIn.quake === 'boolean' ? stIn.quake : DEFAULT_SPEECH_TARGETS.quake,
      tsunami: typeof stIn.tsunami === 'boolean' ? stIn.tsunami : DEFAULT_SPEECH_TARGETS.tsunami,
      weatherWarning:
        typeof stIn.weatherWarning === 'boolean'
          ? stIn.weatherWarning
          : DEFAULT_SPEECH_TARGETS.weatherWarning,
      volcano: typeof stIn.volcano === 'boolean' ? stIn.volcano : DEFAULT_SPEECH_TARGETS.volcano,
      other: typeof stIn.other === 'boolean' ? stIn.other : DEFAULT_SPEECH_TARGETS.other,
    },
    speechAutoRead:
      typeof src.speechAutoRead === 'boolean'
        ? src.speechAutoRead
        : DEFAULT_ACCESSIBILITY_SETTINGS.speechAutoRead,
    speechRepeatCount,
    visualAlertEnabled:
      typeof src.visualAlertEnabled === 'boolean'
        ? src.visualAlertEnabled
        : DEFAULT_ACCESSIBILITY_SETTINGS.visualAlertEnabled,
    subtitleEnabled:
      typeof src.subtitleEnabled === 'boolean'
        ? src.subtitleEnabled
        : DEFAULT_ACCESSIBILITY_SETTINGS.subtitleEnabled,
    textNotificationBanner:
      typeof src.textNotificationBanner === 'boolean'
        ? src.textNotificationBanner
        : DEFAULT_ACCESSIBILITY_SETTINGS.textNotificationBanner,
    emphasizeEmergencyCards:
      typeof src.emphasizeEmergencyCards === 'boolean'
        ? src.emphasizeEmergencyCards
        : DEFAULT_ACCESSIBILITY_SETTINGS.emphasizeEmergencyCards,
    vibrationEnabled:
      typeof src.vibrationEnabled === 'boolean'
        ? src.vibrationEnabled
        : DEFAULT_ACCESSIBILITY_SETTINGS.vibrationEnabled,

    easyJapanese:
      typeof src.easyJapanese === 'boolean'
        ? src.easyJapanese
        : DEFAULT_ACCESSIBILITY_SETTINGS.easyJapanese,
    furiganaMode: isValidFuriganaMode(src.furiganaMode)
      ? src.furiganaMode
      : DEFAULT_ACCESSIBILITY_SETTINGS.furiganaMode,
    glossaryEnabled:
      typeof src.glossaryEnabled === 'boolean'
        ? src.glossaryEnabled
        : DEFAULT_ACCESSIBILITY_SETTINGS.glossaryEnabled,

    keyboardShortcutsEnabled:
      typeof src.keyboardShortcutsEnabled === 'boolean'
        ? src.keyboardShortcutsEnabled
        : DEFAULT_ACCESSIBILITY_SETTINGS.keyboardShortcutsEnabled,
    shortcuts: {
      home: sanitizeShortcut(scIn.home, DEFAULT_KEYBOARD_SHORTCUTS.home),
      quake: sanitizeShortcut(scIn.quake, DEFAULT_KEYBOARD_SHORTCUTS.quake),
      weather: sanitizeShortcut(scIn.weather, DEFAULT_KEYBOARD_SHORTCUTS.weather),
      map: sanitizeShortcut(scIn.map, DEFAULT_KEYBOARD_SHORTCUTS.map),
      status: sanitizeShortcut(scIn.status, DEFAULT_KEYBOARD_SHORTCUTS.status),
      settings: sanitizeShortcut(scIn.settings, DEFAULT_KEYBOARD_SHORTCUTS.settings),
      glossary: sanitizeShortcut(scIn.glossary, DEFAULT_KEYBOARD_SHORTCUTS.glossary),
      readLatest: sanitizeShortcut(scIn.readLatest, DEFAULT_KEYBOARD_SHORTCUTS.readLatest),
    },
    screenReaderAnnouncements:
      typeof src.screenReaderAnnouncements === 'boolean'
        ? src.screenReaderAnnouncements
        : DEFAULT_ACCESSIBILITY_SETTINGS.screenReaderAnnouncements,
    showMapTextSummary:
      typeof src.showMapTextSummary === 'boolean'
        ? src.showMapTextSummary
        : DEFAULT_ACCESSIBILITY_SETTINGS.showMapTextSummary,

    activePreset: isValidPresetId(src.activePreset)
      ? src.activePreset
      : DEFAULT_ACCESSIBILITY_SETTINGS.activePreset,

    emergencyFocusAutoEnabled:
      typeof src.emergencyFocusAutoEnabled === 'boolean'
        ? src.emergencyFocusAutoEnabled
        : DEFAULT_ACCESSIBILITY_SETTINGS.emergencyFocusAutoEnabled,
    autoLightweightEnabled:
      typeof src.autoLightweightEnabled === 'boolean'
        ? src.autoLightweightEnabled
        : DEFAULT_ACCESSIBILITY_SETTINGS.autoLightweightEnabled,
    safeModeEnabled:
      typeof src.safeModeEnabled === 'boolean'
        ? src.safeModeEnabled
        : DEFAULT_ACCESSIBILITY_SETTINGS.safeModeEnabled,
  };
}

export function loadAccessibilitySettings(): AccessibilityAssistSettings {
  if (typeof window === 'undefined' || !window.localStorage) {
    return sanitizeAccessibilitySettings(DEFAULT_ACCESSIBILITY_SETTINGS);
  }
  try {
    const raw = window.localStorage.getItem(ACCESSIBILITY_SETTINGS_STORAGE_KEY);
    if (!raw) {
      // Respect OS prefers-reduced-motion on first load if user has no stored motion setting
      const prefersReduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      return sanitizeAccessibilitySettings({
        ...DEFAULT_ACCESSIBILITY_SETTINGS,
        motionMode: prefersReduced ? 'reduced' : 'standard',
      });
    }
    return sanitizeAccessibilitySettings(JSON.parse(raw) as Partial<AccessibilityAssistSettings>);
  } catch {
    return sanitizeAccessibilitySettings(DEFAULT_ACCESSIBILITY_SETTINGS);
  }
}

export function saveAccessibilitySettings(settings: AccessibilityAssistSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(ACCESSIBILITY_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore quota / private browsing errors
  }
}

/**
 * Resets a single category of AccessibilityAssistSettings cleanly without touching others.
 */
export function resetAccessibilityCategory(
  current: AccessibilityAssistSettings,
  category: AccessibilityCategoryId,
): AccessibilityAssistSettings {
  switch (category) {
    case 'visual':
      return {
        ...current,
        fontScale: DEFAULT_ACCESSIBILITY_SETTINGS.fontScale,
        fontMode: DEFAULT_ACCESSIBILITY_SETTINGS.fontMode,
        letterSpacing: DEFAULT_ACCESSIBILITY_SETTINGS.letterSpacing,
        lineHeight: DEFAULT_ACCESSIBILITY_SETTINGS.lineHeight,
        fontWeightMode: DEFAULT_ACCESSIBILITY_SETTINGS.fontWeightMode,
        liquidGlass: { ...DEFAULT_LIQUID_GLASS_TUNING },
        motionMode: DEFAULT_ACCESSIBILITY_SETTINGS.motionMode,
        activePreset: 'custom',
      };
    case 'hearing':
      return {
        ...current,
        speechTargets: { ...DEFAULT_SPEECH_TARGETS },
        speechAutoRead: DEFAULT_ACCESSIBILITY_SETTINGS.speechAutoRead,
        speechRepeatCount: DEFAULT_ACCESSIBILITY_SETTINGS.speechRepeatCount,
        visualAlertEnabled: DEFAULT_ACCESSIBILITY_SETTINGS.visualAlertEnabled,
        subtitleEnabled: DEFAULT_ACCESSIBILITY_SETTINGS.subtitleEnabled,
        textNotificationBanner: DEFAULT_ACCESSIBILITY_SETTINGS.textNotificationBanner,
        emphasizeEmergencyCards: DEFAULT_ACCESSIBILITY_SETTINGS.emphasizeEmergencyCards,
        vibrationEnabled: DEFAULT_ACCESSIBILITY_SETTINGS.vibrationEnabled,
        activePreset: 'custom',
      };
    case 'reading':
      return {
        ...current,
        easyJapanese: DEFAULT_ACCESSIBILITY_SETTINGS.easyJapanese,
        furiganaMode: DEFAULT_ACCESSIBILITY_SETTINGS.furiganaMode,
        glossaryEnabled: DEFAULT_ACCESSIBILITY_SETTINGS.glossaryEnabled,
        activePreset: 'custom',
      };
    case 'operation':
      return {
        ...current,
        keyboardShortcutsEnabled: DEFAULT_ACCESSIBILITY_SETTINGS.keyboardShortcutsEnabled,
        shortcuts: { ...DEFAULT_KEYBOARD_SHORTCUTS },
        screenReaderAnnouncements: DEFAULT_ACCESSIBILITY_SETTINGS.screenReaderAnnouncements,
        showMapTextSummary: DEFAULT_ACCESSIBILITY_SETTINGS.showMapTextSummary,
        activePreset: 'custom',
      };
    case 'emergency':
      return {
        ...current,
        emergencyFocusAutoEnabled: DEFAULT_ACCESSIBILITY_SETTINGS.emergencyFocusAutoEnabled,
        safeModeEnabled: false,
      };
    case 'system':
      return {
        ...current,
        autoLightweightEnabled: DEFAULT_ACCESSIBILITY_SETTINGS.autoLightweightEnabled,
        safeModeEnabled: false,
      };
    case 'presets':
    default:
      return sanitizeAccessibilitySettings(DEFAULT_ACCESSIBILITY_SETTINGS);
  }
}

// ============================================================================
// Accessibility Presets (Section 15) — Preserves user emergency alert thresholds & volume
// ============================================================================

export interface PresetBundleInput {
  a11y: AccessibilityAssistSettings;
  theme: ThemeSettings;
  colorVisionMode: ColorVisionMode;
  eewSpeechEnabled: boolean;
}

export interface PresetBundleResult {
  a11y: AccessibilityAssistSettings;
  theme: ThemeSettings;
  colorVisionMode: ColorVisionMode;
  eewSpeechEnabled: boolean;
}

export interface PresetDiffItem {
  label: Record<AppLanguage, string>;
  before: string;
  after: string;
}

export interface AccessibilityPresetDefinition {
  id: Exclude<AccessibilityPresetId, 'custom'>;
  name: Record<AppLanguage, string>;
  tagline: Record<AppLanguage, string>;
  summary: Record<AppLanguage, string>;
}

export const ACCESSIBILITY_PRESETS: AccessibilityPresetDefinition[] = [
  {
    id: 'standard',
    name: {
      ja: 'Standard — 標準',
      en: 'Standard',
      zh: 'Standard — 标准',
      ko: 'Standard — 표준',
    },
    tagline: {
      ja: 'NEiNの標準バランス設定',
      en: 'Default balanced NEiN configuration',
      zh: 'NEiN 默认均衡设置',
      ko: 'NEiN 기본 균형 설정',
    },
    summary: {
      ja: '文字サイズ100%、標準アニメーション、標準配色を使用します。',
      en: '100% text scale, standard motion, and standard disaster palette.',
      zh: '100% 字号、标准动画与标准防灾配色。',
      ko: '글자 크기 100%, 표준 애니메이션, 표준 배색을 사용합니다.',
    },
  },
  {
    id: 'visibility',
    name: {
      ja: 'Visibility — 視認性重視',
      en: 'Visibility — High Legibility',
      zh: 'Visibility — 高可视性',
      ko: 'Visibility — 시인성 중시',
    },
    tagline: {
      ja: '文字150%・高コントラスト・装飾停止・枠強調',
      en: '150% text, High Contrast, Motion Off, Opaque Glass & Bold Borders',
      zh: '150% 字号・高对比度・停止装饰动画・强化边框',
      ko: '글자 150%・고대비・장식 정지・경계선 강조',
    },
    summary: {
      ja: '文字サイズ150%、高コントラスト配色、装飾アニメーション停止、ガラス透明度低減・境界線強調を適用します。',
      en: 'Sets 150% font size, High Contrast mode, stops decorative animations, increases glass opacity, and emphasizes borders.',
      zh: '应用 150% 字号、高对比度配色、停止装饰动画、降低玻璃透明度并强化边框。',
      ko: '글자 크기 150%, 고대비 배색, 장식 애니메이션 정지, 유리 불투명화 및 경계선 강조를 적용합니다.',
    },
  },
  {
    id: 'voice_assist',
    name: {
      ja: 'Voice Assist — 音声重視',
      en: 'Voice Assist — Audio & Screen Reader',
      zh: 'Voice Assist — 语音辅助',
      ko: 'Voice Assist — 음성 중시',
    },
    tagline: {
      ja: '音声読み上げ有効・文字125%・アニメーション軽減・地図テキスト表示',
      en: 'Speech ON, 125% text, Reduced Motion & Screen Reader Map Table',
      zh: '启用语音播报・125% 字号・减弱动画・地图文本列表',
      ko: '음성 읽기 ON・글자 125%・애니메이션 경감・지도 텍스트 표',
    },
    summary: {
      ja: '防災情報の音声読み上げを有効化し、文字サイズ125%、装飾アニメーション軽減、スクリーンリーダー向け地図テキスト要約を有効にします。',
      en: 'Enables disaster voice readout, 125% text size, reduced motion, and accessible text summaries for maps.',
      zh: '开启防灾语音播报、125% 字号、减弱装饰动画与面向读屏器的地图文本摘要。',
      ko: '방재 음성 읽기를 활성화하고 글자 125%, 애니메이션 경감, 스크린 리더용 지도 텍스트 요약을 켭니다.',
    },
  },
  {
    id: 'visual_assist',
    name: {
      ja: 'Visual Assist — 視覚通知重視',
      en: 'Visual Assist — Captions & Visual Alerts',
      zh: 'Visual Assist — 视觉通知优先',
      ko: 'Visual Assist — 시각 알림 중시',
    },
    tagline: {
      ja: '視覚通知・字幕・緊急カード強調・振動通知',
      en: 'Visual Alerts, Live Captions, Emergency Card Highlight & Vibration',
      zh: '视觉警报・实时字幕・紧急卡片强调・振动通知',
      ko: '시각 알림・자막・긴급 카드 강조・진동 알림',
    },
    summary: {
      ja: '聴覚に頼らず情報を把握できるよう、視覚通知・読み上げ字幕・緊急カード強調・対応端末での振動通知を有効にします。',
      en: 'Activates visual alerts, live speech subtitles, emphasized emergency cards, and vibration where supported.',
      zh: '启用视觉通知、语音字幕、紧急信息卡片强调及受支持设备上的振动提醒。',
      ko: '시각 알림, 실시간 자막, 긴급 카드 강조, 지원 기기의 진동 알림을 활성화합니다.',
    },
  },
  {
    id: 'easy_read',
    name: {
      ja: 'Easy Read — 読解支援',
      en: 'Easy Read — Plain Language & Furigana',
      zh: 'Easy Read — 易读辅助',
      ko: 'Easy Read — 읽기 지원',
    },
    tagline: {
      ja: 'やさしい日本語・ふりがな・文字125%・防災用語解説・UDフォント',
      en: 'Easy Japanese, Furigana, 125% Text, Disaster Glossary & UD Font',
      zh: '易懂日语・注音假名・125% 字号・术语解说・UD字体',
      ko: '쉬운 일본어・후리가나・글자 125%・방재 용어 해설・UD 글꼴',
    },
    summary: {
      ja: 'やさしい日本語、地名・専門用語のふりがな、文字サイズ125%、UDフォント、防災用語解説を有効にします。',
      en: 'Turns on Easy Japanese, verified furigana for places & terms, 125% text, UD font, and interactive disaster glossary.',
      zh: '启用易懂日语、地名与术语假名注音、125% 字号、UD 字体与防灾术语词典。',
      ko: '쉬운 일본어, 지명・전문용어 후리가나, 글자 125%, UD 글꼴, 방재 용어 해설을 활성화합니다.',
    },
  },
  {
    id: 'performance',
    name: {
      ja: 'Performance — 軽量動作',
      en: 'Performance — Lightweight Mode',
      zh: 'Performance — 轻量运行',
      ko: 'Performance — 경량 동작',
    },
    tagline: {
      ja: '背景停止・Liquid Glass無効・装飾オフ（防災受信維持）',
      en: 'No Background Motion, Classic UI, Decorative FX Off (Feeds Kept)',
      zh: '关闭背景动画・Classic UI・停用装饰特效（保持防灾接收）',
      ko: '배경 정지・Liquid Glass 끄기・장식 정지 (방재 수신 유지)',
    },
    summary: {
      ja: '背景アニメーション・Liquid Glass・装飾エフェクトを停止し、防災情報の受信・通知機能を軽快に維持します。',
      en: 'Disables background animations, Liquid Glass, and decorative effects while preserving full disaster feed reception & alerts.',
      zh: '停用背景动画、液态玻璃与装饰特效，全力保障防灾信息接收与通知速度。',
      ko: '배경 애니메이션・Liquid Glass・장식 효과를 중지하여 방재 수신과 알림 성능을 가볍게 유지합니다.',
    },
  },
];

/**
 * Computes the next configuration for a preset while strictly preserving user-defined
 * notification thresholds, alert preferences, and speech/BGM volume.
 */
export function computePresetApplication(
  presetId: Exclude<AccessibilityPresetId, 'custom'>,
  current: PresetBundleInput,
): PresetBundleResult {
  const baseA11y: AccessibilityAssistSettings = {
    ...current.a11y,
    liquidGlass: { ...current.a11y.liquidGlass },
    speechTargets: { ...current.a11y.speechTargets },
    shortcuts: { ...current.a11y.shortcuts },
    activePreset: presetId,
  };
  const baseTheme: ThemeSettings = { ...current.theme };

  switch (presetId) {
    case 'standard':
      return {
        a11y: {
          ...DEFAULT_ACCESSIBILITY_SETTINGS,
          shortcuts: { ...current.a11y.shortcuts },
          activePreset: 'standard',
        },
        theme: { ...baseTheme },
        colorVisionMode: DEFAULT_COLOR_VISION_MODE,
        eewSpeechEnabled: current.eewSpeechEnabled,
      };
    case 'visibility':
      return {
        a11y: {
          ...baseA11y,
          fontScale: 150,
          fontMode: 'ud',
          motionMode: 'off',
          liquidGlass: {
            ...baseA11y.liquidGlass,
            opacity: 94,
            blurStrength: 25,
            refractionEnabled: false,
            emphasizeBorders: true,
            opaqueTextBackdrop: true,
          },
          emphasizeEmergencyCards: true,
          activePreset: 'visibility',
        },
        theme: baseTheme,
        colorVisionMode: 'high_contrast',
        eewSpeechEnabled: current.eewSpeechEnabled,
      };
    case 'voice_assist':
      return {
        a11y: {
          ...baseA11y,
          fontScale: 125,
          motionMode: 'reduced',
          speechAutoRead: true,
          speechTargets: {
            eew: true,
            quake: true,
            tsunami: true,
            weatherWarning: true,
            volcano: true,
            other: true,
          },
          screenReaderAnnouncements: true,
          showMapTextSummary: true,
          activePreset: 'voice_assist',
        },
        theme: baseTheme,
        colorVisionMode: current.colorVisionMode,
        eewSpeechEnabled: true,
      };
    case 'visual_assist':
      return {
        a11y: {
          ...baseA11y,
          visualAlertEnabled: true,
          subtitleEnabled: true,
          textNotificationBanner: true,
          emphasizeEmergencyCards: true,
          vibrationEnabled: true,
          activePreset: 'visual_assist',
        },
        theme: baseTheme,
        colorVisionMode: current.colorVisionMode,
        eewSpeechEnabled: current.eewSpeechEnabled,
      };
    case 'easy_read':
      return {
        a11y: {
          ...baseA11y,
          fontScale: 125,
          fontMode: 'ud',
          lineHeight: 'relaxed',
          easyJapanese: true,
          furiganaMode: 'places_and_terms',
          glossaryEnabled: true,
          activePreset: 'easy_read',
        },
        theme: baseTheme,
        colorVisionMode: current.colorVisionMode,
        eewSpeechEnabled: current.eewSpeechEnabled,
      };
    case 'performance':
      return {
        a11y: {
          ...baseA11y,
          motionMode: 'off',
          autoLightweightEnabled: true,
          activePreset: 'performance',
        },
        theme: {
          ...baseTheme,
          uiStyle: 'classic',
          backgroundMotion: 'off',
        },
        colorVisionMode: current.colorVisionMode,
        eewSpeechEnabled: current.eewSpeechEnabled,
      };
  }
}

export function computePresetDiff(
  current: PresetBundleInput,
  next: PresetBundleResult,
): PresetDiffItem[] {
  const diffs: PresetDiffItem[] = [];
  const push = (label: Record<AppLanguage, string>, before: string, after: string) => {
    if (before !== after) diffs.push({ label, before, after });
  };

  push(
    { ja: '文字サイズ', en: 'Font Size', zh: '字体大小', ko: '글자 크기' },
    `${current.a11y.fontScale}%`,
    `${next.a11y.fontScale}%`,
  );
  push(
    { ja: 'フォント', en: 'Font Family', zh: '字体样式', ko: '글꼴' },
    current.a11y.fontMode,
    next.a11y.fontMode,
  );
  push(
    { ja: '色覚モード', en: 'Color Vision', zh: '色觉模式', ko: '색각 모드' },
    current.colorVisionMode,
    next.colorVisionMode,
  );
  push(
    { ja: 'UIスタイル', en: 'UI Style', zh: '界面风格', ko: 'UI 스타일' },
    current.theme.uiStyle,
    next.theme.uiStyle,
  );
  push(
    { ja: '背景モーション', en: 'Background Motion', zh: '背景动态', ko: '배경 모션' },
    current.theme.backgroundMotion,
    next.theme.backgroundMotion,
  );
  push(
    { ja: 'アニメーション軽減', en: 'Motion Reduction', zh: '动画减弱', ko: '애니메이션 경감' },
    current.a11y.motionMode,
    next.a11y.motionMode,
  );
  push(
    { ja: 'ガラス不透明度', en: 'Glass Opacity', zh: '玻璃不透明度', ko: '유리 불투명도' },
    `${current.a11y.liquidGlass.opacity}%`,
    `${next.a11y.liquidGlass.opacity}%`,
  );
  push(
    { ja: '境界線強調', en: 'Bold Borders', zh: '边框强调', ko: '경계선 강조' },
    current.a11y.liquidGlass.emphasizeBorders ? 'ON' : 'OFF',
    next.a11y.liquidGlass.emphasizeBorders ? 'ON' : 'OFF',
  );
  push(
    { ja: 'やさしい日本語', en: 'Easy Japanese', zh: '易懂日语', ko: '쉬운 일본어' },
    current.a11y.easyJapanese ? 'ON' : 'OFF',
    next.a11y.easyJapanese ? 'ON' : 'OFF',
  );
  push(
    { ja: 'ふりがな表示', en: 'Furigana', zh: '假名注音', ko: '후리가나' },
    current.a11y.furiganaMode,
    next.a11y.furiganaMode,
  );
  push(
    { ja: '音声読み上げ', en: 'Voice Readout', zh: '语音播报', ko: '음성 읽기' },
    current.eewSpeechEnabled ? 'ON' : 'OFF',
    next.eewSpeechEnabled ? 'ON' : 'OFF',
  );
  push(
    { ja: '字幕表示', en: 'Subtitles', zh: '实时字幕', ko: '자막 표시' },
    current.a11y.subtitleEnabled ? 'ON' : 'OFF',
    next.a11y.subtitleEnabled ? 'ON' : 'OFF',
  );
  push(
    { ja: '視覚通知・カード強調', en: 'Visual Alert Highlight', zh: '视觉通知强调', ko: '시각 알림 강조' },
    current.a11y.emphasizeEmergencyCards ? 'ON' : 'OFF',
    next.a11y.emphasizeEmergencyCards ? 'ON' : 'OFF',
  );
  push(
    { ja: '振動通知', en: 'Vibration', zh: '振动通知', ko: '진동 알림' },
    current.a11y.vibrationEnabled ? 'ON' : 'OFF',
    next.a11y.vibrationEnabled ? 'ON' : 'OFF',
  );
  push(
    { ja: '地図テキスト一覧', en: 'Map Text Table', zh: '地图文本列表', ko: '지도 텍스트 표' },
    current.a11y.showMapTextSummary ? 'ON' : 'OFF',
    next.a11y.showMapTextSummary ? 'ON' : 'OFF',
  );

  return diffs;
}

// ============================================================================
// DOM Application (CSS Custom Properties + Safe Mode / Emergency Focus / Auto-Lightweight)
// ============================================================================

export interface EffectiveRuntimeOverrides {
  safeMode: boolean;
  emergencyFocusActive: boolean;
  autoLightweightLevel: 0 | 1 | 2; // 0 = normal, 1 = reduced, 2 = stripped decorative
}

export function applyAccessibilityToDocument(
  settings: AccessibilityAssistSettings,
  overrides: EffectiveRuntimeOverrides = {
    safeMode: settings.safeModeEnabled,
    emergencyFocusActive: false,
    autoLightweightLevel: 0,
  },
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  // 1. Typography Scale & Family
  const scaleRatio = settings.fontScale / 100;
  root.style.setProperty('--nein-font-scale', String(scaleRatio));
  root.style.fontSize = `${Math.round(16 * scaleRatio * 100) / 100}px`;
  root.setAttribute('data-font-scale', String(settings.fontScale));
  root.setAttribute('data-font-mode', settings.fontMode);
  root.style.setProperty('--nein-font-family', FONT_MODE_META[settings.fontMode].stack);

  const letterSpacingMap: Record<LetterSpacingMode, string> = {
    normal: '0em',
    wide: '0.035em',
    wider: '0.075em',
  };
  const lineHeightMap: Record<LineHeightMode, string> = {
    compact: '1.45',
    normal: '1.62',
    relaxed: '1.82',
    loose: '2.02',
  };
  const weightDeltaMap: Record<FontWeightMode, string> = {
    normal: '400',
    medium: '500',
    bold: '600',
  };
  root.style.setProperty('--nein-letter-spacing', letterSpacingMap[settings.letterSpacing]);
  root.style.setProperty('--nein-line-height', lineHeightMap[settings.lineHeight]);
  root.style.setProperty('--nein-body-weight', weightDeltaMap[settings.fontWeightMode]);

  // 2. Effective Motion Reduction (user setting + Safe Mode + Emergency Focus + Auto-Lightweight)
  let effectiveMotion: MotionReductionMode = settings.motionMode;
  if (overrides.safeMode || overrides.emergencyFocusActive || overrides.autoLightweightLevel >= 2) {
    effectiveMotion = 'off';
  } else if (overrides.autoLightweightLevel === 1 && effectiveMotion === 'standard') {
    effectiveMotion = 'reduced';
  }
  root.setAttribute('data-motion-mode', effectiveMotion);

  // 3. Safe Mode & Emergency Focus & Auto-Lightweight markers
  root.setAttribute('data-safe-mode', overrides.safeMode ? '1' : '0');
  root.setAttribute('data-emergency-focus', overrides.emergencyFocusActive ? '1' : '0');
  root.setAttribute('data-lightweight-level', String(overrides.autoLightweightLevel));
  root.setAttribute('data-emphasize-emergency', settings.emphasizeEmergencyCards ? '1' : '0');

  // 4. Liquid Glass Visibility Tuning
  const lg = settings.liquidGlass;
  const effectiveOpacity = overrides.emergencyFocusActive
    ? Math.max(lg.opacity, 88)
    : lg.opacity;
  const effectiveBlurPx =
    overrides.safeMode || overrides.autoLightweightLevel >= 2
      ? 0
      : overrides.emergencyFocusActive || overrides.autoLightweightLevel === 1
      ? Math.round((lg.blurStrength / 100) * 10)
      : Math.round((lg.blurStrength / 100) * 26);
  const sheenAlpha =
    overrides.safeMode || overrides.autoLightweightLevel >= 2
      ? 0
      : Math.round((lg.sheenStrength / 100) * 100) / 100;

  root.style.setProperty('--nein-lg-custom-opacity', String(effectiveOpacity / 100));
  root.style.setProperty('--nein-lg-custom-blur', `${effectiveBlurPx}px`);
  root.style.setProperty('--nein-lg-custom-sheen', String(sheenAlpha));
  root.setAttribute(
    'data-lg-refraction',
    lg.refractionEnabled && !overrides.safeMode && overrides.autoLightweightLevel === 0 ? '1' : '0',
  );
  root.setAttribute('data-lg-border-boost', lg.emphasizeBorders ? '1' : '0');
  root.setAttribute('data-lg-text-backdrop', lg.opaqueTextBackdrop ? '1' : '0');
}

// ============================================================================
// Settings JSON Backup Export & Safe Validated Import (Section 23)
// ============================================================================

export interface SettingsBackupPayload {
  app: 'NEiN';
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  settings: {
    lang: AppLanguage;
    theme: ThemeSettings;
    colorVisionMode: ColorVisionMode;
    accessibility: AccessibilityAssistSettings;
    soundEnabled: boolean;
    autoUpdateEnabled: boolean;
    pollIntervalSec: number;
    eewSpeech: EewSpeechSettings;
    bgm: Pick<BgmSettings, 'enabled' | 'selectedTrackId' | 'volume' | 'muted' | 'loop'>;
  };
}

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  payload?: SettingsBackupPayload;
  changes: PresetDiffItem[];
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function containsForbiddenKey(obj: unknown, depth = 0): boolean {
  if (depth > 8 || obj === null || typeof obj !== 'object') return false;
  if (Array.isArray(obj)) {
    return obj.some((item) => containsForbiddenKey(item, depth + 1));
  }
  const record = obj as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (FORBIDDEN_KEYS.has(key)) return true;
    if (containsForbiddenKey(record[key], depth + 1)) return true;
  }
  return false;
}

export function buildSettingsBackupJson(input: {
  lang: AppLanguage;
  theme: ThemeSettings;
  colorVisionMode: ColorVisionMode;
  accessibility: AccessibilityAssistSettings;
  soundEnabled: boolean;
  autoUpdateEnabled: boolean;
  pollIntervalSec: number;
  eewSpeech: EewSpeechSettings;
  bgm: BgmSettings;
}): string {
  // Strictly exclude API keys, credentials, custom uploaded audio blobs, personal notes, and location data
  const payload: SettingsBackupPayload = {
    app: 'NEiN',
    schemaVersion: ACCESSIBILITY_BACKUP_SCHEMA_VERSION,
    appVersion: NEIN_APP_VERSION,
    exportedAt: new Date().toISOString(),
    settings: {
      lang: input.lang,
      theme: { ...input.theme },
      colorVisionMode: input.colorVisionMode,
      accessibility: sanitizeAccessibilitySettings(input.accessibility),
      soundEnabled: Boolean(input.soundEnabled),
      autoUpdateEnabled: Boolean(input.autoUpdateEnabled),
      pollIntervalSec: input.pollIntervalSec,
      eewSpeech: { ...input.eewSpeech },
      bgm: {
        enabled: input.bgm.enabled,
        selectedTrackId: input.bgm.selectedTrackId.startsWith('builtin-')
          ? input.bgm.selectedTrackId
          : 'builtin-calm-horizon',
        volume: input.bgm.volume,
        muted: input.bgm.muted,
        loop: input.bgm.loop,
      },
    },
  };
  return JSON.stringify(payload, null, 2);
}

export function parseAndValidateSettingsBackup(
  rawJson: string,
  current: {
    lang: AppLanguage;
    theme: ThemeSettings;
    colorVisionMode: ColorVisionMode;
    accessibility: AccessibilityAssistSettings;
    eewSpeechEnabled: boolean;
  },
): BackupValidationResult {
  if (!rawJson || rawJson.length > 200_000) {
    return { valid: false, error: 'Backup file is empty or exceeds maximum safe size (200KB).', changes: [] };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { valid: false, error: 'Invalid JSON syntax. File could not be parsed.', changes: [] };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, error: 'Invalid backup root structure.', changes: [] };
  }

  if (containsForbiddenKey(parsed)) {
    return { valid: false, error: 'Rejected unsafe keys in configuration file.', changes: [] };
  }

  const root = parsed as Record<string, unknown>;
  if (root.app !== 'NEiN') {
    return { valid: false, error: 'Not a valid NEiN settings backup file (missing app="NEiN").', changes: [] };
  }
  if (typeof root.schemaVersion !== 'number' || root.schemaVersion > ACCESSIBILITY_BACKUP_SCHEMA_VERSION) {
    return {
      valid: false,
      error: `Unsupported backup schemaVersion (${String(root.schemaVersion)}).`,
      changes: [],
    };
  }

  const s = (root.settings && typeof root.settings === 'object' ? root.settings : null) as
    | Record<string, unknown>
    | null;
  if (!s) {
    return { valid: false, error: 'Backup file is missing the "settings" object.', changes: [] };
  }

  const validLang: AppLanguage =
    s.lang === 'ja' || s.lang === 'en' || s.lang === 'zh' || s.lang === 'ko'
      ? s.lang
      : current.lang;

  const themeIn = (s.theme && typeof s.theme === 'object' ? s.theme : {}) as Partial<ThemeSettings>;
  const safeTheme: ThemeSettings = {
    mode: isValidThemeMode(themeIn.mode) ? themeIn.mode : DEFAULT_THEME_SETTINGS.mode,
    colorTheme: isValidColorTheme(themeIn.colorTheme)
      ? themeIn.colorTheme
      : DEFAULT_THEME_SETTINGS.colorTheme,
    backgroundMotion: isValidBackgroundMotion(themeIn.backgroundMotion)
      ? themeIn.backgroundMotion
      : DEFAULT_THEME_SETTINGS.backgroundMotion,
    uiStyle: isValidUiStyle(themeIn.uiStyle) ? themeIn.uiStyle : DEFAULT_THEME_SETTINGS.uiStyle,
  };

  const safeColorVision: ColorVisionMode = isValidColorVisionMode(s.colorVisionMode)
    ? s.colorVisionMode
    : DEFAULT_COLOR_VISION_MODE;

  const safeA11y = sanitizeAccessibilitySettings(
    (s.accessibility && typeof s.accessibility === 'object'
      ? (s.accessibility as Partial<AccessibilityAssistSettings>)
      : {}) as Partial<AccessibilityAssistSettings>,
  );

  const speechIn = (s.eewSpeech && typeof s.eewSpeech === 'object' ? s.eewSpeech : {}) as Partial<EewSpeechSettings>;
  const safeSpeech: EewSpeechSettings = {
    enabled: typeof speechIn.enabled === 'boolean' ? speechIn.enabled : current.eewSpeechEnabled,
    duckBgmDuringSpeech:
      typeof speechIn.duckBgmDuringSpeech === 'boolean' ? speechIn.duckBgmDuringSpeech : true,
    rate:
      typeof speechIn.rate === 'number' && Number.isFinite(speechIn.rate)
        ? Math.max(0.8, Math.min(1.4, speechIn.rate))
        : 1.02,
    pitch:
      typeof speechIn.pitch === 'number' && Number.isFinite(speechIn.pitch)
        ? Math.max(0.85, Math.min(1.15, speechIn.pitch))
        : 1.0,
    volume:
      typeof speechIn.volume === 'number' && Number.isFinite(speechIn.volume)
        ? Math.max(0.2, Math.min(1.0, speechIn.volume))
        : 1.0,
    includePreparednessAdvice:
      typeof speechIn.includePreparednessAdvice === 'boolean'
        ? speechIn.includePreparednessAdvice
        : true,
    speechLanguage:
      speechIn.speechLanguage === 'auto' ||
      speechIn.speechLanguage === 'ja' ||
      speechIn.speechLanguage === 'en' ||
      speechIn.speechLanguage === 'zh' ||
      speechIn.speechLanguage === 'ko'
        ? speechIn.speechLanguage
        : 'auto',
    preferredVoiceName:
      typeof speechIn.preferredVoiceName === 'string'
        ? speechIn.preferredVoiceName.slice(0, 120)
        : '',
  };

  const bgmIn = (s.bgm && typeof s.bgm === 'object' ? s.bgm : {}) as Partial<BgmSettings>;
  const safePoll =
    typeof s.pollIntervalSec === 'number' && [10, 15, 30, 60].includes(s.pollIntervalSec)
      ? s.pollIntervalSec
      : 15;

  const payload: SettingsBackupPayload = {
    app: 'NEiN',
    schemaVersion: root.schemaVersion,
    appVersion: typeof root.appVersion === 'string' ? root.appVersion : NEIN_APP_VERSION,
    exportedAt: typeof root.exportedAt === 'string' ? root.exportedAt : new Date().toISOString(),
    settings: {
      lang: validLang,
      theme: safeTheme,
      colorVisionMode: safeColorVision,
      accessibility: safeA11y,
      soundEnabled: typeof s.soundEnabled === 'boolean' ? s.soundEnabled : true,
      autoUpdateEnabled: typeof s.autoUpdateEnabled === 'boolean' ? s.autoUpdateEnabled : true,
      pollIntervalSec: safePoll,
      eewSpeech: safeSpeech,
      bgm: {
        enabled: typeof bgmIn.enabled === 'boolean' ? bgmIn.enabled : false,
        selectedTrackId:
          typeof bgmIn.selectedTrackId === 'string' && bgmIn.selectedTrackId.startsWith('builtin-')
            ? bgmIn.selectedTrackId
            : 'builtin-calm-horizon',
        volume:
          typeof bgmIn.volume === 'number' && Number.isFinite(bgmIn.volume)
            ? Math.max(0, Math.min(100, Math.round(bgmIn.volume)))
            : 45,
        muted: typeof bgmIn.muted === 'boolean' ? bgmIn.muted : false,
        loop: typeof bgmIn.loop === 'boolean' ? bgmIn.loop : true,
      },
    },
  };

  const changes = computePresetDiff(
    {
      a11y: current.accessibility,
      theme: current.theme,
      colorVisionMode: current.colorVisionMode,
      eewSpeechEnabled: current.eewSpeechEnabled,
    },
    {
      a11y: safeA11y,
      theme: safeTheme,
      colorVisionMode: safeColorVision,
      eewSpeechEnabled: safeSpeech.enabled,
    },
  );
  if (validLang !== current.lang) {
    changes.unshift({
      label: { ja: '表示言語', en: 'Language', zh: '显示语言', ko: '표시 언어' },
      before: current.lang,
      after: validLang,
    });
  }

  return { valid: true, payload, changes };
}
