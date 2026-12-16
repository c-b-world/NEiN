import assert from 'node:assert/strict';
import test from 'node:test';
import type { JMAQuake551 } from '../types/quake';
import {
  computeAutoZoomBounds,
  extractDetailedObservationPoints,
  planIntensityMarkerLayout,
  resolveObservationPointCoords,
} from './quakeDetailedIntensity';
import { MAP_VERIFICATION_SAMPLES, sanitizeMapGeneratorSettings } from './quakeMapGenerator';

test('resolveObservationPointCoords resolves standard cities, disambiguated towns, designated wards, and airports', () => {
  const urakawa = resolveObservationPointCoords('01', '浦河町潮見');
  assert.ok(urakawa);
  assert.ok(urakawa.coords[0] > 480 && urakawa.coords[1] < 220);

  const mori = resolveObservationPointCoords('01', '渡島森町上台町');
  assert.ok(mori);

  const sendaiWard = resolveObservationPointCoords('04', '仙台青葉区大倉');
  assert.ok(sendaiWard);

  const airport = resolveObservationPointCoords('04', '仙台空港');
  assert.ok(airport);

  const naha = resolveObservationPointCoords('47', '那覇市樋川');
  assert.ok(naha);
  assert.ok(naha.coords[1] > 520);
});

test('extractDetailedObservationPoints sorts strongest scale first, spreads same-city stations, and ignores invalid scales', () => {
  const sample = MAP_VERIFICATION_SAMPLES[0].quake!;
  const pts = extractDetailedObservationPoints(sample);
  assert.ok(pts.length >= 60, `Expected dense sample points, got ${pts.length}`);
  assert.equal(pts[0].scale, 70);
  assert.equal(pts[pts.length - 1].scale, 10);

  // Verify multiple stations in same city spread deterministically rather than collapsing
  const synthetic: JMAQuake551 = {
    id: 'multi-urakawa',
    code: 551,
    time: '2026/12/11 12:00:00',
    earthquake: {
      time: '2026/12/11 11:59:00',
      maxScale: 40,
      domesticTsunami: 'None',
      hypocenter: { name: '浦河沖', latitude: 42.1, longitude: 142.8, depth: 50, magnitude: 4.9 },
    },
    issue: { source: '気象庁', time: '2026/12/11 12:00:00', type: 'DetailScale' },
    points: [
      { pref: '北海道', addr: '浦河町潮見', isArea: false, scale: 40 },
      { pref: '北海道', addr: '浦河町築地', isArea: false, scale: 30 },
      { pref: '北海道', addr: '浦河町野深', isArea: false, scale: 20 },
      { pref: '北海道', addr: '浦河町無効', isArea: false, scale: -1 },
    ],
  };
  const mPts = extractDetailedObservationPoints(synthetic);
  assert.equal(mPts.length, 3);
  assert.notEqual(
    `${mPts[0].x},${mPts[0].y}`,
    `${mPts[1].x},${mPts[1].y}`,
  );
});

test('planIntensityMarkerLayout maintains non-overlapping badges while packing dense micro-dots underneath', () => {
  const sample = MAP_VERIFICATION_SAMPLES[0].quake!;
  const pts = extractDetailedObservationPoints(sample);

  const densePlan = planIntensityMarkerLayout({
    points: pts,
    toScreen: (x, y) => [x * 1.4, y * 1.4],
    clipRect: { x: 0, y: 0, w: 1080, h: 1080 },
    unit: 1,
    density: 'dense',
  });
  const ultraPlan = planIntensityMarkerLayout({
    points: pts,
    toScreen: (x, y) => [x * 1.4, y * 1.4],
    clipRect: { x: 0, y: 0, w: 1080, h: 1080 },
    unit: 1,
    density: 'ultra',
  });

  assert.ok(densePlan.badges.length > 0);
  assert.ok(densePlan.dots.length > 0, 'Dense Kanto cluster should produce secondary micro-dots underneath badges');
  assert.ok(
    ultraPlan.badges.length >= densePlan.badges.length,
    'Ultra density should place at least as many badges as dense mode',
  );

  // Verify zero overlapping Tier-1 badges (pairwise distance >= badgeMinDist - epsilon)
  for (let i = 0; i < densePlan.badges.length; i++) {
    for (let j = i + 1; j < densePlan.badges.length; j++) {
      const dx = densePlan.badges[i].screenX - densePlan.badges[j].screenX;
      const dy = densePlan.badges[i].screenY - densePlan.badges[j].screenY;
      const dist = Math.hypot(dx, dy);
      assert.ok(dist >= 15.0, `Badges overlapped at distance ${dist}`);
    }
  }

  // Verify strongest intensity badge (scale 70) is preserved and painted last (on top)
  assert.equal(densePlan.badges[densePlan.badges.length - 1].point.scale, 70);
});

test('computeAutoZoomBounds centers near the epicenter, crops unrelated regions, and defaults mapFraming to auto_zoom', () => {
  const okiSample = MAP_VERIFICATION_SAMPLES[1].quake!;
  const pts = extractDetailedObservationPoints(okiSample);
  const okiEpi = { latitude: 26.35, longitude: 127.95 };
  const zoom = computeAutoZoomBounds(
    pts,
    okiEpi,
    { minX: 160, maxX: 670, minY: 10, maxY: 485 },
  );
  assert.ok(zoom.maxX - zoom.minX >= 92);
  assert.ok(zoom.maxY > 520, 'Okinawa auto-zoom should include Nansei/Okinawa coordinates');
  assert.ok(zoom.minY > 250, 'Okinawa-Kyushu auto-zoom should crop out distant Tohoku / Hokkaido');

  // Verify epicenter sits near the center of the zoomed viewport for a Kanto/mainland quake
  const mainSample = MAP_VERIFICATION_SAMPLES[0].quake!;
  const mainPts = extractDetailedObservationPoints(mainSample);
  const hypo = mainSample.earthquake!.hypocenter!;
  const mainZoom = computeAutoZoomBounds(
    mainPts,
    { latitude: hypo.latitude, longitude: hypo.longitude },
    { minX: 158, maxX: 662, minY: -4, maxY: 534 },
    { aspectRatio: 16 / 9 },
  );
  const width = mainZoom.maxX - mainZoom.minX;
  const height = mainZoom.maxY - mainZoom.minY;
  assert.ok(width > height * 1.3, '16:9 aspect ratio should widen zoom bounds horizontally');
  assert.ok(mainZoom.maxY < 500, 'Mainland zoom should crop out Okinawa');
  const epiProj = resolveObservationPointCoords('13', '千代田区大手町')!.coords;
  const relX = (epiProj[0] - mainZoom.minX) / width;
  const relY = (epiProj[1] - mainZoom.minY) / height;
  assert.ok(relX >= 0.25 && relX <= 0.75, `Epicenter X should be centered (got ${relX.toFixed(2)})`);
  assert.ok(relY >= 0.25 && relY <= 0.75, `Epicenter Y should be centered (got ${relY.toFixed(2)})`);

  // Verify EEW-only mode (empty points, extraCoords + epicenter) zooms tightly rather than nationwide
  const eewZoom = computeAutoZoomBounds(
    [],
    { latitude: 35.65, longitude: 139.75 },
    { minX: 158, maxX: 662, minY: -4, maxY: 534 },
    { extraCoords: [[460, 315], [472, 318], [452, 322]] },
  );
  assert.ok(eewZoom.maxX - eewZoom.minX < 240, 'EEW-only auto-zoom should focus tightly around target region');

  const sanitized = sanitizeMapGeneratorSettings({
    showDetailedIntensity: false,
    intensityDensity: 'ultra',
    mapFraming: 'nationwide',
  });
  assert.equal(sanitized.showDetailedIntensity, false);
  assert.equal(sanitized.intensityDensity, 'ultra');
  assert.equal(sanitized.mapFraming, 'nationwide');

  const defaults = sanitizeMapGeneratorSettings({});
  assert.equal(defaults.showDetailedIntensity, true);
  assert.equal(defaults.intensityDensity, 'dense');
  assert.equal(defaults.mapFraming, 'auto_zoom');
});
