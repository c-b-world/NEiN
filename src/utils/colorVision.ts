import type { AppLanguage } from './i18n';

export type ColorVisionMode =
  | 'standard'
  | 'protanopia'
  | 'deuteranopia'
  | 'tritanopia'
  | 'monochrome'
  | 'high_contrast';

export type SimulationViewType =
  | 'none'
  | 'protanopia'
  | 'deuteranopia'
  | 'tritanopia'
  | 'monochrome';

export type ScalePatternType =
  | 'none'
  | 'dots'
  | 'diag_sparse'
  | 'diag_dense'
  | 'crosshatch'
  | 'grid'
  | 'double_ring';

export interface AccessibleScaleStyle {
  scale: number;
  fill: string;
  text: string;
  border: string;
  pattern: ScalePatternType;
  tierSymbol: string;
}

export type DisasterAlertTier =
  | 'special_warning' // 特別警報・大津波警報
  | 'eew_warning' // 緊急地震速報（警報）
  | 'warning' // 警報・津波警報・火山Lv3+
  | 'advisory' // 注意報・津波注意報・火山Lv2
  | 'info'; // 予報・通常情報

export interface AccessibleAlertStyle {
  bg: string;
  fg: string;
  border: string;
  softBg: string;
  softText: string;
  pattern: ScalePatternType;
  symbol: string;
}

export interface AccessibleMapColors {
  ocean: string;
  landUncolored: string;
  prefectureBorder: string;
  coastlineStroke: string;
  eewWarningFill: string;
  eewWarningFg: string;
  eewWarningStroke: string;
  eewHatchColor: string;
  epicenterCore: string;
  epicenterHalo: string;
  insetFrameBg: string;
  insetFrameBorder: string;
  useIntensityPatterns: boolean;
  intensities: Record<number, AccessibleScaleStyle>;
  alerts: Record<DisasterAlertTier, AccessibleAlertStyle>;
}

export interface ColorVisionModeOption {
  id: ColorVisionMode;
  label: Record<AppLanguage, string>;
  shortLabel: Record<AppLanguage, string>;
  description: Record<AppLanguage, string>;
  mapDisclosure: Record<AppLanguage, string>;
  recommendedSim: SimulationViewType;
}

export const COLOR_VISION_STORAGE_KEY = 'nein_color_vision_mode';
export const A11Y_ONBOARDED_STORAGE_KEY = 'nein_a11y_onboarded_v1';
export const DEFAULT_COLOR_VISION_MODE: ColorVisionMode = 'standard';

export const COLOR_VISION_SCALES = [10, 20, 30, 40, 45, 50, 55, 60, 70] as const;

export const COLOR_VISION_OPTIONS: ColorVisionModeOption[] = [
  {
    id: 'standard',
    label: {
      ja: '標準 (Standard)',
      en: 'Standard',
      zh: '标准模式 (Standard)',
      ko: '표준 (Standard)',
    },
    shortLabel: {
      ja: '標準',
      en: 'Standard',
      zh: '标准',
      ko: '표준',
    },
    description: {
      ja: '気象庁基準に準拠した標準防災配色（文字・アイコン併用）',
      en: 'Standard JMA-aligned disaster palette with text and icon redundancy',
      zh: '遵循气象厅基准的标准防灾配色（结合文字与图标）',
      ko: '기상청 기준 표준 방재 배색 (문자・아이콘 병행)',
    },
    mapDisclosure: {
      ja: '標準配色',
      en: 'Standard Palette',
      zh: '标准配色',
      ko: '표준 배색',
    },
    recommendedSim: 'none',
  },
  {
    id: 'protanopia',
    label: {
      ja: 'P型 (1型色覚配慮)',
      en: 'Protanopia (P-Type)',
      zh: 'P型 (红色盲友好)',
      ko: 'P형 (적색약 배려)',
    },
    shortLabel: {
      ja: 'P型',
      en: 'P-Type',
      zh: 'P型',
      ko: 'P형',
    },
    description: {
      ja: '赤の暗化・混同を避け、青〜黄〜濃紺の明度差と模様で明確に識別',
      en: 'Avoids red darkening/confusion using blue-gold-indigo luminance & patterns',
      zh: '避免红色变暗混淆，通过蓝-黄-深靛明度差与纹理清晰区分',
      ko: '적색 어두워짐・혼동을 피해 청색-황색-남색 명도차와 무늬로 구분',
    },
    mapDisclosure: {
      ja: 'P型色覚配慮 (模様併用)',
      en: 'Protanopia-Safe (Patterned)',
      zh: 'P型色觉友好 (含纹理)',
      ko: 'P형 색각 배려 (무늬 병행)',
    },
    recommendedSim: 'protanopia',
  },
  {
    id: 'deuteranopia',
    label: {
      ja: 'D型 (2型色覚配慮)',
      en: 'Deuteranopia (D-Type)',
      zh: 'D型 (绿色盲友好)',
      ko: 'D형 (녹색약 배려)',
    },
    shortLabel: {
      ja: 'D型',
      en: 'D-Type',
      zh: 'D型',
      ko: 'D형',
    },
    description: {
      ja: '赤・緑の混同を排除し、CUD準拠の青・黄・朱・濃紫とハッチングを併用',
      en: 'Eliminates red-green confusion via CUD blue/amber/vermilion/violet + hatching',
      zh: '消除红绿混淆，采用CUD蓝/黄/朱红/深紫配色与斜线纹理',
      ko: '적록 혼동을 없앤 CUD 청・황・주홍・진보라 배색과 해칭 병행',
    },
    mapDisclosure: {
      ja: 'D型色覚配慮 (模様併用)',
      en: 'Deuteranopia-Safe (Patterned)',
      zh: 'D型色觉友好 (含纹理)',
      ko: 'D형 색각 배려 (무늬 병행)',
    },
    recommendedSim: 'deuteranopia',
  },
  {
    id: 'tritanopia',
    label: {
      ja: 'T型 (3型色覚配慮)',
      en: 'Tritanopia (T-Type)',
      zh: 'T型 (蓝黄色盲友好)',
      ko: 'T형 (청황색약 배려)',
    },
    shortLabel: {
      ja: 'T型',
      en: 'T-Type',
      zh: 'T型',
      ko: 'T형',
    },
    description: {
      ja: '青・黄の混同を避け、シアン〜ピンク〜クリムゾン〜濃赤の明度軸と模様で識別',
      en: 'Avoids blue-yellow confusion using cyan-to-rose-to-crimson luminance + patterns',
      zh: '避免蓝黄混淆，采用青-粉红-深红明度阶梯与几何纹理',
      ko: '청황 혼동을 피해 시안-로즈-크림슨 명도 축과 무늬로 구분',
    },
    mapDisclosure: {
      ja: 'T型色覚配慮 (模様併用)',
      en: 'Tritanopia-Safe (Patterned)',
      zh: 'T型色觉友好 (含纹理)',
      ko: 'T형 색각 배려 (무늬 병행)',
    },
    recommendedSim: 'tritanopia',
  },
  {
    id: 'monochrome',
    label: {
      ja: 'モノクロ (無彩色・模様強化)',
      en: 'Monochrome (Grayscale + Patterns)',
      zh: '单色模式 (灰度与纹理强化)',
      ko: '모노크롬 (무채색・무늬 강화)',
    },
    shortLabel: {
      ja: 'モノクロ',
      en: 'Mono',
      zh: '单色',
      ko: '모노',
    },
    description: {
      ja: '色相に一切依存せず、明度階調・ハッチング模様・記号・太枠で全段階を判別',
      en: 'Zero hue reliance: structured luminance ramp, hatching patterns, symbols & borders',
      zh: '完全不依赖色相，通过灰度阶梯、斜线/网格纹理、符号与边框识别',
      ko: '색상에 의존하지 않고 명도 단계・해칭 무늬・기호・굵은 테두리로 판별',
    },
    mapDisclosure: {
      ja: 'モノクロ配慮 (階調・模様併用)',
      en: 'Monochrome (Luminance + Patterns)',
      zh: '单色防灾配色 (灰度+纹理)',
      ko: '모노크롬 배색 (명도+무늬)',
    },
    recommendedSim: 'monochrome',
  },
  {
    id: 'high_contrast',
    label: {
      ja: '高コントラスト (WCAG強化)',
      en: 'High Contrast (WCAG Enhanced)',
      zh: '高对比度 (WCAG强化)',
      ko: '고대비 (WCAG 강화)',
    },
    shortLabel: {
      ja: '高コントラスト',
      en: 'High Contrast',
      zh: '高对比度',
      ko: '고대비',
    },
    description: {
      ja: '文字・境界線・Liquid Glass透過面すべてのコントラスト比を最大化し視認性を強化',
      en: 'Maximizes contrast across text, UI borders, alerts, maps & Liquid Glass surfaces',
      zh: '全面强化文字、边框、地图及液态玻璃界面的对比度与清晰度',
      ko: '문자・경계선・지도・Liquid Glass 투과면의 대비를 극대화하여 시인성 강화',
    },
    mapDisclosure: {
      ja: '高コントラスト配色 (模様併用)',
      en: 'High Contrast (Patterned)',
      zh: '高对比度配色 (含纹理)',
      ko: '고대비 배색 (무늬 병행)',
    },
    recommendedSim: 'none',
  },
];

export function isValidColorVisionMode(value: unknown): value is ColorVisionMode {
  return COLOR_VISION_OPTIONS.some((o) => o.id === value);
}

export function getColorVisionOption(mode: ColorVisionMode): ColorVisionModeOption {
  return COLOR_VISION_OPTIONS.find((o) => o.id === mode) ?? COLOR_VISION_OPTIONS[0];
}

// ============================================================================
// WCAG 2.2 Contrast Ratio & Scientific CVD Simulation Utilities
// ============================================================================

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (full.length !== 6) return [0, 0, 0];
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function srgbChannelToLinear(c255: number): number {
  const s = Math.max(0, Math.min(1, c255 / 255));
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function linearChannelToSrgb(lin: number): number {
  const c = Math.max(0, Math.min(1, lin));
  const s = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(s * 255);
}

export function getRelativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  const R = srgbChannelToLinear(r);
  const G = srgbChannelToLinear(g);
  const B = srgbChannelToLinear(b);
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function pickAccessibleForeground(bgHex: string, darkHex = '#090D16', lightHex = '#FFFFFF'): string {
  const cDark = getContrastRatio(bgHex, darkHex);
  const cLight = getContrastRatio(bgHex, lightHex);
  return cDark >= cLight ? darkHex : lightHex;
}

/**
 * Simulates Protanopia, Deuteranopia, Tritanopia, or Achromatopsia (Monochrome)
 * in linear RGB space (Viénot / Machado severity=1.0 matrices).
 */
export function simulateColorVision(hex: string, sim: SimulationViewType): string {
  if (sim === 'none') return hex.toUpperCase();
  const [r255, g255, b255] = hexToRgb(hex);
  const r = srgbChannelToLinear(r255);
  const g = srgbChannelToLinear(g255);
  const b = srgbChannelToLinear(b255);

  let nr = r;
  let ng = g;
  let nb = b;

  if (sim === 'protanopia') {
    nr = 0.152286 * r + 1.052583 * g - 0.204868 * b;
    ng = 0.114503 * r + 0.786281 * g + 0.099216 * b;
    nb = -0.003882 * r - 0.048116 * g + 1.051998 * b;
  } else if (sim === 'deuteranopia') {
    nr = 0.367322 * r + 0.860646 * g - 0.227968 * b;
    ng = 0.280085 * r + 0.672501 * g + 0.047413 * b;
    nb = -0.01182 * r + 0.04294 * g + 0.968881 * b;
  } else if (sim === 'tritanopia') {
    nr = 1.255528 * r - 0.076749 * g - 0.178779 * b;
    ng = -0.078411 * r + 0.930809 * g + 0.147602 * b;
    nb = 0.004733 * r + 0.691367 * g + 0.3039 * b;
  } else if (sim === 'monochrome') {
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    nr = y;
    ng = y;
    nb = y;
  }

  return rgbToHex(
    linearChannelToSrgb(nr),
    linearChannelToSrgb(ng),
    linearChannelToSrgb(nb),
  );
}

/**
 * Redmean perceptual color distance (0..~765) for verifying CVD distinguishability.
 */
export function computePerceptualColorDistance(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const rMean = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db,
  );
}

// ============================================================================
// Scientifically Designed Palettes per Color Vision Mode (WCAG 2.2 AA verified)
// ============================================================================

function buildScaleMap(
  defs: Record<
    number,
    { fill: string; border: string; pattern: ScalePatternType; tierSymbol: string; text?: string }
  >,
): Record<number, AccessibleScaleStyle> {
  const out: Record<number, AccessibleScaleStyle> = {};
  for (const scale of COLOR_VISION_SCALES) {
    const d = defs[scale];
    out[scale] = {
      scale,
      fill: d.fill,
      text: d.text ?? pickAccessibleForeground(d.fill),
      border: d.border,
      pattern: d.pattern,
      tierSymbol: d.tierSymbol,
    };
  }
  return out;
}

const STANDARD_SCALES = buildScaleMap({
  10: { fill: '#A9B5C5', border: '#64748B', pattern: 'none', tierSymbol: '○', text: '#090D16' },
  20: { fill: '#6495ED', border: '#2563EB', pattern: 'none', tierSymbol: '○', text: '#090D16' },
  30: { fill: '#44C9BF', border: '#0F766E', pattern: 'none', tierSymbol: '△', text: '#090D16' },
  40: { fill: '#F5DB43', border: '#A16207', pattern: 'none', tierSymbol: '△', text: '#090D16' },
  45: { fill: '#FFAC32', border: '#C2410C', pattern: 'none', tierSymbol: '◇', text: '#090D16' },
  50: { fill: '#FF7928', border: '#9A3412', pattern: 'none', tierSymbol: '◆', text: '#090D16' },
  55: { fill: '#F04444', border: '#991B1B', pattern: 'none', tierSymbol: '▲', text: '#090D16' },
  60: { fill: '#C51C56', border: '#831843', pattern: 'none', tierSymbol: '▲', text: '#FFFFFF' },
  70: { fill: '#831BAF', border: '#581C87', pattern: 'none', tierSymbol: '■', text: '#FFFFFF' },
});

// P-Type (Protanopia): Avoids dark red confusion; clean blue-cyan-gold-amber-indigo-black-violet ladder + patterns
const PROTANOPIA_SCALES = buildScaleMap({
  10: { fill: '#D5DEE8', border: '#475569', pattern: 'none', tierSymbol: '○', text: '#090D16' },
  20: { fill: '#8CC6FF', border: '#1D4ED8', pattern: 'none', tierSymbol: '○', text: '#090D16' },
  30: { fill: '#3BA3EC', border: '#1E40AF', pattern: 'dots', tierSymbol: '△', text: '#090D16' },
  40: { fill: '#F7E043', border: '#854D0E', pattern: 'diag_sparse', tierSymbol: '△', text: '#090D16' },
  45: { fill: '#E5B217', border: '#713F12', pattern: 'diag_dense', tierSymbol: '◇', text: '#090D16' },
  50: { fill: '#946200', border: '#451A03', pattern: 'diag_dense', tierSymbol: '◆', text: '#FFFFFF' },
  55: { fill: '#2B59C3', border: '#1E3A8A', pattern: 'crosshatch', tierSymbol: '▲', text: '#FFFFFF' },
  60: { fill: '#1D2F8F', border: '#0F172A', pattern: 'grid', tierSymbol: '▲', text: '#FFFFFF' },
  70: { fill: '#12183A', border: '#FDE047', pattern: 'double_ring', tierSymbol: '■', text: '#FFFFFF' },
});

// D-Type (Deuteranopia): CUD / Okabe-Ito-based blue -> light sky -> gold -> ochre -> vermilion-brown -> deep navy/violet + patterns
const DEUTERANOPIA_SCALES = buildScaleMap({
  10: { fill: '#D4DCE6', border: '#475569', pattern: 'none', tierSymbol: '○', text: '#090D16' },
  20: { fill: '#7CC2F5', border: '#0369A1', pattern: 'none', tierSymbol: '○', text: '#090D16' },
  30: { fill: '#1768BA', border: '#1E3A8A', pattern: 'dots', tierSymbol: '△', text: '#FFFFFF' },
  40: { fill: '#F6E049', border: '#854D0E', pattern: 'diag_sparse', tierSymbol: '△', text: '#090D16' },
  45: { fill: '#E69F00', border: '#78350F', pattern: 'diag_dense', tierSymbol: '◇', text: '#090D16' },
  50: { fill: '#AD5300', border: '#451A03', pattern: 'diag_dense', tierSymbol: '◆', text: '#FFFFFF' },
  55: { fill: '#7C3500', border: '#431407', pattern: 'crosshatch', tierSymbol: '▲', text: '#FFFFFF' },
  60: { fill: '#3A329E', border: '#1E1B4B', pattern: 'grid', tierSymbol: '▲', text: '#FFFFFF' },
  70: { fill: '#1A1347', border: '#FDE047', pattern: 'double_ring', tierSymbol: '■', text: '#FFFFFF' },
});

// T-Type (Tritanopia): Avoids blue/yellow & cyan/green confusion; light aqua -> strong teal -> salmon pink -> bright red -> dark crimson -> deep maroon
const TRITANOPIA_SCALES = buildScaleMap({
  10: { fill: '#D6E4E8', border: '#475569', pattern: 'none', tierSymbol: '○', text: '#090D16' },
  20: { fill: '#7AD4D8', border: '#0E7490', pattern: 'none', tierSymbol: '○', text: '#090D16' },
  30: { fill: '#007682', border: '#155E75', pattern: 'dots', tierSymbol: '△', text: '#FFFFFF' },
  40: { fill: '#FFB3BA', border: '#9F1239', pattern: 'diag_sparse', tierSymbol: '△', text: '#090D16' },
  45: { fill: '#FA7282', border: '#881337', pattern: 'diag_dense', tierSymbol: '◇', text: '#090D16' },
  50: { fill: '#C81E42', border: '#4C0519', pattern: 'diag_dense', tierSymbol: '◆', text: '#FFFFFF' },
  55: { fill: '#9E1432', border: '#4C0519', pattern: 'crosshatch', tierSymbol: '▲', text: '#FFFFFF' },
  60: { fill: '#61091E', border: '#FFE4E6', pattern: 'grid', tierSymbol: '▲', text: '#FFFFFF' },
  70: { fill: '#2B040E', border: '#7AD4D8', pattern: 'double_ring', tierSymbol: '■', text: '#FFFFFF' },
});

// Monochrome (Achromatopsia): Strictly monotonic luminance steps + distinct geometric hatching per tier
const MONOCHROME_SCALES = buildScaleMap({
  10: { fill: '#E5E7EB', border: '#4B5563', pattern: 'none', tierSymbol: '○', text: '#090D16' },
  20: { fill: '#CBD5E1', border: '#334155', pattern: 'dots', tierSymbol: '○', text: '#090D16' },
  30: { fill: '#A3AEB9', border: '#1E293B', pattern: 'diag_sparse', tierSymbol: '△', text: '#090D16' },
  40: { fill: '#828D99', border: '#0F172A', pattern: 'diag_dense', tierSymbol: '△', text: '#090D16' },
  45: { fill: '#5F6873', border: '#0F172A', pattern: 'diag_dense', tierSymbol: '◇', text: '#FFFFFF' },
  50: { fill: '#475059', border: '#F8FAFC', pattern: 'crosshatch', tierSymbol: '◆', text: '#FFFFFF' },
  55: { fill: '#333A42', border: '#F8FAFC', pattern: 'grid', tierSymbol: '▲', text: '#FFFFFF' },
  60: { fill: '#1F242B', border: '#FFFFFF', pattern: 'grid', tierSymbol: '▲', text: '#FFFFFF' },
  70: { fill: '#0B0E12', border: '#FFFFFF', pattern: 'double_ring', tierSymbol: '■', text: '#FFFFFF' },
});

// High Contrast (WCAG AAA/AA maximized luminance + bold strokes + patterns)
const HIGH_CONTRAST_SCALES = buildScaleMap({
  10: { fill: '#E2E8F0', border: '#0F172A', pattern: 'none', tierSymbol: '○', text: '#000000' },
  20: { fill: '#7DD3FC', border: '#0C4A6E', pattern: 'none', tierSymbol: '○', text: '#000000' },
  30: { fill: '#2DD4BF', border: '#115E59', pattern: 'dots', tierSymbol: '△', text: '#000000' },
  40: { fill: '#FEF08A', border: '#713F12', pattern: 'diag_sparse', tierSymbol: '△', text: '#000000' },
  45: { fill: '#FDBA74', border: '#7C2D12', pattern: 'diag_dense', tierSymbol: '◇', text: '#000000' },
  50: { fill: '#C2410C', border: '#FFFFFF', pattern: 'diag_dense', tierSymbol: '◆', text: '#FFFFFF' },
  55: { fill: '#B91C1C', border: '#FFFFFF', pattern: 'crosshatch', tierSymbol: '▲', text: '#FFFFFF' },
  60: { fill: '#831843', border: '#FEF08A', pattern: 'grid', tierSymbol: '▲', text: '#FFFFFF' },
  70: { fill: '#3B0764', border: '#FEF08A', pattern: 'double_ring', tierSymbol: '■', text: '#FFFFFF' },
});

const ALERT_PALETTES: Record<ColorVisionMode, Record<DisasterAlertTier, AccessibleAlertStyle>> = {
  standard: {
    special_warning: {
      bg: '#6B21A8',
      fg: '#FFFFFF',
      border: '#C084FC',
      softBg: 'rgba(147, 51, 234, 0.16)',
      softText: '#E9D5FF',
      pattern: 'double_ring',
      symbol: '■',
    },
    eew_warning: {
      bg: '#B91C1C',
      fg: '#FFFFFF',
      border: '#F87171',
      softBg: 'rgba(220, 38, 38, 0.16)',
      softText: '#FECACA',
      pattern: 'crosshatch',
      symbol: '▲',
    },
    warning: {
      bg: '#C81E1E',
      fg: '#FFFFFF',
      border: '#FCA5A5',
      softBg: 'rgba(239, 68, 68, 0.15)',
      softText: '#FECACA',
      pattern: 'diag_dense',
      symbol: '◆',
    },
    advisory: {
      bg: '#F59E0B',
      fg: '#090D16',
      border: '#B45309',
      softBg: 'rgba(245, 158, 11, 0.18)',
      softText: '#FDE68A',
      pattern: 'dots',
      symbol: '△',
    },
    info: {
      bg: '#0369A1',
      fg: '#FFFFFF',
      border: '#38BDF8',
      softBg: 'rgba(14, 165, 233, 0.15)',
      softText: '#BAE6FD',
      pattern: 'none',
      symbol: '○',
    },
  },
  protanopia: {
    special_warning: {
      bg: '#12183A',
      fg: '#FFFFFF',
      border: '#FDE047',
      softBg: 'rgba(30, 58, 138, 0.22)',
      softText: '#FEF08A',
      pattern: 'double_ring',
      symbol: '■',
    },
    eew_warning: {
      bg: '#1D4ED8',
      fg: '#FFFFFF',
      border: '#FACC15',
      softBg: 'rgba(29, 78, 216, 0.2)',
      softText: '#DBEAFE',
      pattern: 'crosshatch',
      symbol: '▲',
    },
    warning: {
      bg: '#2563EB',
      fg: '#FFFFFF',
      border: '#93C5FD',
      softBg: 'rgba(37, 99, 235, 0.18)',
      softText: '#DBEAFE',
      pattern: 'diag_dense',
      symbol: '◆',
    },
    advisory: {
      bg: '#FACC15',
      fg: '#090D16',
      border: '#713F12',
      softBg: 'rgba(250, 204, 21, 0.2)',
      softText: '#FEF08A',
      pattern: 'dots',
      symbol: '△',
    },
    info: {
      bg: '#334155',
      fg: '#FFFFFF',
      border: '#94A3B8',
      softBg: 'rgba(148, 163, 184, 0.18)',
      softText: '#E2E8F0',
      pattern: 'none',
      symbol: '○',
    },
  },
  deuteranopia: {
    special_warning: {
      bg: '#1A1347',
      fg: '#FFFFFF',
      border: '#FDE047',
      softBg: 'rgba(58, 50, 158, 0.22)',
      softText: '#FEF08A',
      pattern: 'double_ring',
      symbol: '■',
    },
    eew_warning: {
      bg: '#B45309',
      fg: '#FFFFFF',
      border: '#FDE047',
      softBg: 'rgba(180, 83, 9, 0.22)',
      softText: '#FEF3C7',
      pattern: 'crosshatch',
      symbol: '▲',
    },
    warning: {
      bg: '#1D4ED8',
      fg: '#FFFFFF',
      border: '#93C5FD',
      softBg: 'rgba(29, 78, 216, 0.2)',
      softText: '#DBEAFE',
      pattern: 'diag_dense',
      symbol: '◆',
    },
    advisory: {
      bg: '#F6E049',
      fg: '#090D16',
      border: '#713F12',
      softBg: 'rgba(246, 224, 73, 0.2)',
      softText: '#FEF08A',
      pattern: 'dots',
      symbol: '△',
    },
    info: {
      bg: '#0369A1',
      fg: '#FFFFFF',
      border: '#7DD3FC',
      softBg: 'rgba(3, 105, 161, 0.18)',
      softText: '#E0F2FE',
      pattern: 'none',
      symbol: '○',
    },
  },
  tritanopia: {
    special_warning: {
      bg: '#4C0519',
      fg: '#FFFFFF',
      border: '#7AD4D8',
      softBg: 'rgba(159, 18, 57, 0.24)',
      softText: '#FFE4E6',
      pattern: 'double_ring',
      symbol: '■',
    },
    eew_warning: {
      bg: '#BE123C',
      fg: '#FFFFFF',
      border: '#FDA4AF',
      softBg: 'rgba(190, 18, 60, 0.22)',
      softText: '#FFE4E6',
      pattern: 'crosshatch',
      symbol: '▲',
    },
    warning: {
      bg: '#9F1239',
      fg: '#FFFFFF',
      border: '#F43F5E',
      softBg: 'rgba(159, 18, 57, 0.2)',
      softText: '#FECDD3',
      pattern: 'diag_dense',
      symbol: '◆',
    },
    advisory: {
      bg: '#7AD4D8',
      fg: '#090D16',
      border: '#155E75',
      softBg: 'rgba(122, 212, 216, 0.22)',
      softText: '#CFFAFE',
      pattern: 'dots',
      symbol: '△',
    },
    info: {
      bg: '#0E7490',
      fg: '#FFFFFF',
      border: '#67E8F9',
      softBg: 'rgba(14, 116, 144, 0.2)',
      softText: '#CFFAFE',
      pattern: 'none',
      symbol: '○',
    },
  },
  monochrome: {
    special_warning: {
      bg: '#090D16',
      fg: '#FFFFFF',
      border: '#FFFFFF',
      softBg: 'rgba(15, 23, 42, 0.26)',
      softText: '#FFFFFF',
      pattern: 'double_ring',
      symbol: '■',
    },
    eew_warning: {
      bg: '#1F242B',
      fg: '#FFFFFF',
      border: '#FFFFFF',
      softBg: 'rgba(31, 36, 43, 0.24)',
      softText: '#F8FAFC',
      pattern: 'crosshatch',
      symbol: '▲',
    },
    warning: {
      bg: '#333A42',
      fg: '#FFFFFF',
      border: '#E5E7EB',
      softBg: 'rgba(51, 58, 66, 0.22)',
      softText: '#F1F5F9',
      pattern: 'diag_dense',
      symbol: '◆',
    },
    advisory: {
      bg: '#D1D5DB',
      fg: '#090D16',
      border: '#111827',
      softBg: 'rgba(209, 213, 219, 0.22)',
      softText: '#E5E7EB',
      pattern: 'dots',
      symbol: '△',
    },
    info: {
      bg: '#4B5563',
      fg: '#FFFFFF',
      border: '#D1D5DB',
      softBg: 'rgba(107, 114, 128, 0.2)',
      softText: '#F3F4F6',
      pattern: 'none',
      symbol: '○',
    },
  },
  high_contrast: {
    special_warning: {
      bg: '#3B0764',
      fg: '#FFFFFF',
      border: '#FEF08A',
      softBg: 'rgba(88, 28, 135, 0.28)',
      softText: '#FEF08A',
      pattern: 'double_ring',
      symbol: '■',
    },
    eew_warning: {
      bg: '#991B1B',
      fg: '#FFFFFF',
      border: '#FEF08A',
      softBg: 'rgba(153, 27, 27, 0.28)',
      softText: '#FEF08A',
      pattern: 'crosshatch',
      symbol: '▲',
    },
    warning: {
      bg: '#B91C1C',
      fg: '#FFFFFF',
      border: '#FFFFFF',
      softBg: 'rgba(185, 28, 28, 0.24)',
      softText: '#FFFFFF',
      pattern: 'diag_dense',
      symbol: '◆',
    },
    advisory: {
      bg: '#FEF08A',
      fg: '#000000',
      border: '#000000',
      softBg: 'rgba(254, 240, 138, 0.24)',
      softText: '#FEF08A',
      pattern: 'dots',
      symbol: '△',
    },
    info: {
      bg: '#075985',
      fg: '#FFFFFF',
      border: '#7DD3FC',
      softBg: 'rgba(7, 89, 133, 0.24)',
      softText: '#E0F2FE',
      pattern: 'none',
      symbol: '○',
    },
  },
};

export function getAccessibleMapPalette(mode: ColorVisionMode): AccessibleMapColors {
  switch (mode) {
    case 'protanopia':
      return {
        ocean: '#445478',
        landUncolored: '#B8C0CC',
        prefectureBorder: '#3F4B5E',
        coastlineStroke: '#283244',
        eewWarningFill: '#1D4ED8',
        eewWarningFg: '#FFFFFF',
        eewWarningStroke: '#FDE047',
        eewHatchColor: 'rgba(253, 224, 71, 0.92)',
        epicenterCore: '#1D4ED8',
        epicenterHalo: '#FEF08A',
        insetFrameBg: '#344260',
        insetFrameBorder: 'rgba(255, 255, 255, 0.78)',
        useIntensityPatterns: true,
        intensities: PROTANOPIA_SCALES,
        alerts: ALERT_PALETTES.protanopia,
      };
    case 'deuteranopia':
      return {
        ocean: '#42527A',
        landUncolored: '#BCC2CC',
        prefectureBorder: '#3E485B',
        coastlineStroke: '#252E3F',
        eewWarningFill: '#B45309',
        eewWarningFg: '#FFFFFF',
        eewWarningStroke: '#FEF08A',
        eewHatchColor: 'rgba(254, 240, 138, 0.92)',
        epicenterCore: '#B45309',
        epicenterHalo: '#FFFFFF',
        insetFrameBg: '#324064',
        insetFrameBorder: 'rgba(255, 255, 255, 0.78)',
        useIntensityPatterns: true,
        intensities: DEUTERANOPIA_SCALES,
        alerts: ALERT_PALETTES.deuteranopia,
      };
    case 'tritanopia':
      return {
        ocean: '#3F5D66',
        landUncolored: '#BCC4C7',
        prefectureBorder: '#3C4B50',
        coastlineStroke: '#232E33',
        eewWarningFill: '#BE123C',
        eewWarningFg: '#FFFFFF',
        eewWarningStroke: '#FFFFFF',
        eewHatchColor: 'rgba(255, 255, 255, 0.9)',
        epicenterCore: '#BE123C',
        epicenterHalo: '#FFFFFF',
        insetFrameBg: '#2F4A52',
        insetFrameBorder: 'rgba(255, 255, 255, 0.78)',
        useIntensityPatterns: true,
        intensities: TRITANOPIA_SCALES,
        alerts: ALERT_PALETTES.tritanopia,
      };
    case 'monochrome':
      return {
        ocean: '#525861',
        landUncolored: '#BDBDBD',
        prefectureBorder: '#2E333B',
        coastlineStroke: '#181B20',
        eewWarningFill: '#181B20',
        eewWarningFg: '#FFFFFF',
        eewWarningStroke: '#FFFFFF',
        eewHatchColor: 'rgba(255, 255, 255, 0.9)',
        epicenterCore: '#000000',
        epicenterHalo: '#FFFFFF',
        insetFrameBg: '#3E434B',
        insetFrameBorder: 'rgba(255, 255, 255, 0.85)',
        useIntensityPatterns: true,
        intensities: MONOCHROME_SCALES,
        alerts: ALERT_PALETTES.monochrome,
      };
    case 'high_contrast':
      return {
        ocean: '#1E293B',
        landUncolored: '#CBD5E1',
        prefectureBorder: '#0F172A',
        coastlineStroke: '#020617',
        eewWarningFill: '#991B1B',
        eewWarningFg: '#FFFFFF',
        eewWarningStroke: '#FEF08A',
        eewHatchColor: 'rgba(254, 240, 138, 0.95)',
        epicenterCore: '#991B1B',
        epicenterHalo: '#FEF08A',
        insetFrameBg: '#0F172A',
        insetFrameBorder: '#FEF08A',
        useIntensityPatterns: true,
        intensities: HIGH_CONTRAST_SCALES,
        alerts: ALERT_PALETTES.high_contrast,
      };
    case 'standard':
    default:
      return {
        ocean: '#52578E',
        landUncolored: '#B2B2B2',
        prefectureBorder: '#6B6B6D',
        coastlineStroke: '#585A60',
        eewWarningFill: '#FF4545',
        eewWarningFg: '#FFFFFF',
        eewWarningStroke: '#DC2626',
        eewHatchColor: 'rgba(255, 69, 69, 0.86)',
        epicenterCore: '#DC2626',
        epicenterHalo: '#FFFFFF',
        insetFrameBg: '#464B7D',
        insetFrameBorder: 'rgba(255, 255, 255, 0.58)',
        useIntensityPatterns: false,
        intensities: STANDARD_SCALES,
        alerts: ALERT_PALETTES.standard,
      };
  }
}

export function getAccessibleScaleStyle(
  scale: number,
  mode: ColorVisionMode = 'standard',
): AccessibleScaleStyle | null {
  const palette = getAccessibleMapPalette(mode);
  return palette.intensities[scale] ?? null;
}

export function getAccessibleAlertStyle(
  tier: DisasterAlertTier,
  mode: ColorVisionMode = 'standard',
): AccessibleAlertStyle {
  return getAccessibleMapPalette(mode).alerts[tier];
}

export function getPatternCssClass(pattern: ScalePatternType): string {
  switch (pattern) {
    case 'dots':
      return 'nein-cv-pat-dots';
    case 'diag_sparse':
      return 'nein-cv-pat-diag-sparse';
    case 'diag_dense':
      return 'nein-cv-pat-diag-dense';
    case 'crosshatch':
      return 'nein-cv-pat-crosshatch';
    case 'grid':
      return 'nein-cv-pat-grid';
    case 'double_ring':
      return 'nein-cv-pat-double';
    case 'none':
    default:
      return '';
  }
}

// ============================================================================
// Persistence & Immediate Document Application
// ============================================================================

export function loadColorVisionMode(): ColorVisionMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_COLOR_VISION_MODE;
    }
    const stored = window.localStorage.getItem(COLOR_VISION_STORAGE_KEY);
    return isValidColorVisionMode(stored) ? stored : DEFAULT_COLOR_VISION_MODE;
  } catch {
    return DEFAULT_COLOR_VISION_MODE;
  }
}

export function saveColorVisionMode(mode: ColorVisionMode): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(COLOR_VISION_STORAGE_KEY, mode);
    }
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function hasCompletedA11yOnboarding(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return true;
    return window.localStorage.getItem(A11Y_ONBOARDED_STORAGE_KEY) === '1';
  } catch {
    return true;
  }
}

export function markA11yOnboardingCompleted(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(A11Y_ONBOARDED_STORAGE_KEY, '1');
    }
  } catch {
    // Ignore
  }
}

export function applyColorVisionToDocument(mode: ColorVisionMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-color-vision', mode);

  const palette = getAccessibleMapPalette(mode);
  for (const scale of COLOR_VISION_SCALES) {
    const s = palette.intensities[scale];
    root.style.setProperty(`--nein-cv-scale-${scale}`, s.fill);
    root.style.setProperty(`--nein-cv-scale-fg-${scale}`, s.text);
    root.style.setProperty(`--nein-cv-scale-bd-${scale}`, s.border);
  }

  const tiers: DisasterAlertTier[] = [
    'special_warning',
    'eew_warning',
    'warning',
    'advisory',
    'info',
  ];
  for (const tier of tiers) {
    const a = palette.alerts[tier];
    root.style.setProperty(`--nein-cv-alert-${tier}-bg`, a.bg);
    root.style.setProperty(`--nein-cv-alert-${tier}-fg`, a.fg);
    root.style.setProperty(`--nein-cv-alert-${tier}-bd`, a.border);
  }
  root.style.setProperty('--nein-cv-eew-fill', palette.eewWarningFill);
  root.style.setProperty('--nein-cv-eew-fg', palette.eewWarningFg);
}
