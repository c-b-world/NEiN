import { useCallback, useEffect, useRef } from 'react';
import { feature, mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import japanPrefecturesTopoRaw from '../../data/japanPrefecturesTopo.json';
import {
  type ColorVisionMode,
  getAccessibleMapPalette,
  getAccessibleScaleStyle,
} from '../../utils/colorVision';
import type { AppLanguage } from '../../utils/i18n';
import {
  projectLonLatToJpnAtlas,
  unprojectJpnAtlasToLonLat,
} from '../../utils/quakeMapGenerator';
import { getScalePresentation } from '../../utils/quakeParser';
import {
  type SeismicWaveEvent,
  type TargetArrivalEvaluation,
  buildGeodesicCircleLonLat,
  computeWavefrontRadiiKm,
} from '../../utils/seismicWavePhysics';

export type WaveMapFraming = 'epicenter_focus' | 'nationwide';
export type WaveMapClickMode = 'pin_target' | 'place_epicenter';

interface PrefFeature {
  id: string;
  polygons: number[][][][];
}

interface ParsedJapanGeometry {
  prefectures: PrefFeature[];
  internalBorders: number[][][];
  outerCoasts: number[][][];
}

let cachedJapanGeometry: ParsedJapanGeometry | null = null;

function getJapanGeometry(): ParsedJapanGeometry {
  if (cachedJapanGeometry) return cachedJapanGeometry;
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

  cachedJapanGeometry = {
    prefectures,
    internalBorders:
      internalMesh.type === 'MultiLineString' ? (internalMesh.coordinates as number[][][]) : [],
    outerCoasts:
      outerMesh.type === 'MultiLineString' ? (outerMesh.coordinates as number[][][]) : [],
  };
  return cachedJapanGeometry;
}

interface BoundsBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

interface CanvasTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}

function computeWavePalette(mode: ColorVisionMode) {
  switch (mode) {
    case 'protanopia':
    case 'deuteranopia':
      return {
        pStroke: '#38BDF8',
        pFill: 'rgba(56, 189, 248, 0.10)',
        pBadgeBg: '#0284C7',
        sStroke: '#F59E0B',
        sFillInner: 'rgba(245, 158, 11, 0.24)',
        sFillOuter: 'rgba(245, 158, 11, 0.04)',
        sBadgeBg: '#D97706',
        epiColor: '#FDE047',
      };
    case 'tritanopia':
      return {
        pStroke: '#22D3EE',
        pFill: 'rgba(34, 211, 238, 0.11)',
        pBadgeBg: '#0891B2',
        sStroke: '#F43F5E',
        sFillInner: 'rgba(244, 63, 94, 0.24)',
        sFillOuter: 'rgba(244, 63, 94, 0.04)',
        sBadgeBg: '#E11D48',
        epiColor: '#FB7185',
      };
    case 'monochrome':
      return {
        pStroke: '#CBD5E1',
        pFill: 'rgba(226, 232, 240, 0.08)',
        pBadgeBg: '#334155',
        sStroke: '#FFFFFF',
        sFillInner: 'rgba(255, 255, 255, 0.22)',
        sFillOuter: 'rgba(255, 255, 255, 0.03)',
        sBadgeBg: '#0F172A',
        epiColor: '#FFFFFF',
      };
    case 'high_contrast':
      return {
        pStroke: '#00E5FF',
        pFill: 'rgba(0, 229, 255, 0.13)',
        pBadgeBg: '#006064',
        sStroke: '#FFE600',
        sFillInner: 'rgba(255, 230, 0, 0.24)',
        sFillOuter: 'rgba(255, 230, 0, 0.04)',
        sBadgeBg: '#998200',
        epiColor: '#FF2A55',
      };
    default:
      return {
        pStroke: '#38BDF8',
        pFill: 'rgba(56, 189, 248, 0.10)',
        pBadgeBg: '#0369A1',
        sStroke: '#FB7185',
        sFillInner: 'rgba(244, 63, 94, 0.25)',
        sFillOuter: 'rgba(244, 63, 94, 0.04)',
        sBadgeBg: '#BE123C',
        epiColor: '#FF4D6D',
      };
  }
}

function computeViewportBounds(
  event: SeismicWaveEvent,
  framing: WaveMapFraming,
  aspectRatio: number,
): BoundsBox {
  const epi = projectLonLatToJpnAtlas(event.longitude, event.latitude);
  if (framing === 'nationwide' || !epi) {
    // If epicenter is far southwest (Okinawa/Nansei), expand southwestern margin
    if (event.latitude < 30.2) {
      return { minX: 4, minY: 100, maxX: 640, maxY: 650 };
    }
    return { minX: 130, minY: -8, maxX: 675, maxY: 545 };
  }

  // Epicenter focus framing: wider for huge megathrusts, tighter for M4-M6 events
  const halfHeight =
    event.magnitude >= 8.0
      ? 180
      : event.magnitude >= 7.0
      ? 145
      : event.magnitude >= 5.5
      ? 115
      : 92;
  const halfWidth = halfHeight * Math.max(0.85, Math.min(1.85, aspectRatio));

  return {
    minX: epi[0] - halfWidth,
    maxX: epi[0] + halfWidth,
    minY: epi[1] - halfHeight,
    maxY: epi[1] + halfHeight,
  };
}

function createTransform(width: number, height: number, bounds: BoundsBox): CanvasTransform {
  const bw = Math.max(1, bounds.maxX - bounds.minX);
  const bh = Math.max(1, bounds.maxY - bounds.minY);
  const pad = 16;
  const availW = Math.max(1, width - pad * 2);
  const availH = Math.max(1, height - pad * 2);
  const scale = Math.min(availW / bw, availH / bh);
  const offsetX = pad + (availW - bw * scale) / 2 - bounds.minX * scale;
  const offsetY = pad + (availH - bh * scale) / 2 - bounds.minY * scale;
  return { scale, offsetX, offsetY };
}

function tracePolygonRings(
  ctx: CanvasRenderingContext2D,
  polygons: number[][][][],
  tr: CanvasTransform,
) {
  ctx.beginPath();
  for (const poly of polygons) {
    for (const ring of poly) {
      for (let i = 0; i < ring.length; i++) {
        const px = ring[i][0] * tr.scale + tr.offsetX;
        const py = ring[i][1] * tr.scale + tr.offsetY;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }
  }
}

function drawLines(
  ctx: CanvasRenderingContext2D,
  lines: number[][][],
  tr: CanvasTransform,
) {
  ctx.beginPath();
  for (const line of lines) {
    for (let i = 0; i < line.length; i++) {
      const px = line[i][0] * tr.scale + tr.offsetX;
      const py = line[i][1] * tr.scale + tr.offsetY;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
  }
  ctx.stroke();
}

function projectGeodesicRingToCanvas(
  centerLat: number,
  centerLon: number,
  radiusKm: number,
  tr: CanvasTransform,
  segments = 72,
): [number, number][] {
  const geoRing = buildGeodesicCircleLonLat(centerLat, centerLon, radiusKm, segments);
  const pts: [number, number][] = [];
  for (const [lon, lat] of geoRing) {
    const atlas = projectLonLatToJpnAtlas(lon, lat);
    if (!atlas) continue;
    pts.push([atlas[0] * tr.scale + tr.offsetX, atlas[1] * tr.scale + tr.offsetY]);
  }
  return pts;
}

interface SeismicWaveCanvasProps {
  lang: AppLanguage;
  colorVisionMode: ColorVisionMode;
  event: SeismicWaveEvent;
  elapsedSec: number;
  evaluations: TargetArrivalEvaluation[];
  selectedTargetId: string | null;
  framing: WaveMapFraming;
  clickMode: WaveMapClickMode;
  onMapClickCoordinate: (lat: number, lon: number) => void;
}

export function SeismicWaveCanvas({
  lang,
  colorVisionMode,
  event,
  elapsedSec,
  evaluations,
  selectedTargetId,
  framing,
  clickMode,
  onMapClickCoordinate,
}: SeismicWaveCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const transformRef = useRef<CanvasTransform | null>(null);
  const baseCacheRef = useRef<{
    key: string;
    canvas: HTMLCanvasElement;
    tr: CanvasTransform;
  } | null>(null);

  const renderFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    const cssW = Math.max(320, Math.round(rect.width));
    const cssH = Math.max(320, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const mapPalette = getAccessibleMapPalette(colorVisionMode);
    const wavePalette = computeWavePalette(colorVisionMode);
    const bounds = computeViewportBounds(event, framing, cssW / cssH);
    const baseKey = [
      cssW,
      cssH,
      dpr,
      colorVisionMode,
      framing,
      event.latitude.toFixed(3),
      event.longitude.toFixed(3),
      bounds.minX.toFixed(1),
      bounds.maxX.toFixed(1),
      bounds.minY.toFixed(1),
      bounds.maxY.toFixed(1),
    ].join('|');

    let tr: CanvasTransform;
    let baseCanvas: HTMLCanvasElement;

    if (baseCacheRef.current && baseCacheRef.current.key === baseKey) {
      baseCanvas = baseCacheRef.current.canvas;
      tr = baseCacheRef.current.tr;
    } else {
      baseCanvas = document.createElement('canvas');
      baseCanvas.width = Math.round(cssW * dpr);
      baseCanvas.height = Math.round(cssH * dpr);
      tr = createTransform(cssW, cssH, bounds);
      const bctx = baseCanvas.getContext('2d');
      if (bctx) {
        bctx.save();
        bctx.scale(dpr, dpr);

        // 1. Deep ocean background
        const oceanBg = colorVisionMode === 'high_contrast' ? '#040814' : '#0E172A';
        const oceanGrad = bctx.createRadialGradient(
          cssW * 0.5,
          cssH * 0.45,
          20,
          cssW * 0.5,
          cssH * 0.5,
          Math.max(cssW, cssH) * 0.78,
        );
        oceanGrad.addColorStop(0, colorVisionMode === 'high_contrast' ? '#0B132B' : '#162442');
        oceanGrad.addColorStop(1, oceanBg);
        bctx.fillStyle = oceanGrad;
        bctx.fillRect(0, 0, cssW, cssH);

        // 2. Subtle geographic graticule (every 2 degrees)
        bctx.save();
        bctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
        bctx.lineWidth = 1;
        for (let lon = 124; lon <= 150; lon += 2) {
          bctx.beginPath();
          let started = false;
          for (let lat = 24; lat <= 46; lat += 1) {
            const pt = projectLonLatToJpnAtlas(lon, lat);
            if (!pt) continue;
            const px = pt[0] * tr.scale + tr.offsetX;
            const py = pt[1] * tr.scale + tr.offsetY;
            if (!started) {
              bctx.moveTo(px, py);
              started = true;
            } else {
              bctx.lineTo(px, py);
            }
          }
          bctx.stroke();
        }
        for (let lat = 26; lat <= 46; lat += 2) {
          bctx.beginPath();
          let started = false;
          for (let lon = 124; lon <= 150; lon += 1) {
            const pt = projectLonLatToJpnAtlas(lon, lat);
            if (!pt) continue;
            const px = pt[0] * tr.scale + tr.offsetX;
            const py = pt[1] * tr.scale + tr.offsetY;
            if (!started) {
              bctx.moveTo(px, py);
              started = true;
            } else {
              bctx.lineTo(px, py);
            }
          }
          bctx.stroke();
        }
        bctx.restore();

        // 3. Japan archipelago land polygons & borders
        const geom = getJapanGeometry();
        bctx.fillStyle = colorVisionMode === 'high_contrast' ? '#1E293B' : '#24324A';
        for (const pref of geom.prefectures) {
          tracePolygonRings(bctx, pref.polygons, tr);
          bctx.fill();
        }

        bctx.strokeStyle =
          colorVisionMode === 'high_contrast'
            ? 'rgba(226, 232, 240, 0.45)'
            : 'rgba(148, 163, 184, 0.28)';
        bctx.lineWidth = 0.85;
        drawLines(bctx, geom.internalBorders, tr);

        bctx.strokeStyle =
          colorVisionMode === 'high_contrast'
            ? 'rgba(248, 250, 252, 0.82)'
            : 'rgba(203, 213, 225, 0.56)';
        bctx.lineWidth = 1.15;
        drawLines(bctx, geom.outerCoasts, tr);

        // 4. Static distance reference rings (100, 200, 300 km)
        const refDistances = framing === 'nationwide' ? [200, 400, 600] : [100, 200, 300];
        bctx.save();
        bctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
        bctx.lineWidth = 1;
        bctx.setLineDash([3, 4]);
        for (const distKm of refDistances) {
          const ringPts = projectGeodesicRingToCanvas(event.latitude, event.longitude, distKm, tr, 60);
          if (ringPts.length < 4) continue;
          bctx.beginPath();
          ringPts.forEach(([x, y], i) => {
            if (i === 0) bctx.moveTo(x, y);
            else bctx.lineTo(x, y);
          });
          bctx.closePath();
          bctx.stroke();

          const southPt = ringPts[Math.floor(ringPts.length * 0.5)];
          if (
            southPt &&
            southPt[0] > 20 &&
            southPt[0] < cssW - 40 &&
            southPt[1] > 20 &&
            southPt[1] < cssH - 20
          ) {
            bctx.setLineDash([]);
            bctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
            bctx.fillStyle = 'rgba(203, 213, 225, 0.55)';
            bctx.textAlign = 'center';
            bctx.fillText(`${distKm}km`, southPt[0], southPt[1] - 4);
            bctx.setLineDash([3, 4]);
          }
        }
        bctx.restore();
        bctx.restore();
      }
      baseCacheRef.current = { key: baseKey, canvas: baseCanvas, tr };
    }

    transformRef.current = tr;

    // Blit cached static base map in < 0.3ms
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(baseCanvas, 0, 0);
    ctx.scale(dpr, dpr);

    // Epicenter projection for live expanding wavefronts
    const epiAtlas = projectLonLatToJpnAtlas(event.longitude, event.latitude);
    const epiCanvas: [number, number] | null = epiAtlas
      ? [epiAtlas[0] * tr.scale + tr.offsetX, epiAtlas[1] * tr.scale + tr.offsetY]
      : null;

    // 5. Expanding P-Wave & S-Wave Fronts
    const radii = computeWavefrontRadiiKm(elapsedSec, event.depthKm);

    if (epiCanvas && radii.pSurfaceRadiusKm > 0.5) {
      const pPts = projectGeodesicRingToCanvas(
        event.latitude,
        event.longitude,
        radii.pSurfaceRadiusKm,
        tr,
        90,
      );
      if (pPts.length >= 4) {
        ctx.save();
        ctx.beginPath();
        pPts.forEach(([x, y], i) => {
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.fillStyle = wavePalette.pFill;
        ctx.fill();

        ctx.strokeStyle = wavePalette.pStroke;
        ctx.lineWidth = colorVisionMode === 'high_contrast' ? 2.8 : 2.2;
        ctx.setLineDash([8, 5]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Wavefront P label on northeast arc
        const labelPt = pPts[Math.floor(pPts.length * 0.12)];
        if (
          labelPt &&
          labelPt[0] > 18 &&
          labelPt[0] < cssW - 40 &&
          labelPt[1] > 18 &&
          labelPt[1] < cssH - 24
        ) {
          const text = 'P';
          ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillStyle = wavePalette.pBadgeBg;
          ctx.beginPath();
          ctx.roundRect(labelPt[0] - 10, labelPt[1] - 9, 20, 18, 4);
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, labelPt[0], labelPt[1] + 0.5);
        }
        ctx.restore();
      }
    }

    if (epiCanvas && radii.sSurfaceRadiusKm > 0.5) {
      const sPts = projectGeodesicRingToCanvas(
        event.latitude,
        event.longitude,
        radii.sSurfaceRadiusKm,
        tr,
        90,
      );
      if (sPts.length >= 4) {
        ctx.save();
        // Estimate visual pixel radius for smooth radial shear gradient
        const approxPxRadius = Math.max(
          8,
          Math.hypot(sPts[0][0] - epiCanvas[0], sPts[0][1] - epiCanvas[1]),
        );
        const sGrad = ctx.createRadialGradient(
          epiCanvas[0],
          epiCanvas[1],
          0,
          epiCanvas[0],
          epiCanvas[1],
          approxPxRadius,
        );
        sGrad.addColorStop(0, wavePalette.sFillOuter);
        sGrad.addColorStop(0.72, wavePalette.sFillOuter);
        sGrad.addColorStop(1, wavePalette.sFillInner);

        ctx.beginPath();
        sPts.forEach(([x, y], i) => {
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.fillStyle = sGrad;
        ctx.fill();

        // Dark outer halo for crisp contrast
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.lineWidth = colorVisionMode === 'high_contrast' ? 5.2 : 4.2;
        ctx.stroke();

        ctx.strokeStyle = wavePalette.sStroke;
        ctx.lineWidth = colorVisionMode === 'high_contrast' ? 3.2 : 2.6;
        ctx.stroke();

        // Wavefront S label on northwest arc
        const labelPt = sPts[Math.floor(sPts.length * 0.88)];
        if (
          labelPt &&
          labelPt[0] > 18 &&
          labelPt[0] < cssW - 40 &&
          labelPt[1] > 18 &&
          labelPt[1] < cssH - 24
        ) {
          ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillStyle = wavePalette.sBadgeBg;
          ctx.beginPath();
          ctx.roundRect(labelPt[0] - 10, labelPt[1] - 9, 20, 18, 4);
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('S', labelPt[0], labelPt[1] + 0.5);
        }
        ctx.restore();
      }
    }

    // 6. Target Station Pins & Live Status Callouts
    // Draw major cities first, then watchlist/custom/selected on top
    const orderedEvals = [...evaluations].sort((a, b) => {
      const score = (e: TargetArrivalEvaluation) =>
        e.target.id === selectedTargetId
          ? 4
          : e.target.kind === 'custom'
          ? 3
          : e.target.kind === 'watchlist'
          ? 2
          : 1;
      return score(a) - score(b);
    });

    const drawnLabelBoxes: { x: number; y: number; w: number; h: number }[] = [];

    for (const ev of orderedEvals) {
      const atlas = projectLonLatToJpnAtlas(ev.target.longitude, ev.target.latitude);
      if (!atlas) continue;
      const px = atlas[0] * tr.scale + tr.offsetX;
      const py = atlas[1] * tr.scale + tr.offsetY;
      if (px < -12 || px > cssW + 12 || py < -12 || py > cssH + 12) continue;

      const isSelected = ev.target.id === selectedTargetId;
      const isPriority = ev.target.kind === 'watchlist' || ev.target.kind === 'custom' || isSelected;

      let markerBg = '#94A3B8';
      let markerFg = '#0F172A';
      if (ev.phase === 's_arrived' && ev.estimatedScale > 0) {
        const scStyle = getAccessibleScaleStyle(ev.estimatedScale, colorVisionMode);
        if (scStyle) {
          markerBg = scStyle.fill;
          markerFg = scStyle.text;
        }
      } else if (ev.phase === 'p_arrived') {
        markerBg = wavePalette.pStroke;
        markerFg = '#0F172A';
      } else if (ev.target.kind === 'custom') {
        markerBg = '#FACC15';
        markerFg = '#0F172A';
      } else if (ev.target.kind === 'watchlist') {
        markerBg = '#E2E8F0';
        markerFg = '#0F172A';
      }

      // Highlight ring for selected or active P-wave arrival
      if (isSelected || ev.phase === 'p_arrived') {
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, isSelected ? 12 : 9.5, 0, Math.PI * 2);
        ctx.strokeStyle = isSelected ? '#FFFFFF' : wavePalette.pStroke;
        ctx.lineWidth = isSelected ? 2 : 1.5;
        ctx.stroke();
        ctx.restore();
      }

      // Shape-differentiated pin (Diamond = Custom, Square = Watchlist, Circle = Major City)
      const r = isPriority ? 6.2 : 4.2;
      ctx.save();
      ctx.fillStyle = markerBg;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      if (ev.target.kind === 'custom') {
        ctx.moveTo(px, py - r - 1.5);
        ctx.lineTo(px + r + 1.5, py);
        ctx.lineTo(px, py + r + 1.5);
        ctx.lineTo(px - r - 1.5, py);
        ctx.closePath();
      } else if (ev.target.kind === 'watchlist') {
        ctx.roundRect(px - r, py - r, r * 2, r * 2, 2.5);
      } else {
        ctx.arc(px, py, r, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Label placement with simple overlap avoidance
      const shortName = ev.target.label[lang].split('（')[0].split(' (')[0];
      let subText = '';
      if (ev.phase === 's_arrived') {
        subText =
          ev.estimatedScale > 0
            ? getScalePresentation(ev.estimatedScale, lang).short
            : '<1';
      } else if (ev.phase === 'p_arrived') {
        subText = `S-${Math.ceil(ev.remainingToSSec)}s`;
      } else if (isPriority) {
        subText = `S-${Math.ceil(ev.remainingToSSec)}s`;
      }

      const fullLabel = subText ? `${shortName} ${subText}` : shortName;
      ctx.save();
      ctx.font = `${isPriority ? 700 : 600} ${isPriority ? 11 : 10}px sans-serif`;
      const textW = ctx.measureText(fullLabel).width;
      const boxW = textW + 10;
      const boxH = isPriority ? 18 : 15;
      const lx = Math.min(cssW - boxW - 6, Math.max(6, px + 9));
      const ly = Math.min(cssH - boxH - 6, Math.max(6, py - boxH / 2));

      const overlaps = drawnLabelBoxes.some(
        (b) => lx < b.x + b.w + 3 && lx + boxW + 3 > b.x && ly < b.y + b.h + 2 && ly + boxH + 2 > b.y,
      );

      if (!overlaps || isSelected) {
        drawnLabelBoxes.push({ x: lx, y: ly, w: boxW, h: boxH });
        ctx.fillStyle =
          ev.phase === 's_arrived' && ev.estimatedScale >= 40
            ? markerBg
            : 'rgba(15, 23, 42, 0.84)';
        ctx.beginPath();
        ctx.roundRect(lx, ly, boxW, boxH, 4);
        ctx.fill();
        ctx.strokeStyle = isSelected
          ? '#FFFFFF'
          : ev.phase === 'p_arrived'
          ? wavePalette.pStroke
          : 'rgba(148, 163, 184, 0.38)';
        ctx.lineWidth = isSelected ? 1.5 : 0.9;
        ctx.stroke();

        ctx.fillStyle =
          ev.phase === 's_arrived' && ev.estimatedScale >= 40 ? markerFg : '#F8FAFC';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(fullLabel, lx + 5, ly + boxH / 2 + 0.5);
      }
      ctx.restore();
    }

    // 7. Epicenter × Marker on top
    if (epiCanvas) {
      const [ex, ey] = epiCanvas;
      const sz = 9;
      ctx.save();
      // Subtle early-second pulse ring right at epicenter
      if (elapsedSec < 8) {
        const pulse = (elapsedSec % 2) / 2;
        ctx.beginPath();
        ctx.arc(ex, ey, 10 + pulse * 22, 0, Math.PI * 2);
        ctx.strokeStyle = wavePalette.epiColor;
        ctx.globalAlpha = 0.65 * (1 - pulse);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // High-contrast outline + cross
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(ex - sz, ey - sz);
      ctx.lineTo(ex + sz, ey + sz);
      ctx.moveTo(ex + sz, ey - sz);
      ctx.lineTo(ex - sz, ey + sz);
      ctx.stroke();

      ctx.strokeStyle = mapPalette.epicenterCore || wavePalette.epiColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ex - sz, ey - sz);
      ctx.lineTo(ex + sz, ey + sz);
      ctx.moveTo(ex + sz, ey - sz);
      ctx.lineTo(ex - sz, ey + sz);
      ctx.stroke();
      ctx.restore();
    }

    // 8. Clean Corner Telemetry HUD (Bottom-Left)
    ctx.save();
    const hudText = `T+${elapsedSec.toFixed(1)}s  ·  P ${Math.round(radii.pSurfaceRadiusKm)}km  ·  S ${Math.round(radii.sSurfaceRadiusKm)}km`;
    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    const hudW = ctx.measureText(hudText).width + 20;
    const hudX = 12;
    const hudY = cssH - 36;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.beginPath();
    ctx.roundRect(hudX, hudY, hudW, 24, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(hudText, hudX + 10, hudY + 12.5);
    ctx.restore();

    // 9. Compact Wave Legend (Top-Left)
    ctx.save();
    const pLabel = lang === 'en' ? 'P-Wave (Primary)' : lang === 'zh' ? 'P波（初动）' : lang === 'ko' ? 'P파 (초기미동)' : 'P波（初期微動）';
    const sLabel = lang === 'en' ? 'S-Wave (Shaking)' : lang === 'zh' ? 'S波（主要震动）' : lang === 'ko' ? 'S파 (주요동)' : 'S波（主要動）';
    ctx.font = '600 11px sans-serif';
    const legW = Math.max(ctx.measureText(pLabel).width, ctx.measureText(sLabel).width) + 42;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.80)';
    ctx.beginPath();
    ctx.roundRect(12, 12, legW, 44, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // P dashed swatch
    ctx.strokeStyle = wavePalette.pStroke;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.moveTo(20, 25);
    ctx.lineTo(38, 25);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#F1F5F9';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(pLabel, 44, 25.5);

    // S solid swatch
    ctx.strokeStyle = wavePalette.sStroke;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(20, 43);
    ctx.lineTo(38, 43);
    ctx.stroke();
    ctx.fillStyle = '#F1F5F9';
    ctx.fillText(sLabel, 44, 43.5);
    ctx.restore();

    ctx.restore();
  }, [colorVisionMode, elapsedSec, evaluations, event, framing, lang, selectedTargetId]);

  useEffect(() => {
    renderFrame();
  }, [renderFrame]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      renderFrame();
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, [renderFrame]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const tr = transformRef.current;
    if (!canvas || !tr) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const atlasX = (clickX - tr.offsetX) / tr.scale;
    const atlasY = (clickY - tr.offsetY) / tr.scale;
    const lonLat = unprojectJpnAtlasToLonLat(atlasX, atlasY);
    if (!lonLat) return;
    const [lon, lat] = lonLat;
    if (lat >= 20 && lat <= 48 && lon >= 122 && lon <= 152) {
      onMapClickCoordinate(Number(lat.toFixed(3)), Number(lon.toFixed(3)));
    }
  };

  const hintText =
    clickMode === 'place_epicenter'
      ? lang === 'en'
        ? 'Click anywhere on map to move epicenter'
        : lang === 'zh'
        ? '点击地图任意位置以移动震中'
        : lang === 'ko'
        ? '지도를 클릭하여 진앙 위치 변경'
        : '地図をクリックして震源位置を変更'
      : lang === 'en'
      ? 'Click anywhere on map to measure arrival time'
      : lang === 'zh'
      ? '点击地图任意位置以测量到达时间'
      : lang === 'ko'
      ? '지도를 클릭하여 임의 지점 도달 시간 측정'
      : '地図をクリックして任意地点の到達時間を計測';

  return (
    <div
      ref={containerRef}
      data-testid="seismic-wave-canvas-container"
      data-elapsed={elapsedSec.toFixed(1)}
      className="relative h-[420px] sm:h-[500px] lg:h-[560px] w-full overflow-hidden rounded-xl border border-[var(--nein-border)] bg-slate-950 select-none"
    >
      <canvas
        ref={canvasRef}
        data-testid="seismic-wave-canvas"
        onClick={handleClick}
        aria-label={
          lang === 'en'
            ? 'Interactive P-wave and S-wave seismic propagation map of Japan'
            : '日本列島 P波・S波 地震波伝播インタラクティブマップ'
        }
        className={`h-full w-full block ${
          clickMode === 'place_epicenter' ? 'cursor-crosshair' : 'cursor-pointer'
        }`}
      />
      <div className="pointer-events-none hidden sm:block absolute right-3 bottom-3 rounded-md border border-slate-700/70 bg-slate-900/80 px-2.5 py-1 text-[11px] font-medium text-slate-200">
        {hintText}
      </div>
    </div>
  );
}
