import test from 'node:test';
import assert from 'node:assert/strict';
import type { EEW556, JMAQuake551, JMATsunami552, P2PQuakeRecord, Userquake561 } from '../types/quake';
import {
  DEFAULT_MAP_GENERATOR_SETTINGS,
  INTENSITY_COLOR_MAP,
  MAP_BASE_COLORS,
  PREFECTURE_META,
  VALID_INTENSITY_SCALES,
  areSameEarthquakeEvent,
  buildMapRenderDocument,
  computeAutoGenFingerprint,
  detectNewMapTriggerRecord,
  extractEewWarningPrefectures,
  extractObservedPrefectureScales,
  getIntensityMapColor,
  getMapImageCopy,
  getMapTriggerRevisionKey,
  isMapImageTriggerRecord,
  projectLonLatToJpnAtlas,
  resolveOptimalMapMode,
  resolveOutputDimensions,
  resolvePrefectureCode,
  sanitizeMapGeneratorSettings,
} from './quakeMapGenerator';

test('Section 03 & 05: fixed intensity hex palette and EEW color match specification exactly', () => {
  assert.equal(INTENSITY_COLOR_MAP[10], '#A9B5C5');
  assert.equal(INTENSITY_COLOR_MAP[20], '#6495ED');
  assert.equal(INTENSITY_COLOR_MAP[30], '#44C9BF');
  assert.equal(INTENSITY_COLOR_MAP[40], '#F5DB43');
  assert.equal(INTENSITY_COLOR_MAP[45], '#FFAC32');
  assert.equal(INTENSITY_COLOR_MAP[50], '#FF7928');
  assert.equal(INTENSITY_COLOR_MAP[55], '#F04444');
  assert.equal(INTENSITY_COLOR_MAP[60], '#C51C56');
  assert.equal(INTENSITY_COLOR_MAP[70], '#831BAF');
  assert.equal(VALID_INTENSITY_SCALES.length, 9);
  assert.equal(getIntensityMapColor(0), null);
  assert.equal(getIntensityMapColor(-1), null);
  assert.equal(MAP_BASE_COLORS.eewWarningFill, '#FF4545');
  assert.equal(MAP_BASE_COLORS.ocean, '#52578E');
  assert.equal(MAP_BASE_COLORS.landUncolored, '#B2B2B2');
});

test('Section 02: all 47 Japanese prefectures resolve cleanly across full, short, code, and localized forms', () => {
  assert.equal(PREFECTURE_META.length, 47);
  for (const pref of PREFECTURE_META) {
    assert.equal(resolvePrefectureCode(pref.code), pref.code);
    assert.equal(resolvePrefectureCode(pref.fullJa), pref.code);
    assert.equal(resolvePrefectureCode(pref.shortJa), pref.code);
    assert.equal(resolvePrefectureCode(pref.en), pref.code);
  }
  assert.equal(resolvePrefectureCode('東京都２３区'), '13');
  assert.equal(resolvePrefectureCode('茨城県南部'), '08');
  assert.equal(resolvePrefectureCode('沖縄県'), '47');
  assert.equal(resolvePrefectureCode('不明地域'), null);
});

test('Section 04: extractObservedPrefectureScales computes max per prefecture and leaves unobserved prefectures uncolored', () => {
  const quake: JMAQuake551 = {
    id: 'q-max-test',
    code: 551,
    time: '2026/12/11 10:00:00',
    earthquake: {
      domesticTsunami: 'None',
      maxScale: 40,
      time: '2026/12/11 09:58:00',
      hypocenter: {
        name: '千葉県北西部',
        latitude: 35.7,
        longitude: 140.1,
        depth: 60,
        magnitude: 5.1,
      },
    },
    issue: { source: '気象庁', time: '2026/12/11 10:00:00', type: 'DetailScale' },
    points: [
      { pref: '東京都', addr: '新宿区', isArea: false, scale: 20 },
      { pref: '東京都', addr: '千代田区', isArea: false, scale: 40 },
      { pref: '東京都', addr: '八王子市', isArea: false, scale: 30 },
      { pref: '千葉県', addr: '千葉市', isArea: false, scale: 30 },
      { pref: '埼玉県', addr: 'さいたま市', isArea: false, scale: -1 }, // Invalid/unknown must be ignored
    ],
  };

  const extracted = extractObservedPrefectureScales(quake);
  assert.equal(extracted.prefMaxScale['13'], 40); // Tokyo max of 20, 40, 30 -> 40
  assert.equal(extracted.prefMaxScale['12'], 30); // Chiba
  assert.equal(extracted.prefMaxScale['11'], undefined); // Unknown scale ignored, NOT 0
  assert.equal(extracted.prefMaxScale['01'], undefined); // Hokkaido unobserved -> uncolored
  assert.equal(extracted.observedPrefCount, 2);
  assert.equal(extracted.overallMaxScale, 40);
});

test('Section 05: extractEewWarningPrefectures uses only official areas and clears regions on cancellation', () => {
  const activeEew: EEW556 = {
    id: 'eew-1',
    code: 556,
    time: '2026/12/11 11:00:00',
    cancelled: false,
    earthquake: {
      originTime: '2026/12/11 10:59:50',
      hypocenter: { name: '東京湾', latitude: 35.5, longitude: 139.9, depth: 40, magnitude: 6.8 },
    },
    areas: [
      { pref: '東京', name: '東京都２３区', scaleFrom: 55, scaleTo: 99 },
      { pref: '神奈川', name: '神奈川県東部', scaleFrom: 50, scaleTo: 99 },
    ],
    issue: { eventId: 'evt-1', serial: '2', time: '2026/12/11 11:00:00' },
  };

  const res = extractEewWarningPrefectures(activeEew);
  assert.deepEqual(res.warningPrefCodes.sort(), ['13', '14']);
  assert.equal(res.hasSubRegionTargets, true);
  assert.equal(res.isCancelled, false);
  assert.equal(res.predictedMaxScale, 55);

  // Cancellation must clear warning areas
  const cancelledRes = extractEewWarningPrefectures({ ...activeEew, cancelled: true });
  assert.deepEqual(cancelledRes.warningPrefCodes, []);
  assert.equal(cancelledRes.isCancelled, true);

  // Missing areas must NEVER be guessed from hypocenter
  const emptyAreasRes = extractEewWarningPrefectures({ ...activeEew, areas: [] });
  assert.deepEqual(emptyAreasRes.warningPrefCodes, []);
});

test('Section 06: areSameEarthquakeEvent pairs matching quake+EEW and rejects unrelated events', () => {
  const quake: JMAQuake551 = {
    id: 'q-same',
    code: 551,
    time: '2026/12/11 12:02:00',
    earthquake: {
      maxScale: 50,
      time: '2026/12/11 12:00:00',
      hypocenter: { name: '茨城県南部', latitude: 36.1, longitude: 140.0, depth: 50, magnitude: 5.9 },
    },
    issue: { source: '気象庁', time: '2026/12/11 12:02:00', type: 'DetailScale' },
    points: [{ pref: '茨城県', addr: '水戸市', isArea: false, scale: 50 }],
  };

  const matchingEew: EEW556 = {
    id: 'eew-same',
    code: 556,
    time: '2026/12/11 12:00:15',
    cancelled: false,
    earthquake: {
      originTime: '2026/12/11 12:00:03',
      hypocenter: { name: '茨城県南部', latitude: 36.15, longitude: 140.02, depth: 50, magnitude: 6.0 },
    },
    areas: [{ pref: '茨城', name: '茨城県南部', scaleFrom: 50, scaleTo: 99 }],
    issue: { eventId: 'evt-same', serial: '3', time: '2026/12/11 12:00:15' },
  };

  const differentTimeEew: EEW556 = {
    ...matchingEew,
    id: 'eew-diff-time',
    earthquake: {
      ...matchingEew.earthquake!,
      originTime: '2026/12/11 12:15:00',
    },
  };

  const differentPlaceEew: EEW556 = {
    ...matchingEew,
    id: 'eew-diff-place',
    earthquake: {
      originTime: '2026/12/11 12:00:05',
      hypocenter: { name: '熊本県熊本地方', latitude: 32.8, longitude: 130.7, depth: 10, magnitude: 5.5 },
    },
  };

  const testFlagMismatchEew: EEW556 = {
    ...matchingEew,
    id: 'eew-test-only',
    isTest: true,
  };

  assert.equal(areSameEarthquakeEvent(quake, matchingEew), true);
  assert.equal(areSameEarthquakeEvent(quake, differentTimeEew), false);
  assert.equal(areSameEarthquakeEvent(quake, differentPlaceEew), false);
  assert.equal(areSameEarthquakeEvent(quake, testFlagMismatchEew), false);
});

test('Sections 09, 10, 12, 14: settings sanitization, dimensions, projection, status & 4-language copy', () => {
  const s = sanitizeMapGeneratorSettings({
    resolutionPreset: '3840x2160',
    paddingPx: 999,
    backgroundColor: 'invalid-color',
    imageLang: 'ko',
  });
  assert.equal(s.resolutionPreset, '3840x2160');
  assert.equal(s.paddingPx, 120);
  assert.equal(s.backgroundColor, MAP_BASE_COLORS.ocean);
  assert.deepEqual(resolveOutputDimensions(s), { width: 3840, height: 2160 });

  const customDim = resolveOutputDimensions({
    ...DEFAULT_MAP_GENERATOR_SETTINGS,
    resolutionPreset: 'custom',
    aspectRatio: '16:9',
    customWidth: 1600,
    customHeight: 1000,
  });
  assert.deepEqual(customDim, { width: 1600, height: 900 });

  // Projection maps Tokyo & Naha cleanly into jpn-atlas coordinates
  const tokyoPt = projectLonLatToJpnAtlas(139.692, 35.689);
  const nahaPt = projectLonLatToJpnAtlas(127.681, 26.212);
  assert.ok(tokyoPt && tokyoPt[0] > 440 && tokyoPt[0] < 480 && tokyoPt[1] > 300 && tokyoPt[1] < 330);
  assert.ok(nahaPt && nahaPt[0] > 120 && nahaPt[0] < 170 && nahaPt[1] > 550 && nahaPt[1] < 600);

  // Correction & fingerprint change detection
  const baseQuake: JMAQuake551 = {
    id: 'q-corr',
    code: 551,
    time: '2026/12/11 13:00:00',
    earthquake: {
      maxScale: 30,
      time: '2026/12/11 12:58:00',
      hypocenter: { name: '宮城県沖', latitude: 38.3, longitude: 141.6, depth: 50, magnitude: 4.6 },
    },
    issue: { source: '気象庁', time: '2026/12/11 13:00:00', type: 'DetailScale', correct: 'None' },
    points: [{ pref: '宮城県', addr: '石巻市', isArea: false, scale: 30 }],
  };
  const correctedQuake: JMAQuake551 = {
    ...baseQuake,
    issue: { ...baseQuake.issue, correct: 'ScaleAndDestination' },
  };
  const fp1 = computeAutoGenFingerprint(baseQuake, 'observed', DEFAULT_MAP_GENERATOR_SETTINGS, 'ja');
  const fp2 = computeAutoGenFingerprint(correctedQuake, 'observed', DEFAULT_MAP_GENERATOR_SETTINGS, 'ja');
  assert.notEqual(fp1, fp2);

  const doc = buildMapRenderDocument({
    primaryRecord: correctedQuake,
    records: [correctedQuake],
    lang: 'ja',
  });
  assert.equal(doc.isCorrected, true);
  assert.equal(doc.statusState, 'corrected');

  for (const lang of ['ja', 'en', 'zh', 'ko'] as const) {
    const copy = getMapImageCopy(lang);
    assert.ok(copy.trainingBanner.length > 5);
    assert.ok(copy.disclaimerLine.length > 10);
    assert.ok(copy.watermarkText.includes('IDIO'));
  }
});

test('Special map image update rule: triggers ONLY on new/updated 551 or 556 and strictly ignores 561 userquakes & unchanged polls', () => {
  const initialQuake: JMAQuake551 = {
    id: 'q-initial',
    code: 551,
    time: '2026/12/11 14:00:00',
    earthquake: {
      maxScale: 30,
      time: '2026/12/11 13:58:00',
      hypocenter: { name: '茨城県沖', latitude: 36.4, longitude: 140.9, depth: 40, magnitude: 4.5 },
    },
    issue: { source: '気象庁', time: '2026/12/11 14:00:00', type: 'DetailScale' },
    points: [{ pref: '茨城県', addr: '水戸市', isArea: false, scale: 30 }],
  };

  const userquake561: Userquake561 = {
    id: 'uq-new-1',
    code: 561,
    time: '2026/12/11 14:01:00',
    area: 415,
  };

  const tsunami552: JMATsunami552 = {
    id: 'ts-1',
    code: 552,
    time: '2026/12/11 14:01:30',
    cancelled: false,
    issue: { source: '気象庁', time: '2026/12/11 14:01:30', type: 'Focus' },
    areas: [],
  };

  const newQuake551: JMAQuake551 = {
    id: 'q-new-2',
    code: 551,
    time: '2026/12/11 14:05:00',
    earthquake: {
      maxScale: 40,
      time: '2026/12/11 14:03:00',
      hypocenter: { name: '千葉県東方沖', latitude: 35.6, longitude: 140.9, depth: 30, magnitude: 5.0 },
    },
    issue: { source: '気象庁', time: '2026/12/11 14:05:00', type: 'DetailScale' },
    points: [{ pref: '千葉県', addr: '銚子市', isArea: false, scale: 40 }],
  };

  const newEew556: EEW556 = {
    id: 'eew-new-3',
    code: 556,
    time: '2026/12/11 14:06:00',
    cancelled: false,
    earthquake: {
      originTime: '2026/12/11 14:05:50',
      hypocenter: { name: '東京湾', latitude: 35.5, longitude: 139.9, depth: 50, magnitude: 6.4 },
    },
    areas: [{ pref: '東京', name: '東京都２３区', scaleFrom: 50, scaleTo: 99 }],
    issue: { eventId: 'evt-99', serial: '1', time: '2026/12/11 14:06:00' },
  };

  assert.equal(isMapImageTriggerRecord(initialQuake), true);
  assert.equal(isMapImageTriggerRecord(newEew556), true);
  assert.equal(isMapImageTriggerRecord(userquake561), false);
  assert.equal(isMapImageTriggerRecord(tsunami552), false);

  const known = new Set<string>([getMapTriggerRevisionKey(initialQuake)]);

  // Unchanged poll -> null
  assert.equal(detectNewMapTriggerRecord([initialQuake], known), null);

  // Incoming 561 userquake (地震感知情報) and 552 tsunami -> MUST return null (do NOT change map image)
  const withUserquakeOnly: P2PQuakeRecord[] = [userquake561, tsunami552, initialQuake];
  assert.equal(detectNewMapTriggerRecord(withUserquakeOnly, known), null);

  // Incoming new 551 earthquake -> MUST trigger
  const withNewQuake: P2PQuakeRecord[] = [newQuake551, userquake561, initialQuake];
  const detectedQuake = detectNewMapTriggerRecord(withNewQuake, known);
  assert.equal(detectedQuake?.id, newQuake551.id);
  known.add(getMapTriggerRevisionKey(newQuake551));
  assert.equal(detectNewMapTriggerRecord(withNewQuake, known), null);

  // Incoming new 556 EEW -> MUST trigger and choose 'eew' mode
  const withNewEew: P2PQuakeRecord[] = [newEew556, newQuake551, userquake561, initialQuake];
  const detectedEew = detectNewMapTriggerRecord(withNewEew, known);
  assert.equal(detectedEew?.id, newEew556.id);
  assert.equal(resolveOptimalMapMode(newEew556, withNewEew), 'eew');
  known.add(getMapTriggerRevisionKey(newEew556));

  // Follow-up serial on same EEW -> MUST trigger update
  const eewSerial2: EEW556 = {
    ...newEew556,
    issue: { ...newEew556.issue, serial: '2' },
  };
  assert.equal(detectNewMapTriggerRecord([eewSerial2, newQuake551], known)?.id, eewSerial2.id);
});

