import { geoAzimuthalEqualArea } from 'd3';
import type {
  EEW556,
  JMAQuake551,
  P2PQuakeRecord,
} from '../types/quake';
import type { AppLanguage } from './i18n';
import {
  type DetailedObservationPoint,
  type IntensityDensityMode,
  type MapFramingMode,
  extractDetailedObservationPoints,
} from './quakeDetailedIntensity';
import {
  formatDepth,
  formatMagnitude,
  formatTimestamp,
  getEEWMaxScale,
  getScalePresentation,
  translateTsunamiShort,
} from './quakeParser';

/**
 * Exact base map colors sampled from the user-supplied Japan base map (Image 1).
 * Independent of NEiN UI Light/Dark/Color themes.
 */
export const MAP_BASE_COLORS = {
  ocean: '#52578E',
  landUncolored: '#B2B2B2',
  prefectureBorder: '#6B6B6D',
  coastlineStroke: '#585A60',
  eewWarningFill: '#FF4545',
  eewWarningStroke: '#DC2626',
  insetFrameBorder: 'rgba(255, 255, 255, 0.58)',
  insetFrameBg: '#464B7D',
} as const;

/**
 * Exact 9-level JMA seismic intensity colors specified in Section 03 (Image 2).
 * Strictly decoupled from NEiN UI theme settings.
 */
export const INTENSITY_COLOR_MAP: Record<number, string> = {
  10: '#A9B5C5', // 震度1
  20: '#6495ED', // 震度2
  30: '#44C9BF', // 震度3
  40: '#F5DB43', // 震度4
  45: '#FFAC32', // 震度5弱
  50: '#FF7928', // 震度5強
  55: '#F04444', // 震度6弱
  60: '#C51C56', // 震度6強
  70: '#831BAF', // 震度7
};

export const VALID_INTENSITY_SCALES = [10, 20, 30, 40, 45, 50, 55, 60, 70] as const;
export type ValidIntensityScale = (typeof VALID_INTENSITY_SCALES)[number];

export function isValidIntensityScale(scale: number): scale is ValidIntensityScale {
  return Object.prototype.hasOwnProperty.call(INTENSITY_COLOR_MAP, scale);
}

export function getIntensityMapColor(scale: number): string | null {
  if (!isValidIntensityScale(scale)) return null;
  return INTENSITY_COLOR_MAP[scale];
}

export type MapGenerationMode = 'observed' | 'eew' | 'combined';

export type ResolutionPresetId =
  | '720x720'
  | '1080x1080'
  | '1920x1080'
  | '2048x2048'
  | '3840x2160'
  | 'custom';

export type AspectRatioOption = '1:1' | '16:9' | '4:3' | '3:4' | 'custom';

export type MapLayoutMode = 'with_info' | 'map_only';

export type ImageLanguageSetting = 'auto' | AppLanguage;

export interface MapGeneratorSettings {
  resolutionPreset: ResolutionPresetId;
  customWidth: number;
  customHeight: number;
  aspectRatio: AspectRatioOption;
  backgroundColor: string;
  layoutMode: MapLayoutMode;
  showLogo: boolean;
  showEpicenterMarker: boolean;
  showPrefectureNames: boolean;
  showLegend: boolean;
  showIssuedTime: boolean;
  showOfficialUrl: boolean;
  showWatermark: boolean;
  paddingPx: number;
  imageLang: ImageLanguageSetting;
  autoGenerateEnabled: boolean;
  /** High-density municipality/station seismic intensity distribution overlay */
  showDetailedIntensity: boolean;
  intensityDensity: IntensityDensityMode;
  mapFraming: MapFramingMode;
}

export const MAP_GENERATOR_SETTINGS_KEY = 'nein_map_generator_settings_v1';

export const NEIN_OFFICIAL_URL = 'https://nein.idio.jp';

export const RESOLUTION_PRESETS: Array<{
  id: ResolutionPresetId;
  width: number;
  height: number;
  aspectRatio: AspectRatioOption;
  label: string;
}> = [
  { id: '720x720', width: 720, height: 720, aspectRatio: '1:1', label: '720 × 720' },
  { id: '1080x1080', width: 1080, height: 1080, aspectRatio: '1:1', label: '1080 × 1080' },
  { id: '1920x1080', width: 1920, height: 1080, aspectRatio: '16:9', label: '1920 × 1080 (FHD)' },
  { id: '2048x2048', width: 2048, height: 2048, aspectRatio: '1:1', label: '2048 × 2048' },
  { id: '3840x2160', width: 3840, height: 2160, aspectRatio: '16:9', label: '3840 × 2160 (4K)' },
];

export const BACKGROUND_COLOR_PRESETS: Array<{
  hex: string;
  labels: Record<AppLanguage, string>;
}> = [
  {
    hex: '#52578E',
    labels: { ja: '標準海洋色', en: 'Base Ocean', zh: '标准海洋色', ko: '기본 해양색' },
  },
  {
    hex: '#1E2949',
    labels: { ja: 'ディープネイビー', en: 'Deep Navy', zh: '深海蓝', ko: '딥 네이비' },
  },
  {
    hex: '#0F172A',
    labels: { ja: 'ダークスレート', en: 'Dark Slate', zh: '深灰蓝', ko: '다크 슬레이트' },
  },
  {
    hex: '#334155',
    labels: { ja: 'スチールグレー', en: 'Steel Gray', zh: '钢灰色', ko: '스틸 그레이' },
  },
];

export const DEFAULT_MAP_GENERATOR_SETTINGS: MapGeneratorSettings = {
  resolutionPreset: '1080x1080',
  customWidth: 1200,
  customHeight: 900,
  aspectRatio: '1:1',
  backgroundColor: MAP_BASE_COLORS.ocean,
  layoutMode: 'with_info',
  showLogo: true,
  showEpicenterMarker: true,
  showPrefectureNames: false,
  showLegend: true,
  showIssuedTime: true,
  showOfficialUrl: true,
  showWatermark: true,
  paddingPx: 28,
  imageLang: 'auto',
  autoGenerateEnabled: true,
  showDetailedIntensity: true,
  intensityDensity: 'dense',
  mapFraming: 'auto_zoom',
};

function clampInt(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/.test(value.trim());
}

export function sanitizeMapGeneratorSettings(
  raw: Partial<MapGeneratorSettings> | null | undefined,
): MapGeneratorSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_MAP_GENERATOR_SETTINGS };
  const validPresets: ResolutionPresetId[] = [
    '720x720',
    '1080x1080',
    '1920x1080',
    '2048x2048',
    '3840x2160',
    'custom',
  ];
  const validRatios: AspectRatioOption[] = ['1:1', '16:9', '4:3', '3:4', 'custom'];
  const validLangs: ImageLanguageSetting[] = ['auto', 'ja', 'en', 'zh', 'ko'];

  const resolutionPreset = validPresets.includes(raw.resolutionPreset as ResolutionPresetId)
    ? (raw.resolutionPreset as ResolutionPresetId)
    : DEFAULT_MAP_GENERATOR_SETTINGS.resolutionPreset;
  const aspectRatio = validRatios.includes(raw.aspectRatio as AspectRatioOption)
    ? (raw.aspectRatio as AspectRatioOption)
    : DEFAULT_MAP_GENERATOR_SETTINGS.aspectRatio;
  const layoutMode: MapLayoutMode = raw.layoutMode === 'map_only' ? 'map_only' : 'with_info';
  const imageLang = validLangs.includes(raw.imageLang as ImageLanguageSetting)
    ? (raw.imageLang as ImageLanguageSetting)
    : 'auto';

  return {
    resolutionPreset,
    customWidth: clampInt(Number(raw.customWidth), 480, 4096, DEFAULT_MAP_GENERATOR_SETTINGS.customWidth),
    customHeight: clampInt(Number(raw.customHeight), 480, 4096, DEFAULT_MAP_GENERATOR_SETTINGS.customHeight),
    aspectRatio,
    backgroundColor: isValidHexColor(raw.backgroundColor)
      ? raw.backgroundColor.trim().toUpperCase()
      : DEFAULT_MAP_GENERATOR_SETTINGS.backgroundColor,
    layoutMode,
    showLogo: typeof raw.showLogo === 'boolean' ? raw.showLogo : true,
    showEpicenterMarker:
      typeof raw.showEpicenterMarker === 'boolean' ? raw.showEpicenterMarker : true,
    showPrefectureNames:
      typeof raw.showPrefectureNames === 'boolean' ? raw.showPrefectureNames : false,
    showLegend: typeof raw.showLegend === 'boolean' ? raw.showLegend : true,
    showIssuedTime: typeof raw.showIssuedTime === 'boolean' ? raw.showIssuedTime : true,
    showOfficialUrl: typeof raw.showOfficialUrl === 'boolean' ? raw.showOfficialUrl : true,
    showWatermark: typeof raw.showWatermark === 'boolean' ? raw.showWatermark : true,
    paddingPx: clampInt(Number(raw.paddingPx), 0, 120, DEFAULT_MAP_GENERATOR_SETTINGS.paddingPx),
    imageLang,
    autoGenerateEnabled:
      typeof raw.autoGenerateEnabled === 'boolean' ? raw.autoGenerateEnabled : true,
    showDetailedIntensity:
      typeof raw.showDetailedIntensity === 'boolean' ? raw.showDetailedIntensity : true,
    intensityDensity:
      raw.intensityDensity === 'balanced' ||
      raw.intensityDensity === 'dense' ||
      raw.intensityDensity === 'ultra'
        ? raw.intensityDensity
        : 'dense',
    mapFraming: raw.mapFraming === 'nationwide' ? 'nationwide' : 'auto_zoom',
  };
}

const MAP_FRAMING_MIGRATION_KEY = 'nein_map_framing_epicenter_v2';

export function loadMapGeneratorSettings(): MapGeneratorSettings {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_MAP_GENERATOR_SETTINGS };
  }
  try {
    const raw = window.localStorage.getItem(MAP_GENERATOR_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_MAP_GENERATOR_SETTINGS };
    const parsed = sanitizeMapGeneratorSettings(JSON.parse(raw) as Partial<MapGeneratorSettings>);
    // One-time seamless upgrade for existing users so auto-generated maps adopt the new epicenter-focused zoom
    if (window.localStorage.getItem(MAP_FRAMING_MIGRATION_KEY) !== '1') {
      window.localStorage.setItem(MAP_FRAMING_MIGRATION_KEY, '1');
      if (parsed.mapFraming === 'nationwide') {
        const upgraded: MapGeneratorSettings = { ...parsed, mapFraming: 'auto_zoom' };
        window.localStorage.setItem(MAP_GENERATOR_SETTINGS_KEY, JSON.stringify(upgraded));
        return upgraded;
      }
    }
    return parsed;
  } catch {
    return { ...DEFAULT_MAP_GENERATOR_SETTINGS };
  }
}

export function saveMapGeneratorSettings(settings: MapGeneratorSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      MAP_GENERATOR_SETTINGS_KEY,
      JSON.stringify(sanitizeMapGeneratorSettings(settings)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function resolveOutputDimensions(settings: MapGeneratorSettings): {
  width: number;
  height: number;
} {
  if (settings.resolutionPreset !== 'custom') {
    const preset = RESOLUTION_PRESETS.find((p) => p.id === settings.resolutionPreset);
    if (preset) {
      return { width: preset.width, height: preset.height };
    }
  }
  const w = clampInt(settings.customWidth, 480, 4096, 1200);
  const h = clampInt(settings.customHeight, 480, 4096, 900);
  if (settings.aspectRatio === '1:1') return { width: w, height: w };
  if (settings.aspectRatio === '16:9') return { width: w, height: clampInt((w * 9) / 16, 480, 4096, h) };
  if (settings.aspectRatio === '4:3') return { width: w, height: clampInt((w * 3) / 4, 480, 4096, h) };
  if (settings.aspectRatio === '3:4') return { width: w, height: clampInt((w * 4) / 3, 480, 4096, h) };
  return { width: w, height: h };
}

export function resolveEffectiveImageLanguage(
  settings: MapGeneratorSettings,
  appLang: AppLanguage,
): AppLanguage {
  return settings.imageLang === 'auto' ? appLang : settings.imageLang;
}

/**
 * Exact 47-prefecture JIS X 0401 master registry matching jpn-atlas feature IDs ("01".."47").
 */
export interface PrefectureMeta {
  code: string;
  fullJa: string;
  shortJa: string;
  en: string;
  zh: string;
  ko: string;
  labelLon: number;
  labelLat: number;
}

export const PREFECTURE_META: PrefectureMeta[] = [
  { code: '01', fullJa: '北海道', shortJa: '北海道', en: 'Hokkaido', zh: '北海道', ko: '홋카이도', labelLon: 142.8, labelLat: 43.4 },
  { code: '02', fullJa: '青森県', shortJa: '青森', en: 'Aomori', zh: '青森', ko: '아오모리', labelLon: 140.75, labelLat: 40.75 },
  { code: '03', fullJa: '岩手県', shortJa: '岩手', en: 'Iwate', zh: '岩手', ko: '이와테', labelLon: 141.35, labelLat: 39.6 },
  { code: '04', fullJa: '宮城県', shortJa: '宮城', en: 'Miyagi', zh: '宫城', ko: '미야기', labelLon: 140.9, labelLat: 38.45 },
  { code: '05', fullJa: '秋田県', shortJa: '秋田', en: 'Akita', zh: '秋田', ko: '아키타', labelLon: 140.35, labelLat: 39.75 },
  { code: '06', fullJa: '山形県', shortJa: '山形', en: 'Yamagata', zh: '山形', ko: '야마가타', labelLon: 140.1, labelLat: 38.45 },
  { code: '07', fullJa: '福島県', shortJa: '福島', en: 'Fukushima', zh: '福岛', ko: '후쿠시마', labelLon: 140.25, labelLat: 37.38 },
  { code: '08', fullJa: '茨城県', shortJa: '茨城', en: 'Ibaraki', zh: '茨城', ko: '이바라키', labelLon: 140.4, labelLat: 36.3 },
  { code: '09', fullJa: '栃木県', shortJa: '栃木', en: 'Tochigi', zh: '栃木', ko: '도치기', labelLon: 139.88, labelLat: 36.68 },
  { code: '10', fullJa: '群馬県', shortJa: '群馬', en: 'Gunma', zh: '群马', ko: '군마', labelLon: 138.98, labelLat: 36.5 },
  { code: '11', fullJa: '埼玉県', shortJa: '埼玉', en: 'Saitama', zh: '埼玉', ko: '사이타마', labelLon: 139.35, labelLat: 36.0 },
  { code: '12', fullJa: '千葉県', shortJa: '千葉', en: 'Chiba', zh: '千叶', ko: '지바', labelLon: 140.25, labelLat: 35.5 },
  { code: '13', fullJa: '東京都', shortJa: '東京', en: 'Tokyo', zh: '东京', ko: '도쿄', labelLon: 139.45, labelLat: 35.72 },
  { code: '14', fullJa: '神奈川県', shortJa: '神奈川', en: 'Kanagawa', zh: '神奈川', ko: '가나가와', labelLon: 139.35, labelLat: 35.38 },
  { code: '15', fullJa: '新潟県', shortJa: '新潟', en: 'Niigata', zh: '新泻', ko: '니가타', labelLon: 138.95, labelLat: 37.55 },
  { code: '16', fullJa: '富山県', shortJa: '富山', en: 'Toyama', zh: '富山', ko: '도야마', labelLon: 137.22, labelLat: 36.65 },
  { code: '17', fullJa: '石川県', shortJa: '石川', en: 'Ishikawa', zh: '石川', ko: '이시카와', labelLon: 136.75, labelLat: 36.95 },
  { code: '18', fullJa: '福井県', shortJa: '福井', en: 'Fukui', zh: '福井', ko: '후쿠이', labelLon: 136.22, labelLat: 35.95 },
  { code: '19', fullJa: '山梨県', shortJa: '山梨', en: 'Yamanashi', zh: '山梨', ko: '야마나시', labelLon: 138.65, labelLat: 35.62 },
  { code: '20', fullJa: '長野県', shortJa: '長野', en: 'Nagano', zh: '长野', ko: '나가노', labelLon: 138.05, labelLat: 36.15 },
  { code: '21', fullJa: '岐阜県', shortJa: '岐阜', en: 'Gifu', zh: '岐阜', ko: '기후', labelLon: 137.05, labelLat: 35.8 },
  { code: '22', fullJa: '静岡県', shortJa: '静岡', en: 'Shizuoka', zh: '静冈', ko: '시즈오카', labelLon: 138.35, labelLat: 35.05 },
  { code: '23', fullJa: '愛知県', shortJa: '愛知', en: 'Aichi', zh: '爱知', ko: '아이치', labelLon: 137.2, labelLat: 35.05 },
  { code: '24', fullJa: '三重県', shortJa: '三重', en: 'Mie', zh: '三重', ko: '미에', labelLon: 136.4, labelLat: 34.48 },
  { code: '25', fullJa: '滋賀県', shortJa: '滋賀', en: 'Shiga', zh: '滋贺', ko: '시가', labelLon: 136.15, labelLat: 35.22 },
  { code: '26', fullJa: '京都府', shortJa: '京都', en: 'Kyoto', zh: '京都', ko: '교토', labelLon: 135.5, labelLat: 35.22 },
  { code: '27', fullJa: '大阪府', shortJa: '大阪', en: 'Osaka', zh: '大阪', ko: '오사카', labelLon: 135.52, labelLat: 34.62 },
  { code: '28', fullJa: '兵庫県', shortJa: '兵庫', en: 'Hyogo', zh: '兵库', ko: '효고', labelLon: 134.82, labelLat: 35.05 },
  { code: '29', fullJa: '奈良県', shortJa: '奈良', en: 'Nara', zh: '奈良', ko: '나라', labelLon: 135.88, labelLat: 34.32 },
  { code: '30', fullJa: '和歌山県', shortJa: '和歌山', en: 'Wakayama', zh: '和歌山', ko: '와카야마', labelLon: 135.52, labelLat: 33.88 },
  { code: '31', fullJa: '鳥取県', shortJa: '鳥取', en: 'Tottori', zh: '鸟取', ko: '돗토리', labelLon: 133.92, labelLat: 35.38 },
  { code: '32', fullJa: '島根県', shortJa: '島根', en: 'Shimane', zh: '岛根', ko: '시마네', labelLon: 132.5, labelLat: 35.1 },
  { code: '33', fullJa: '岡山県', shortJa: '岡山', en: 'Okayama', zh: '冈山', ko: '오카야마', labelLon: 133.82, labelLat: 34.9 },
  { code: '34', fullJa: '広島県', shortJa: '広島', en: 'Hiroshima', zh: '广岛', ko: '히로시마', labelLon: 132.78, labelLat: 34.62 },
  { code: '35', fullJa: '山口県', shortJa: '山口', en: 'Yamaguchi', zh: '山口', ko: '야마구치', labelLon: 131.55, labelLat: 34.22 },
  { code: '36', fullJa: '徳島県', shortJa: '徳島', en: 'Tokushima', zh: '德岛', ko: '도쿠시마', labelLon: 134.25, labelLat: 33.95 },
  { code: '37', fullJa: '香川県', shortJa: '香川', en: 'Kagawa', zh: '香川', ko: '가가와', labelLon: 134.0, labelLat: 34.22 },
  { code: '38', fullJa: '愛媛県', shortJa: '愛媛', en: 'Ehime', zh: '爱媛', ko: '에히메', labelLon: 132.85, labelLat: 33.65 },
  { code: '39', fullJa: '高知県', shortJa: '高知', en: 'Kochi', zh: '高知', ko: '고치', labelLon: 133.35, labelLat: 33.42 },
  { code: '40', fullJa: '福岡県', shortJa: '福岡', en: 'Fukuoka', zh: '福冈', ko: '후쿠오카', labelLon: 130.65, labelLat: 33.55 },
  { code: '41', fullJa: '佐賀県', shortJa: '佐賀', en: 'Saga', zh: '佐贺', ko: '사가', labelLon: 130.12, labelLat: 33.28 },
  { code: '42', fullJa: '長崎県', shortJa: '長崎', en: 'Nagasaki', zh: '长崎', ko: '나가사키', labelLon: 129.88, labelLat: 32.95 },
  { code: '43', fullJa: '熊本県', shortJa: '熊本', en: 'Kumamoto', zh: '熊本', ko: '구마모토', labelLon: 130.78, labelLat: 32.65 },
  { code: '44', fullJa: '大分県', shortJa: '大分', en: 'Oita', zh: '大分', ko: '오이타', labelLon: 131.42, labelLat: 33.22 },
  { code: '45', fullJa: '宮崎県', shortJa: '宮崎', en: 'Miyazaki', zh: '宫崎', ko: '미야자키', labelLon: 131.32, labelLat: 32.15 },
  { code: '46', fullJa: '鹿児島県', shortJa: '鹿児島', en: 'Kagoshima', zh: '鹿儿岛', ko: '가고시마', labelLon: 130.52, labelLat: 31.52 },
  { code: '47', fullJa: '沖縄県', shortJa: '沖縄', en: 'Okinawa', zh: '冲绳', ko: '오키나와', labelLon: 127.85, labelLat: 26.45 },
];

const PREF_LOOKUP = new Map<string, string>();
for (const p of PREFECTURE_META) {
  PREF_LOOKUP.set(p.code, p.code);
  PREF_LOOKUP.set(p.fullJa, p.code);
  PREF_LOOKUP.set(p.shortJa, p.code);
  PREF_LOOKUP.set(p.en.toLowerCase(), p.code);
  PREF_LOOKUP.set(p.zh, p.code);
  PREF_LOOKUP.set(p.ko, p.code);
}

/**
 * Resolves a Japanese prefecture name (e.g. "東京都", "東京", "北海道", "沖縄県")
 * or JIS code ("01".."47") to its canonical 2-digit JIS prefecture code.
 */
export function resolvePrefectureCode(rawName: string | undefined | null): string | null {
  if (!rawName) return null;
  const trimmed = rawName.trim();
  if (!trimmed) return null;
  const exact = PREF_LOOKUP.get(trimmed) ?? PREF_LOOKUP.get(trimmed.toLowerCase());
  if (exact) return exact;

  // Fallback prefix check for area strings like "茨城県南部" or "東京都２３区"
  for (const p of PREFECTURE_META) {
    if (trimmed.startsWith(p.fullJa) || trimmed.startsWith(p.shortJa)) {
      return p.code;
    }
  }
  return null;
}

export function getPrefectureLabel(code: string, lang: AppLanguage): string {
  const meta = PREFECTURE_META.find((p) => p.code === code);
  if (!meta) return code;
  if (lang === 'en') return meta.en;
  if (lang === 'zh') return meta.zh;
  if (lang === 'ko') return meta.ko;
  return meta.shortJa;
}

/**
 * Exact D3 projection used to generate jpn-atlas/japan/japan.json.
 * Converts WGS84 [longitude, latitude] into the exact [x, y] coordinate system
 * of japanPrefecturesTopo.json with zero drift.
 */
const JPN_ATLAS_PROJECTION = geoAzimuthalEqualArea()
  .center([138.5, 36 - 18 / 60])
  .rotate([-138.5, -36 + 18 / 60])
  .scale(1700)
  .translate([2500, -1930]);

export function projectLonLatToJpnAtlas(lon: number, lat: number): [number, number] | null {
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  const pt = JPN_ATLAS_PROJECTION([lon, lat]);
  return pt ? [pt[0], pt[1]] : null;
}

export function unprojectJpnAtlasToLonLat(x: number, y: number): [number, number] | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  if (typeof JPN_ATLAS_PROJECTION.invert !== 'function') return null;
  const pt = JPN_ATLAS_PROJECTION.invert([x, y]);
  if (!pt || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) return null;
  return [pt[0], pt[1]];
}

export interface ObservedPrefectureMapData {
  /** Map from 2-digit JIS pref code ("01".."47") to max observed JMA scale (10..70). Unobserved prefs omitted. */
  prefMaxScale: Record<string, ValidIntensityScale>;
  /** Overall max observed scale across points or earthquake.maxScale, or null if unknown. */
  overallMaxScale: ValidIntensityScale | null;
  observedPrefCount: number;
  pointCount: number;
}

/**
 * Section 04: Compute per-prefecture maximum observed seismic intensity.
 * Never colors unobserved prefectures; never treats unknown/missing scale as 0.
 */
export function extractObservedPrefectureScales(
  record: JMAQuake551 | null | undefined,
): ObservedPrefectureMapData {
  const prefMaxScale: Record<string, ValidIntensityScale> = {};
  if (!record || !Array.isArray(record.points)) {
    const rawOverall = record?.earthquake?.maxScale ?? -1;
    return {
      prefMaxScale,
      overallMaxScale: isValidIntensityScale(rawOverall) ? rawOverall : null,
      observedPrefCount: 0,
      pointCount: 0,
    };
  }

  let validPoints = 0;
  let maxFromPoints: ValidIntensityScale | null = null;
  for (const pt of record.points) {
    if (!isValidIntensityScale(pt.scale)) continue;
    const code = resolvePrefectureCode(pt.pref) ?? resolvePrefectureCode(pt.addr);
    if (!code) continue;
    validPoints += 1;
    const existing = prefMaxScale[code];
    if (existing === undefined || pt.scale > existing) {
      prefMaxScale[code] = pt.scale;
    }
    if (maxFromPoints === null || pt.scale > maxFromPoints) {
      maxFromPoints = pt.scale;
    }
  }

  const rawOverall = record.earthquake?.maxScale ?? -1;
  const overallMaxScale = isValidIntensityScale(rawOverall)
    ? rawOverall
    : maxFromPoints;

  return {
    prefMaxScale,
    overallMaxScale,
    observedPrefCount: Object.keys(prefMaxScale).length,
    pointCount: validPoints,
  };
}

export interface EewWarningPrefectureMapData {
  /** Official warning prefecture JIS codes ("01".."47"). Empty if cancelled or no official areas. */
  warningPrefCodes: string[];
  /** Official area strings grouped by prefecture code. */
  areasByPref: Record<string, string[]>;
  /** True when official EEW areas specify sub-prefecture regions (e.g. "東京都２３区", "茨城県南部"). */
  hasSubRegionTargets: boolean;
  /** All official warning area labels from the telegram. */
  officialAreaNames: string[];
  /** True if this EEW record is a cancellation telegram. */
  isCancelled: boolean;
  /** Predicted max scale across official areas, or null if unavailable. */
  predictedMaxScale: ValidIntensityScale | null;
}

/**
 * Section 05: Extract ONLY official EEW Warning (警報) target regions from the telegram.
 * Never guesses warning areas from hypocenter/magnitude.
 * Clearly respects cancellation status.
 */
export function extractEewWarningPrefectures(
  record: EEW556 | null | undefined,
): EewWarningPrefectureMapData {
  if (!record) {
    return {
      warningPrefCodes: [],
      areasByPref: {},
      hasSubRegionTargets: false,
      officialAreaNames: [],
      isCancelled: false,
      predictedMaxScale: null,
    };
  }

  if (record.cancelled) {
    return {
      warningPrefCodes: [],
      areasByPref: {},
      hasSubRegionTargets: false,
      officialAreaNames: [],
      isCancelled: true,
      predictedMaxScale: null,
    };
  }

  const areasByPref: Record<string, string[]> = {};
  const officialAreaNames: string[] = [];
  let hasSubRegionTargets = false;

  for (const area of record.areas ?? []) {
    // Exclude non-warning forecast-only kindCodes if ever marked explicitly as non-warning
    const code = resolvePrefectureCode(area.pref) ?? resolvePrefectureCode(area.name);
    if (!code) continue;
    const prefMeta = PREFECTURE_META.find((p) => p.code === code);
    const areaName = area.name?.trim() || prefMeta?.fullJa || area.pref;
    if (
      prefMeta &&
      areaName !== prefMeta.fullJa &&
      areaName !== prefMeta.shortJa
    ) {
      hasSubRegionTargets = true;
    }
    if (!areasByPref[code]) {
      areasByPref[code] = [];
    }
    if (!areasByPref[code].includes(areaName)) {
      areasByPref[code].push(areaName);
    }
    if (!officialAreaNames.includes(areaName)) {
      officialAreaNames.push(areaName);
    }
  }

  const rawPredicted = getEEWMaxScale(record);
  const predictedMaxScale = isValidIntensityScale(rawPredicted) ? rawPredicted : null;

  return {
    warningPrefCodes: Object.keys(areasByPref),
    areasByPref,
    hasSubRegionTargets,
    officialAreaNames,
    isCancelled: false,
    predictedMaxScale,
  };
}

function parseP2PTimestampMs(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/\//g, '-').replace(' ', 'T');
  const withTz = /([+-]\d{2}:?\d{2}|Z)$/i.test(cleaned) ? cleaned : `${cleaned}+09:00`;
  const ms = Date.parse(withTz);
  return Number.isFinite(ms) ? ms : null;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function hasValidCoords(lat?: number, lon?: number): boolean {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat !== -200 &&
    lon !== -200 &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

/**
 * Section 06: Strict same-earthquake pairing check so COMBINED MAP never merges two different earthquakes.
 * Requires matching test/live flag, origin time within 90 seconds, AND spatial proximity (<= 85km or matching hypocenter name).
 */
export function areSameEarthquakeEvent(quake: JMAQuake551, eew: EEW556): boolean {
  if (Boolean(quake.isTest) !== Boolean(eew.isTest)) return false;

  const qTime = parseP2PTimestampMs(quake.earthquake?.time || quake.time);
  const eTime = parseP2PTimestampMs(eew.earthquake?.originTime || eew.issue?.time || eew.time);
  if (qTime === null || eTime === null) return false;
  if (Math.abs(qTime - eTime) > 90_000) return false;

  const qHypo = quake.earthquake?.hypocenter;
  const eHypo = eew.earthquake?.hypocenter;
  if (
    qHypo &&
    eHypo &&
    hasValidCoords(qHypo.latitude, qHypo.longitude) &&
    hasValidCoords(eHypo.latitude, eHypo.longitude)
  ) {
    const dist = haversineKm(qHypo.latitude, qHypo.longitude, eHypo.latitude, eHypo.longitude);
    if (dist <= 85) return true;
  }

  const qName = qHypo?.name?.trim();
  const eName = eHypo?.name?.trim();
  if (qName && eName && (qName === eName || qName.includes(eName) || eName.includes(qName))) {
    return true;
  }
  return false;
}

export function findMatchingEewForQuake(
  quake: JMAQuake551,
  records: P2PQuakeRecord[],
): EEW556 | null {
  const candidates = records.filter(
    (r): r is EEW556 => r.code === 556 && areSameEarthquakeEvent(quake, r),
  );
  if (candidates.length === 0) return null;
  // Prefer highest serial / latest telegram for that same event
  return candidates.sort((a, b) => Number(b.issue.serial || 0) - Number(a.issue.serial || 0))[0];
}

export function findMatchingQuakeForEew(
  eew: EEW556,
  records: P2PQuakeRecord[],
): JMAQuake551 | null {
  const candidates = records.filter(
    (r): r is JMAQuake551 => r.code === 551 && areSameEarthquakeEvent(r, eew),
  );
  if (candidates.length === 0) return null;
  // Prefer detailed observation report with the most points
  return candidates.sort(
    (a, b) => (b.points?.length ?? 0) - (a.points?.length ?? 0) || b.time.localeCompare(a.time),
  )[0];
}

export type RecordReliabilityState = 'normal' | 'corrected' | 'cancelled' | 'training';

export interface MapRenderDocument {
  mode: MapGenerationMode;
  primaryRecord: JMAQuake551 | EEW556;
  observedRecord: JMAQuake551 | null;
  eewRecord: EEW556 | null;
  observed: ObservedPrefectureMapData;
  detailedPoints: DetailedObservationPoint[];
  eew: EewWarningPrefectureMapData;
  epicenter: { latitude: number; longitude: number; name: string } | null;
  hypocenterName: string;
  originTimeText: string | null;
  issuedTimeText: string | null;
  magnitudeText: string | null;
  depthText: string | null;
  tsunamiText: string | null;
  eewSerialText: string | null;
  sourceText: string;
  isTraining: boolean;
  isCorrected: boolean;
  isCancelled: boolean;
  statusState: RecordReliabilityState;
  fingerprint: string;
}

export function buildMapRenderDocument(params: {
  primaryRecord: JMAQuake551 | EEW556;
  records: P2PQuakeRecord[];
  requestedMode?: MapGenerationMode;
  lang: AppLanguage;
}): MapRenderDocument {
  const { primaryRecord, records, lang } = params;

  let observedRecord: JMAQuake551 | null = null;
  let eewRecord: EEW556 | null = null;

  if (primaryRecord.code === 551) {
    observedRecord = primaryRecord;
    eewRecord = findMatchingEewForQuake(primaryRecord, records);
  } else {
    eewRecord = primaryRecord;
    observedRecord = findMatchingQuakeForEew(primaryRecord, records);
  }

  let mode: MapGenerationMode =
    params.requestedMode ?? (primaryRecord.code === 556 ? 'eew' : 'observed');
  if (mode === 'combined' && (!observedRecord || !eewRecord)) {
    // Allow staying in combined mode safely even if only one layer exists,
    // without fabricating the missing layer.
  }

  const observed = extractObservedPrefectureScales(observedRecord);
  const detailedPoints = extractDetailedObservationPoints(observedRecord);
  const eew = extractEewWarningPrefectures(eewRecord);

  const isTraining = Boolean(observedRecord?.isTest || eewRecord?.isTest);
  const correctCode = observedRecord?.issue?.correct;
  const isCorrected = Boolean(
    correctCode &&
      correctCode !== 'None' &&
      correctCode !== 'Unknown',
  );
  const isCancelled = Boolean(
    eewRecord?.cancelled ||
      observedRecord?.issue?.type === 'Cancelled',
  );

  const statusState: RecordReliabilityState = isCancelled
    ? 'cancelled'
    : isCorrected
    ? 'corrected'
    : isTraining
    ? 'training'
    : 'normal';

  const activeHypo =
    mode === 'eew'
      ? eewRecord?.earthquake?.hypocenter ?? observedRecord?.earthquake?.hypocenter
      : observedRecord?.earthquake?.hypocenter ?? eewRecord?.earthquake?.hypocenter;

  const epicenter =
    activeHypo && hasValidCoords(activeHypo.latitude, activeHypo.longitude)
      ? {
          latitude: activeHypo.latitude,
          longitude: activeHypo.longitude,
          name: activeHypo.name || '',
        }
      : null;

  const hypocenterName =
    activeHypo?.name?.trim() ||
    (lang === 'en'
      ? 'Epicenter under investigation'
      : lang === 'zh'
      ? '震中调查中'
      : lang === 'ko'
      ? '진원 조사 중'
      : '震源調査中');

  const rawOrigin =
    mode === 'eew'
      ? eewRecord?.earthquake?.originTime ?? observedRecord?.earthquake?.time
      : observedRecord?.earthquake?.time ?? eewRecord?.earthquake?.originTime;
  const rawIssued =
    mode === 'eew'
      ? eewRecord?.issue?.time ?? eewRecord?.time
      : observedRecord?.issue?.time ?? observedRecord?.time ?? eewRecord?.issue?.time;

  const magVal = activeHypo?.magnitude;
  const magnitudeText =
    typeof magVal === 'number' && Number.isFinite(magVal) && magVal >= 0
      ? formatMagnitude(magVal, lang)
      : null;

  const depthVal = activeHypo?.depth;
  const depthText =
    typeof depthVal === 'number' && Number.isFinite(depthVal) && depthVal >= 0
      ? formatDepth(depthVal, lang)
      : null;

  const tsunamiText =
    observedRecord?.earthquake?.domesticTsunami
      ? translateTsunamiShort(observedRecord.earthquake.domesticTsunami, lang)
      : null;

  const eewSerialText = eewRecord?.issue?.serial
    ? lang === 'en'
      ? `Report #${eewRecord.issue.serial}${eewRecord.cancelled ? ' (Cancelled)' : ''}`
      : lang === 'zh'
      ? `第${eewRecord.issue.serial}报${eewRecord.cancelled ? '（取消）' : ''}`
      : lang === 'ko'
      ? `제${eewRecord.issue.serial}보${eewRecord.cancelled ? ' (취소)' : ''}`
      : `第${eewRecord.issue.serial}報${eewRecord.cancelled ? '（取消）' : ''}`
    : null;

  const sourceText =
    observedRecord?.issue?.source ||
    (lang === 'en'
      ? 'JMA / P2PQuake'
      : lang === 'zh'
      ? '日本气象厅 / P2P地震信息'
      : lang === 'ko'
      ? '일본 기상청 / P2P지진정보'
      : '気象庁 / P2P地震情報');

  const fingerprint = [
    mode,
    observedRecord?.id ?? 'none',
    observedRecord?.issue?.correct ?? '',
    observedRecord?.points?.length ?? 0,
    eewRecord?.id ?? 'none',
    eewRecord?.issue?.serial ?? '',
    eewRecord?.cancelled ? 'cancel' : 'active',
    eewRecord?.areas?.length ?? 0,
  ].join('|');

  return {
    mode,
    primaryRecord,
    observedRecord,
    eewRecord,
    observed,
    detailedPoints,
    eew,
    epicenter,
    hypocenterName,
    originTimeText: rawOrigin ? formatTimestamp(rawOrigin) : null,
    issuedTimeText: rawIssued ? formatTimestamp(rawIssued) : null,
    magnitudeText,
    depthText,
    tsunamiText,
    eewSerialText,
    sourceText,
    isTraining,
    isCorrected,
    isCancelled,
    statusState,
    fingerprint,
  };
}

export function isMapImageTriggerRecord(
  record: P2PQuakeRecord,
): record is JMAQuake551 | EEW556 {
  return record.code === 551 || record.code === 556;
}

export function getMapTriggerRevisionKey(record: JMAQuake551 | EEW556): string {
  if (record.code === 551) {
    return `551:${record.id}:${record.issue.time}:${record.issue.correct ?? ''}:${record.issue.type}:${record.points?.length ?? 0}`;
  }
  return `556:${record.id}:${record.issue.eventId}:${record.issue.serial}:${record.cancelled ? '1' : '0'}:${record.areas?.length ?? 0}`;
}

/**
 * Special rule: Map image switching / auto-regeneration is triggered ONLY when a
 * new or updated official earthquake report (551) or EEW (556) arrives.
 * Userquake perception reports (561), tsunami notices (552), EEW detections (554),
 * and unchanged re-polls MUST return null so the displayed map image does not change.
 */
export function detectNewMapTriggerRecord(
  records: P2PQuakeRecord[],
  knownRevisionKeys: ReadonlySet<string>,
): JMAQuake551 | EEW556 | null {
  for (const rec of records) {
    if (!isMapImageTriggerRecord(rec)) continue;
    const revKey = getMapTriggerRevisionKey(rec);
    if (!knownRevisionKeys.has(revKey)) {
      return rec;
    }
  }
  return null;
}

export function resolveOptimalMapMode(
  record: JMAQuake551 | EEW556,
  records: P2PQuakeRecord[],
): MapGenerationMode {
  if (record.code === 551 && findMatchingEewForQuake(record, records)) {
    return 'combined';
  }
  if (record.code === 556 && findMatchingQuakeForEew(record, records)) {
    return 'combined';
  }
  return record.code === 556 ? 'eew' : 'observed';
}

export function computeAutoGenFingerprint(
  record: JMAQuake551 | EEW556,
  mode: MapGenerationMode,
  settings: MapGeneratorSettings,
  lang: AppLanguage,
): string {
  const base = getMapTriggerRevisionKey(record);
  const effLang = resolveEffectiveImageLanguage(settings, lang);
  const { width, height } = resolveOutputDimensions(settings);
  return `${base}|${mode}|${width}x${height}|${settings.layoutMode}|${settings.mapFraming}|${settings.backgroundColor}|${effLang}`;
}

export interface MapImageCopyBundle {
  modeTitleObserved: string;
  modeTitleEew: string;
  modeTitleCombined: string;
  observedSubtitle: string;
  eewSubtitle: string;
  eewPartialNote: string;
  combinedSubtitle: string;
  trainingBanner: string;
  statusCorrected: string;
  statusCancelled: string;
  statusActiveWarning: string;
  fieldOriginTime: string;
  fieldIssuedTime: string;
  fieldHypocenter: string;
  fieldMagnitude: string;
  fieldDepth: string;
  fieldMaxObserved: string;
  fieldPredictedMax: string;
  fieldTsunami: string;
  fieldEewSerial: string;
  fieldWarningAreas: string;
  legendObservedTitle: string;
  legendEewLabel: string;
  legendCombinedHatchLabel: string;
  legendEpicenterLabel: string;
  insetOkinawa: string;
  insetOgasawara: string;
  sourcePrefix: string;
  mapDataAttribution: string;
  generatedAtPrefix: string;
  disclaimerLine: string;
  watermarkText: string;
  noIntensityData: string;
  eewCancelledNotice: string;
  scaleShort: (scale: number) => string;
}

export function getMapImageCopy(lang: AppLanguage): MapImageCopyBundle {
  const scaleShort = (scale: number) => getScalePresentation(scale, lang).short;

  if (lang === 'en') {
    return {
      modeTitleObserved: 'OBSERVED INTENSITY MAP',
      modeTitleEew: 'EEW WARNING MAP',
      modeTitleCombined: 'COMBINED SEISMIC & EEW MAP',
      observedSubtitle: 'Maximum Observed Seismic Intensity by Prefecture',
      eewSubtitle: 'Official Earthquake Early Warning (Warning) Target Regions',
      eewPartialNote: 'Note: Shaded prefectures include partial official warning sub-regions.',
      combinedSubtitle: 'Prefecture Max Observed Intensity (Fill) + EEW Warning Zones (Red Hatch)',
      trainingBanner: 'TRAINING / TEST SIMULATION — NOT AN ACTUAL EARTHQUAKE',
      statusCorrected: 'CORRECTED REPORT',
      statusCancelled: 'CANCELLED / LIFTED',
      statusActiveWarning: 'EEW WARNING ACTIVE',
      fieldOriginTime: 'Origin Time',
      fieldIssuedTime: 'Issued Time',
      fieldHypocenter: 'Hypocenter',
      fieldMagnitude: 'Magnitude',
      fieldDepth: 'Depth',
      fieldMaxObserved: 'Max Observed',
      fieldPredictedMax: 'Max Predicted',
      fieldTsunami: 'Tsunami',
      fieldEewSerial: 'EEW Report',
      fieldWarningAreas: 'Official Warning Areas',
      legendObservedTitle: 'JMA Intensity (Max per Prefecture)',
      legendEewLabel: 'EEW Warning Area',
      legendCombinedHatchLabel: 'EEW Warning Overlay',
      legendEpicenterLabel: 'Epicenter',
      insetOkinawa: 'Okinawa / Nansei',
      insetOgasawara: 'Ogasawara',
      sourcePrefix: 'Source',
      mapDataAttribution: 'Map: GSI Global Map Japan (jpn-atlas)',
      generatedAtPrefix: 'Generated',
      disclaimerLine: 'Visualization generated by NEiN — Not an official JMA graphic.',
      watermarkText: 'NEiN MAP GENERATOR · Developed by IDIO.',
      noIntensityData: 'No observed intensity points',
      eewCancelledNotice: 'This Earthquake Early Warning has been cancelled.',
      scaleShort,
    };
  }

  if (lang === 'zh') {
    return {
      modeTitleObserved: '观测震度分布图 (OBSERVED INTENSITY MAP)',
      modeTitleEew: '紧急地震速报（警报）图 (EEW WARNING MAP)',
      modeTitleCombined: '观测震度与警报复合图 (COMBINED MAP)',
      observedSubtitle: '各都道府县最大观测震度（非全县均观测到相同震度）',
      eewSubtitle: '紧急地震速报（警报）正式对象区域',
      eewPartialNote: '※含部分细分区域为警报对象的都道府县。',
      combinedSubtitle: '各都道府县最大观测震度（填充）＋ 警报对象区域（红色斜线与边框）',
      trainingBanner: '演练 / 测试模拟信息 — 非实际地震',
      statusCorrected: '订正报',
      statusCancelled: '取消 / 解除',
      statusActiveWarning: '紧急地震速报（警报）',
      fieldOriginTime: '发生时间',
      fieldIssuedTime: '发布时间',
      fieldHypocenter: '震中位置',
      fieldMagnitude: '震级',
      fieldDepth: '震源深度',
      fieldMaxObserved: '最大观测震度',
      fieldPredictedMax: '预计最大震度',
      fieldTsunami: '海啸信息',
      fieldEewSerial: '速报报数',
      fieldWarningAreas: '正式警报对象区域',
      legendObservedTitle: '震度颜色图例（都道府县最大观测震度）',
      legendEewLabel: '紧急地震速报警报区域',
      legendCombinedHatchLabel: '警报对象区域叠加',
      legendEpicenterLabel: '震中',
      insetOkinawa: '冲绳・南西诸岛',
      insetOgasawara: '小笠原诸岛',
      sourcePrefix: '信息来源',
      mapDataAttribution: '地图数据：国土地理院 地球地图日本',
      generatedAtPrefix: '生成时间',
      disclaimerLine: '※本图为NEiN自动生成的可视化图像，非日本气象厅官方发布图像。',
      watermarkText: 'NEiN MAP GENERATOR · Developed by IDIO.',
      noIntensityData: '暂无观测震度数据',
      eewCancelledNotice: '该紧急地震速报已取消。',
      scaleShort,
    };
  }

  if (lang === 'ko') {
    return {
      modeTitleObserved: '관측 진도 분포도 (OBSERVED INTENSITY MAP)',
      modeTitleEew: '긴급지진속보(경보) 지도 (EEW WARNING MAP)',
      modeTitleCombined: '관측 진도·경보 복합 지도 (COMBINED MAP)',
      observedSubtitle: '도도부현별 최대 관측 진도 (현 전역 동일 진도 아님)',
      eewSubtitle: '긴급지진속보(경보) 공식 대상 지역',
      eewPartialNote: '※일부 세분 지역이 경보 대상인 도도부현을 포함합니다.',
      combinedSubtitle: '도도부현별 최대 관측 진도(채우기) + 경보 대상 지역(적색 빗금·테두리)',
      trainingBanner: '훈련 / 테스트 시뮬레이션 — 실제 지진이 아닙니다',
      statusCorrected: '정정보',
      statusCancelled: '취소 / 해제',
      statusActiveWarning: '긴급지진속보(경보)',
      fieldOriginTime: '발생 시각',
      fieldIssuedTime: '발표 시각',
      fieldHypocenter: '진원지',
      fieldMagnitude: '규모',
      fieldDepth: '진원 깊이',
      fieldMaxObserved: '최대 관측 진도',
      fieldPredictedMax: '예상 최대 진도',
      fieldTsunami: '쓰나미 정보',
      fieldEewSerial: '속보 보수',
      fieldWarningAreas: '공식 경보 대상 지역',
      legendObservedTitle: '진도 색상 범례 (도도부현별 최대 관측 진도)',
      legendEewLabel: '긴급지진속보 경보 지역',
      legendCombinedHatchLabel: '경보 대상 지역 중첩',
      legendEpicenterLabel: '진원',
      insetOkinawa: '오키나와·난세이 제도',
      insetOgasawara: '오가사와라 제도',
      sourcePrefix: '정보 제공',
      mapDataAttribution: '지도: 국토지리원 지구지도 일본',
      generatedAtPrefix: '생성 시각',
      disclaimerLine: '※NEiN이 생성한 시각화 이미지이며 기상청 공식 이미지가 아닙니다.',
      watermarkText: 'NEiN MAP GENERATOR · Developed by IDIO.',
      noIntensityData: '관측 진도 정보 없음',
      eewCancelledNotice: '이 긴급지진속보는 취소되었습니다.',
      scaleShort,
    };
  }

  // Default: Japanese
  return {
    modeTitleObserved: '地震情報マップ（都道府県別最大観測震度）',
    modeTitleEew: '緊急地震速報（警報）対象地域マップ',
    modeTitleCombined: '地震情報・緊急地震速報 複合マップ',
    observedSubtitle: '※都道府県別最大観測震度を表示（全域同一震度ではありません）',
    eewSubtitle: '緊急地震速報（警報）公式発表 対象地域',
    eewPartialNote: '※一部地域が警報対象となっている都道府県を含みます。',
    combinedSubtitle: '都道府県別最大観測震度（塗りつぶし）＋ 警報対象地域（赤斜線・枠）',
    trainingBanner: '訓練・テスト情報 — 実際の地震ではありません',
    statusCorrected: '訂正報',
    statusCancelled: '取消・警報解除',
    statusActiveWarning: '緊急地震速報（警報）',
    fieldOriginTime: '発生時刻',
    fieldIssuedTime: '発表時刻',
    fieldHypocenter: '震源地',
    fieldMagnitude: 'マグニチュード',
    fieldDepth: '震源の深さ',
    fieldMaxObserved: '最大観測震度',
    fieldPredictedMax: '予想最大震度',
    fieldTsunami: '津波情報',
    fieldEewSerial: '緊急地震速報',
    fieldWarningAreas: '警報対象地域',
    legendObservedTitle: '震度別カラー凡例（都道府県別最大観測震度）',
    legendEewLabel: '緊急地震速報（警報）対象地域',
    legendCombinedHatchLabel: '警報対象地域（斜線・赤枠）',
    legendEpicenterLabel: '震源',
    insetOkinawa: '沖縄・南西諸島',
    insetOgasawara: '小笠原諸島',
    sourcePrefix: '情報提供元',
    mapDataAttribution: '地図データ：国土地理院 地球地図日本',
    generatedAtPrefix: '画像生成時刻',
    disclaimerLine: '※NEiNによる情報可視化画像であり、気象庁が直接発表した公式画像ではありません。',
    watermarkText: 'NEiN MAP GENERATOR · Developed by IDIO.',
    noIntensityData: '観測震度データなし',
    eewCancelledNotice: 'この緊急地震速報は取り消されました。',
    scaleShort,
  };
}

/**
 * Deterministic verification & training samples so users can inspect all 9 intensity colors,
 * Okinawa/remote islands, EEW warnings, and combined rendering without fabricating real alerts.
 */
export interface MapVerificationSample {
  id: string;
  labels: Record<AppLanguage, string>;
  mode: MapGenerationMode;
  quake?: JMAQuake551;
  eew?: EEW556;
}

export const MAP_VERIFICATION_SAMPLES: MapVerificationSample[] = [
  {
    id: 'sample_all9_combined',
    labels: {
      ja: '【訓練サンプル】全9震度カラー＋警報複合確認（関東〜全国）',
      en: '[Training Sample] All 9 Intensity Colors + Combined EEW',
      zh: '【演练样本】全9级震度配色＋警报复合确认',
      ko: '【훈련 샘플】전 9단계 진도 색상 + 경보 복합 확인',
    },
    mode: 'combined',
    quake: {
      id: 'sample-all9-quake-551',
      code: 551,
      time: '2026/12/11 12:00:00.000',
      isTest: true,
      earthquake: {
        domesticTsunami: 'Watch',
        maxScale: 70,
        time: '2026/12/11 11:58:00',
        hypocenter: {
          name: '東京都23区（訓練想定）',
          latitude: 35.68,
          longitude: 139.76,
          depth: 25,
          magnitude: 7.3,
        },
      },
      issue: {
        source: '気象庁（訓練サンプル）',
        time: '2026/12/11 12:00:00',
        type: 'DetailScale',
      },
      points: [
        // 震度7〜6強 (東京23区・神奈川東部)
        { pref: '東京都', addr: '千代田区大手町', isArea: false, scale: 70 },
        { pref: '東京都', addr: '中央区築地', isArea: false, scale: 60 },
        { pref: '東京都', addr: '港区芝公園', isArea: false, scale: 60 },
        { pref: '東京都', addr: '新宿区西新宿', isArea: false, scale: 60 },
        { pref: '東京都', addr: '江東区東陽', isArea: false, scale: 60 },
        { pref: '東京都', addr: '品川区広町', isArea: false, scale: 60 },
        { pref: '東京都', addr: '大田区大森東', isArea: false, scale: 60 },
        { pref: '東京都', addr: '世田谷区世田谷', isArea: false, scale: 55 },
        { pref: '東京都', addr: '渋谷区本町', isArea: false, scale: 60 },
        { pref: '東京都', addr: '足立区中央本町', isArea: false, scale: 55 },
        { pref: '東京都', addr: '江戸川区中央', isArea: false, scale: 60 },
        { pref: '東京都', addr: '町田市忠生', isArea: false, scale: 50 },
        { pref: '東京都', addr: '立川市泉町', isArea: false, scale: 50 },
        { pref: '東京都', addr: '八王子市大横町', isArea: false, scale: 50 },
        { pref: '東京都', addr: '青梅市東青梅', isArea: false, scale: 45 },
        // 神奈川
        { pref: '神奈川県', addr: '横浜市中区山手町', isArea: false, scale: 60 },
        { pref: '神奈川県', addr: '川崎市川崎区宮前町', isArea: false, scale: 60 },
        { pref: '神奈川県', addr: '横須賀市光の丘', isArea: false, scale: 55 },
        { pref: '神奈川県', addr: '藤沢市朝日町', isArea: false, scale: 55 },
        { pref: '神奈川県', addr: '相模原市中央区中央', isArea: false, scale: 50 },
        { pref: '神奈川県', addr: '平塚市浅間町', isArea: false, scale: 50 },
        { pref: '神奈川県', addr: '小田原市荻窪', isArea: false, scale: 45 },
        // 千葉
        { pref: '千葉県', addr: '千葉市中央区中央港', isArea: false, scale: 55 },
        { pref: '千葉県', addr: '船橋市湊町', isArea: false, scale: 55 },
        { pref: '千葉県', addr: '市川市八幡', isArea: false, scale: 55 },
        { pref: '千葉県', addr: '木更津市富士見', isArea: false, scale: 55 },
        { pref: '千葉県', addr: '柏市旭町', isArea: false, scale: 50 },
        { pref: '千葉県', addr: '成田市花崎町', isArea: false, scale: 50 },
        { pref: '千葉県', addr: '銚子市川口町', isArea: false, scale: 45 },
        { pref: '千葉県', addr: '館山市長須賀', isArea: false, scale: 50 },
        // 埼玉
        { pref: '埼玉県', addr: 'さいたま市浦和区高砂', isArea: false, scale: 50 },
        { pref: '埼玉県', addr: '川口市中青木', isArea: false, scale: 50 },
        { pref: '埼玉県', addr: '所沢市並木', isArea: false, scale: 50 },
        { pref: '埼玉県', addr: '越谷市越ヶ谷', isArea: false, scale: 50 },
        { pref: '埼玉県', addr: '春日部市中央', isArea: false, scale: 50 },
        { pref: '埼玉県', addr: '熊谷市桜町', isArea: false, scale: 45 },
        { pref: '埼玉県', addr: '秩父市近戸町', isArea: false, scale: 40 },
        // 茨城・栃木・群馬・山梨
        { pref: '茨城県', addr: '水戸市金町', isArea: false, scale: 45 },
        { pref: '茨城県', addr: 'つくば市研究学園', isArea: false, scale: 45 },
        { pref: '茨城県', addr: '土浦市常名', isArea: false, scale: 45 },
        { pref: '茨城県', addr: '鹿嶋市鉢形', isArea: false, scale: 45 },
        { pref: '茨城県', addr: '日立市助川小学校', isArea: false, scale: 40 },
        { pref: '栃木県', addr: '宇都宮市明保野町', isArea: false, scale: 40 },
        { pref: '栃木県', addr: '小山市中央町', isArea: false, scale: 45 },
        { pref: '栃木県', addr: '日光市今市本町', isArea: false, scale: 30 },
        { pref: '群馬県', addr: '前橋市昭和町', isArea: false, scale: 40 },
        { pref: '群馬県', addr: '高崎市高松町', isArea: false, scale: 40 },
        { pref: '群馬県', addr: '太田市浜町', isArea: false, scale: 40 },
        { pref: '山梨県', addr: '甲府市飯田', isArea: false, scale: 40 },
        { pref: '山梨県', addr: '富士吉田市下吉田', isArea: false, scale: 45 },
        // 静岡・長野・新潟・愛知・福島
        { pref: '静岡県', addr: '静岡市葵区追手町', isArea: false, scale: 40 },
        { pref: '静岡県', addr: '熱海市網代', isArea: false, scale: 40 },
        { pref: '静岡県', addr: '沼津市御幸町', isArea: false, scale: 40 },
        { pref: '静岡県', addr: '浜松市中央区元城町', isArea: false, scale: 30 },
        { pref: '長野県', addr: '長野市箱清水', isArea: false, scale: 30 },
        { pref: '長野県', addr: '松本市丸の内', isArea: false, scale: 30 },
        { pref: '長野県', addr: '軽井沢町追分', isArea: false, scale: 30 },
        { pref: '長野県', addr: '諏訪市湖岸通り', isArea: false, scale: 30 },
        { pref: '福島県', addr: 'いわき市小名浜', isArea: false, scale: 30 },
        { pref: '福島県', addr: '郡山市朝日', isArea: false, scale: 30 },
        { pref: '福島県', addr: '福島市松木町', isArea: false, scale: 30 },
        { pref: '新潟県', addr: '新潟市中央区美咲町', isArea: false, scale: 20 },
        { pref: '新潟県', addr: '長岡市幸町', isArea: false, scale: 20 },
        { pref: '愛知県', addr: '名古屋市中区三の丸', isArea: false, scale: 20 },
        { pref: '愛知県', addr: '豊橋市向山', isArea: false, scale: 30 },
        { pref: '宮城県', addr: '仙台市青葉区大倉', isArea: false, scale: 20 },
        { pref: '宮城県', addr: '石巻市泉町', isArea: false, scale: 20 },
        { pref: '山形県', addr: '山形市緑町', isArea: false, scale: 20 },
        { pref: '岩手県', addr: '盛岡市山王町', isArea: false, scale: 10 },
        { pref: '大阪府', addr: '大阪市中央区大手前', isArea: false, scale: 10 },
        { pref: '北海道', addr: '札幌市中央区北２条', isArea: false, scale: 10 },
        { pref: '北海道', addr: '函館市泊町', isArea: false, scale: 10 },
        { pref: '沖縄県', addr: '那覇市樋川', isArea: false, scale: 10 },
      ],
    },
    eew: {
      id: 'sample-all9-eew-556',
      code: 556,
      time: '2026/12/11 11:58:12.000',
      cancelled: false,
      isTest: true,
      earthquake: {
        originTime: '2026/12/11 11:58:00',
        hypocenter: {
          name: '東京都23区（訓練想定）',
          latitude: 35.68,
          longitude: 139.76,
          depth: 25,
          magnitude: 7.3,
        },
      },
      areas: [
        { pref: '東京', name: '東京都２３区', scaleFrom: 60, scaleTo: 99 },
        { pref: '神奈川', name: '神奈川県東部', scaleFrom: 55, scaleTo: 99 },
        { pref: '千葉', name: '千葉県北西部', scaleFrom: 55, scaleTo: 99 },
        { pref: '埼玉', name: '埼玉県南部', scaleFrom: 50, scaleTo: 99 },
        { pref: '茨城', name: '茨城県南部', scaleFrom: 45, scaleTo: 99 },
      ],
      issue: {
        eventId: 'sample-all9-event',
        serial: '4',
        time: '2026/12/11 11:58:12',
      },
    },
  },
  {
    id: 'sample_okinawa_islands',
    labels: {
      ja: '【訓練サンプル】沖縄・九州・離島 震度分布確認',
      en: '[Training Sample] Okinawa, Kyushu & Remote Islands',
      zh: '【演练样本】冲绳・九州・离岛震度分布确认',
      ko: '【훈련 샘플】오키나와·규슈·도서 지역 진도 분포 확인',
    },
    mode: 'observed',
    quake: {
      id: 'sample-okinawa-quake-551',
      code: 551,
      time: '2026/12/11 09:15:00.000',
      isTest: true,
      earthquake: {
        domesticTsunami: 'None',
        maxScale: 45,
        time: '2026/12/11 09:12:00',
        hypocenter: {
          name: '沖縄本島近海（訓練想定）',
          latitude: 26.35,
          longitude: 127.95,
          depth: 30,
          magnitude: 5.8,
        },
      },
      issue: {
        source: '気象庁（訓練サンプル）',
        time: '2026/12/11 09:15:00',
        type: 'DetailScale',
      },
      points: [
        { pref: '沖縄県', addr: '那覇市樋川', isArea: false, scale: 45 },
        { pref: '沖縄県', addr: '浦添市安波茶', isArea: false, scale: 45 },
        { pref: '沖縄県', addr: '宜野湾市野嵩', isArea: false, scale: 40 },
        { pref: '沖縄県', addr: '沖縄市仲宗根町', isArea: false, scale: 45 },
        { pref: '沖縄県', addr: 'うるま市みどり町', isArea: false, scale: 45 },
        { pref: '沖縄県', addr: '名護市港', isArea: false, scale: 40 },
        { pref: '沖縄県', addr: '糸満市潮崎町', isArea: false, scale: 40 },
        { pref: '沖縄県', addr: '南城市佐敷', isArea: false, scale: 45 },
        { pref: '沖縄県', addr: '読谷村座喜味', isArea: false, scale: 40 },
        { pref: '沖縄県', addr: '恩納村恩納', isArea: false, scale: 40 },
        { pref: '沖縄県', addr: '国頭村辺土名', isArea: false, scale: 30 },
        { pref: '沖縄県', addr: '久米島町比嘉', isArea: false, scale: 30 },
        { pref: '沖縄県', addr: '宮古島市平良下里', isArea: false, scale: 30 },
        { pref: '沖縄県', addr: '石垣市美崎町', isArea: false, scale: 30 },
        { pref: '沖縄県', addr: '竹富町大原', isArea: false, scale: 20 },
        { pref: '沖縄県', addr: '与那国町祖納', isArea: false, scale: 20 },
        { pref: '鹿児島県', addr: '与論町茶花', isArea: false, scale: 40 },
        { pref: '鹿児島県', addr: '知名町瀬利覚', isArea: false, scale: 30 },
        { pref: '鹿児島県', addr: '徳之島町亀津', isArea: false, scale: 30 },
        { pref: '鹿児島県', addr: '奄美市名瀬', isArea: false, scale: 30 },
        { pref: '鹿児島県', addr: '鹿児島市東郡元', isArea: false, scale: 20 },
        { pref: '鹿児島県', addr: '指宿市十町', isArea: false, scale: 20 },
        { pref: '鹿児島県', addr: '鹿屋市新栄町', isArea: false, scale: 20 },
        { pref: '宮崎県', addr: '宮崎市霧島', isArea: false, scale: 20 },
        { pref: '宮崎県', addr: '日南市油津', isArea: false, scale: 20 },
        { pref: '宮崎県', addr: '都城市菖蒲原', isArea: false, scale: 20 },
        { pref: '熊本県', addr: '熊本市中央区大江', isArea: false, scale: 10 },
        { pref: '熊本県', addr: '人吉市西間下町', isArea: false, scale: 10 },
        { pref: '福岡県', addr: '福岡市中央区大濠', isArea: false, scale: 10 },
      ],
    },
  },
  {
    id: 'sample_eew_cancelled',
    labels: {
      ja: '【訓練サンプル】緊急地震速報（取消報）確認',
      en: '[Training Sample] Cancelled EEW Verification',
      zh: '【演练样本】紧急地震速报取消报确认',
      ko: '【훈련 샘플】긴급지진속보 취소보 확인',
    },
    mode: 'eew',
    eew: {
      id: 'sample-eew-cancel-556',
      code: 556,
      time: '2026/12/11 10:05:00.000',
      cancelled: true,
      isTest: true,
      issue: {
        eventId: 'sample-cancel-event',
        serial: '2',
        time: '2026/12/11 10:05:00',
      },
    },
  },
];
