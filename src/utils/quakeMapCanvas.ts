import { feature, mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import japanPrefecturesTopoRaw from '../data/japanPrefecturesTopo.json';
import type { AppLanguage } from './i18n';
import {
  computeAutoZoomBounds,
  planIntensityMarkerLayout,
} from './quakeDetailedIntensity';
import {
  INTENSITY_COLOR_MAP,
  MAP_BASE_COLORS,
  type MapGeneratorSettings,
  type MapRenderDocument,
  NEIN_OFFICIAL_URL,
  PREFECTURE_META,
  VALID_INTENSITY_SCALES,
  getIntensityMapColor,
  getMapImageCopy,
  getPrefectureLabel,
  projectLonLatToJpnAtlas,
  resolveEffectiveImageLanguage,
  resolveOutputDimensions,
} from './quakeMapGenerator';
import { getScalePresentation } from './quakeParser';

interface PrefFeature {
  id: string;
  polygons: number[][][][]; // array of polygons -> array of rings -> array of [x, y]
}

interface ParsedJapanMapGeometry {
  prefectures: PrefFeature[];
  internalBorderLines: number[][][]; // MultiLineString coordinates for prefecture borders
  outerCoastLines: number[][][];
}

let cachedGeometry: ParsedJapanMapGeometry | null = null;

function loadJapanGeometry(): ParsedJapanMapGeometry {
  if (cachedGeometry) return cachedGeometry;

  const topo = japanPrefecturesTopoRaw as unknown as Topology<{
    prefectures: GeometryCollection;
  }>;
  const fc = feature(topo, topo.objects.prefectures);
  const prefectures: PrefFeature[] = fc.features.map((f) => {
    const id = String(f.id ?? '').padStart(2, '0');
    const polygons: number[][][][] =
      f.geometry.type === 'MultiPolygon'
        ? (f.geometry.coordinates as number[][][][])
        : f.geometry.type === 'Polygon'
        ? [f.geometry.coordinates as number[][][]]
        : [];
    return { id, polygons };
  });

  const internalMesh = mesh(topo, topo.objects.prefectures, (a, b) => a !== b);
  const outerMesh = mesh(topo, topo.objects.prefectures, (a, b) => a === b);

  cachedGeometry = {
    prefectures,
    internalBorderLines:
      internalMesh.type === 'MultiLineString' ? (internalMesh.coordinates as number[][][]) : [],
    outerCoastLines:
      outerMesh.type === 'MultiLineString' ? (outerMesh.coordinates as number[][][]) : [],
  };
  return cachedGeometry;
}

interface BoundsBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

// Main archipelago viewport matching user Image 1 (Hokkaido through Kyushu + Yakushima + Izu)
const MAIN_MAP_BOUNDS: BoundsBox = {
  minX: 158,
  minY: -4,
  maxX: 662,
  maxY: 534,
};

// Okinawa & Nansei Islands inset viewport (Okinawa main island, Miyako, Yaeyama, southern Amami)
const OKINAWA_INSET_BOUNDS: BoundsBox = {
  minX: 4,
  minY: 500,
  maxX: 256,
  maxY: 648,
};

// Ogasawara Islands inset viewport (Chichijima, Hahajima, Iwo Jima)
const OGASAWARA_INSET_BOUNDS: BoundsBox = {
  minX: 486,
  minY: 468,
  maxX: 618,
  maxY: 636,
};

interface ViewportTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  clipX: number;
  clipY: number;
  clipW: number;
  clipH: number;
  sourceBounds: BoundsBox;
}

function createFitTransform(
  destX: number,
  destY: number,
  destW: number,
  destH: number,
  bounds: BoundsBox,
  padRatio = 0.04,
): ViewportTransform {
  const srcW = bounds.maxX - bounds.minX;
  const srcH = bounds.maxY - bounds.minY;
  const innerW = Math.max(10, destW * (1 - padRatio * 2));
  const innerH = Math.max(10, destH * (1 - padRatio * 2));
  const scale = Math.min(innerW / srcW, innerH / srcH);
  const drawW = srcW * scale;
  const drawH = srcH * scale;
  const offsetX = destX + (destW - drawW) / 2 - bounds.minX * scale;
  const offsetY = destY + (destH - drawH) / 2 - bounds.minY * scale;

  return {
    scale,
    offsetX,
    offsetY,
    clipX: destX,
    clipY: destY,
    clipW: destW,
    clipH: destH,
    sourceBounds: bounds,
  };
}

function tracePolygons(
  ctx: CanvasRenderingContext2D,
  polygons: number[][][][],
  vt: ViewportTransform,
): void {
  const { scale, offsetX, offsetY } = vt;
  for (let p = 0; p < polygons.length; p++) {
    const poly = polygons[p];
    for (let r = 0; r < poly.length; r++) {
      const ring = poly[r];
      if (ring.length < 2) continue;
      ctx.moveTo(ring[0][0] * scale + offsetX, ring[0][1] * scale + offsetY);
      for (let i = 1; i < ring.length; i++) {
        ctx.lineTo(ring[i][0] * scale + offsetX, ring[i][1] * scale + offsetY);
      }
      ctx.closePath();
    }
  }
}

function traceLines(
  ctx: CanvasRenderingContext2D,
  lines: number[][][],
  vt: ViewportTransform,
): void {
  const { scale, offsetX, offsetY } = vt;
  for (let l = 0; l < lines.length; l++) {
    const line = lines[l];
    if (line.length < 2) continue;
    ctx.moveTo(line[0][0] * scale + offsetX, line[0][1] * scale + offsetY);
    for (let i = 1; i < line.length; i++) {
      ctx.lineTo(line[i][0] * scale + offsetX, line[i][1] * scale + offsetY);
    }
  }
}

function createDiagonalHatchPattern(
  ctx: CanvasRenderingContext2D,
  unitScale: number,
): CanvasPattern | null {
  const tileSize = Math.max(8, Math.round(12 * unitScale));
  const patCanvas = document.createElement('canvas');
  patCanvas.width = tileSize;
  patCanvas.height = tileSize;
  const pCtx = patCanvas.getContext('2d');
  if (!pCtx) return null;

  pCtx.strokeStyle = 'rgba(255, 69, 69, 0.86)';
  pCtx.lineWidth = Math.max(1.6, 2.2 * unitScale);
  pCtx.beginPath();
  pCtx.moveTo(-tileSize / 2, tileSize / 2);
  pCtx.lineTo(tileSize / 2, -tileSize / 2);
  pCtx.moveTo(0, tileSize);
  pCtx.lineTo(tileSize, 0);
  pCtx.moveTo(tileSize / 2, tileSize * 1.5);
  pCtx.lineTo(tileSize * 1.5, tileSize / 2);
  pCtx.stroke();

  return ctx.createPattern(patCanvas, 'repeat');
}

function getPrefectureFillColor(
  prefCode: string,
  doc: MapRenderDocument,
): string {
  if (doc.mode === 'eew') {
    if (!doc.eew.isCancelled && doc.eew.warningPrefCodes.includes(prefCode)) {
      return MAP_BASE_COLORS.eewWarningFill;
    }
    return MAP_BASE_COLORS.landUncolored;
  }

  // 'observed' or 'combined' base fill: observed max intensity per prefecture
  const scale = doc.observed.prefMaxScale[prefCode];
  if (scale !== undefined) {
    return getIntensityMapColor(scale) ?? MAP_BASE_COLORS.landUncolored;
  }
  return MAP_BASE_COLORS.landUncolored;
}

function shouldDrawEewOverlay(prefCode: string, doc: MapRenderDocument): boolean {
  return (
    doc.mode === 'combined' &&
    !doc.eew.isCancelled &&
    doc.eew.warningPrefCodes.includes(prefCode)
  );
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (full.length !== 6) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62;
}

function drawEpicenterMarker(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  unit: number,
): void {
  const arm = Math.max(7, 10.5 * unit);
  const ringR = Math.max(12, 18 * unit);

  ctx.save();
  // Outer translucent shock ring
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, 2.1 * unit);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, ringR * 0.62, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(1.2, 1.6 * unit);
  ctx.strokeStyle = '#FF3B30';
  ctx.stroke();

  // White halo behind X crosshair
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - arm, cy - arm);
  ctx.lineTo(cx + arm, cy + arm);
  ctx.moveTo(cx + arm, cy - arm);
  ctx.lineTo(cx - arm, cy + arm);
  ctx.lineWidth = Math.max(4.5, 6.2 * unit);
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();

  // Crisp crimson X core
  ctx.beginPath();
  ctx.moveTo(cx - arm, cy - arm);
  ctx.lineTo(cx + arm, cy + arm);
  ctx.moveTo(cx + arm, cy - arm);
  ctx.lineTo(cx - arm, cy + arm);
  ctx.lineWidth = Math.max(2.4, 3.4 * unit);
  ctx.strokeStyle = '#DC2626';
  ctx.stroke();
  ctx.restore();
}

function pointInBounds(pt: [number, number], b: BoundsBox): boolean {
  return pt[0] >= b.minX && pt[0] <= b.maxX && pt[1] >= b.minY && pt[1] <= b.maxY;
}

function renderMapViewport(
  ctx: CanvasRenderingContext2D,
  geom: ParsedJapanMapGeometry,
  vt: ViewportTransform,
  doc: MapRenderDocument,
  settings: MapGeneratorSettings,
  effLang: AppLanguage,
  unit: number,
  hatchPattern: CanvasPattern | null,
  isInset: boolean,
  isZoomed: boolean = false,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(vt.clipX, vt.clipY, vt.clipW, vt.clipH);
  ctx.clip();

  // 1. Fill all 47 prefectures cleanly by real polygon geometry
  for (const pref of geom.prefectures) {
    const fill = getPrefectureFillColor(pref.id, doc);
    ctx.beginPath();
    tracePolygons(ctx, pref.polygons, vt);
    ctx.fillStyle = fill;
    ctx.fill();

    // 2. Combined mode: red diagonal hatch + bold red outline for official EEW warning regions
    if (shouldDrawEewOverlay(pref.id, doc)) {
      if (hatchPattern) {
        ctx.save();
        ctx.beginPath();
        tracePolygons(ctx, pref.polygons, vt);
        ctx.clip();
        ctx.fillStyle = hatchPattern;
        ctx.fillRect(vt.clipX, vt.clipY, vt.clipW, vt.clipH);
        ctx.restore();
      }
      ctx.beginPath();
      tracePolygons(ctx, pref.polygons, vt);
      ctx.strokeStyle = MAP_BASE_COLORS.eewWarningFill;
      ctx.lineWidth = Math.max(1.5, (isInset ? 1.8 : 2.3) * unit);
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }

  // 3. Always stroke coastlines and prefecture borders ON TOP so borders never vanish!
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  ctx.beginPath();
  traceLines(ctx, geom.outerCoastLines, vt);
  ctx.strokeStyle = MAP_BASE_COLORS.coastlineStroke;
  ctx.lineWidth = Math.max(0.85, (isInset ? 0.95 : 1.15) * unit);
  ctx.stroke();

  ctx.beginPath();
  traceLines(ctx, geom.internalBorderLines, vt);
  ctx.strokeStyle = MAP_BASE_COLORS.prefectureBorder;
  ctx.lineWidth = Math.max(0.95, (isInset ? 1.0 : 1.3) * unit);
  ctx.stroke();

  // 4. Optional Prefecture Name Labels
  if (settings.showPrefectureNames) {
    const fontSize = Math.max(8, Math.round((isInset ? 9.5 : 9.2) * unit));
    ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const meta of PREFECTURE_META) {
      const projected = projectLonLatToJpnAtlas(meta.labelLon, meta.labelLat);
      if (!projected || !pointInBounds(projected, vt.sourceBounds)) continue;
      const sx = projected[0] * vt.scale + vt.offsetX;
      const sy = projected[1] * vt.scale + vt.offsetY;
      if (
        sx < vt.clipX + 12 ||
        sx > vt.clipX + vt.clipW - 12 ||
        sy < vt.clipY + 10 ||
        sy > vt.clipY + vt.clipH - 10
      ) {
        continue;
      }
      const label = getPrefectureLabel(meta.code, effLang);
      ctx.lineWidth = Math.max(2.6, 3.1 * unit);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeText(label, sx, sy);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(label, sx, sy);
    }
  }

  // 4.5. High-Density Detailed Seismic Intensity Distribution Overlay (市区町村・観測点プロット)
  if (
    settings.showDetailedIntensity &&
    (doc.mode === 'observed' || doc.mode === 'combined') &&
    doc.detailedPoints.length > 0
  ) {
    drawDetailedIntensityMarkers(ctx, vt, doc, settings, unit, isInset, isZoomed);
  }

  // 5. Official Epicenter Marker (ONLY if valid lat/lon exists & enabled — always drawn on top)
  if (settings.showEpicenterMarker && doc.epicenter) {
    const projected = projectLonLatToJpnAtlas(
      doc.epicenter.longitude,
      doc.epicenter.latitude,
    );
    if (projected && pointInBounds(projected, vt.sourceBounds)) {
      const ex = projected[0] * vt.scale + vt.offsetX;
      const ey = projected[1] * vt.scale + vt.offsetY;
      drawEpicenterMarker(ctx, ex, ey, unit);
    }
  }

  ctx.restore();
}

function getCompactBadgeDigit(scale: number): string {
  switch (scale) {
    case 10:
      return '1';
    case 20:
      return '2';
    case 30:
      return '3';
    case 40:
      return '4';
    case 45:
      return '5-';
    case 50:
      return '5+';
    case 55:
      return '6-';
    case 60:
      return '6+';
    case 70:
      return '7';
    default:
      return '';
  }
}

function drawDetailedIntensityMarkers(
  ctx: CanvasRenderingContext2D,
  vt: ViewportTransform,
  doc: MapRenderDocument,
  settings: MapGeneratorSettings,
  unit: number,
  isInset: boolean,
  isZoomed: boolean,
): void {
  const inBoundsPoints = doc.detailedPoints.filter((pt) =>
    pointInBounds([pt.x, pt.y], vt.sourceBounds),
  );
  if (inBoundsPoints.length === 0) return;

  const { dots, badges } = planIntensityMarkerLayout({
    points: inBoundsPoints,
    toScreen: (x, y) => [x * vt.scale + vt.offsetX, y * vt.scale + vt.offsetY],
    clipRect: { x: vt.clipX, y: vt.clipY, w: vt.clipW, h: vt.clipH },
    unit,
    density: settings.intensityDensity,
    isZoomed,
    isInset,
  });

  // Tier 2: Dense color-coded micro-dots underneath numbered badges
  const dotStrokeW = Math.max(1.0, 1.25 * unit);
  for (const m of dots) {
    const fill = INTENSITY_COLOR_MAP[m.point.scale];
    if (!fill) continue;
    ctx.beginPath();
    ctx.arc(m.screenX, m.screenY, m.size, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = dotStrokeW;
    ctx.strokeStyle = 'rgba(9, 13, 24, 0.92)';
    ctx.stroke();
  }

  // Tier 1: Crisp broadcast-style numbered intensity badges on top (never overlapping)
  const borderW = Math.max(1.4, 1.8 * unit);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const m of badges) {
    const fill = INTENSITY_COLOR_MAP[m.point.scale];
    if (!fill) continue;
    const s = m.size;
    const half = s / 2;
    const bx = m.screenX - half;
    const by = m.screenY - half;
    const r = Math.max(2.2, s * 0.24);

    // Subtle crisp dark outline so badge pops clearly even over matching prefecture fill
    drawRoundedRect(ctx, bx, by, s, s, r);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = borderW;
    ctx.strokeStyle = 'rgba(9, 13, 24, 0.94)';
    ctx.stroke();

    const text = getCompactBadgeDigit(m.point.scale);
    const darkInk =
      m.point.scale === 10 ||
      m.point.scale === 30 ||
      m.point.scale === 40 ||
      m.point.scale === 45;
    const isTwoChar = text.length > 1;
    const fontPx = Math.max(8, Math.round(s * (isTwoChar ? 0.54 : 0.68)));
    ctx.font = `900 ${fontPx}px "JetBrains Mono", "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = darkInk ? '#0B1220' : '#FFFFFF';
    ctx.fillText(text, m.screenX, m.screenY + 0.5);
  }
}

function drawInsetFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  oceanColor: string,
  unit: number,
): void {
  const lightBg = isLightHex(oceanColor);
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, Math.max(6, 8 * unit));
  ctx.fillStyle = lightBg ? 'rgba(15, 23, 42, 0.08)' : 'rgba(18, 22, 48, 0.42)';
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, 1.5 * unit);
  ctx.strokeStyle = lightBg ? 'rgba(15, 23, 42, 0.35)' : MAP_BASE_COLORS.insetFrameBorder;
  ctx.stroke();

  const fontSize = Math.max(9.5, Math.round(11 * unit));
  ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
  ctx.fillStyle = lightBg ? '#1E293B' : 'rgba(241, 245, 249, 0.92)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(label, x + 8 * unit, y + 6 * unit);
  ctx.restore();
}

function drawMapStageWithInsets(
  ctx: CanvasRenderingContext2D,
  geom: ParsedJapanMapGeometry,
  stageX: number,
  stageY: number,
  stageW: number,
  stageH: number,
  doc: MapRenderDocument,
  settings: MapGeneratorSettings,
  effLang: AppLanguage,
  unit: number,
): void {
  const copy = getMapImageCopy(effLang);
  const hatchPattern = doc.mode === 'combined' ? createDiagonalHatchPattern(ctx, unit) : null;

  const useAutoZoom =
    settings.mapFraming === 'auto_zoom' &&
    (doc.detailedPoints.length > 0 || Boolean(doc.epicenter));

  if (useAutoZoom) {
    const zoomBounds = computeAutoZoomBounds(doc.detailedPoints, doc.epicenter, MAIN_MAP_BOUNDS);
    const zoomVt = createFitTransform(stageX, stageY, stageW, stageH, zoomBounds, 0.03);
    renderMapViewport(ctx, geom, zoomVt, doc, settings, effLang, unit, hatchPattern, false, true);

    // Overview Mini-Map in top-left corner showing zoomed region box across Japan
    const ovW = Math.max(110, Math.min(stageW * 0.24, stageH * 0.27));
    const ovH = ovW * 1.02;
    const ovX = stageX + 12 * unit;
    const ovY = stageY + 12 * unit;
    const ovLabel =
      effLang === 'en'
        ? 'Japan Overview'
        : effLang === 'zh'
        ? '日本全域位置'
        : effLang === 'ko'
        ? '일본 전역 위치'
        : '全国位置図';
    drawInsetFrame(ctx, ovX, ovY, ovW, ovH, ovLabel, settings.backgroundColor, unit);

    const ovVt = createFitTransform(
      ovX + 4 * unit,
      ovY + 20 * unit,
      ovW - 8 * unit,
      ovH - 24 * unit,
      MAIN_MAP_BOUNDS,
      0.04,
    );
    // Draw overview polygons cleanly without cluttering with duplicate detailed markers
    renderMapViewport(
      ctx,
      geom,
      ovVt,
      doc,
      { ...settings, showDetailedIntensity: false, showPrefectureNames: false },
      effLang,
      unit * 0.65,
      hatchPattern,
      true,
      false,
    );

    // Highlight zoomed bounding box on overview inset
    ctx.save();
    ctx.beginPath();
    ctx.rect(ovVt.clipX, ovVt.clipY, ovVt.clipW, ovVt.clipH);
    ctx.clip();
    const rx = zoomBounds.minX * ovVt.scale + ovVt.offsetX;
    const ry = zoomBounds.minY * ovVt.scale + ovVt.offsetY;
    const rw = (zoomBounds.maxX - zoomBounds.minX) * ovVt.scale;
    const rh = (zoomBounds.maxY - zoomBounds.minY) * ovVt.scale;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = Math.max(1.5, 2 * unit);
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.restore();
    return;
  }

  // Standard Nationwide Map (1:1 aspect ratio strictly preserved)
  const mainVt = createFitTransform(stageX, stageY, stageW, stageH, MAIN_MAP_BOUNDS, 0.03);
  renderMapViewport(ctx, geom, mainVt, doc, settings, effLang, unit, hatchPattern, false, false);

  // Auxiliary Inset 1: Okinawa & Nansei Islands (top-left ocean space)
  const okiW = Math.max(115, Math.min(stageW * 0.31, stageH * 0.36));
  const okiH = okiW * 0.64;
  const okiX = stageX + 12 * unit;
  const okiY = stageY + 12 * unit;
  drawInsetFrame(ctx, okiX, okiY, okiW, okiH, copy.insetOkinawa, settings.backgroundColor, unit);
  const okiVt = createFitTransform(
    okiX + 4 * unit,
    okiY + 20 * unit,
    okiW - 8 * unit,
    okiH - 24 * unit,
    OKINAWA_INSET_BOUNDS,
    0.05,
  );
  renderMapViewport(ctx, geom, okiVt, doc, settings, effLang, unit * 0.9, hatchPattern, true, false);

  // Auxiliary Inset 2: Ogasawara Islands (bottom-right ocean space)
  const ogaW = Math.max(76, Math.min(stageW * 0.16, stageH * 0.2));
  const ogaH = ogaW * 1.18;
  const ogaX = stageX + stageW - ogaW - 12 * unit;
  const ogaY = stageY + stageH - ogaH - 12 * unit;
  drawInsetFrame(ctx, ogaX, ogaY, ogaW, ogaH, copy.insetOgasawara, settings.backgroundColor, unit);
  const ogaVt = createFitTransform(
    ogaX + 4 * unit,
    ogaY + 20 * unit,
    ogaW - 8 * unit,
    ogaH - 24 * unit,
    OGASAWARA_INSET_BOUNDS,
    0.06,
  );
  renderMapViewport(ctx, geom, ogaVt, doc, settings, effLang, unit * 0.85, hatchPattern, true, false);
}

function getHeroScaleColor(scale: number | null, isEew: boolean): { bg: string; fg: string } {
  if (scale !== null) {
    const bg = getIntensityMapColor(scale) ?? '#64748B';
    const fg = scale === 30 || scale === 40 || scale === 45 || scale === 10 ? '#0F172A' : '#FFFFFF';
    return { bg, fg };
  }
  return isEew ? { bg: MAP_BASE_COLORS.eewWarningFill, fg: '#FFFFFF' } : { bg: '#475569', fg: '#F8FAFC' };
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

/**
 * Draws centered text inside a badge, dynamically stepping down font size so
 * labels like "Intensity 5+", "震度5強", "진도 5강", or "取消・警報解除" never clip or ellipsize.
 */
function drawFittedCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  centerY: number,
  maxWidth: number,
  baseFontPx: number,
  minFontPx: number,
  fontWeight: number,
  fontFamily: string,
): void {
  let size = Math.max(minFontPx, Math.round(baseFontPx));
  ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
  while (size > minFontPx && ctx.measureText(text).width > maxWidth) {
    size -= 1;
    ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(truncateText(ctx, text, maxWidth), centerX, centerY);
}

function drawLegendStrip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  doc: MapRenderDocument,
  effLang: AppLanguage,
  unit: number,
  compact: boolean,
): number {
  const copy = getMapImageCopy(effLang);
  let curY = y;

  const titleSize = Math.max(10, Math.round((compact ? 11 : 12) * unit));
  ctx.font = `700 ${titleSize}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
  ctx.fillStyle = '#CBD5E1';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  const showIntensitySwatches = doc.mode === 'observed' || doc.mode === 'combined';
  if (showIntensitySwatches) {
    ctx.fillText(copy.legendObservedTitle, x, curY);
    curY += titleSize + 6 * unit;

    const gap = Math.max(3, 4 * unit);
    const cols = 9;
    const itemW = (w - gap * (cols - 1)) / cols;
    const itemH = Math.max(20, Math.round((compact ? 22 : 26) * unit));

    for (let i = 0; i < VALID_INTENSITY_SCALES.length; i++) {
      const sc = VALID_INTENSITY_SCALES[i];
      const bx = x + i * (itemW + gap);
      const color = INTENSITY_COLOR_MAP[sc];
      drawRoundedRect(ctx, bx, curY, itemW, itemH, Math.max(3, 4 * unit));
      ctx.fillStyle = color;
      ctx.fill();

      const darkText = sc === 10 || sc === 30 || sc === 40 || sc === 45;
      ctx.fillStyle = darkText ? '#0F172A' : '#FFFFFF';
      ctx.font = `800 ${Math.max(9.5, Math.round((compact ? 10.5 : 12) * unit))}px "JetBrains Mono", "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(copy.scaleShort(sc), bx + itemW / 2, curY + itemH / 2 + 0.5);
    }
    curY += itemH + 8 * unit;
  }

  // Secondary legend items: EEW warning swatch + Epicenter icon
  const rowFont = Math.max(10, Math.round((compact ? 10.5 : 11.5) * unit));
  ctx.font = `600 ${rowFont}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  let cursorX = x;
  const rowCenterY = curY + rowFont * 0.65;

  if (doc.mode === 'eew' || doc.mode === 'combined') {
    const sw = Math.max(16, 20 * unit);
    const sh = Math.max(12, 14 * unit);
    drawRoundedRect(ctx, cursorX, rowCenterY - sh / 2, sw, sh, 3 * unit);
    if (doc.mode === 'eew') {
      ctx.fillStyle = MAP_BASE_COLORS.eewWarningFill;
      ctx.fill();
    } else {
      ctx.fillStyle = '#334155';
      ctx.fill();
      ctx.strokeStyle = MAP_BASE_COLORS.eewWarningFill;
      ctx.lineWidth = Math.max(1.5, 2 * unit);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cursorX + 2, rowCenterY + sh / 2 - 2);
      ctx.lineTo(cursorX + sw - 2, rowCenterY - sh / 2 + 2);
      ctx.stroke();
    }
    cursorX += sw + 6 * unit;
    ctx.fillStyle = '#FCA5A5';
    const eewLbl = doc.mode === 'combined' ? copy.legendCombinedHatchLabel : copy.legendEewLabel;
    ctx.fillText(eewLbl, cursorX, rowCenterY);
    cursorX += ctx.measureText(eewLbl).width + 16 * unit;
  }

  // Epicenter legend symbol
  const crossR = Math.max(4.5, 5.5 * unit);
  ctx.save();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(3, 3.6 * unit);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cursorX + 2, rowCenterY - crossR);
  ctx.lineTo(cursorX + 2 + crossR * 2, rowCenterY + crossR);
  ctx.moveTo(cursorX + 2 + crossR * 2, rowCenterY - crossR);
  ctx.lineTo(cursorX + 2, rowCenterY + crossR);
  ctx.stroke();
  ctx.strokeStyle = '#EF4444';
  ctx.lineWidth = Math.max(1.6, 2.2 * unit);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#E2E8F0';
  ctx.fillText(copy.legendEpicenterLabel, cursorX + crossR * 2 + 8 * unit, rowCenterY);

  return curY + rowFont * 1.5;
}

function formatGeneratedTimestamp(date: Date): string {
  const parts = new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const g = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? '00';
  return `${g('year')}/${g('month')}/${g('day')} ${g('hour')}:${g('minute')}:${g('second')} JST`;
}

function getModeTitle(doc: MapRenderDocument, effLang: AppLanguage): string {
  const copy = getMapImageCopy(effLang);
  if (doc.mode === 'eew') return copy.modeTitleEew;
  if (doc.mode === 'combined') return copy.modeTitleCombined;
  return copy.modeTitleObserved;
}

function getModeSubtitle(doc: MapRenderDocument, effLang: AppLanguage): string {
  const copy = getMapImageCopy(effLang);
  if (doc.mode === 'eew') {
    return doc.eew.hasSubRegionTargets ? copy.eewPartialNote : copy.eewSubtitle;
  }
  if (doc.mode === 'combined') {
    return doc.eew.hasSubRegionTargets
      ? `${copy.combinedSubtitle} / ${copy.eewPartialNote}`
      : copy.combinedSubtitle;
  }
  return copy.observedSubtitle;
}

function drawStatusPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  bg: string,
  fg: string,
  unit: number,
): number {
  const fontSize = Math.max(10, Math.round(11 * unit));
  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
  const tw = ctx.measureText(text).width;
  const padX = Math.max(7, 9 * unit);
  const h = Math.max(20, 22 * unit);
  drawRoundedRect(ctx, x, y, tw + padX * 2, h, Math.max(4, 5 * unit));
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padX, y + h / 2 + 0.5);
  return tw + padX * 2;
}

export interface RenderMapOptions {
  canvas: HTMLCanvasElement;
  doc: MapRenderDocument;
  settings: MapGeneratorSettings;
  appLang: AppLanguage;
  generatedAt?: Date;
}

/**
 * Synchronous vector-to-Canvas renderer supporting 720x720 up to 3840x2160 (4K)
 * with zero external image fetches (100% CORS-safe).
 */
export function renderQuakeMapToCanvas(options: RenderMapOptions): void {
  const { canvas, doc, settings, appLang } = options;
  const generatedAt = options.generatedAt ?? new Date();
  const effLang = resolveEffectiveImageLanguage(settings, appLang);
  const copy = getMapImageCopy(effLang);
  const { width, height } = resolveOutputDimensions(settings);

  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const geom = loadJapanGeometry();
  const minDim = Math.min(width, height);
  const unit = minDim / 1080; // baseline typography & stroke scale anchored to 1080px
  const pad = Math.round(settings.paddingPx * unit);

  // Fill background ocean / canvas color
  ctx.fillStyle = settings.backgroundColor || MAP_BASE_COLORS.ocean;
  ctx.fillRect(0, 0, width, height);

  const isLandscape = width / height >= 1.25;
  const generatedTimeStr = formatGeneratedTimestamp(generatedAt);

  const activeScaleVal =
    doc.mode === 'eew'
      ? doc.eew.predictedMaxScale
      : doc.observed.overallMaxScale ?? doc.eew.predictedMaxScale;
  const activeScaleText =
    doc.isCancelled
      ? copy.statusCancelled
      : activeScaleVal !== null
      ? getScalePresentation(activeScaleVal, effLang).label
      : copy.noIntensityData;
  const activeScaleLabel =
    doc.mode === 'eew' ? copy.fieldPredictedMax : copy.fieldMaxObserved;
  const heroColor = getHeroScaleColor(doc.isCancelled ? null : activeScaleVal, doc.mode === 'eew');

  // --- MODE A: MAP ONLY OUTPUT ---
  if (settings.layoutMode === 'map_only') {
    const topBarH = doc.isTraining ? Math.round(44 * unit) : 0;
    const footerH = Math.round((settings.showLegend ? 112 : 52) * unit);

    if (doc.isTraining) {
      ctx.fillStyle = '#B45309';
      ctx.fillRect(0, 0, width, topBarH);
      ctx.fillStyle = '#FEF3C7';
      ctx.font = `800 ${Math.max(13, Math.round(16 * unit))}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(copy.trainingBanner, width / 2, topBarH / 2);
    }

    drawMapStageWithInsets(
      ctx,
      geom,
      pad,
      pad + topBarH,
      width - pad * 2,
      height - pad * 2 - topBarH - footerH,
      doc,
      settings,
      effLang,
      unit,
    );

    // Compact reliability footer bar (keeps info type, source, issued time & non-official note per Section 09 & 14)
    const fY = height - footerH;
    ctx.fillStyle = 'rgba(9, 13, 24, 0.88)';
    ctx.fillRect(0, fY, width, footerH);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.fillRect(0, fY, width, Math.max(1, unit));

    let curY = fY + 10 * unit;
    if (settings.showLegend) {
      curY = drawLegendStrip(ctx, Math.max(16 * unit, pad), curY, width - Math.max(32 * unit, pad * 2), doc, effLang, unit * 0.9, true);
      curY += 4 * unit;
    }

    const metaFont = Math.max(10, Math.round(11 * unit));
    ctx.font = `600 ${metaFont}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
    ctx.fillStyle = '#E2E8F0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const metaParts = [
      settings.showLogo ? 'NEiN' : null,
      getModeTitle(doc, effLang),
      doc.issuedTimeText ? `${copy.fieldIssuedTime}: ${doc.issuedTimeText}` : null,
      `${copy.sourcePrefix}: ${doc.sourceText}`,
    ].filter(Boolean);
    ctx.fillText(
      truncateText(ctx, metaParts.join(' · '), width - Math.max(32 * unit, pad * 2)),
      Math.max(16 * unit, pad),
      curY,
    );

    ctx.font = `500 ${Math.max(9.5, Math.round(10 * unit))}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
    ctx.fillStyle = '#94A3B8';
    const bottomRight = [
      settings.showOfficialUrl ? NEIN_OFFICIAL_URL : null,
      settings.showWatermark ? copy.watermarkText : null,
    ]
      .filter(Boolean)
      .join(' · ');
    ctx.fillText(
      truncateText(ctx, `${copy.disclaimerLine}  ${copy.mapDataAttribution}`, width * 0.68),
      Math.max(16 * unit, pad),
      curY + metaFont + 5 * unit,
    );
    if (bottomRight) {
      ctx.textAlign = 'right';
      ctx.fillText(bottomRight, width - Math.max(16 * unit, pad), curY + metaFont + 5 * unit);
    }
    return;
  }

  // --- MODE B: LANDSCAPE WITH SIDE TELEMETRY PANEL (16:9 / 1920x1080 / 3840x2160 / 4:3) ---
  if (isLandscape) {
    const panelW = Math.round(width * 0.37);
    const panelX = width - panelW;
    const trainingH = doc.isTraining ? Math.round(44 * unit) : 0;

    if (doc.isTraining) {
      ctx.fillStyle = '#B45309';
      ctx.fillRect(0, 0, width, trainingH);
      ctx.fillStyle = '#FEF3C7';
      ctx.font = `800 ${Math.max(13, Math.round(17 * unit))}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(copy.trainingBanner, width / 2, trainingH / 2);
    }

    // Left: Full-height undistorted Japan map stage
    drawMapStageWithInsets(
      ctx,
      geom,
      pad,
      pad + trainingH,
      panelX - pad * 2,
      height - pad * 2 - trainingH,
      doc,
      settings,
      effLang,
      unit,
    );

    // Right: Broadcast Info Panel
    ctx.fillStyle = 'rgba(10, 15, 29, 0.92)';
    ctx.fillRect(panelX, trainingH, panelW, height - trainingH);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.fillRect(panelX, trainingH, Math.max(1.5, 2 * unit), height - trainingH);

    const pPad = Math.round(28 * unit);
    const pX = panelX + pPad;
    const pW = panelW - pPad * 2;
    let y = trainingH + pPad;

    // Header: NEiN Logo + Status Badge
    let badgeX = pX;
    if (settings.showLogo) {
      ctx.font = `900 ${Math.round(30 * unit)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('NEiN', pX, y);
      badgeX += ctx.measureText('NEiN').width + 14 * unit;
    }

    if (doc.isCancelled) {
      drawStatusPill(ctx, badgeX, y + 5 * unit, copy.statusCancelled, '#475569', '#F8FAFC', unit);
    } else if (doc.isCorrected) {
      drawStatusPill(ctx, badgeX, y + 5 * unit, copy.statusCorrected, '#D97706', '#0F172A', unit);
    } else if (doc.mode === 'eew' || doc.mode === 'combined') {
      drawStatusPill(
        ctx,
        badgeX,
        y + 5 * unit,
        copy.statusActiveWarning,
        MAP_BASE_COLORS.eewWarningFill,
        '#FFFFFF',
        unit,
      );
    }
    y += Math.round((settings.showLogo ? 40 : 28) * unit);

    // Mode Title + Reliability Subtitle
    ctx.font = `800 ${Math.round(21 * unit)}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
    ctx.fillStyle = '#38BDF8';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(truncateText(ctx, getModeTitle(doc, effLang), pW), pX, y);
    y += Math.round(29 * unit);

    ctx.font = `500 ${Math.round(14 * unit)}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(truncateText(ctx, getModeSubtitle(doc, effLang), pW), pX, y);
    y += Math.round(28 * unit);

    // Hero Metric Box (Intensity + Hypocenter)
    const heroH = Math.round(126 * unit);
    drawRoundedRect(ctx, pX, y, pW, heroH, 12 * unit);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = Math.max(1, unit);
    ctx.stroke();

    // Intensity color badge inside hero (auto-fitted typography so English/Korean/Japanese never ellipsize)
    const badgeW = Math.round(176 * unit);
    drawRoundedRect(ctx, pX + 12 * unit, y + 12 * unit, badgeW, heroH - 24 * unit, 9 * unit);
    ctx.fillStyle = heroColor.bg;
    ctx.fill();

    ctx.fillStyle = heroColor.fg;
    drawFittedCenteredText(
      ctx,
      activeScaleLabel,
      pX + 12 * unit + badgeW / 2,
      y + 30 * unit,
      badgeW - 14 * unit,
      12.5 * unit,
      9 * unit,
      700,
      '"Plus Jakarta Sans", "Noto Sans JP", sans-serif',
    );

    drawFittedCenteredText(
      ctx,
      activeScaleText,
      pX + 12 * unit + badgeW / 2,
      y + heroH * 0.64,
      badgeW - 14 * unit,
      27 * unit,
      13 * unit,
      900,
      '"Plus Jakarta Sans", "Noto Sans JP", sans-serif',
    );

    // Hypocenter right of badge
    const hypoX = pX + badgeW + 26 * unit;
    const hypoMaxW = pW - badgeW - 38 * unit;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `600 ${Math.round(13.5 * unit)}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(copy.fieldHypocenter, hypoX, y + 18 * unit);

    ctx.font = `800 ${Math.round(28 * unit)}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(truncateText(ctx, doc.hypocenterName, hypoMaxW), hypoX, y + 42 * unit);

    if (doc.eewSerialText) {
      ctx.font = `700 ${Math.round(14 * unit)}px "JetBrains Mono", "Noto Sans JP", sans-serif`;
      ctx.fillStyle = '#FCA5A5';
      ctx.fillText(truncateText(ctx, doc.eewSerialText, hypoMaxW), hypoX, y + 84 * unit);
    }
    y += heroH + Math.round(20 * unit);

    // Key Telemetry Grid (only verified non-null items)
    const rows: Array<{ label: string; value: string }> = [];
    if (doc.originTimeText) rows.push({ label: copy.fieldOriginTime, value: doc.originTimeText });
    if (settings.showIssuedTime && doc.issuedTimeText) {
      rows.push({ label: copy.fieldIssuedTime, value: doc.issuedTimeText });
    }
    if (doc.magnitudeText) rows.push({ label: copy.fieldMagnitude, value: doc.magnitudeText });
    if (doc.depthText) rows.push({ label: copy.fieldDepth, value: doc.depthText });
    if (doc.tsunamiText) rows.push({ label: copy.fieldTsunami, value: doc.tsunamiText });

    const colW = (pW - 14 * unit) / 2;
    const cellH = Math.round(70 * unit);
    for (let i = 0; i < rows.length; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const isLastOdd = i === rows.length - 1 && col === 0;
      const cx = pX + col * (colW + 14 * unit);
      const cy = y + row * (cellH + 12 * unit);
      const cw = isLastOdd ? pW : colW;

      drawRoundedRect(ctx, cx, cy, cw, cellH, 9 * unit);
      ctx.fillStyle = 'rgba(30, 41, 59, 0.58)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = Math.max(1, unit * 0.9);
      ctx.stroke();

      ctx.fillStyle = '#94A3B8';
      ctx.font = `600 ${Math.round(12.5 * unit)}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(rows[i].label, cx + 14 * unit, cy + 11 * unit);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = `700 ${Math.round(18 * unit)}px "JetBrains Mono", "Noto Sans JP", sans-serif`;
      ctx.fillText(truncateText(ctx, rows[i].value, cw - 28 * unit), cx + 14 * unit, cy + 33 * unit);
    }
    const gridRows = Math.ceil(rows.length / 2);
    y += gridRows * (cellH + 12 * unit) + Math.round(14 * unit);

    // EEW Official Warning Regions List (if EEW or Combined)
    if ((doc.mode === 'eew' || doc.mode === 'combined') && (doc.eew.officialAreaNames.length > 0 || doc.eew.isCancelled)) {
      ctx.font = `700 ${Math.round(13.5 * unit)}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
      ctx.fillStyle = '#FCA5A5';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(copy.fieldWarningAreas, pX, y);
      y += Math.round(21 * unit);

      const areaText = doc.eew.isCancelled
        ? copy.eewCancelledNotice
        : doc.eew.officialAreaNames.join(' / ');
      ctx.font = `600 ${Math.round(14 * unit)}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
      ctx.fillStyle = '#E2E8F0';
      ctx.fillText(truncateText(ctx, areaText, pW), pX, y);
      y += Math.round(28 * unit);
    }

    // Legend
    if (settings.showLegend) {
      y += Math.round(8 * unit);
      drawLegendStrip(ctx, pX, y, pW, doc, effLang, unit * 1.12, false);
    }

    // Bottom Reliability & Attribution Block anchored to bottom of panel
    const footerFont = Math.max(11, Math.round(13 * unit));
    let fy = height - pPad - footerFont;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    if (settings.showWatermark || settings.showOfficialUrl) {
      ctx.font = `700 ${footerFont}px "JetBrains Mono", "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = '#94A3B8';
      const line = [
        settings.showOfficialUrl ? NEIN_OFFICIAL_URL : null,
        settings.showWatermark ? copy.watermarkText : null,
      ]
        .filter(Boolean)
        .join(' · ');
      ctx.fillText(truncateText(ctx, line, pW), pX, fy);
      fy -= Math.round(23 * unit);
    }

    ctx.font = `500 ${Math.round(12.5 * unit)}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText(truncateText(ctx, copy.disclaimerLine, pW), pX, fy);
    fy -= Math.round(22 * unit);

    ctx.fillStyle = '#94A3B8';
    ctx.fillText(
      truncateText(
        ctx,
        `${copy.sourcePrefix}: ${doc.sourceText} · ${copy.mapDataAttribution}`,
        pW,
      ),
      pX,
      fy,
    );
    fy -= Math.round(22 * unit);

    ctx.font = `500 ${Math.round(12.5 * unit)}px "JetBrains Mono", "Noto Sans JP", sans-serif`;
    ctx.fillText(
      truncateText(ctx, `${copy.generatedAtPrefix}: ${generatedTimeStr}`, pW),
      pX,
      fy,
    );
    return;
  }

  // --- MODE C: SQUARE / PORTRAIT WITH TOP HEADER & BOTTOM LEGEND FOOTER (1:1 / 3:4) ---
  const trainingH = doc.isTraining ? Math.round(38 * unit) : 0;
  const headerH = Math.round(176 * unit);
  const footerH = Math.round((settings.showLegend ? 158 : 84) * unit);

  if (doc.isTraining) {
    ctx.fillStyle = '#B45309';
    ctx.fillRect(0, 0, width, trainingH);
    ctx.fillStyle = '#FEF3C7';
    ctx.font = `800 ${Math.max(12, Math.round(15 * unit))}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(copy.trainingBanner, width / 2, trainingH / 2);
  }

  // Top Header Card
  ctx.fillStyle = 'rgba(10, 15, 29, 0.92)';
  ctx.fillRect(0, trainingH, width, headerH);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.fillRect(0, trainingH + headerH - Math.max(1, unit), width, Math.max(1, unit));

  const hPad = Math.max(Math.round(24 * unit), pad);
  const innerW = width - hPad * 2;
  let hy = trainingH + Math.round(16 * unit);

  // Row 1: Logo + Mode Title + Status badge
  let rowX = hPad;
  if (settings.showLogo) {
    ctx.font = `900 ${Math.round(26 * unit)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('NEiN', rowX, hy);
    rowX += ctx.measureText('NEiN').width + 14 * unit;
  }

  ctx.font = `800 ${Math.round(16.5 * unit)}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
  ctx.fillStyle = '#38BDF8';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const modeTitleText = getModeTitle(doc, effLang);
  ctx.fillText(truncateText(ctx, modeTitleText, innerW - (rowX - hPad) - 140 * unit), rowX, hy + 5 * unit);

  // Right-aligned status badge
  const statusLabel = doc.isCancelled
    ? copy.statusCancelled
    : doc.isCorrected
    ? copy.statusCorrected
    : doc.mode === 'eew' || doc.mode === 'combined'
    ? copy.statusActiveWarning
    : null;
  if (statusLabel) {
    const statusBg = doc.isCancelled
      ? '#475569'
      : doc.isCorrected
      ? '#D97706'
      : MAP_BASE_COLORS.eewWarningFill;
    const statusFg = doc.isCorrected ? '#0F172A' : '#FFFFFF';
    ctx.font = `800 ${Math.max(10, Math.round(11 * unit))}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
    const estW = ctx.measureText(statusLabel).width + 18 * unit;
    drawStatusPill(ctx, width - hPad - estW, hy + 4 * unit, statusLabel, statusBg, statusFg, unit);
  }
  hy += Math.round(36 * unit);

  // Row 2: Intensity Badge + Hypocenter + Key Telemetry
  const badgeW = Math.round(182 * unit);
  const badgeH = Math.round(80 * unit);
  drawRoundedRect(ctx, hPad, hy, badgeW, badgeH, 10 * unit);
  ctx.fillStyle = heroColor.bg;
  ctx.fill();

  ctx.fillStyle = heroColor.fg;
  drawFittedCenteredText(
    ctx,
    activeScaleLabel,
    hPad + badgeW / 2,
    hy + 18 * unit,
    badgeW - 14 * unit,
    11.5 * unit,
    8.5 * unit,
    700,
    '"Plus Jakarta Sans", "Noto Sans JP", sans-serif',
  );

  drawFittedCenteredText(
    ctx,
    activeScaleText,
    hPad + badgeW / 2,
    hy + badgeH * 0.65,
    badgeW - 14 * unit,
    25 * unit,
    12 * unit,
    900,
    '"Plus Jakarta Sans", "Noto Sans JP", sans-serif',
  );

  const infoX = hPad + badgeW + 18 * unit;
  const infoW = width - hPad - infoX;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  ctx.font = `800 ${Math.round(25 * unit)}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText(truncateText(ctx, doc.hypocenterName, infoW), infoX, hy + 2 * unit);

  const telemetryParts = [
    doc.magnitudeText ? `${copy.fieldMagnitude}: ${doc.magnitudeText}` : null,
    doc.depthText ? `${copy.fieldDepth}: ${doc.depthText}` : null,
    doc.tsunamiText ? `${copy.fieldTsunami}: ${doc.tsunamiText}` : null,
    doc.eewSerialText ? doc.eewSerialText : null,
  ].filter(Boolean);
  ctx.font = `700 ${Math.round(13.5 * unit)}px "JetBrains Mono", "Noto Sans JP", sans-serif`;
  ctx.fillStyle = '#E2E8F0';
  ctx.fillText(truncateText(ctx, telemetryParts.join('  ·  '), infoW), infoX, hy + 36 * unit);

  const timeParts = [
    doc.originTimeText ? `${copy.fieldOriginTime}: ${doc.originTimeText}` : null,
    settings.showIssuedTime && doc.issuedTimeText
      ? `${copy.fieldIssuedTime}: ${doc.issuedTimeText}`
      : null,
  ].filter(Boolean);
  ctx.font = `500 ${Math.round(12 * unit)}px "JetBrains Mono", "Noto Sans JP", sans-serif`;
  ctx.fillStyle = '#94A3B8';
  ctx.fillText(truncateText(ctx, timeParts.join('  ·  '), infoW), infoX, hy + 60 * unit);

  // Subtitle note right under row 2
  ctx.font = `500 ${Math.round(11.5 * unit)}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText(truncateText(ctx, getModeSubtitle(doc, effLang), innerW), hPad, hy + badgeH + 10 * unit);

  // Center: Undistorted Japan Map + Okinawa & Ogasawara Insets
  const mapTop = trainingH + headerH + pad * 0.5;
  const mapH = height - mapTop - footerH - pad * 0.5;
  drawMapStageWithInsets(
    ctx,
    geom,
    pad,
    mapTop,
    width - pad * 2,
    mapH,
    doc,
    settings,
    effLang,
    unit,
  );

  // Bottom Legend + Attribution Footer
  const fY = height - footerH;
  ctx.fillStyle = 'rgba(10, 15, 29, 0.92)';
  ctx.fillRect(0, fY, width, footerH);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.fillRect(0, fY, width, Math.max(1, unit));

  let fy = fY + Math.round(14 * unit);
  if (settings.showLegend) {
    fy = drawLegendStrip(ctx, hPad, fy, innerW, doc, effLang, unit, false);
    fy += Math.round(8 * unit);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `600 ${Math.round(11.5 * unit)}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText(
    truncateText(
      ctx,
      `${copy.sourcePrefix}: ${doc.sourceText}  ·  ${copy.mapDataAttribution}  ·  ${copy.generatedAtPrefix}: ${generatedTimeStr}`,
      innerW,
    ),
    hPad,
    fy,
  );
  fy += Math.round(19 * unit);

  ctx.font = `500 ${Math.round(11 * unit)}px "Plus Jakarta Sans", "Noto Sans JP", sans-serif`;
  ctx.fillStyle = '#94A3B8';
  const rightFooter = [
    settings.showOfficialUrl ? NEIN_OFFICIAL_URL : null,
    settings.showWatermark ? copy.watermarkText : null,
  ]
    .filter(Boolean)
    .join(' · ');
  ctx.fillText(
    truncateText(ctx, copy.disclaimerLine, rightFooter ? innerW * 0.62 : innerW),
    hPad,
    fy,
  );
  if (rightFooter) {
    ctx.textAlign = 'right';
    ctx.font = `700 ${Math.round(10.5 * unit)}px "JetBrains Mono", "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(rightFooter, width - hPad, fy);
  }
}

export interface GeneratedMapPng {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  generatedAt: Date;
}

/**
 * Renders the map asynchronously on an off-DOM canvas (yielding a macrotask so EEW alerts,
 * chimes, Web Speech API readout, and UI interactions are never blocked) and exports a PNG Blob.
 */
export function renderQuakeMapToPngAsync(params: {
  doc: MapRenderDocument;
  settings: MapGeneratorSettings;
  appLang: AppLanguage;
  lowPriority?: boolean;
}): Promise<GeneratedMapPng> {
  return new Promise((resolve, reject) => {
    const run = () => {
      try {
        const generatedAt = new Date();
        const canvas = document.createElement('canvas');
        renderQuakeMapToCanvas({
          canvas,
          doc: params.doc,
          settings: params.settings,
          appLang: params.appLang,
          generatedAt,
        });
        const { width, height } = canvas;
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Failed to encode PNG blob'));
              return;
            }
            const dataUrl = URL.createObjectURL(blob);
            resolve({ blob, dataUrl, width, height, generatedAt });
          },
          'image/png',
        );
      } catch (err) {
        reject(err);
      }
    };

    if (params.lowPriority && typeof window !== 'undefined') {
      const ric = (window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void;
      }).requestIdleCallback;
      if (typeof ric === 'function') {
        ric(run, { timeout: 1200 });
        return;
      }
      window.setTimeout(run, 320);
      return;
    }

    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => window.setTimeout(run, 0));
    } else {
      run();
    }
  });
}
