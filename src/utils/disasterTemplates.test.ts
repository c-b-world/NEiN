import assert from 'node:assert/strict';
import test from 'node:test';
import type { JmaXmlBulletin, TyphoonActiveInfo, VolcanoLocationEntry } from '../types/disaster';
import type { JapanWeatherOffice, JmaWarningBundle } from '../types/weather';
import {
  buildManualTemplate,
  buildTemplatesFromBulletins,
  buildTemplatesFromTyphoons,
  buildTemplatesFromVolcanoes,
  buildTemplatesFromWarnings,
  classifyWarningGenre,
  formatTemplateDateTime,
  mergeGeneratedTemplates,
} from './disasterTemplates';

const NOW = new Date('2026-12-26T04:36:00Z'); // 13:36 JST

const OFFICE: JapanWeatherOffice = {
  officeCode: '310000',
  name: '鳥取県',
  prefectureName: '鳥取県',
  regionGroup: 'chugoku',
  defaultAreaCode: '310010',
  amedasId: '69122',
  stationName: '鳥取',
  lat: 35.4867,
  lon: 134.2383,
};

function warningBundle(): JmaWarningBundle {
  return {
    meta: {
      status: 'ok',
      sourceName: '気象庁',
      publishedAt: '2026-12-26T04:22:00Z',
      fetchedAt: NOW,
      isStale: false,
      staleReason: null,
      errorMessage: null,
      dataKind: 'official_warning',
    },
    publishingOffice: '鳥取地方気象台',
    headlineText: '米子地区の山地では、大規模な交通障害のおそれが高まっています。',
    areaGroups: [],
    activeSpecialWarnings: [],
    activeWarnings: [
      {
        code: '06',
        name: '大雪警報',
        level: 'warning',
        status: '発表',
        areaCode: '3120200',
        areaName: '米子地区の山地',
      },
      {
        code: '06',
        name: '大雪警報',
        level: 'warning',
        status: '継続',
        areaCode: '3120100',
        areaName: '鳥取地区の山地',
      },
    ],
    activeAdvisories: [
      {
        code: '12',
        name: '大雪注意報',
        level: 'advisory',
        status: '発表',
        areaCode: '3120300',
        areaName: '倉吉地区',
      },
    ],
  };
}

test('formatTemplateDateTime renders JST', () => {
  assert.equal(formatTemplateDateTime('2026-12-26T04:22:00Z'), '2026年12月26日13時22分');
  assert.equal(formatTemplateDateTime(null), null);
  assert.equal(formatTemplateDateTime('not-a-date'), null);
});

test('classifyWarningGenre maps warning names to genres', () => {
  assert.equal(classifyWarningGenre('大雪警報'), 'heavy_snow');
  assert.equal(classifyWarningGenre('暴風雪警報'), 'heavy_snow');
  assert.equal(classifyWarningGenre('大雨特別警報'), 'heavy_rain');
  assert.equal(classifyWarningGenre('洪水警報'), 'heavy_rain');
  assert.equal(classifyWarningGenre('暴風警報'), 'storm_wave');
  assert.equal(classifyWarningGenre('高潮警報'), 'storm_wave');
  assert.equal(classifyWarningGenre('土砂災害警戒情報'), 'landslide');
  assert.equal(classifyWarningGenre('雷注意報'), null);
});

test('warnings auto-fill one template per warning, advisories excluded by default', () => {
  const templates = buildTemplatesFromWarnings({
    office: OFFICE,
    warning: warningBundle(),
    now: NOW,
  });
  assert.equal(templates.length, 1);
  const [snow] = templates;
  assert.equal(snow.genreId, 'heavy_snow');
  assert.match(snow.text, /【大雪警報｜鳥取県】/);
  assert.match(snow.text, /2026年12月26日13時22分発表/);
  assert.match(snow.text, /発表：鳥取地方気象台/);
  assert.match(snow.text, /対象：米子地区の山地、鳥取地区の山地/);
  assert.match(snow.text, /大規模な交通障害のおそれ/);
  assert.match(snow.text, /出典：気象庁（2026年12月26日13時36分時点）/);
  assert.ok(snow.autoFilled.includes('対象地域'));

  const withAdvisories = buildTemplatesFromWarnings({
    office: OFFICE,
    warning: warningBundle(),
    includeAdvisories: true,
    now: NOW,
  });
  assert.equal(withAdvisories.length, 2);
});

test('bulletins fill landslide/record-rain templates and skip quake/tsunami', () => {
  const bulletins: JmaXmlBulletin[] = [
    {
      id: 'b1',
      channel: 'extra',
      category: 'landslide',
      title: '鳥取県土砂災害警戒情報',
      updatedAt: '2026-12-26T04:00:00Z',
      author: '鳥取県 鳥取地方気象台',
      headline: '土砂災害の危険度が非常に高まっています。',
      link: 'https://example.invalid/b1',
    },
    {
      id: 'b2',
      channel: 'eqvol',
      category: 'quake_special',
      title: '南海トラフ地震臨時情報',
      updatedAt: '2026-12-26T04:10:00Z',
      author: '気象庁',
      headline: '対象外',
      link: '',
    },
    {
      id: 'b3',
      channel: 'extra',
      category: 'general_weather',
      title: '鳥取県気象防災速報（短時間大雪）第1号',
      updatedAt: '2026-12-26T04:22:00Z',
      author: '鳥取地方気象台',
      headline: '大山町大山では6時間に40センチの顕著な降雪を観測しました。',
      link: '',
    },
  ];
  const templates = buildTemplatesFromBulletins(bulletins, NOW);
  assert.equal(templates.length, 2);
  assert.ok(templates.some((t) => t.genreId === 'landslide'));
  const snow = templates.find((t) => t.genreId === 'heavy_snow');
  assert.ok(snow);
  assert.match(snow.text, /40センチの顕著な降雪/);
});

test('typhoon and volcano data fill their templates', () => {
  const typhoon: TyphoonActiveInfo = {
    id: 'ty1',
    eventId: 'e1',
    typhoonNumber: '26',
    nameJp: 'テスト',
    nameEn: 'TEST',
    headTitle: '',
    reportDatetime: '2026-12-26T03:00:00Z',
    infoType: '発表',
    isTropicalDepression: false,
    isDissipated: false,
    isExpired: false,
    currentLat: 25.1,
    currentLon: 130.2,
    centralPressureHpa: 960,
    maxWindMs: 40,
    gustMs: 55,
    movementDir: '北北東',
    movementSpeedKmh: 20,
    stormRadiusKm: null,
    galeRadiusKm: null,
    forecastTrack: [],
  };
  const [ty] = buildTemplatesFromTyphoons([typhoon], NOW);
  assert.match(ty.text, /台風第26号（テスト）/);
  assert.match(ty.text, /中心気圧：960hPa/);
  assert.match(ty.text, /北北東へ20km\/h/);

  const volcano: VolcanoLocationEntry = {
    code: 'v1',
    nameJp: 'テスト山',
    nameEn: 'Test',
    lat: 35,
    lon: 138,
    latestBulletin: null,
    alertLevelText: '入山規制',
    alertLevelNum: 3,
  };
  const [vol] = buildTemplatesFromVolcanoes([volcano], NOW);
  assert.match(vol.text, /【噴火警報｜テスト山】/);
  assert.match(vol.text, /噴火警戒レベル：3/);
  // Level 1 volcanoes do not generate templates.
  assert.equal(
    buildTemplatesFromVolcanoes([{ ...volcano, alertLevelNum: 1 }], NOW).length,
    0,
  );
});

test('manual templates carry the current date and keep blanks', () => {
  const evacuation = buildManualTemplate('evacuation', NOW);
  assert.match(evacuation.text, /2026年12月26日13時36分発令/);
  assert.match(evacuation.text, /警戒レベル＿＿/);
  assert.equal(evacuation.isAuto, false);
});

test('mergeGeneratedTemplates dedupes and sorts by severity', () => {
  const manual = buildManualTemplate('fire', NOW);
  const warnings = buildTemplatesFromWarnings({
    office: OFFICE,
    warning: warningBundle(),
    now: NOW,
  });
  const merged = mergeGeneratedTemplates([warnings, warnings, [manual]]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].genreId, 'heavy_snow');
});
