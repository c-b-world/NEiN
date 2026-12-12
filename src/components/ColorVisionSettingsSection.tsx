import {
  AlertTriangle,
  Check,
  Eye,
  Info,
  Map as MapIcon,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  COLOR_VISION_OPTIONS,
  COLOR_VISION_SCALES,
  type ColorVisionMode,
  type DisasterAlertTier,
  type SimulationViewType,
  getAccessibleMapPalette,
  getColorVisionOption,
  getContrastRatio,
  getPatternCssClass,
  simulateColorVision,
} from '../utils/colorVision';
import type { AppLanguage } from '../utils/i18n';
import { renderQuakeMapToCanvas } from '../utils/quakeMapCanvas';
import {
  DEFAULT_MAP_GENERATOR_SETTINGS,
  MAP_VERIFICATION_SAMPLES,
  buildMapRenderDocument,
} from '../utils/quakeMapGenerator';
import { getScalePresentation } from '../utils/quakeParser';

interface ColorVisionSettingsSectionProps {
  lang: AppLanguage;
  colorVisionMode: ColorVisionMode;
  onChangeColorVision: (mode: ColorVisionMode) => void;
  onReopenOnboarding?: () => void;
}

const SECTION_COPY: Record<
  AppLanguage,
  {
    title: string;
    current: string;
    desc: string;
    independentNote: string;
    applied: string;
    select: string;
    previewTitle: string;
    simulatorLabel: string;
    simOptions: Record<SimulationViewType, string>;
    simActiveNote: (simName: string) => string;
    intensityHeading: string;
    alertHeading: string;
    mapHeading: string;
    mapNote: string;
    wcagBadge: string;
    reopenGuideBtn: string;
    alertLabels: Record<DisasterAlertTier, string>;
  }
> = {
  ja: {
    title: '色覚アクセシビリティ配色（防災ユニバーサルデザイン）',
    current: '現在:',
    desc: '標準・P型・D型・T型・モノクロ・高コントラストの6モードを切り替えられます。数字・記号・ハッチング模様・境界線を併用し、地震・緊急地震速報・津波・気象警報・火山・各種地図および生成画像に即時反映します。',
    independentNote:
      '※ カラーテーマ設定とは独立して管理され、Classic UI・Liquid Glass UI の双方で WCAG 2.2 AA 基準の視認性を維持します。',
    applied: '適用中',
    select: '選択',
    previewTitle: '震度・警報・地図 リアルタイム配色プレビュー',
    simulatorLabel: '色覚シミュレーション確認:',
    simOptions: {
      none: '通常表示',
      protanopia: 'P型見え方',
      deuteranopia: 'D型見え方',
      tritanopia: 'T型見え方',
      monochrome: 'モノクロ見え方',
    },
    simActiveNote: (simName) =>
      `現在「${simName}」でプレビューをシミュレート検証中（色差・明度差・模様の識別性を確認できます）`,
    intensityHeading: '震度別配色（9段階・模様＋記号＋コントラスト比）',
    alertHeading: '防災警報・注意報（色＋アイコン＋模様＋境界線）',
    mapHeading: '日本地図・生成画像プレビュー（震度＋EEW複合）',
    mapNote: '地図画像の生成・コピー時にもこの配色と凡例・使用配色の明記が自動反映されます。',
    wcagBadge: 'WCAG 2.2 AA 準拠',
    reopenGuideBtn: '初回アクセシビリティガイドを表示',
    alertLabels: {
      special_warning: '特別警報・大津波警報',
      eew_warning: '緊急地震速報（警報）',
      warning: '警報・津波警報・火山Lv3+',
      advisory: '注意報・津波注意報・火山Lv2',
      info: '予報・通常情報',
    },
  },
  en: {
    title: 'Color Vision Accessibility Palette (Disaster CUD)',
    current: 'Active:',
    desc: 'Switch between Standard, Protanopia (P), Deuteranopia (D), Tritanopia (T), Monochrome, and High Contrast. Combines numbers, symbols, hatching patterns, and bold borders across earthquakes, EEW, tsunami, weather warnings, volcanoes, interactive maps, and exported map PNGs.',
    independentNote:
      'Managed independently from Color Theme and compatible with both Classic UI and Liquid Glass UI targeting WCAG 2.2 AA contrast.',
    applied: 'Active',
    select: 'Select',
    previewTitle: 'Live Seismic Intensity, Alert & Map Preview',
    simulatorLabel: 'CVD Simulation View:',
    simOptions: {
      none: 'Normal View',
      protanopia: 'Sim: P-Type',
      deuteranopia: 'Sim: D-Type',
      tritanopia: 'Sim: T-Type',
      monochrome: 'Sim: Mono',
    },
    simActiveNote: (simName) =>
      `Simulating "${simName}" on the previews below to verify luminance, pattern, and contrast distinguishability.`,
    intensityHeading: 'Seismic Intensity (9 Levels · Pattern + Symbol + Contrast)',
    alertHeading: 'Disaster Warnings & Advisories (Color + Symbol + Pattern + Border)',
    mapHeading: 'Japan Map & Export Preview (Observed + EEW Combined)',
    mapNote: 'Exported and copied PNG maps automatically adopt this palette and disclose it in the legend.',
    wcagBadge: 'WCAG 2.2 AA',
    reopenGuideBtn: 'Reopen First-Launch Accessibility Guide',
    alertLabels: {
      special_warning: 'Special / Major Tsunami Warning',
      eew_warning: 'EEW Warning',
      warning: 'Warning / Tsunami / Volcano Lv3+',
      advisory: 'Advisory / Tsunami Watch / Lv2',
      info: 'Forecast / Standard Info',
    },
  },
  zh: {
    title: '色觉无障碍防灾配色（通用色彩设计）',
    current: '当前：',
    desc: '支持标准、P型、D型、T型、单色、高对比度共6种模式。结合数字、符号、斜线纹理与边框，即时应用于地震、紧急地震速报、海啸、气象警报、火山及各类地图与导出图片。',
    independentNote:
      '※ 独立于界面主题配色管理，同时兼容 Classic UI 与 Liquid Glass UI，确保 WCAG 2.2 AA 可读性。',
    applied: '已启用',
    select: '选择',
    previewTitle: '震度・警报・地图 实时配色预览',
    simulatorLabel: '色觉模拟验证：',
    simOptions: {
      none: '正常视角',
      protanopia: '模拟 P型',
      deuteranopia: '模拟 D型',
      tritanopia: '模拟 T型',
      monochrome: '模拟单色',
    },
    simActiveNote: (simName) =>
      `当前正以「${simName}」模拟预览区域，可直观检查明度差与纹理可区分性。`,
    intensityHeading: '震度配色（9级・纹理＋符号＋对比度）',
    alertHeading: '防灾警报与注意报（颜色＋符号＋纹理＋边框）',
    mapHeading: '日本地图与导出图预览（实测震度＋EEW叠加）',
    mapNote: '生成与复制地图图片时会自动应用当前配色，并在图例与页脚注明所用配色。',
    wcagBadge: '符合 WCAG 2.2 AA',
    reopenGuideBtn: '重新打开首次无障碍引导',
    alertLabels: {
      special_warning: '特别警报・大海啸警报',
      eew_warning: '紧急地震速报（警报）',
      warning: '警报・海啸警报・火山Lv3+',
      advisory: '注意报・海啸注意报・火山Lv2',
      info: '预报・常规信息',
    },
  },
  ko: {
    title: '색각 접근성 방재 배색 (유니버설 컬러 디자인)',
    current: '현재:',
    desc: '표준・P형・D형・T형・모노크롬・고대비 6가지 모드를 즉시 전환할 수 있습니다. 숫자・기호・해칭 무늬・경계선을 병행하여 지진, 긴급지진속보, 해일, 기상경보, 화산, 지도 및 공유 이미지에 반영됩니다.',
    independentNote:
      '※ 컬러 테마 설정과 독립적으로 동작하며 Classic UI와 Liquid Glass UI 모두에서 WCAG 2.2 AA 가독성을 유지합니다.',
    applied: '적용 중',
    select: '선택',
    previewTitle: '진도・경보・지도 실시간 배색 미리보기',
    simulatorLabel: '색각 시뮬레이션 검증:',
    simOptions: {
      none: '일반 시야',
      protanopia: 'P형 시뮬레이션',
      deuteranopia: 'D형 시뮬레이션',
      tritanopia: 'T형 시뮬레이션',
      monochrome: '모노크롬 시뮬레이션',
    },
    simActiveNote: (simName) =>
      `현재「${simName}」으로 아래 미리보기를 시뮬레이션하여 명도 차이와 무늬 식별성을 확인하고 있습니다.`,
    intensityHeading: '진도별 배색 (9단계・무늬＋기호＋명암비)',
    alertHeading: '방재 경보・주의보 (색상＋기호＋무늬＋경계선)',
    mapHeading: '일본 지도・생성 이미지 미리보기 (진도＋EEW 복합)',
    mapNote: '지도 이미지 생성・복사 시에도 현재 배색과 범례・사용 배색 표기가 자동 반영됩니다.',
    wcagBadge: 'WCAG 2.2 AA 준수',
    reopenGuideBtn: '최초 접근성 안내 다시 열기',
    alertLabels: {
      special_warning: '특별경보・대지진해일경보',
      eew_warning: '긴급지진속보 (경보)',
      warning: '경보・해일경보・화산Lv3+',
      advisory: '주의보・해일주의보・화산Lv2',
      info: '예보・일반 정보',
    },
  },
};

const SIM_OPTIONS: SimulationViewType[] = [
  'none',
  'protanopia',
  'deuteranopia',
  'tritanopia',
  'monochrome',
];

const ALERT_TIERS: DisasterAlertTier[] = [
  'special_warning',
  'eew_warning',
  'warning',
  'advisory',
  'info',
];

function srgbByteToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function linearToSrgbByte(lin: number): number {
  const c = Math.max(0, Math.min(1, lin));
  const s = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(s * 255);
}

/**
 * Applies a fast Viénot/Machado linear-RGB CVD simulation pass to the mini preview canvas
 * ONLY when the user turns on the preview simulator in Settings.
 */
function applyCanvasCvdSimulation(
  canvas: HTMLCanvasElement,
  sim: SimulationViewType,
): void {
  if (sim === 'none') return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  try {
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = imgData.data;
    // Build small 256-entry LUT for sRGB -> linear
    const toLin = new Float32Array(256);
    for (let i = 0; i < 256; i += 1) {
      toLin[i] = srgbByteToLinear(i);
    }
    for (let i = 0; i < d.length; i += 4) {
      const r = toLin[d[i]];
      const g = toLin[d[i + 1]];
      const b = toLin[d[i + 2]];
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
      d[i] = linearToSrgbByte(nr);
      d[i + 1] = linearToSrgbByte(ng);
      d[i + 2] = linearToSrgbByte(nb);
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Ignore security/context exceptions if any
  }
}

export function ColorVisionSettingsSection({
  lang,
  colorVisionMode,
  onChangeColorVision,
  onReopenOnboarding,
}: ColorVisionSettingsSectionProps) {
  const copy = SECTION_COPY[lang] ?? SECTION_COPY.ja;
  const [simView, setSimView] = useState<SimulationViewType>('none');
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeOption = getColorVisionOption(colorVisionMode);
  const palette = getAccessibleMapPalette(colorVisionMode);

  const sampleDoc = useMemo(() => {
    const sample = MAP_VERIFICATION_SAMPLES[0];
    const primary = sample.quake ?? sample.eew;
    if (!primary) return null;
    const records = [
      ...(sample.quake ? [sample.quake] : []),
      ...(sample.eew ? [sample.eew] : []),
    ];
    return buildMapRenderDocument({
      primaryRecord: primary,
      records,
      requestedMode: 'combined',
      lang,
    });
  }, [lang]);

  useEffect(() => {
    const canvas = mapCanvasRef.current;
    if (!canvas || !sampleDoc) return;
    renderQuakeMapToCanvas({
      canvas,
      doc: sampleDoc,
      settings: {
        ...DEFAULT_MAP_GENERATOR_SETTINGS,
        resolutionPreset: 'custom',
        customWidth: 960,
        customHeight: 540,
        aspectRatio: '16:9',
        layoutMode: 'with_info',
        showDetailedIntensity: true,
        showPrefectureNames: false,
        showLegend: true,
        showLogo: true,
      },
      appLang: lang,
      colorVisionMode,
    });
    if (simView !== 'none') {
      applyCanvasCvdSimulation(canvas, simView);
    }
  }, [sampleDoc, lang, colorVisionMode, simView]);

  return (
    <div
      data-testid="color-vision-section"
      className="rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)] p-5 sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--nein-border-subtle)] pb-3.5">
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 text-[var(--nein-accent-text)]" aria-hidden="true" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {copy.title}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
            {copy.wcagBadge}
          </span>
          <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
            {copy.current}{' '}
            <strong
              data-testid="color-vision-active-label"
              className="text-[var(--nein-accent-text)]"
            >
              {activeOption.label[lang]}
            </strong>
          </span>
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        {copy.desc}
      </p>
      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
        {copy.independentNote}
      </p>

      {/* 6 Mode Radio Selector Grid */}
      <div
        role="radiogroup"
        aria-label={copy.title}
        data-testid="color-vision-selector-group"
        className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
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
              data-testid={`color-vision-btn-${opt.id}`}
              onClick={() => onChangeColorVision(opt.id)}
              className={`flex flex-col justify-between rounded-lg border-2 p-3.5 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--nein-accent)] ${
                isSelected
                  ? 'border-[var(--nein-accent)] bg-[var(--nein-accent-soft)]'
                  : 'border-[var(--nein-border)] bg-[var(--nein-sub)] hover:border-slate-400 dark:hover:border-slate-600'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {opt.label[lang]}
                  </span>
                  {isSelected ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[var(--nein-accent)] px-2 py-0.5 text-[10px] font-bold text-[var(--nein-accent-contrast)]">
                      <Check className="h-3 w-3" aria-hidden="true" />
                      {copy.applied}
                    </span>
                  ) : (
                    <span className="shrink-0 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {copy.select}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                  {opt.description[lang]}
                </p>
              </div>

              {/* Mini 9-level intensity + EEW swatch bar */}
              <div className="mt-3 flex items-center gap-1.5" aria-hidden="true">
                <div className="flex h-4 flex-1 overflow-hidden rounded border border-slate-400/70 dark:border-slate-600">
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
                <span
                  className="inline-flex h-4 items-center rounded border px-1.5 font-mono text-[9px] font-extrabold"
                  style={{
                    backgroundColor: optPalette.eewWarningFill,
                    color: optPalette.eewWarningFg,
                    borderColor: optPalette.eewWarningStroke,
                  }}
                >
                  EEW
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Live Preview Panel: Intensity + Alerts + Mini Japan Map + CVD Simulator */}
      <div
        data-testid="color-vision-preview-panel"
        className="mt-5 rounded-xl border border-[var(--nein-border)] bg-[var(--nein-sub)] p-4"
      >
        <div className="flex flex-col gap-2.5 border-b border-[var(--nein-border-subtle)] pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-[var(--nein-accent-text)]" aria-hidden="true" />
              <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                {copy.previewTitle}
              </h3>
            </div>
          </div>

          {/* CVD Simulator Switcher */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              {copy.simulatorLabel}
            </span>
            {SIM_OPTIONS.map((simId) => {
              const active = simView === simId;
              return (
                <button
                  key={simId}
                  type="button"
                  data-testid={`cvd-sim-btn-${simId}`}
                  aria-pressed={active}
                  onClick={() => setSimView(simId)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'border-[var(--nein-accent)] bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)]'
                      : 'border-[var(--nein-border)] bg-[var(--nein-surface)] text-slate-700 hover:border-slate-400 dark:text-slate-200'
                  }`}
                >
                  {copy.simOptions[simId]}
                </button>
              );
            })}
          </div>
        </div>

        {simView !== 'none' && (
          <div
            role="status"
            className="mt-3 flex items-center gap-2 rounded-md border border-[var(--nein-accent-border)] bg-[var(--nein-accent-soft)] px-3 py-2 text-[11px] font-medium text-[var(--nein-accent-text)]"
          >
            <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{copy.simActiveNote(copy.simOptions[simView])}</span>
          </div>
        )}

        {/* 1. Seismic Intensity 9-level preview */}
        <div className="mt-4">
          <div className="mb-2 text-[11px] font-bold text-slate-700 dark:text-slate-300">
            {copy.intensityHeading}
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
            {COLOR_VISION_SCALES.map((s) => {
              const st = palette.intensities[s];
              const simFill = simulateColorVision(st.fill, simView);
              const simText = simulateColorVision(st.text, simView);
              const simBorder = simulateColorVision(st.border, simView);
              const ratio = getContrastRatio(st.fill, st.text);
              const pres = getScalePresentation(s, lang);
              return (
                <div
                  key={s}
                  className="flex flex-col items-center gap-1 rounded-lg border border-[var(--nein-border-subtle)] bg-[var(--nein-surface)] p-1.5"
                >
                  <div
                    className={`flex h-11 w-full flex-col items-center justify-center rounded border-2 font-mono font-extrabold ${getPatternCssClass(st.pattern)}`}
                    style={{
                      backgroundColor: simFill,
                      color: simText,
                      borderColor: simBorder,
                    }}
                  >
                    <span aria-hidden="true" className="text-[10px] leading-none">
                      {st.tierSymbol}
                    </span>
                    <span className="text-sm leading-tight">{pres.short}</span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-600 dark:text-slate-400">
                    {ratio.toFixed(1)}:1
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. Disaster Warnings & Alerts preview */}
        <div className="mt-4">
          <div className="mb-2 text-[11px] font-bold text-slate-700 dark:text-slate-300">
            {copy.alertHeading}
          </div>
          <div className="flex flex-wrap gap-2">
            {ALERT_TIERS.map((tier) => {
              const st = palette.alerts[tier];
              const simBg = simulateColorVision(st.bg, simView);
              const simFg = simulateColorVision(st.fg, simView);
              const simBorder = simulateColorVision(st.border, simView);
              const ratio = getContrastRatio(st.bg, st.fg);
              return (
                <span
                  key={tier}
                  className={`inline-flex items-center gap-1.5 rounded-md border-2 px-2.5 py-1.5 text-xs font-bold ${getPatternCssClass(st.pattern)}`}
                  style={{
                    backgroundColor: simBg,
                    color: simFg,
                    borderColor: simBorder,
                  }}
                >
                  {tier === 'special_warning' || tier === 'eew_warning' ? (
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : tier === 'warning' || tier === 'advisory' ? (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span aria-hidden="true">{st.symbol}</span>
                  <span>{copy.alertLabels[tier]}</span>
                  <span className="ml-1 rounded bg-black/20 px-1 py-0.5 font-mono text-[10px]">
                    {ratio.toFixed(1)}:1
                  </span>
                </span>
              );
            })}
          </div>
        </div>

        {/* 3. Mini Japan Map Canvas Preview */}
        <div className="mt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-300">
              <MapIcon className="h-3.5 w-3.5 text-[var(--nein-accent-text)]" aria-hidden="true" />
              {copy.mapHeading}
            </span>
            <span className="font-mono text-[10px] font-semibold text-slate-600 dark:text-slate-400">
              {activeOption.mapDisclosure[lang]}
            </span>
          </div>
          <div className="overflow-hidden rounded-lg border border-[var(--nein-border)] bg-slate-950/60">
            <canvas
              ref={mapCanvasRef}
              data-testid="color-vision-map-preview-canvas"
              className="block h-auto w-full"
              aria-label={copy.mapHeading}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            {copy.mapNote}
          </p>
        </div>
      </div>

      {/* Footer Action: Reopen Onboarding */}
      {onReopenOnboarding && (
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            data-testid="reopen-a11y-onboarding-btn"
            onClick={onReopenOnboarding}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--nein-border)] bg-[var(--nein-sub)] px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[var(--nein-accent-border)] hover:text-[var(--nein-accent-text)] dark:text-slate-200 cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.reopenGuideBtn}</span>
          </button>
        </div>
      )}
    </div>
  );
}
