import assert from 'node:assert/strict';
import test from 'node:test';
import type { EEW556, JMAQuake551 } from '../types/quake';
import {
  DISASTER_GLOSSARY,
  buildEasyJapaneseForEEW,
  buildEasyJapaneseForQuake,
  buildEasyJapaneseForWeatherWarning,
  tokenizeAssistText,
} from './easyJapanese';

test('DISASTER_GLOSSARY contains >=14 required disaster terms with official citations', () => {
  assert.ok(DISASTER_GLOSSARY.length >= 14);
  const terms = new Set(DISASTER_GLOSSARY.map((e) => e.term));
  for (const required of [
    '震度',
    'マグニチュード',
    '震源',
    '震央',
    '長周期地震動',
    '緊急地震速報',
    '津波注意報',
    '津波警報',
    '大津波警報',
    '特別警報',
    '線状降水帯',
    '土砂災害警戒情報',
    '噴火警戒レベル',
    'キキクル',
  ]) {
    assert.ok(terms.has(required), `Missing required glossary term: ${required}`);
  }
  for (const entry of DISASTER_GLOSSARY) {
    assert.ok(entry.sourceUrl.startsWith('https://'));
    assert.ok(entry.easyExplanation.ja.length > 10);
    assert.ok(entry.easyExplanation.en.length > 10);
  }
});

test('tokenizeAssistText adds verified furigana and never fabricates readings for unknown kanji', () => {
  const tokens = tokenizeAssistText('相模湾で大津波警報と未知地名市を確認', 'places_and_terms', true);
  const sagami = tokens.find((t) => t.text === '相模湾');
  assert.equal(sagami?.reading, 'さがみわん');

  // Longest match ensures 大津波警報 matches whole term instead of splitting
  const majorTsunami = tokens.find((t) => t.text === '大津波警報');
  assert.equal(majorTsunami?.reading, 'おおつなみけいほう');
  assert.equal(majorTsunami?.glossaryId, 'major_tsunami_warning');

  // Unknown place name must NOT receive any guessed reading
  const unknownToken = tokens.find((t) => t.text.includes('未知地名市'));
  assert.ok(unknownToken);
  assert.equal(unknownToken.reading, undefined);
});

test('buildEasyJapaneseForQuake preserves exact intensity, depth, magnitude, and place', () => {
  const quake: JMAQuake551 = {
    id: 'q1',
    code: 551,
    time: '2026/05/01 12:34:00',
    earthquake: {
      domesticTsunami: 'None',
      maxScale: 45,
      time: '2026/05/01 12:30:00',
      hypocenter: {
        name: '相模湾',
        depth: 30,
        magnitude: 5.4,
        latitude: 35.2,
        longitude: 139.3,
      },
    },
    issue: { source: '気象庁', time: '2026/05/01 12:34:00', type: 'DetailScale' },
  };

  const res = buildEasyJapaneseForQuake(quake);
  assert.equal(res.isSimplified, true);
  assert.ok(res.simplified.includes('相模湾（さがみわん）'));
  assert.ok(res.simplified.includes('震度5弱（しんど5じゃく）'));
  assert.ok(res.simplified.includes('地下約30km'));
  assert.ok(res.simplified.includes('M5.4'));
  assert.ok(res.original.includes('震源地：相模湾'));
});

test('buildEasyJapaneseForEEW and WeatherWarning produce accurate safe notices', () => {
  const eew: EEW556 = {
    id: 'e1',
    code: 556,
    time: '2026/05/01 12:30:00',
    cancelled: false,
    issue: { eventId: 'evt1', serial: '2', time: '2026/05/01 12:30:00' },
    earthquake: {
      originTime: '2026/05/01 12:29:50',
      hypocenter: { name: '能登半島沖', depth: 10, magnitude: 6.8, latitude: 37.5, longitude: 137.2 },
    },
    areas: [{ pref: '石川県', name: '石川県能登', scaleFrom: 50, scaleTo: 60 }],
  };
  const eewRes = buildEasyJapaneseForEEW(eew);
  assert.ok(eewRes.simplified.includes('能登半島沖（のとはんとうおき）'));
  assert.ok(eewRes.simplified.includes('石川県（いしかわけん）'));

  const wxRes = buildEasyJapaneseForWeatherWarning({
    areaName: '鹿児島県',
    warningNames: ['大雨特別警報', '土砂災害警戒情報'],
    hasSpecialWarning: true,
  });
  assert.ok(wxRes.simplified.includes('特別警報'));
  assert.ok(wxRes.simplified.includes('鹿児島県（かごしまけん）'));
});
