import type { RegisteredRegion } from '../types/disaster';
import type { EEW556, JMAQuake551, P2PQuakeRecord } from '../types/quake';
import type { AppLanguage } from './i18n';
import { haversineDistanceKm } from './regionWatchlist';
import type { ValidIntensityScale } from './quakeMapGenerator';

export type WaveSourceKind = 'live' | 'scenario' | 'custom';

export interface SeismicWaveEvent {
  id: string;
  sourceKind: WaveSourceKind;
  recordId?: string;
  name: Record<AppLanguage, string>;
  subtitle?: Record<AppLanguage, string>;
  latitude: number;
  longitude: number;
  depthKm: number;
  magnitude: number;
  originTime?: string;
  isEew?: boolean;
}

export interface WaveTargetPoint {
  id: string;
  label: Record<AppLanguage, string>;
  latitude: number;
  longitude: number;
  kind: 'watchlist' | 'custom' | 'major_city';
  isCurrentLocation?: boolean;
}

export interface WaveVelocities {
  vPKmPerSec: number;
  vSKmPerSec: number;
}

export interface WavefrontRadii {
  pSurfaceRadiusKm: number;
  sSurfaceRadiusKm: number;
  pHypoRadiusKm: number;
  sHypoRadiusKm: number;
  pEmerged: boolean;
  sEmerged: boolean;
  pSurfaceEmergenceSec: number;
  sSurfaceEmergenceSec: number;
}

export type ArrivalPhase = 'pending' | 'p_arrived' | 's_arrived';

export interface TargetArrivalEvaluation {
  target: WaveTargetPoint;
  epicentralDistanceKm: number;
  hypocentralDistanceKm: number;
  pArrivalSec: number;
  sArrivalSec: number;
  spLeadTimeSec: number;
  remainingToPSec: number;
  remainingToSSec: number;
  phase: ArrivalPhase;
  estimatedInstrumentalIntensity: number;
  estimatedScale: ValidIntensityScale | 0;
  pProgressRatio: number; // 0..1
  sProgressRatio: number; // 0..1
}

/**
 * Depth-stratified seismic wave velocity model inspired by JMA2001 1D travel-time structure.
 * Shallow crust: vP ~ 6.0 km/s, vS ~ 3.45 km/s.
 * Lower crust / Moho transition (30..60 km): ramps smoothly toward upper mantle velocities.
 * Mantle (>60 km): vP up to 8.0 km/s, vS up to 4.55 km/s.
 */
export function computeWaveVelocities(depthKm: number): WaveVelocities {
  const d = Math.max(0, Math.min(600, Number.isFinite(depthKm) ? depthKm : 10));
  if (d <= 30) {
    const t = d / 30;
    return {
      vPKmPerSec: Number((5.9 + t * 0.45).toFixed(3)),
      vSKmPerSec: Number((3.4 + t * 0.25).toFixed(3)),
    };
  }
  if (d <= 80) {
    const t = (d - 30) / 50;
    return {
      vPKmPerSec: Number((6.35 + t * 1.15).toFixed(3)),
      vSKmPerSec: Number((3.65 + t * 0.65).toFixed(3)),
    };
  }
  const t = Math.min(1, (d - 80) / 220);
  return {
    vPKmPerSec: Number((7.5 + t * 0.55).toFixed(3)),
    vSKmPerSec: Number((4.3 + t * 0.3).toFixed(3)),
  };
}

/**
 * Computes expanding hypocentral and surface wavefront radii at elapsed time t (seconds).
 * Accounts for hypocenter depth: waves break the ground surface only after v * t > depthKm.
 */
export function computeWavefrontRadiiKm(
  elapsedSec: number,
  depthKm: number,
): WavefrontRadii {
  const t = Math.max(0, Number.isFinite(elapsedSec) ? elapsedSec : 0);
  const d = Math.max(0, Number.isFinite(depthKm) ? depthKm : 10);
  const { vPKmPerSec, vSKmPerSec } = computeWaveVelocities(d);

  const pHypoRadiusKm = vPKmPerSec * t;
  const sHypoRadiusKm = vSKmPerSec * t;

  const pEmerged = pHypoRadiusKm > d;
  const sEmerged = sHypoRadiusKm > d;

  const pSurfaceRadiusKm = pEmerged ? Math.sqrt(Math.max(0, pHypoRadiusKm * pHypoRadiusKm - d * d)) : 0;
  const sSurfaceRadiusKm = sEmerged ? Math.sqrt(Math.max(0, sHypoRadiusKm * sHypoRadiusKm - d * d)) : 0;

  return {
    pSurfaceRadiusKm,
    sSurfaceRadiusKm,
    pHypoRadiusKm,
    sHypoRadiusKm,
    pEmerged,
    sEmerged,
    pSurfaceEmergenceSec: d / vPKmPerSec,
    sSurfaceEmergenceSec: d / vSKmPerSec,
  };
}

/**
 * Estimates JMA instrumental seismic intensity (計測震度) using Si & Midorikawa (1999)
 * PGV attenuation + Midorikawa et al. (1999) PGV-to-JMA intensity conversion.
 * Site amplification factor (1.4x) approximates standard Japanese urban plain soil (AVS30 ≈ 350 m/s).
 */
export function estimateJmaInstrumentalIntensity(
  magnitude: number,
  hypocentralDistanceKm: number,
  depthKm: number,
): number {
  const mw = Math.max(1.0, Math.min(9.5, Number.isFinite(magnitude) ? magnitude : 4.0));
  const d = Math.max(0, Math.min(600, Number.isFinite(depthKm) ? depthKm : 10));
  const x = Math.max(3, Number.isFinite(hypocentralDistanceKm) ? hypocentralDistanceKm : 10);

  // Near-source fault saturation distance term
  const saturation = 0.0028 * Math.pow(10, 0.5 * mw);
  // Subtle deep intraslab adjustment (+0.15 for >40km plate-interior paths)
  const depthFactor = Math.min(d, 120) * 0.0038;
  const log10Pgv600 =
    0.58 * mw +
    depthFactor -
    1.29 -
    Math.log10(x + saturation) -
    0.002 * x;

  const pgv600 = Math.pow(10, log10Pgv600);
  const pgvSurface = Math.max(0.01, pgv600 * 1.45);
  const instrumental = 2.68 + 1.72 * Math.log10(pgvSurface);

  return Math.max(0, Math.min(7.2, Number(instrumental.toFixed(2))));
}

/**
 * Converts continuous JMA instrumental intensity (計測震度) to official discrete JMA scale code.
 * Official JMA thresholds:
 * 1: 0.5–1.4, 2: 1.5–2.4, 3: 2.5–3.4, 4: 3.5–4.4,
 * 5-: 4.5–4.9, 5+: 5.0–5.4, 6-: 5.5–5.9, 6+: 6.0–6.4, 7: >= 6.5
 */
export function instrumentalIntensityToJmaScale(
  intensity: number,
): ValidIntensityScale | 0 {
  if (!Number.isFinite(intensity) || intensity < 0.5) return 0;
  if (intensity < 1.5) return 10;
  if (intensity < 2.5) return 20;
  if (intensity < 3.5) return 30;
  if (intensity < 4.5) return 40;
  if (intensity < 5.0) return 45;
  if (intensity < 5.5) return 50;
  if (intensity < 6.0) return 55;
  if (intensity < 6.5) return 60;
  return 70;
}

/**
 * Computes arrival times, countdowns, phase, and estimated intensity for one target location.
 */
export function evaluateTargetArrival(
  event: SeismicWaveEvent,
  target: WaveTargetPoint,
  elapsedSec: number,
): TargetArrivalEvaluation {
  const t = Math.max(0, Number.isFinite(elapsedSec) ? elapsedSec : 0);
  const depth = Math.max(0, Number.isFinite(event.depthKm) ? event.depthKm : 10);
  const epicentralDistanceKm = haversineDistanceKm(
    event.latitude,
    event.longitude,
    target.latitude,
    target.longitude,
  );
  const hypocentralDistanceKm = Math.hypot(epicentralDistanceKm, depth);
  const { vPKmPerSec, vSKmPerSec } = computeWaveVelocities(depth);

  const pArrivalSec = hypocentralDistanceKm / vPKmPerSec;
  const sArrivalSec = hypocentralDistanceKm / vSKmPerSec;
  const spLeadTimeSec = Math.max(0, sArrivalSec - pArrivalSec);

  const remainingToPSec = Math.max(0, pArrivalSec - t);
  const remainingToSSec = Math.max(0, sArrivalSec - t);

  let phase: ArrivalPhase = 'pending';
  if (t >= sArrivalSec) {
    phase = 's_arrived';
  } else if (t >= pArrivalSec) {
    phase = 'p_arrived';
  }

  const estimatedInstrumentalIntensity = estimateJmaInstrumentalIntensity(
    event.magnitude,
    hypocentralDistanceKm,
    depth,
  );
  const estimatedScale = instrumentalIntensityToJmaScale(estimatedInstrumentalIntensity);

  const pProgressRatio = pArrivalSec > 0 ? Math.min(1, t / pArrivalSec) : 1;
  const sProgressRatio = sArrivalSec > 0 ? Math.min(1, t / sArrivalSec) : 1;

  return {
    target,
    epicentralDistanceKm,
    hypocentralDistanceKm,
    pArrivalSec,
    sArrivalSec,
    spLeadTimeSec,
    remainingToPSec,
    remainingToSSec,
    phase,
    estimatedInstrumentalIntensity,
    estimatedScale,
    pProgressRatio,
    sProgressRatio,
  };
}

/**
 * Evaluates and sorts targets: Watchlist & Custom Pin first (or by S-wave arrival time).
 */
export function evaluateAllTargets(
  event: SeismicWaveEvent,
  targets: WaveTargetPoint[],
  elapsedSec: number,
): TargetArrivalEvaluation[] {
  const evaluated = targets.map((target) => evaluateTargetArrival(event, target, elapsedSec));
  const kindRank: Record<WaveTargetPoint['kind'], number> = {
    custom: 0,
    watchlist: 1,
    major_city: 2,
  };
  return evaluated.sort((a, b) => {
    if (kindRank[a.target.kind] !== kindRank[b.target.kind]) {
      return kindRank[a.target.kind] - kindRank[b.target.kind];
    }
    return a.sArrivalSec - b.sArrivalSec;
  });
}

/**
 * Suggested simulation duration (seconds) tailored to magnitude so users see
 * the felt area sweep cleanly without excessive dead time.
 */
export function getRecommendedSimulationDurationSec(magnitude: number): number {
  if (magnitude >= 8.0) return 220;
  if (magnitude >= 7.0) return 160;
  if (magnitude >= 5.5) return 110;
  return 75;
}

/**
 * Builds a SeismicWaveEvent from a live P2PQuake 551 or 556 record if valid coordinates exist.
 */
export function buildWaveEventFromRecord(
  record: JMAQuake551 | EEW556,
): SeismicWaveEvent | null {
  const hypo = record.earthquake?.hypocenter;
  if (!hypo) return null;
  const lat = Number(hypo.latitude);
  const lon = Number(hypo.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 15 || lat > 52 || lon < 118 || lon > 156) {
    return null;
  }
  const rawDepth = Number(hypo.depth);
  const depthKm = Number.isFinite(rawDepth) && rawDepth >= 0 ? rawDepth : 10;
  const rawMag = Number(hypo.magnitude);
  const magnitude = Number.isFinite(rawMag) && rawMag > 0 ? rawMag : 4.5;
  const baseName = hypo.name?.trim() || '震源地不明';

  return {
    id: `live_${record.id}`,
    sourceKind: 'live',
    recordId: record.id,
    name: {
      ja: baseName,
      en: baseName,
      zh: baseName,
      ko: baseName,
    },
    subtitle: {
      ja: record.code === 556 ? '緊急地震速報（受信データ）' : '気象庁 地震情報（受信データ）',
      en: record.code === 556 ? 'EEW Live Feed' : 'JMA Earthquake Live Feed',
      zh: record.code === 556 ? '紧急地震速报（实时）' : '气象厅地震信息（实时）',
      ko: record.code === 556 ? '긴급지진속보(실시간)' : '기상청 지진정보(실시간)',
    },
    latitude: lat,
    longitude: lon,
    depthKm,
    magnitude,
    originTime: record.code === 551 ? record.earthquake.time : record.time,
    isEew: record.code === 556,
  };
}

/**
 * Extracts eligible live earthquake records (551 & 556 with valid Japan coordinates).
 */
export function extractLiveWaveEvents(records: P2PQuakeRecord[], limit = 25): SeismicWaveEvent[] {
  const out: SeismicWaveEvent[] = [];
  const seen = new Set<string>();
  for (const r of records) {
    if (r.code !== 551 && r.code !== 556) continue;
    const ev = buildWaveEventFromRecord(r);
    if (!ev || seen.has(ev.id)) continue;
    seen.add(ev.id);
    out.push(ev);
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * 4 realistic Japanese seismic training scenarios for preparedness simulation.
 */
export const SEISMIC_WAVE_SCENARIOS: SeismicWaveEvent[] = [
  {
    id: 'scenario_tokyo_inland',
    sourceKind: 'scenario',
    name: {
      ja: '首都直下地震（東京湾北部）',
      en: 'Tokyo Inland Earthquake (Northern Tokyo Bay)',
      zh: '首都直下地震（东京湾北部）',
      ko: '수도 직하 지진 (도쿄만 북부)',
    },
    subtitle: {
      ja: '防災訓練シナリオ・都市直下型',
      en: 'Preparedness Drill · Urban Crustal',
      zh: '防灾演练场景・城市直下型',
      ko: '방재 훈련 시나리오 · 도시 직하형',
    },
    latitude: 35.62,
    longitude: 139.88,
    depthKm: 30,
    magnitude: 7.3,
  },
  {
    id: 'scenario_nankai_trough',
    sourceKind: 'scenario',
    name: {
      ja: '南海トラフ巨大地震（紀伊半島沖）',
      en: 'Nankai Trough Megathrust (Off Kii Peninsula)',
      zh: '南海海槽特大地震（纪伊半岛近海）',
      ko: '난카이 트로프 거대 지진 (기이 반도 해역)',
    },
    subtitle: {
      ja: '防災訓練シナリオ・海溝型広域強震',
      en: 'Preparedness Drill · Subduction Megathrust',
      zh: '防灾演练场景・海沟型广域强震',
      ko: '방재 훈련 시나리오 · 해구형 광역 강진',
    },
    latitude: 33.4,
    longitude: 135.8,
    depthKm: 20,
    magnitude: 8.5,
  },
  {
    id: 'scenario_tohoku_offshore',
    sourceKind: 'scenario',
    name: {
      ja: '宮城県沖地震（プレート境界）',
      en: 'Off Miyagi Prefecture (Plate Boundary)',
      zh: '宫城县近海地震（板块边界）',
      ko: '미야기현 해역 지진 (판 경계)',
    },
    subtitle: {
      ja: '防災訓練シナリオ・東北太平洋沖',
      en: 'Preparedness Drill · Tohoku Pacific',
      zh: '防灾演练场景・东北太平洋近海',
      ko: '방재 훈련 시나리오 · 도호쿠 태평양 해역',
    },
    latitude: 38.25,
    longitude: 141.95,
    depthKm: 50,
    magnitude: 7.4,
  },
  {
    id: 'scenario_kumamoto_inland',
    sourceKind: 'scenario',
    name: {
      ja: '熊本県熊本地方（内陸直下）',
      en: 'Kumamoto Region (Shallow Inland)',
      zh: '熊本县熊本地区（内陆直下）',
      ko: '구마모토현 구마모토 지방 (내륙 직하)',
    },
    subtitle: {
      ja: '防災訓練シナリオ・浅発内陸型',
      en: 'Preparedness Drill · Shallow Inland',
      zh: '防灾演练场景・浅源内陆型',
      ko: '방재 훈련 시나리오 · 천발 내륙형',
    },
    latitude: 32.75,
    longitude: 130.81,
    depthKm: 10,
    magnitude: 6.5,
  },
];

export const MAJOR_JAPAN_OBSERVATION_CITIES: WaveTargetPoint[] = [
  {
    id: 'city_sapporo',
    label: { ja: '札幌', en: 'Sapporo', zh: '札幌', ko: '삿포로' },
    latitude: 43.0618,
    longitude: 141.3545,
    kind: 'major_city',
  },
  {
    id: 'city_aomori',
    label: { ja: '青森', en: 'Aomori', zh: '青森', ko: '아오모리' },
    latitude: 40.8222,
    longitude: 140.7474,
    kind: 'major_city',
  },
  {
    id: 'city_sendai',
    label: { ja: '仙台', en: 'Sendai', zh: '仙台', ko: '센다이' },
    latitude: 38.2682,
    longitude: 140.8694,
    kind: 'major_city',
  },
  {
    id: 'city_niigata',
    label: { ja: '新潟', en: 'Niigata', zh: '新泻', ko: '니가타' },
    latitude: 37.9162,
    longitude: 139.0364,
    kind: 'major_city',
  },
  {
    id: 'city_tokyo',
    label: { ja: '東京', en: 'Tokyo', zh: '东京', ko: '도쿄' },
    latitude: 35.6895,
    longitude: 139.6917,
    kind: 'major_city',
  },
  {
    id: 'city_shizuoka',
    label: { ja: '静岡', en: 'Shizuoka', zh: '静冈', ko: '시즈오카' },
    latitude: 34.9756,
    longitude: 138.3828,
    kind: 'major_city',
  },
  {
    id: 'city_nagoya',
    label: { ja: '名古屋', en: 'Nagoya', zh: '名古屋', ko: '나고야' },
    latitude: 35.1815,
    longitude: 136.9066,
    kind: 'major_city',
  },
  {
    id: 'city_kanazawa',
    label: { ja: '金沢', en: 'Kanazawa', zh: '金泽', ko: '가나자와' },
    latitude: 36.5613,
    longitude: 136.6562,
    kind: 'major_city',
  },
  {
    id: 'city_osaka',
    label: { ja: '大阪', en: 'Osaka', zh: '大阪', ko: '오사카' },
    latitude: 34.6937,
    longitude: 135.5023,
    kind: 'major_city',
  },
  {
    id: 'city_hiroshima',
    label: { ja: '広島', en: 'Hiroshima', zh: '广岛', ko: '히로시마' },
    latitude: 34.3853,
    longitude: 132.4553,
    kind: 'major_city',
  },
  {
    id: 'city_takamatsu',
    label: { ja: '高松', en: 'Takamatsu', zh: '高松', ko: '다카마쓰' },
    latitude: 34.3428,
    longitude: 134.0466,
    kind: 'major_city',
  },
  {
    id: 'city_fukuoka',
    label: { ja: '福岡', en: 'Fukuoka', zh: '福冈', ko: '후쿠오카' },
    latitude: 33.5902,
    longitude: 130.4017,
    kind: 'major_city',
  },
  {
    id: 'city_kagoshima',
    label: { ja: '鹿児島', en: 'Kagoshima', zh: '鹿儿岛', ko: '가고시마' },
    latitude: 31.5966,
    longitude: 130.5571,
    kind: 'major_city',
  },
  {
    id: 'city_naha',
    label: { ja: '那覇', en: 'Naha', zh: '那霸', ko: '나하' },
    latitude: 26.2124,
    longitude: 127.6809,
    kind: 'major_city',
  },
];

/**
 * Merges custom pin, GPS detected location, registered watchlist regions,
 * and major Japanese observation cities while deduplicating overlapping spots (<15 km).
 */
export function buildMergedWaveTargets(
  registeredRegions: RegisteredRegion[],
  detectedLocation: RegisteredRegion | null,
  customPin: { latitude: number; longitude: number } | null,
): WaveTargetPoint[] {
  const targets: WaveTargetPoint[] = [];

  if (customPin) {
    targets.push({
      id: 'custom_pin',
      label: {
        ja: `指定地点 (${customPin.latitude.toFixed(2)}°N, ${customPin.longitude.toFixed(2)}°E)`,
        en: `Pinned Point (${customPin.latitude.toFixed(2)}°N, ${customPin.longitude.toFixed(2)}°E)`,
        zh: `指定地点 (${customPin.latitude.toFixed(2)}°N, ${customPin.longitude.toFixed(2)}°E)`,
        ko: `지정 지점 (${customPin.latitude.toFixed(2)}°N, ${customPin.longitude.toFixed(2)}°E)`,
      },
      latitude: customPin.latitude,
      longitude: customPin.longitude,
      kind: 'custom',
    });
  }

  const addWatchRegion = (region: RegisteredRegion, isCurrentLocation: boolean) => {
    if (!Number.isFinite(region.lat) || !Number.isFinite(region.lon)) return;
    const duplicate = targets.some(
      (existing) =>
        existing.kind === 'watchlist' &&
        haversineDistanceKm(existing.latitude, existing.longitude, region.lat, region.lon) < 12,
    );
    if (duplicate) return;
    const shortName = region.prefectureName || region.label;
    targets.push({
      id: isCurrentLocation ? `gps_${region.id}` : `watch_${region.id}`,
      label: {
        ja: isCurrentLocation ? `現在地・${shortName}` : region.label,
        en: isCurrentLocation ? `Current · ${shortName}` : region.label,
        zh: isCurrentLocation ? `当前位置・${shortName}` : region.label,
        ko: isCurrentLocation ? `현재 위치・${shortName}` : region.label,
      },
      latitude: region.lat,
      longitude: region.lon,
      kind: 'watchlist',
      isCurrentLocation,
    });
  };

  if (detectedLocation) {
    addWatchRegion(detectedLocation, true);
  }
  for (const r of registeredRegions) {
    addWatchRegion(r, false);
  }

  for (const city of MAJOR_JAPAN_OBSERVATION_CITIES) {
    const overlapsWatchlist = targets.some(
      (existing) =>
        existing.kind === 'watchlist' &&
        haversineDistanceKm(existing.latitude, existing.longitude, city.latitude, city.longitude) < 18,
    );
    if (!overlapsWatchlist) {
      targets.push(city);
    }
  }

  return targets;
}

/**
 * Generates an array of WGS84 [lon, lat] points forming a true geodesic circle of radiusKm around center.
 * Used to project accurate P-wave and S-wave rings onto the D3 azimuthal equal-area Japan atlas.
 */
export function buildGeodesicCircleLonLat(
  centerLat: number,
  centerLon: number,
  radiusKm: number,
  segments = 72,
): [number, number][] {
  if (!Number.isFinite(radiusKm) || radiusKm <= 0.05) return [];
  const R = 6371;
  const angDist = Math.min(Math.PI * 0.48, radiusKm / R);
  const lat1 = (centerLat * Math.PI) / 180;
  const lon1 = (centerLon * Math.PI) / 180;
  const sinLat1 = Math.sin(lat1);
  const cosLat1 = Math.cos(lat1);
  const sinAng = Math.sin(angDist);
  const cosAng = Math.cos(angDist);

  const pts: [number, number][] = [];
  for (let i = 0; i <= segments; i++) {
    const bearing = (i / segments) * Math.PI * 2;
    const sinLat2 = sinLat1 * cosAng + cosLat1 * sinAng * Math.cos(bearing);
    const lat2 = Math.asin(Math.max(-1, Math.min(1, sinLat2)));
    const lon2 =
      lon1 +
      Math.atan2(
        Math.sin(bearing) * sinAng * cosLat1,
        cosAng - sinLat1 * sinLat2,
      );
    pts.push([(lon2 * 180) / Math.PI, (lat2 * 180) / Math.PI]);
  }
  return pts;
}
