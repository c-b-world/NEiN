import japanMunicipalitiesRaw from '../data/japanMunicipalitiesIndex.json';
import type { JMAQuake551 } from '../types/quake';
import {
  isValidIntensityScale,
  projectLonLatToJpnAtlas,
  resolvePrefectureCode,
} from './quakeMapGenerator';

export type IntensityDensityMode = 'balanced' | 'dense' | 'ultra';
export type MapFramingMode = 'nationwide' | 'auto_zoom';

export interface DetailedObservationPoint {
  id: string;
  prefCode: string;
  prefName: string;
  addr: string;
  scale: number;
  /** Projected coordinates in jpn-atlas space */
  x: number;
  y: number;
  isArea: boolean;
}

export interface PlannedIntensityMarker {
  point: DetailedObservationPoint;
  screenX: number;
  screenY: number;
  kind: 'badge' | 'dot';
  size: number;
}

export interface SpatialBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

type MunicipalityIndex = Record<string, Record<string, [number, number]>>;

const MUNI_INDEX = japanMunicipalitiesRaw as unknown as MunicipalityIndex;

// Pre-sorted municipality keys per prefecture (longest first for exact prefix priority)
const SORTED_KEYS_BY_PREF = new Map<string, string[]>();
for (const [prefCode, table] of Object.entries(MUNI_INDEX)) {
  SORTED_KEYS_BY_PREF.set(
    prefCode,
    Object.keys(table).sort((a, b) => b.length - a.length),
  );
}

// Designated-city shorthands commonly used in JMA/P2PQuake station names (e.g. "仙台青葉区大倉" -> "仙台市")
const DESIGNATED_CITY_PREFIXES: Array<{ short: string; pref: string; canonical: string }> = [
  { short: '札幌', pref: '01', canonical: '札幌市' },
  { short: '仙台', pref: '04', canonical: '仙台市' },
  { short: 'さいたま', pref: '11', canonical: 'さいたま市' },
  { short: '千葉', pref: '12', canonical: '千葉市' },
  { short: '横浜', pref: '14', canonical: '横浜市' },
  { short: '川崎', pref: '14', canonical: '川崎市' },
  { short: '相模原', pref: '14', canonical: '相模原市' },
  { short: '新潟', pref: '15', canonical: '新潟市' },
  { short: '静岡', pref: '22', canonical: '静岡市' },
  { short: '浜松', pref: '22', canonical: '浜松市' },
  { short: '名古屋', pref: '23', canonical: '名古屋市' },
  { short: '京都', pref: '26', canonical: '京都市' },
  { short: '大阪', pref: '27', canonical: '大阪市' },
  { short: '堺', pref: '27', canonical: '堺市' },
  { short: '神戸', pref: '28', canonical: '神戸市' },
  { short: '岡山', pref: '33', canonical: '岡山市' },
  { short: '広島', pref: '34', canonical: '広島市' },
  { short: '北九州', pref: '40', canonical: '北九州市' },
  { short: '福岡', pref: '40', canonical: '福岡市' },
  { short: '熊本', pref: '43', canonical: '熊本市' },
];

const SPECIAL_FACILITY_ALIASES: Record<string, { pref: string; target: string }> = {
  新千歳空港: { pref: '01', target: '千歳市' },
  仙台空港: { pref: '04', target: '名取市' },
  成田国際空港: { pref: '12', target: '成田市' },
  羽田空港: { pref: '13', target: '大田区' },
  東京国際空港: { pref: '13', target: '大田区' },
  中部国際空港: { pref: '23', target: '常滑市' },
  関西国際空港: { pref: '27', target: '泉佐野市' },
  那覇空港: { pref: '47', target: '那覇市' },
};

function hashString32(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

/**
 * Resolves a real JMA 551 observation point (pref + addr) into exact jpn-atlas [x, y] coordinates
 * using the bundled 2,291-entry official JMA + GSI municipality index.
 * Never fabricates positions outside the verified municipality or prefecture.
 */
export function resolveObservationPointCoords(
  prefCode: string,
  addr: string,
): { coords: [number, number]; muniKey: string } | null {
  const cleanAddr = (addr || '').trim();
  if (!cleanAddr) return null;

  const table = MUNI_INDEX[prefCode];
  const keys = SORTED_KEYS_BY_PREF.get(prefCode);
  if (!table || !keys) return null;

  // 1. Special airport/facility aliases
  for (const [alias, info] of Object.entries(SPECIAL_FACILITY_ALIASES)) {
    if (info.pref === prefCode && cleanAddr.includes(alias) && table[info.target]) {
      return { coords: table[info.target], muniKey: `${prefCode}:${info.target}` };
    }
  }

  // 2. Longest exact prefix match (e.g. "浦河町潮見" -> "浦河町", "札幌北区太平" -> "札幌北区")
  for (const name of keys) {
    if (cleanAddr.startsWith(name)) {
      return { coords: table[name], muniKey: `${prefCode}:${name}` };
    }
  }

  // 3. Longest substring match within prefecture (handles disambiguating prefixes like "渡島森町", "胆振伊達市", "十勝池田町")
  for (const name of keys) {
    if (name.length >= 2 && cleanAddr.includes(name)) {
      return { coords: table[name], muniKey: `${prefCode}:${name}` };
    }
  }

  // 4. Designated-city ward shorthand (e.g. "仙台青葉区大倉" -> "仙台市", "横浜中区" -> "横浜市")
  for (const dc of DESIGNATED_CITY_PREFIXES) {
    if (dc.pref === prefCode && cleanAddr.startsWith(dc.short)) {
      if (table[dc.canonical]) {
        return { coords: table[dc.canonical], muniKey: `${prefCode}:${dc.canonical}` };
      }
      // Fallback to first matching sub-entry of that city (e.g. 横浜市北部)
      const subKey = keys.find((k) => k.startsWith(dc.canonical));
      if (subKey && table[subKey]) {
        return { coords: table[subKey], muniKey: `${prefCode}:${subKey}` };
      }
    }
  }

  return null;
}

/**
 * Extracts all valid observation points from a JMA 551 earthquake record with real municipality coordinates.
 * Multiple stations inside the same municipality receive a tight deterministic golden-angle micro-offset
 * so high-density station clusters spread organically instead of stacking on a single pixel.
 * Sorted by scale DESCENDING so strongest shaking always takes visual priority.
 */
export function extractDetailedObservationPoints(
  record: JMAQuake551 | null,
): DetailedObservationPoint[] {
  if (!record || !Array.isArray(record.points) || record.points.length === 0) {
    return [];
  }

  const seenAddr = new Set<string>();
  const muniClusterCounts = new Map<string, number>();
  const raw: DetailedObservationPoint[] = [];

  // Process highest scales first so the strongest station in a municipality anchors the exact centroid
  const sortedInputs = [...record.points]
    .filter((pt) => pt && isValidIntensityScale(pt.scale))
    .sort((a, b) => b.scale - a.scale || a.addr.localeCompare(b.addr));

  const GOLDEN_ANGLE = 2.399963229728653;

  for (const pt of sortedInputs) {
    const prefCode = resolvePrefectureCode(pt.pref) ?? resolvePrefectureCode(pt.addr);
    if (!prefCode) continue;

    const dedupeKey = `${prefCode}|${pt.addr}`;
    if (seenAddr.has(dedupeKey)) continue;
    seenAddr.add(dedupeKey);

    const resolved = resolveObservationPointCoords(prefCode, pt.addr);
    if (!resolved) continue;

    const clusterIdx = muniClusterCounts.get(resolved.muniKey) ?? 0;
    muniClusterCounts.set(resolved.muniKey, clusterIdx + 1);

    let x = resolved.coords[0];
    let y = resolved.coords[1];

    // Station #0 anchors exact municipality centroid; additional stations in the same city/town
    // fan out tightly (~1.5..4.2 jpn-atlas units) with deterministic golden-angle spacing.
    if (clusterIdx > 0) {
      const h = hashString32(dedupeKey);
      const angle = clusterIdx * GOLDEN_ANGLE + ((h % 360) * Math.PI) / 180 * 0.15;
      const radius = Math.min(4.6, 1.35 * Math.sqrt(clusterIdx));
      x += Math.cos(angle) * radius;
      y += Math.sin(angle) * radius;
    }

    raw.push({
      id: dedupeKey,
      prefCode,
      prefName: pt.pref,
      addr: pt.addr,
      scale: pt.scale,
      x: Math.round(x * 100) / 100,
      y: Math.round(y * 100) / 100,
      isArea: Boolean(pt.isArea),
    });
  }

  return raw;
}

export interface DensityProfile {
  badgeSize: number;
  badgeMinDist: number;
  dotRadius: number;
  dotMinDist: number;
}

export function getDensityProfile(
  density: IntensityDensityMode,
  unit: number,
  isZoomed: boolean,
  isInset: boolean,
): DensityProfile {
  const zoomBoost = isZoomed ? 1.12 : isInset ? 0.88 : 1.0;
  if (density === 'balanced') {
    return {
      badgeSize: Math.max(13, 17.5 * unit * zoomBoost),
      badgeMinDist: Math.max(16, 21.5 * unit * zoomBoost),
      dotRadius: Math.max(2.6, 3.6 * unit * zoomBoost),
      dotMinDist: Math.max(5.5, 7.5 * unit * zoomBoost),
    };
  }
  if (density === 'ultra') {
    return {
      badgeSize: Math.max(11, 13.5 * unit * zoomBoost),
      badgeMinDist: Math.max(10.5, 11.8 * unit * zoomBoost),
      dotRadius: Math.max(2.2, 3.0 * unit * zoomBoost),
      dotMinDist: Math.max(3.0, 3.6 * unit * zoomBoost),
    };
  }
  // Default: 'dense' ("見やすく、かつ過密で")
  return {
    badgeSize: Math.max(12, 15.2 * unit * zoomBoost),
    badgeMinDist: Math.max(13, 15.6 * unit * zoomBoost),
    dotRadius: Math.max(2.5, 3.4 * unit * zoomBoost),
    dotMinDist: Math.max(4.0, 5.0 * unit * zoomBoost),
  };
}

/**
 * Two-tier high-density spatial collision planner ("見やすく、かつ過密で"):
 * - Highest-intensity stations get Tier 1 numbered square badges with guaranteed non-overlapping spacing.
 * - Nearby stations tucked between badges render underneath as crisp color-coded observation dots.
 * Returns dots first, then badges (ascending scale inside each tier) so the strongest badges paint on top.
 */
export function planIntensityMarkerLayout(params: {
  points: DetailedObservationPoint[];
  toScreen: (x: number, y: number) => [number, number];
  clipRect: { x: number; y: number; w: number; h: number };
  unit: number;
  density: IntensityDensityMode;
  isZoomed?: boolean;
  isInset?: boolean;
}): { dots: PlannedIntensityMarker[]; badges: PlannedIntensityMarker[] } {
  const { points, toScreen, clipRect, unit, density } = params;
  const profile = getDensityProfile(
    density,
    unit,
    Boolean(params.isZoomed),
    Boolean(params.isInset),
  );

  const badgeMinSq = profile.badgeMinDist * profile.badgeMinDist;
  const dotMinSq = profile.dotMinDist * profile.dotMinDist;

  const placedBadges: PlannedIntensityMarker[] = [];
  const placedDots: PlannedIntensityMarker[] = [];

  const pad = profile.badgeSize * 0.45;
  const minX = clipRect.x + pad;
  const maxX = clipRect.x + clipRect.w - pad;
  const minY = clipRect.y + pad;
  const maxY = clipRect.y + clipRect.h - pad;

  // Input points are already sorted scale DESC so strongest shaking wins badge slots
  for (const pt of points) {
    const [sx, sy] = toScreen(pt.x, pt.y);
    if (sx < minX || sx > maxX || sy < minY || sy > maxY) continue;

    let tooCloseToBadge = false;
    for (let i = 0; i < placedBadges.length; i++) {
      const dx = sx - placedBadges[i].screenX;
      const dy = sy - placedBadges[i].screenY;
      if (dx * dx + dy * dy < badgeMinSq) {
        tooCloseToBadge = true;
        break;
      }
    }

    if (!tooCloseToBadge) {
      placedBadges.push({
        point: pt,
        screenX: sx,
        screenY: sy,
        kind: 'badge',
        size: profile.badgeSize,
      });
      continue;
    }

    // Check if there is room for a crisp dense micro-dot underneath
    let tooCloseToDot = false;
    for (let i = 0; i < placedDots.length; i++) {
      const dx = sx - placedDots[i].screenX;
      const dy = sy - placedDots[i].screenY;
      if (dx * dx + dy * dy < dotMinSq) {
        tooCloseToDot = true;
        break;
      }
    }
    if (!tooCloseToDot) {
      placedDots.push({
        point: pt,
        screenX: sx,
        screenY: sy,
        kind: 'dot',
        size: profile.dotRadius,
      });
    }
  }

  // Paint lower scales first so highest intensity always sits cleanly on top
  placedDots.sort((a, b) => a.point.scale - b.point.scale);
  placedBadges.sort((a, b) => a.point.scale - b.point.scale);

  return { dots: placedDots, badges: placedBadges };
}

export interface AutoZoomOptions {
  /** Extra projected [x, y] focus anchors (e.g. EEW target prefecture centroids) */
  extraCoords?: Array<[number, number]>;
  /** Target canvas stage aspect ratio (width / height). Defaults to 1.0. */
  aspectRatio?: number;
}

/**
 * Computes an epicenter-centered geographic bounding box tightly focused on the
 * shaken seismic intensity distribution (or EEW warning target area) so unrelated
 * distant regions are cropped out of the viewport.
 */
export function computeAutoZoomBounds(
  points: DetailedObservationPoint[],
  epicenter: { latitude: number; longitude: number } | null,
  fallbackBounds: SpatialBounds,
  options?: AutoZoomOptions,
): SpatialBounds {
  const epiProj = epicenter
    ? projectLonLatToJpnAtlas(epicenter.longitude, epicenter.latitude)
    : null;
  const extraCoords = options?.extraCoords ?? [];

  const focusCoords: Array<[number, number]> = [];

  if (points.length > 0) {
    const strongPoints = points.filter((p) => p.scale >= 20);
    if (strongPoints.length >= 6) {
      // Anchor on all scale >= 20 points, plus nearby scale-10 fringe stations while
      // filtering extreme distant lone scale-10 outliers that would zoom out to all of Japan.
      const refX = epiProj
        ? epiProj[0]
        : strongPoints.reduce((acc, p) => acc + p.x, 0) / strongPoints.length;
      const refY = epiProj
        ? epiProj[1]
        : strongPoints.reduce((acc, p) => acc + p.y, 0) / strongPoints.length;
      const strongDists = strongPoints
        .map((p) => Math.hypot(p.x - refX, p.y - refY))
        .sort((a, b) => a - b);
      const p85 = strongDists[Math.min(strongDists.length - 1, Math.floor(strongDists.length * 0.85))];
      const fringeMaxDist = Math.max(75, p85 * 1.55);

      for (const p of strongPoints) {
        focusCoords.push([p.x, p.y]);
      }
      for (const p of points) {
        if (p.scale < 20 && Math.hypot(p.x - refX, p.y - refY) <= fringeMaxDist) {
          focusCoords.push([p.x, p.y]);
        }
      }
    } else {
      for (const p of points) {
        focusCoords.push([p.x, p.y]);
      }
    }
  }

  for (const pt of extraCoords) {
    focusCoords.push(pt);
  }
  if (epiProj) {
    focusCoords.push(epiProj);
  }

  if (focusCoords.length === 0) return fallbackBounds;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of focusCoords) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  const boxCx = (minX + maxX) / 2;
  const boxCy = (minY + maxY) / 2;

  // Bias viewport center strongly toward the epicenter ("震源地を中心寄りにして")
  // while guaranteeing every focused shaken point & the epicenter stay inside the frame.
  let cx = boxCx;
  let cy = boxCy;
  let halfX = ((maxX - minX) / 2) * 1.2;
  let halfY = ((maxY - minY) / 2) * 1.2;

  if (epiProj) {
    cx = epiProj[0] * 0.62 + boxCx * 0.38;
    cy = epiProj[1] * 0.62 + boxCy * 0.38;
    halfX = Math.max(cx - minX, maxX - cx) * 1.18;
    halfY = Math.max(cy - minY, maxY - cy) * 1.18;
  }

  // Tight minimum span (~92 jpn-atlas units) so localized quakes zoom close to the shaken region,
  // capped well below nationwide span so unrelated distant regions remain cropped out.
  const MIN_HALF = 46;
  const MAX_HALF = 225;
  halfX = Math.min(MAX_HALF, Math.max(MIN_HALF, halfX));
  halfY = Math.min(MAX_HALF, Math.max(MIN_HALF, halfY));

  const aspect = Math.max(0.5, Math.min(2.2, options?.aspectRatio ?? 1.0));
  if (halfX / halfY < aspect) {
    halfX = Math.min(MAX_HALF * Math.max(1, aspect * 0.85), halfY * aspect);
  } else if (halfX / halfY > aspect) {
    halfY = Math.min(MAX_HALF / Math.min(1, aspect), halfX / aspect);
  }

  return {
    minX: cx - halfX,
    maxX: cx + halfX,
    minY: cy - halfY,
    maxY: cy + halfY,
  };
}
