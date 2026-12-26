import type {
  JmaXmlBulletin,
  TyphoonActiveInfo,
  VolcanoLocationEntry,
} from '../types/disaster';
import type { JapanWeatherOffice, JmaWarningBundle } from '../types/weather';

/**
 * Disaster share-text templates (earthquake / tsunami excluded).
 *
 * Design rule, set by the site owner: readability and ease of writing first.
 * Every template follows the same order —
 *   conclusion line -> issued -> current situation -> risks -> actions -> source
 * — and live NEiN data (JMA warnings, XML bulletins, typhoons, volcanoes)
 * fills in whatever it can. Anything the data does not know stays as ＿＿
 * so the writer only has to fill the gaps, never invent the structure.
 */

export type DisasterTemplateGenreId =
  | 'heavy_rain'
  | 'record_rain'
  | 'landslide'
  | 'river_flood'
  | 'typhoon'
  | 'storm_wave'
  | 'tornado'
  | 'heavy_snow'
  | 'volcano'
  | 'evacuation'
  | 'heatstroke'
  | 'fire'
  | 'lifeline'
  | 'followup';

export interface DisasterTemplateGenre {
  id: DisasterTemplateGenreId;
  label: string;
  /** Where the automatic fill comes from, shown in the UI. */
  autoSource: string;
}

export const DISASTER_TEMPLATE_GENRES: DisasterTemplateGenre[] = [
  { id: 'heavy_rain', label: '大雨・洪水', autoSource: '気象警報・注意報' },
  { id: 'record_rain', label: '記録的短時間大雨・線状降水帯', autoSource: '気象庁電文' },
  { id: 'landslide', label: '土砂災害', autoSource: '土砂災害警戒情報・気象警報' },
  { id: 'river_flood', label: '河川氾濫', autoSource: '洪水予報・氾濫情報の電文' },
  { id: 'typhoon', label: '台風', autoSource: '台風情報' },
  { id: 'storm_wave', label: '暴風・高波・高潮', autoSource: '気象警報・海上警報' },
  { id: 'tornado', label: '竜巻・突風', autoSource: '竜巻注意情報の電文' },
  { id: 'heavy_snow', label: '大雪・顕著な大雪', autoSource: '気象警報・気象情報' },
  { id: 'volcano', label: '火山噴火', autoSource: '噴火警戒レベル・火山電文' },
  { id: 'evacuation', label: '避難情報', autoSource: '手入力（日時だけ自動）' },
  { id: 'heatstroke', label: '熱中症・猛暑', autoSource: '高温の警報・注意報／手入力' },
  { id: 'fire', label: '火災・林野火災', autoSource: '手入力（日時だけ自動）' },
  { id: 'lifeline', label: '停電・断水・交通障害', autoSource: '手入力（日時だけ自動）' },
  { id: 'followup', label: '続報・解除', autoSource: '手入力（日時だけ自動）' },
];

export function genreLabel(id: DisasterTemplateGenreId): string {
  return DISASTER_TEMPLATE_GENRES.find((g) => g.id === id)?.label ?? id;
}

export interface GeneratedDisasterTemplate {
  id: string;
  genreId: DisasterTemplateGenreId;
  title: string;
  text: string;
  source: string;
  updatedAt: string | null;
  /** Field names that live data filled in, e.g. ['対象地域', '発表官署']. */
  autoFilled: string[];
  isAuto: boolean;
  /** Higher = more urgent. Special warnings first. */
  severityRank: number;
}

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** "2026年12月26日13時22分" in JST, or null when unparseable. */
export function formatTemplateDateTime(
  isoOrDate: string | Date | null | undefined,
): string | null {
  if (!isoOrDate) return null;
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return null;
  const jst = new Date(date.getTime() + JST_OFFSET_MS);
  const hh = String(jst.getUTCHours()).padStart(2, '0');
  const mm = String(jst.getUTCMinutes()).padStart(2, '0');
  return `${jst.getUTCFullYear()}年${jst.getUTCMonth() + 1}月${jst.getUTCDate()}日${hh}時${mm}分`;
}

const GENRE_GUIDANCE: Record<
  DisasterTemplateGenreId,
  { risks: string[]; actions: string[] }
> = {
  heavy_rain: {
    risks: ['低い土地の浸水', '河川の増水・氾濫', '土砂災害'],
    actions: ['川や用水路に近づかない', '地下・半地下に注意', '避難情報に注意'],
  },
  record_rain: {
    risks: ['土砂災害', '中小河川の氾濫', '低い土地の浸水'],
    actions: ['周囲の状況を確認', '避難指示が出ている地域は直ちに安全な場所へ'],
  },
  landslide: {
    risks: ['崖崩れ', '土石流', '地すべり'],
    actions: ['崖や沢の近くから離れる', '避難指示の対象地域は速やかに避難'],
  },
  river_flood: {
    risks: ['周辺の浸水', '道路の冠水'],
    actions: ['川に近づかない', '浸水想定区域は避難の準備／避難'],
  },
  typhoon: {
    risks: ['暴風／大雨／高波・高潮', '土砂災害・河川の氾濫'],
    actions: ['外出を控える', '飛びやすい物を固定', '避難情報に注意'],
  },
  storm_wave: {
    risks: ['飛来物・倒木', '交通機関の乱れ', '海岸・河口付近の浸水'],
    actions: ['外出を控える', '海岸や川の河口に近づかない'],
  },
  tornado: {
    risks: ['竜巻などの激しい突風'],
    actions: [
      '空が急に暗くなる、雷鳴、大粒の雨などの変化に注意',
      '頑丈な建物の中へ',
      '窓から離れる',
    ],
  },
  heavy_snow: {
    risks: ['大規模な交通障害', '路面凍結・視界不良', '倒木・停電'],
    actions: [
      '不要不急の外出を控える',
      '車は冬用タイヤ・チェーン',
      '最新の交通情報を確認',
    ],
  },
  volcano: {
    risks: ['大きな噴石', '降灰'],
    actions: ['警戒範囲に立ち入らない', '自治体の避難情報に従う'],
  },
  evacuation: {
    risks: [],
    actions: [
      '対象地区の方は速やかに避難',
      '避難が難しい場合は、自宅の安全な場所で身を守る',
    ],
  },
  heatstroke: {
    risks: ['熱中症'],
    actions: [
      'こまめな水分・塩分補給',
      'エアコンを適切に使用',
      '外出・運動は無理をしない',
      '高齢者や子どもに声かけ',
    ],
  },
  fire: {
    risks: ['延焼', '煙'],
    actions: ['現場に近づかない', '煙の風下を避ける'],
  },
  lifeline: {
    risks: [],
    actions: ['復旧時の火災に注意（電気器具のスイッチ確認）'],
  },
  followup: { risks: [], actions: [] },
};

function bulletSection(heading: string, items: string[]): string[] {
  if (items.length === 0) return [];
  return ['', `■${heading}`, ...items.map((item) => `・${item}`)];
}

function joinTemplate(lines: string[]): string {
  return lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Maps a JMA warning/advisory name to a template genre. */
export function classifyWarningGenre(
  warningName: string,
): DisasterTemplateGenreId | null {
  const name = warningName;
  if (name.includes('土砂')) return 'landslide';
  if (name.includes('大雪') || name.includes('暴風雪') || name.includes('雪')) {
    return 'heavy_snow';
  }
  if (
    name.includes('暴風') ||
    name.includes('波浪') ||
    name.includes('高潮') ||
    name.includes('強風')
  ) {
    return 'storm_wave';
  }
  if (name.includes('大雨') || name.includes('洪水') || name.includes('浸水')) {
    return 'heavy_rain';
  }
  if (name.includes('高温') || name.includes('熱中症')) return 'heatstroke';
  if (name.includes('竜巻')) return 'tornado';
  if (name.includes('乾燥') || name.includes('火災')) return 'fire';
  return null;
}

export interface WarningTemplateInput {
  office: JapanWeatherOffice;
  warning: JmaWarningBundle;
  /** Default false: warnings and special warnings only (警報以上). */
  includeAdvisories?: boolean;
  now?: Date;
}

/**
 * Builds one filled template per active warning (grouped by warning name,
 * with every target area listed). Advisories are excluded unless requested.
 */
export function buildTemplatesFromWarnings(
  input: WarningTemplateInput,
): GeneratedDisasterTemplate[] {
  const { office, warning } = input;
  const includeAdvisories = input.includeAdvisories ?? false;
  const items = [
    ...warning.activeSpecialWarnings,
    ...warning.activeWarnings,
    ...(includeAdvisories ? warning.activeAdvisories : []),
  ].filter((item) => item.status !== '解除');

  const groups = new Map<
    string,
    { name: string; level: string; areas: string[]; genreId: DisasterTemplateGenreId }
  >();
  for (const item of items) {
    const genreId = classifyWarningGenre(item.name);
    if (!genreId) continue;
    const key = `${genreId}:${item.name}:${item.level}`;
    const group = groups.get(key) ?? {
      name: item.name,
      level: item.level,
      areas: [],
      genreId,
    };
    if (item.areaName && !group.areas.includes(item.areaName)) {
      group.areas.push(item.areaName);
    }
    groups.set(key, group);
  }

  const published = formatTemplateDateTime(warning.meta.publishedAt);
  const nowText = formatTemplateDateTime(input.now ?? new Date());
  const guidance = (genreId: DisasterTemplateGenreId) => GENRE_GUIDANCE[genreId];

  return [...groups.values()].map((group) => {
    const title = `【${group.name}｜${office.prefectureName}】`;
    const autoFilled = ['対象地域', '発表官署', '出典・時点'];
    if (published) autoFilled.push('発表時刻');
    if (warning.headlineText) autoFilled.push('見出し文');
    const lines = [
      title,
      published ? `${published}発表` : '発表時刻：＿＿',
      `発表：${warning.publishingOffice || office.name}`,
      `対象：${group.areas.length > 0 ? group.areas.join('、') : office.prefectureName}`,
      '',
      '■今の状況',
      warning.headlineText ||
        `${office.prefectureName}では、${group.name}が発表されています。`,
      ...bulletSection('危ないこと', guidance(group.genreId).risks),
      ...bulletSection('やること', [
        ...(group.level === 'special' ? ['直ちに身の安全を確保'] : []),
        ...guidance(group.genreId).actions,
      ]),
      '',
      `出典：気象庁（${nowText ?? '＿＿'}時点）`,
    ];
    return {
      id: `warning:${office.officeCode}:${group.genreId}:${group.name}`,
      genreId: group.genreId,
      title,
      text: joinTemplate(lines),
      source: '気象庁 警報・注意報',
      updatedAt: warning.meta.publishedAt,
      autoFilled,
      isAuto: true,
      severityRank: group.level === 'special' ? 100 : group.level === 'warning' ? 80 : 40,
    };
  });
}

function classifyBulletinGenre(
  bulletin: JmaXmlBulletin,
): DisasterTemplateGenreId | null {
  const title = bulletin.title;
  // Earthquake / tsunami bulletins are out of scope for these templates.
  if (
    title.includes('地震') ||
    title.includes('津波') ||
    title.includes('長周期地震動') ||
    bulletin.category === 'quake_special'
  ) {
    return null;
  }
  switch (bulletin.category) {
    case 'landslide':
      return 'landslide';
    case 'heavy_rain':
      return 'record_rain';
    case 'flood_river':
      return 'river_flood';
    case 'tornado':
      return 'tornado';
    case 'volcano':
      return 'volcano';
    case 'typhoon':
      return 'typhoon';
    case 'marine':
      return 'storm_wave';
    default:
      break;
  }
  const text = `${title} ${bulletin.headline}`;
  if (text.includes('顕著な大雪') || text.includes('大雪') || text.includes('暴風雪')) {
    return 'heavy_snow';
  }
  if (text.includes('熱中症')) return 'heatstroke';
  if (text.includes('暴風') || text.includes('高潮')) return 'storm_wave';
  if (text.includes('大雨') || text.includes('洪水')) return 'heavy_rain';
  return null;
}

/**
 * Builds filled templates from the JMA XML bulletins NEiN already receives
 * （土砂災害警戒情報、記録的短時間大雨、氾濫、竜巻、火山、顕著な大雪など）.
 * Only the latest bulletin per genre + title is kept.
 */
export function buildTemplatesFromBulletins(
  bulletins: JmaXmlBulletin[],
  now: Date = new Date(),
): GeneratedDisasterTemplate[] {
  const sorted = [...bulletins].sort(
    (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
  );
  const seen = new Set<string>();
  const results: GeneratedDisasterTemplate[] = [];
  const nowText = formatTemplateDateTime(now);

  for (const bulletin of sorted) {
    const genreId = classifyBulletinGenre(bulletin);
    if (!genreId) continue;
    const key = `${genreId}:${bulletin.title}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const issued = formatTemplateDateTime(bulletin.updatedAt);
    const headline =
      bulletin.headline.length > 400
        ? `${bulletin.headline.slice(0, 400)}…`
        : bulletin.headline;
    const title = `【${bulletin.title}】`;
    const lines = [
      title,
      issued ? `${issued}発表` : '発表時刻：＿＿',
      `発表：${bulletin.author || '気象庁'}`,
      '',
      '■今の状況',
      headline || '＿＿',
      ...bulletSection('危ないこと', GENRE_GUIDANCE[genreId].risks),
      ...bulletSection('やること', GENRE_GUIDANCE[genreId].actions),
      '',
      `出典：気象庁（${nowText ?? '＿＿'}時点）`,
      ...(bulletin.link ? [bulletin.link] : []),
    ];
    results.push({
      id: `bulletin:${bulletin.id}`,
      genreId,
      title,
      text: joinTemplate(lines),
      source: '気象庁電文',
      updatedAt: bulletin.updatedAt || null,
      autoFilled: ['発表時刻', '発表官署', '見出し文', '出典・時点'],
      isAuto: true,
      severityRank: 90,
    });
    if (results.length >= 30) break;
  }
  return results;
}

export function buildTemplatesFromTyphoons(
  typhoons: TyphoonActiveInfo[],
  now: Date = new Date(),
): GeneratedDisasterTemplate[] {
  const nowText = formatTemplateDateTime(now);
  return typhoons
    .filter((t) => !t.isDissipated && !t.isExpired)
    .map((t) => {
      const name = t.isTropicalDepression
        ? '熱帯低気圧'
        : `台風第${t.typhoonNumber}号${t.nameJp ? `（${t.nameJp}）` : ''}`;
      const title = `【${name}】`;
      const issued = formatTemplateDateTime(t.reportDatetime);
      const position =
        t.currentLat !== null && t.currentLon !== null
          ? `北緯${t.currentLat.toFixed(1)}度・東経${t.currentLon.toFixed(1)}度付近`
          : '＿＿付近';
      const movement =
        t.movementDir && t.movementSpeedKmh !== null
          ? `${t.movementDir}へ${t.movementSpeedKmh}km/h`
          : t.movementDir ?? '＿＿';
      const lines = [
        title,
        issued ? `${issued}時点` : '＿＿時点',
        '',
        '■今の位置・勢力',
        `・中心：${position}`,
        `・中心気圧：${t.centralPressureHpa !== null ? `${t.centralPressureHpa}hPa` : '＿＿hPa'}`,
        `・最大風速：${t.maxWindMs !== null ? `${t.maxWindMs}m/s` : '＿＿m/s'}`,
        `・最大瞬間風速：${t.gustMs !== null ? `${t.gustMs}m/s` : '＿＿m/s'}`,
        `・進路：${movement}`,
        '',
        '■今後の見通し',
        '＿＿日＿＿時頃に＿＿へ',
        '最接近／上陸する見込みです。',
        ...bulletSection('危ないこと', GENRE_GUIDANCE.typhoon.risks),
        ...bulletSection('やること', GENRE_GUIDANCE.typhoon.actions),
        '',
        `出典：気象庁（${nowText ?? '＿＿'}時点）`,
      ];
      return {
        id: `typhoon:${t.id}`,
        genreId: 'typhoon' as const,
        title,
        text: joinTemplate(lines),
        source: '気象庁 台風情報',
        updatedAt: t.reportDatetime || null,
        autoFilled: ['台風番号・名前', '中心位置', '中心気圧', '最大風速', '進路', '出典・時点'],
        isAuto: true,
        severityRank: 70,
      };
    });
}

export function buildTemplatesFromVolcanoes(
  volcanoes: VolcanoLocationEntry[],
  now: Date = new Date(),
): GeneratedDisasterTemplate[] {
  const nowText = formatTemplateDateTime(now);
  return volcanoes
    .filter((v) => (v.alertLevelNum ?? 0) >= 2)
    .sort((a, b) => (b.alertLevelNum ?? 0) - (a.alertLevelNum ?? 0))
    .map((v) => {
      const title = `【噴火警報｜${v.nameJp}】`;
      const issued = formatTemplateDateTime(v.latestBulletin?.updatedAt);
      const lines = [
        title,
        issued ? `${issued}発表` : '発表時刻：＿＿',
        '発表：気象庁',
        `噴火警戒レベル：${v.alertLevelNum ?? '＿＿'}`,
        ...(v.alertLevelText ? [`（${v.alertLevelText}）`] : []),
        '',
        '■今の状況',
        v.latestBulletin?.headline || '＿＿',
        '',
        '■警戒範囲',
        '火口から約＿＿km以内',
        ...bulletSection('危ないこと', GENRE_GUIDANCE.volcano.risks),
        ...bulletSection('やること', GENRE_GUIDANCE.volcano.actions),
        '',
        `出典：気象庁（${nowText ?? '＿＿'}時点）`,
      ];
      return {
        id: `volcano:${v.code}`,
        genreId: 'volcano' as const,
        title,
        text: joinTemplate(lines),
        source: '気象庁 火山情報',
        updatedAt: v.latestBulletin?.updatedAt ?? null,
        autoFilled: ['火山名', '噴火警戒レベル', '出典・時点'],
        isAuto: true,
        severityRank: 60 + (v.alertLevelNum ?? 0),
      };
    });
}

/** Blank per-genre template with only the current date/time filled in. */
export function buildManualTemplate(
  genreId: DisasterTemplateGenreId,
  now: Date = new Date(),
): GeneratedDisasterTemplate {
  const nowText = formatTemplateDateTime(now) ?? '＿＿';
  const bodies: Record<DisasterTemplateGenreId, string> = {
    heavy_rain: `【大雨警報｜＿＿】
${nowText}発表
発表：＿＿気象台
対象：＿＿

■今の状況
＿＿では、＿＿にかけて
激しい雨が降る見込みです。

■予想雨量（多い所）
・1時間：＿＿ミリ
・24時間（＿＿時まで）：＿＿ミリ

■危ないこと
・低い土地の浸水
・河川の増水・氾濫
・土砂災害

■やること
・川や用水路に近づかない
・避難情報に注意

出典：気象庁（${nowText}時点）`,
    record_rain: `【記録的短時間大雨情報｜＿＿】
${nowText}発表
発表：＿＿気象台

■実況
＿＿付近で、＿＿時までの1時間に
約＿＿ミリの猛烈な雨が降ったと
みられます。

■危ないこと
・土砂災害
・中小河川の氾濫
・低い土地の浸水

■やること
・周囲の状況を確認
・避難指示が出ている地域は
　直ちに安全な場所へ

出典：気象庁（${nowText}時点）`,
    landslide: `【土砂災害警戒情報｜＿＿】
${nowText}発表
発表：＿＿県・＿＿気象台
対象：＿＿

■今の状況
大雨により、土砂災害の危険度が
非常に高まっています。
（警戒レベル4相当）

■危ないこと
・崖崩れ
・土石流
・地すべり

■やること
・崖や沢の近くから離れる
・避難指示の対象地域は速やかに避難

出典：気象庁・＿＿県（${nowText}時点）`,
    river_flood: `【氾濫＿＿情報｜＿＿川】
${nowText}発表
発表：＿＿
対象：＿＿川（＿＿観測所付近）

■今の状況
水位は＿＿メートルで、
＿＿（氾濫危険水位など）を
＿＿（超えています／超える見込みです）。

■危ないこと
・＿＿周辺の浸水
・道路の冠水

■やること
・川に近づかない
・浸水想定区域は避難の準備／避難

出典：国土交通省・気象庁（${nowText}時点）`,
    typhoon: `【台風第＿＿号｜＿＿】
${nowText}時点

■今の位置・勢力
・中心：＿＿付近
・中心気圧：＿＿hPa
・最大風速：＿＿m/s
・進路：＿＿へ＿＿km/h

■今後の見通し
＿＿日＿＿時頃に＿＿へ
最接近／上陸する見込みです。

■予想（多い所）
・24時間雨量：＿＿ミリ
・最大瞬間風速：＿＿m/s
・波の高さ：＿＿メートル

■危ないこと
・暴風／大雨／高波・高潮
・土砂災害・河川の氾濫

■やること
・外出を控える
・飛びやすい物を固定
・避難情報に注意

出典：気象庁（${nowText}時点）`,
    storm_wave: `【暴風警報｜＿＿】
${nowText}発表
発表：＿＿気象台
対象：＿＿

■今の状況
＿＿にかけて、非常に強い風が
吹く見込みです。

■予想
・最大風速：＿＿m/s
・最大瞬間風速：＿＿m/s
・波の高さ：＿＿メートル

■危ないこと
・飛来物・倒木
・交通機関の乱れ

■やること
・外出を控える
・海岸や川の河口に近づかない

出典：気象庁（${nowText}時点）`,
    tornado: `【竜巻注意情報｜＿＿】
${nowText}発表
発表：＿＿気象台
対象：＿＿
有効期限：＿＿時＿＿分まで

■今の状況
竜巻などの激しい突風が
発生しやすい気象状況です。

■やること
・空が急に暗くなる、雷鳴、
　大粒の雨などの変化に注意
・頑丈な建物の中へ
・窓から離れる

出典：気象庁（${nowText}時点）`,
    heavy_snow: `【大雪警報｜＿＿】
${nowText}発表
発表：＿＿気象台
対象：＿＿

■実況
＿＿では、＿＿時までの＿＿時間に
＿＿センチの降雪を観測しました。

■今後の見通し
強い雪は＿＿にかけて続く見込みです。

■予想降雪量（多い所）
・＿＿時～＿＿時
　平地：＿＿センチ／山地：＿＿センチ

■危ないこと
・大規模な交通障害
・路面凍結・視界不良
・倒木・停電

■やること
・不要不急の外出を控える
・車は冬用タイヤ・チェーン
・最新の交通情報を確認

出典：気象庁（${nowText}時点）`,
    volcano: `【噴火警報｜＿＿山】
${nowText}発表
発表：気象庁
噴火警戒レベル：＿＿

■今の状況
＿＿

■警戒範囲
火口から約＿＿km以内

■危ないこと
・大きな噴石
・降灰：＿＿方面

■やること
・警戒範囲に立ち入らない
・自治体の避難情報に従う

出典：気象庁（${nowText}時点）`,
    evacuation: `【警戒レベル＿＿｜＿＿】
${nowText}発令
発令：＿＿市／町／村
対象：＿＿地区

■内容
＿＿（高齢者等避難／避難指示／
緊急安全確保）を発令しました。

■理由
＿＿（大雨・土砂災害・河川氾濫など）のため

■開設中の避難所
・＿＿
・＿＿

■やること
・対象地区の方は速やかに避難
・避難が難しい場合は、
　自宅の安全な場所で身を守る

出典：＿＿市／町／村（${nowText}時点）`,
    heatstroke: `【熱中症警戒アラート｜＿＿】
${nowText}発表
発表：環境省・気象庁
対象：＿＿

■予想
・最高気温：＿＿℃
・暑さ指数（WBGT）：＿＿

■やること
・こまめな水分・塩分補給
・エアコンを適切に使用
・外出・運動は無理をしない
・高齢者や子どもに声かけ

出典：環境省・気象庁（${nowText}時点）`,
    fire: `【火災情報｜＿＿】
${nowText}時点
発生：＿＿月＿＿日＿＿時＿＿分頃
場所：＿＿

■今の状況
＿＿が燃えています。
延焼の＿＿（おそれがあります／
おそれは低くなりました）。

■影響
・避難指示：＿＿地区
・通行止め：＿＿
・停電：約＿＿戸

■やること
・現場に近づかない
・煙の風下を避ける

出典：＿＿消防・自治体（${nowText}時点）`,
    lifeline: `【停電情報｜＿＿】
${nowText}時点

■影響
・停電：約＿＿戸
・対象：＿＿
・原因：＿＿（調査中でも可）
・復旧見込み：＿＿

■やること
・冷蔵庫の開閉を控える
・復旧時の火災に注意
　（電気器具のスイッチ確認）

出典：＿＿電力（${nowText}時点）`,
    followup: `【続報｜＿＿】
${nowText}時点

■変わったこと
・＿＿
・＿＿

■現在の状況
＿＿

■今後の見通し
＿＿

出典：＿＿（${nowText}時点）`,
  };
  return {
    id: `manual:${genreId}`,
    genreId,
    title: `${genreLabel(genreId)}（空テンプレ）`,
    text: bodies[genreId],
    source: '手入力',
    updatedAt: null,
    autoFilled: ['日時'],
    isAuto: false,
    severityRank: 0,
  };
}

/** Merges every automatic source, most urgent first, duplicates removed. */
export function mergeGeneratedTemplates(
  lists: GeneratedDisasterTemplate[][],
): GeneratedDisasterTemplate[] {
  const seen = new Set<string>();
  const merged: GeneratedDisasterTemplate[] = [];
  for (const list of lists) {
    for (const item of list) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged.sort((a, b) => {
    if (b.severityRank !== a.severityRank) return b.severityRank - a.severityRank;
    return Date.parse(b.updatedAt ?? '') - Date.parse(a.updatedAt ?? '');
  });
}
