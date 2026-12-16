import assert from 'node:assert/strict';
import test from 'node:test';
import type { JMAQuake551 } from '../types/quake';
import {
  projectLonLatToJpnAtlas,
  unprojectJpnAtlasToLonLat,
} from './quakeMapGenerator';
import {
  MAJOR_JAPAN_OBSERVATION_CITIES,
  SEISMIC_WAVE_SCENARIOS,
  buildGeodesicCircleLonLat,
  buildMergedWaveTargets,
  buildWaveEventFromRecord,
  computeWaveVelocities,
  computeWavefrontRadiiKm,
  estimateJmaInstrumentalIntensity,
  evaluateAllTargets,
  evaluateTargetArrival,
  instrumentalIntensityToJmaScale,
} from './seismicWavePhysics';

test('P-wave velocity always exceeds S-wave velocity and scales with depth', () => {
  const shallow = computeWaveVelocities(10);
  const mid = computeWaveVelocities(50);
  const deep = computeWaveVelocities(150);

  assert.ok(shallow.vPKmPerSec > shallow.vSKmPerSec);
  assert.ok(mid.vPKmPerSec > mid.vSKmPerSec);
  assert.ok(deep.vPKmPerSec > deep.vSKmPerSec);

  assert.ok(mid.vPKmPerSec > shallow.vPKmPerSec);
  assert.ok(deep.vPKmPerSec > mid.vPKmPerSec);
});

test('surface wavefront emergence accounts for hypocenter depth', () => {
  const depth = 60;
  const atStart = computeWavefrontRadiiKm(1, depth);
  assert.equal(atStart.pEmerged, false);
  assert.equal(atStart.sEmerged, false);
  assert.equal(atStart.pSurfaceRadiusKm, 0);
  assert.equal(atStart.sSurfaceRadiusKm, 0);

  const afterPBeforeS = computeWavefrontRadiiKm(atStart.pSurfaceEmergenceSec + 2, depth);
  assert.equal(afterPBeforeS.pEmerged, true);
  assert.ok(afterPBeforeS.pSurfaceRadiusKm > 0);
  assert.equal(afterPBeforeS.sEmerged, false);

  const afterBoth = computeWavefrontRadiiKm(atStart.sSurfaceEmergenceSec + 10, depth);
  assert.equal(afterBoth.pEmerged, true);
  assert.equal(afterBoth.sEmerged, true);
  assert.ok(afterBoth.pSurfaceRadiusKm > afterBoth.sSurfaceRadiusKm);
});

test('estimated intensity decreases monotonically with distance and increases with magnitude', () => {
  const iClose = estimateJmaInstrumentalIntensity(7.3, 30, 20);
  const iMid = estimateJmaInstrumentalIntensity(7.3, 120, 20);
  const iFar = estimateJmaInstrumentalIntensity(7.3, 400, 20);

  assert.ok(iClose > iMid, `expected close (${iClose}) > mid (${iMid})`);
  assert.ok(iMid > iFar, `expected mid (${iMid}) > far (${iFar})`);

  const iSmall = estimateJmaInstrumentalIntensity(4.5, 40, 15);
  const iBig = estimateJmaInstrumentalIntensity(7.5, 40, 15);
  assert.ok(iBig > iSmall + 2.0);
});

test('JMA instrumental intensity maps accurately to official discrete scales', () => {
  assert.equal(instrumentalIntensityToJmaScale(0.2), 0);
  assert.equal(instrumentalIntensityToJmaScale(0.8), 10);
  assert.equal(instrumentalIntensityToJmaScale(2.1), 20);
  assert.equal(instrumentalIntensityToJmaScale(3.2), 30);
  assert.equal(instrumentalIntensityToJmaScale(4.1), 40);
  assert.equal(instrumentalIntensityToJmaScale(4.7), 45);
  assert.equal(instrumentalIntensityToJmaScale(5.2), 50);
  assert.equal(instrumentalIntensityToJmaScale(5.7), 55);
  assert.equal(instrumentalIntensityToJmaScale(6.2), 60);
  assert.equal(instrumentalIntensityToJmaScale(6.8), 70);
});

test('target arrival transitions through pending -> p_arrived -> s_arrived', () => {
  const tokyoEvent = SEISMIC_WAVE_SCENARIOS[0]; // Tokyo Bay M7.3
  const osaka = MAJOR_JAPAN_OBSERVATION_CITIES.find((c) => c.id === 'city_osaka')!;
  const tokyo = MAJOR_JAPAN_OBSERVATION_CITIES.find((c) => c.id === 'city_tokyo')!;

  const tokyoEval = evaluateTargetArrival(tokyoEvent, tokyo, 15);
  assert.equal(tokyoEval.phase, 's_arrived');
  assert.ok(tokyoEval.estimatedScale >= 50, `Tokyo should feel strong shaking (got ${tokyoEval.estimatedScale})`);

  const osakaEarly = evaluateTargetArrival(tokyoEvent, osaka, 10);
  assert.equal(osakaEarly.phase, 'pending');
  assert.ok(osakaEarly.remainingToPSec > 0);
  assert.ok(osakaEarly.remainingToSSec > osakaEarly.remainingToPSec);
  assert.ok(osakaEarly.spLeadTimeSec > 30);

  const osakaDuringP = evaluateTargetArrival(tokyoEvent, osaka, osakaEarly.pArrivalSec + 5);
  assert.equal(osakaDuringP.phase, 'p_arrived');
  assert.equal(osakaDuringP.remainingToPSec, 0);
  assert.ok(osakaDuringP.remainingToSSec > 0);

  const osakaAfterS = evaluateTargetArrival(tokyoEvent, osaka, osakaEarly.sArrivalSec + 5);
  assert.equal(osakaAfterS.phase, 's_arrived');
  assert.equal(osakaAfterS.remainingToSSec, 0);
});

test('unprojectJpnAtlasToLonLat accurately inverts projectLonLatToJpnAtlas across Japan', () => {
  const coords: [number, number][] = [
    [139.6917, 35.6895], // Tokyo
    [141.3545, 43.0618], // Sapporo
    [135.5023, 34.6937], // Osaka
    [127.6809, 26.2124], // Naha
  ];

  for (const [lon, lat] of coords) {
    const projected = projectLonLatToJpnAtlas(lon, lat);
    assert.ok(projected, 'projected point must exist');
    const inverted = unprojectJpnAtlasToLonLat(projected[0], projected[1]);
    assert.ok(inverted, 'inverted point must exist');
    assert.ok(Math.abs(inverted[0] - lon) < 0.02, `lon drift too large for ${lon}: ${inverted[0]}`);
    assert.ok(Math.abs(inverted[1] - lat) < 0.02, `lat drift too large for ${lat}: ${inverted[1]}`);
  }
});

test('buildWaveEventFromRecord parses valid 551 records and rejects missing coordinates', () => {
  const validRecord: JMAQuake551 = {
    id: 'q-100',
    code: 551,
    time: '2026/12/15 12:00:00',
    issue: { source: 'JMA', time: '2026/12/15 12:01:00', type: 'DetailScale' },
    earthquake: {
      time: '2026/12/15 11:59:45',
      hypocenter: {
        name: '千葉県東方沖',
        latitude: 35.5,
        longitude: 140.9,
        depth: 30,
        magnitude: 5.4,
      },
      maxScale: 40,
      domesticTsunami: 'None',
    },
    points: [],
  };

  const ev = buildWaveEventFromRecord(validRecord);
  assert.ok(ev);
  assert.equal(ev.magnitude, 5.4);
  assert.equal(ev.depthKm, 30);
  assert.equal(ev.name.ja, '千葉県東方沖');

  const invalidRecord: JMAQuake551 = {
    ...validRecord,
    id: 'q-invalid',
    earthquake: {
      ...validRecord.earthquake,
      hypocenter: {
        name: '不明',
        latitude: -200,
        longitude: -200,
        depth: -1,
        magnitude: -1,
      },
    },
  };
  assert.equal(buildWaveEventFromRecord(invalidRecord), null);
});

test('buildMergedWaveTargets orders custom pin, watchlist, then major cities without duplicates', () => {
  const targets = buildMergedWaveTargets(
    [
      {
        id: '130000',
        officeCode: '130000',
        areaCode: '130010',
        label: '東京都（東京）',
        prefectureName: '東京都',
        lat: 35.6895,
        lon: 139.6917,
        notifyEnabled: true,
      },
    ],
    null,
    { latitude: 35.1, longitude: 137.0 },
  );

  assert.equal(targets[0].kind, 'custom');
  assert.equal(targets[1].kind, 'watchlist');
  // Duplicate major city 'Tokyo' should be deduplicated because Watchlist already covers Tokyo
  assert.equal(targets.some((t) => t.id === 'city_tokyo'), false);

  const sorted = evaluateAllTargets(SEISMIC_WAVE_SCENARIOS[0], targets, 20);
  assert.equal(sorted[0].target.kind, 'custom');
  assert.equal(sorted[1].target.kind, 'watchlist');
});

test('buildGeodesicCircleLonLat generates closed ring of valid coordinates', () => {
  const ring = buildGeodesicCircleLonLat(35.6895, 139.6917, 150, 36);
  assert.equal(ring.length, 37);
  for (const [lon, lat] of ring) {
    assert.ok(lon > 136 && lon < 143);
    assert.ok(lat > 33 && lat < 38);
  }
});
