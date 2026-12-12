import type { JmaTsunamiSummaryItem } from '../types/disaster';
import type { EEW556, JMAQuake551 } from '../types/quake';
import type { FuriganaMode } from './accessibilitySettings';
import type { AppLanguage } from './i18n';

export interface GlossaryEntry {
  id: string;
  term: string;
  reading: string;
  category: 'quake' | 'tsunami' | 'weather' | 'volcano' | 'evacuation';
  shortLabel: Record<AppLanguage, string>;
  easyExplanation: Record<AppLanguage, string>;
  detail: Record<AppLanguage, string>;
  sourceLabel: string;
  sourceUrl: string;
}

export interface AssistToken {
  text: string;
  reading?: string;
  glossaryId?: string;
}

export interface EasyJapaneseResult {
  simplified: string;
  original: string;
  actionNote: string;
  isSimplified: boolean;
  notice: Record<AppLanguage, string>;
}

export const EASY_JAPANESE_NOTICE: Record<AppLanguage, string> = {
  ja: '※ この表示はやさしい日本語の補助説明です。正確な公式表現は「原文を表示」から確認できます。',
  en: 'Note: This is a simplified Easy Japanese aid. Switch to "Show Original" for official JMA wording.',
  zh: '※ 此为易懂日语辅助说明。点击“显示原文”可查看日本气象厅官方原文。',
  ko: '※ 이 표시는 쉬운 일본어 보조 설명입니다. 정확한 공식 표현은 "원문 보기"에서 확인하세요.',
};

/**
 * Verified readings for Japanese place names, prefectures, seas, and volcanoes commonly appearing in JMA bulletins.
 * Strictly curated — unknown place names MUST remain unmarked rather than guessed.
 */
export const HARD_PLACE_READINGS: Record<string, string> = {
  相模湾: 'さがみわん',
  相模トラフ: 'さがみとらふ',
  駿河湾: 'するがわん',
  能登半島: 'のとはんとう',
  能登半島沖: 'のとはんとうおき',
  日向灘: 'ひゅうがなだ',
  豊後水道: 'ぶんごすいどう',
  紀伊水道: 'きいすいどう',
  伊予灘: 'いよなだ',
  安芸灘: 'あきなだ',
  周防灘: 'すおうなだ',
  播磨灘: 'はりまなだ',
  遠州灘: 'えんしゅうなだ',
  熊野灘: 'くまのなだ',
  鹿島灘: 'かしまなだ',
  十勝沖: 'とかちおき',
  十勝地方: 'とかちちほう',
  胆振地方: 'いぶりちほう',
  胆振: 'いぶり',
  釧路沖: 'くしろおき',
  釧路地方: 'くしろちほう',
  根室半島: 'ねむろはんとう',
  根室: 'ねむろ',
  留萌: 'るもい',
  宗谷: 'そうや',
  渡島: 'おしま',
  檜山: 'ひやま',
  後志: 'しりべし',
  空知: 'そらち',
  上川: 'かみかわ',
  網走: 'あばしり',
  日高: 'ひだか',
  択捉島: 'えとろふとう',
  国後島: 'くなしりとう',
  色丹島: 'しこたんとう',
  三陸沖: 'さんりくおき',
  牡鹿半島: 'おしかはんとう',
  下北半島: 'しもきたはんとう',
  津軽海峡: 'つがるかいきょう',
  男鹿半島: 'おがはんとう',
  佐渡: 'さど',
  佐渡付近: 'さどふきん',
  房総半島: 'ぼうそうはんとう',
  伊豆半島: 'いずはんとう',
  伊豆大島: 'いずおおしま',
  新島: 'にいじま',
  神津島: 'こうづしま',
  三宅島: 'みやけじま',
  八丈島: 'はちじょうじま',
  小笠原諸島: 'おがさわらしょとう',
  小笠原: 'おがさわら',
  父島: 'ちちじま',
  硫黄島: 'いおうとう',
  鳥島: 'とりしま',
  奄美大島: 'あまみおおしま',
  奄美: 'あまみ',
  トカラ列島: 'とかられっとう',
  種子島: 'たねがしま',
  屋久島: 'やくしま',
  薩摩半島: 'さつまはんとう',
  大隅半島: 'おおすみはんとう',
  沖縄本島: 'おきなわほんとう',
  宮古島: 'みやこじま',
  石垣島: 'いしがきじま',
  与那国島: 'よなぐにじま',
  西表島: 'いりおもてじま',
  桜島: 'さくらじま',
  御嶽山: 'おんたけさん',
  阿蘇山: 'あそさん',
  霧島山: 'きりしまやま',
  浅間山: 'あさまやま',
  箱根山: 'はこねやま',
  富士山: 'ふじさん',
  有珠山: 'うすざん',
  樽前山: 'たるまえさん',
  十勝岳: 'とかちだけ',
  磐梯山: 'ばんだいさん',
  吾妻山: 'あづまやま',
  草津白根山: 'くさつしらねさん',
  焼岳: 'やけだけ',
  諏訪之瀬島: 'すわのせじま',
  口永良部島: 'くちのえらぶじま',
  薩摩硫黄島: 'さつまいおうじま',
  南海トラフ: 'なんかいとらふ',
  千島海溝: 'ちしまかいこう',
  日本海溝: 'にほんかいこう',
  東京湾: 'とうきょうわん',
  大阪湾: 'おおさかわん',
  伊勢湾: 'いせわん',
  有明海: 'ありあけかい',
  橘湾: 'たちばなわん',
  若狭湾: 'わかさわん',
  富山湾: 'とやまわん',
  北海道: 'ほっかいどう',
  青森県: 'あおもりけん',
  岩手県: 'いわてけん',
  宮城県: 'みやぎけん',
  秋田県: 'あきたけん',
  山形県: 'やまがたけん',
  福島県: 'ふくしまけん',
  茨城県: 'いばらきけん',
  栃木県: 'とちぎけん',
  群馬県: 'ぐんまけん',
  埼玉県: 'さいたまけん',
  千葉県: 'ちばけん',
  東京都: 'とうきょうと',
  神奈川県: 'かながわけん',
  新潟県: 'にいがたけん',
  富山県: 'とやまけん',
  石川県: 'いしかわけん',
  福井県: 'ふくいけん',
  山梨県: 'やまなしけん',
  長野県: 'ながのけん',
  岐阜県: 'ぎふけん',
  静岡県: 'しずおかけん',
  愛知県: 'あいちけん',
  三重県: 'みえけん',
  滋賀県: 'しがけん',
  京都府: 'きょうとふ',
  大阪府: 'おおさかふ',
  兵庫県: 'ひょうごけん',
  奈良県: 'ならけん',
  和歌山県: 'わかやまけん',
  鳥取県: 'とっとりけん',
  島根県: 'しまねけん',
  岡山県: 'おかやまけん',
  広島県: 'ひろしまけん',
  山口県: 'やまぐちけん',
  徳島県: 'とくしまけん',
  香川県: 'かがわけん',
  愛媛県: 'えひめけん',
  高知県: 'こうちけん',
  福岡県: 'ふくおかけん',
  佐賀県: 'さがけん',
  長崎県: 'ながさきけん',
  熊本県: 'くまもとけん',
  大分県: 'おおいたけん',
  宮崎県: 'みやざきけん',
  鹿児島県: 'かごしまけん',
  沖縄県: 'おきなわけん',
};

/**
 * Verified disaster terminology readings.
 */
export const DISASTER_TERM_READINGS: Record<string, string> = {
  緊急地震速報: 'きんきゅうじしんそくほう',
  長周期地震動: 'ちょうしゅうきじしんどう',
  大津波警報: 'おおつなみけいほう',
  津波警報: 'つなみけいほう',
  津波注意報: 'つなみちゅういほう',
  津波予報: 'つなみよほう',
  特別警報: 'とくべつけいほう',
  大雨特別警報: 'おおあめとくべつけいほう',
  暴風特別警報: 'ぼうふうとくべつけいほう',
  土砂災害警戒情報: 'どしゃさいがいけいかいじょうほう',
  線状降水帯: 'せんじょうこうすいたい',
  噴火警戒レベル: 'ふんかけいかいれべる',
  緊急安全確保: 'きんきゅうあんぜんかくほ',
  避難指示: 'ひなんしじ',
  高齢者等避難: 'こうれいしゃとうひなん',
  震源地: 'しんげんち',
  震源: 'しんげん',
  震央: 'しんおう',
  震度: 'しんど',
  余震: 'よしん',
  本震: 'ほんしん',
  津波: 'つなみ',
  高潮: 'たかしお',
  高波: 'たかなみ',
  浸水: 'しんすい',
  氾濫: 'はんらん',
  噴火: 'ふんか',
  火砕流: 'かさいりゅう',
  降灰: 'こうはい',
  落雷: 'らくらい',
  竜巻: 'たつまき',
  暴風雪: 'ぼうふうせつ',
  警報: 'けいほう',
  注意報: 'ちゅういほう',
  避難: 'ひなん',
  高台: 'たかだい',
  沿岸: 'えんがん',
  河口: 'かこう',
};

/**
 * Additional verified common kanji words used in disaster bulletins (strictly verified, never guessed).
 */
export const COMMON_BULLETIN_READINGS: Record<string, string> = {
  地震: 'じしん',
  気象庁: 'きしょうちょう',
  発表: 'はっぴょう',
  観測: 'かんそく',
  発生: 'はっせい',
  到達: 'とうたつ',
  警戒: 'けいかい',
  注意: 'ちゅうい',
  確認: 'かくにん',
  安全: 'あんぜん',
  危険: 'きけん',
  海岸: 'かいがん',
  河川: 'かせん',
  地域: 'ちいき',
  場所: 'ばしょ',
  地下: 'ちか',
  深さ: 'ふかさ',
  規模: 'きぼ',
  最大: 'さいだい',
  強い揺れ: 'つよいゆれ',
  揺れ: 'ゆれ',
  心配: 'しんぱい',
  最新: 'さいしん',
  情報: 'じょうほう',
  解除: 'かいじょ',
  取消: 'とりけし',
  続報: 'ぞくほう',
  予想: 'よそう',
  現在: 'げんざい',
  直ちに: 'ただちに',
  速やかに: 'すみやかに',
  身を守る: 'みをまもる',
};

/**
 * Authoritative Disaster Glossary (Section 10) with JMA / Cabinet Office / FDMA references.
 */
export const DISASTER_GLOSSARY: GlossaryEntry[] = [
  {
    id: 'shindo',
    term: '震度',
    reading: 'しんど',
    category: 'quake',
    shortLabel: {
      ja: 'その場所の揺れの強さ（10段階）',
      en: 'Seismic Intensity (10 levels, 0 to 7)',
      zh: '当地实际摇晃强度（10个等级）',
      ko: '해당 위치의 흔들림 강도 (10단계)',
    },
    easyExplanation: {
      ja: 'いま自分がいる場所がどれくらい強く揺れたかを表す数字です。震度0から震度7まで10段階あります（5弱・5強・6弱・6強を含む）。',
      en: 'Measures how strongly the ground shakes at a specific location on JMA scale 0 to 7 (including 5-Lower, 5-Upper, 6-Lower, 6-Upper).',
      zh: '表示观测点实际感受到的摇晃程度，从震度0到震度7共分10级（含5弱、5强、6弱、6强）。',
      ko: '특정 장소에서 지면이 얼마나 강하게 흔들렸는지를 나타내는 단계(0~7, 총 10단계)입니다.',
    },
    detail: {
      ja: '震源からの距離や地盤の軟らかさによって、同じ地震でも場所ごとに震度は異なります。',
      en: 'Even for the same earthquake, seismic intensity varies by distance from the hypocenter and local soil conditions.',
      zh: '同一次地震中，因距震源距离与地质条件不同，各地震度会有所差异。',
      ko: '같은 지진이라도 진원과의 거리와 지반 상태에 따라 지역별 진도가 다릅니다.',
    },
    sourceLabel: '気象庁「震度について」',
    sourceUrl: 'https://www.jma.go.jp/jma/kishou/know/shindo/index.html',
  },
  {
    id: 'magnitude',
    term: 'マグニチュード',
    reading: 'まぐにちゅーど',
    category: 'quake',
    shortLabel: {
      ja: '地震そのもののエネルギーの大きさ',
      en: 'Earthquake Magnitude (total energy)',
      zh: '地震本身的能量大小（震级）',
      ko: '지진 자체의 에너지 크기 (규모)',
    },
    easyExplanation: {
      ja: '地震そのものの大きさ（エネルギー）を表す数字です。1つの地震に1つの値がつきます。数字が1増えるとエネルギーは約32倍になります。',
      en: 'Measures the total energy released by an earthquake. Each earthquake has one magnitude; +1.0 equals roughly 32x more energy.',
      zh: '表示地震本身释放的总能量，一次地震只有一个震级。数值每增加1，能量约增大32倍。',
      ko: '지진 자체가 방출한 에너지 크기를 나타냅니다. 1.0 증가할 때마다 에너지는 약 32배 커집니다.',
    },
    detail: {
      ja: '震度（各地の揺れ）とは異なり、震源が深い場合はマグニチュードが大きくても地表の震度が小さいことがあります。',
      en: 'Unlike intensity, a deep earthquake with a large magnitude may cause relatively small shaking at the surface.',
      zh: '与各地摇晃程度（震度）不同，深源地震即使震级较大，地表震度也可能较小。',
      ko: '진도와 달리 진원이 매우 깊으면 규모가 커도 지표면 진도는 작을 수 있습니다.',
    },
    sourceLabel: '気象庁「震度とマグニチュード」',
    sourceUrl: 'https://www.jma.go.jp/jma/kishou/know/faq/faq27.html',
  },
  {
    id: 'hypocenter',
    term: '震源',
    reading: 'しんげん',
    category: 'quake',
    shortLabel: {
      ja: '地下で最初に岩盤の破壊が始まった点',
      en: 'Hypocenter (underground rupture origin)',
      zh: '地下断层开始破裂的起点',
      ko: '지하에서 단층 파괴가 처음 시작된 지점',
    },
    easyExplanation: {
      ja: '地下で最初に地震（岩盤のずれ）が始まった場所のことです。深さ（km）と一緒に発表されます。',
      en: 'The underground point where fault rupture begins, reported together with its depth in kilometers.',
      zh: '地下岩层最初发生错动破裂的位置，通常会连同深度（km）一起发布。',
      ko: '지하에서 지진(암반 파괴)이 처음 시작된 위치로, 깊이(km)와 함께 발표됩니다.',
    },
    detail: {
      ja: '震源が浅い地震ほど、震源付近では強い揺れや津波が起きやすくなります。',
      en: 'Shallower hypocenters generally produce stronger local shaking and greater tsunami potential near the coast.',
      zh: '震源越浅，震中附近往往摇晃越剧烈，沿海地区也越容易引发海啸。',
      ko: '진원이 얕을수록 진앙 부근의 흔들림이 강하고 해역일 경우 쓰나미 위험이 높아집니다.',
    },
    sourceLabel: '気象庁「地震発生のしくみ」',
    sourceUrl: 'https://www.jma.go.jp/jma/kishou/know/faq/faq7.html',
  },
  {
    id: 'epicenter',
    term: '震央',
    reading: 'しんおう',
    category: 'quake',
    shortLabel: {
      ja: '震源の真上にある地表（海面）の点',
      en: 'Epicenter (surface point directly above hypocenter)',
      zh: '震源正上方的地表（或海面）投影点',
      ko: '진원 바로 위의 지표면(해수면) 지점',
    },
    easyExplanation: {
      ja: '地下にある「震源」の真上の、地図上の場所のことです。天気図や地震地図の「×」印で示されます。',
      en: 'The point on the Earth’s surface directly above the underground hypocenter, marked with an "×" on maps.',
      zh: '地下震源正上方在地图上的对应点，通常用“×”符号标示。',
      ko: '지하 진원의 바로 위 지도상 지점으로, 지진 지도에서 "×" 표시로 나타냅니다.',
    },
    detail: {
      ja: 'ニュースで「震源地は相模湾」と発表される地名は、震央の位置をもとにした気象庁の地域名です。',
      en: 'Named epicenter regions (such as Sagami Bay) correspond to JMA designated region names around the epicenter.',
      zh: '通报中的“震中（震源地）”地名依据日本气象厅针对震央位置划分的地理区域名称发布。',
      ko: '발표되는 진원지 명칭은 진앙 위치를 기준으로 한 기상청 구분 지역명입니다.',
    },
    sourceLabel: '気象庁「地震について」',
    sourceUrl: 'https://www.jma.go.jp/jma/kishou/know/faq/faq7.html',
  },
  {
    id: 'lpgm',
    term: '長周期地震動',
    reading: 'ちょうしゅうきじしんどう',
    category: 'quake',
    shortLabel: {
      ja: '高層階を大きくゆっくり揺らす長い周期の揺れ',
      en: 'Long-Period Ground Motion (high-rise sway, Class 1–4)',
      zh: '引起高层建筑大幅缓慢摇晃的长周期地震动',
      ko: '고층 건물을 크고 천천히 흔드는 장주기 지진동',
    },
    easyExplanation: {
      ja: '大きな地震で起きる、ゆっくり大きく長く続く揺れです。高いビルの高層階では家具が動いたり倒れたりしやすくなります（階級1〜4）。',
      en: 'Slow, large, prolonged shaking from major quakes that heavily sways high-rise floors (JMA Class 1 to 4).',
      zh: '大地震引发的周期较长、缓慢且持续的摇晃，会导致高楼高层剧烈摆动与家具移位（分为1～4级）。',
      ko: '큰 지진에서 발생하는 느리고 긴 흔들림으로 고층 건물 상층부를 크게 흔듭니다(계급 1~4).',
    },
    detail: {
      ja: '階級3以上では立っていることが困難になり、固定していない家具が移動・転倒します。階級4予想時は緊急地震速報（警報）の対象です。',
      en: 'Class 3 makes standing difficult; Class 4 triggers an Earthquake Early Warning (Warning).',
      zh: '阶級3以上难以站立；预计达到阶級4时将发布紧急地震速报（警报）。',
      ko: '계급 3 이상에서는 서 있기 어려우며 계급 4 예상 시 긴급지진속보(경보) 대상이 됩니다.',
    },
    sourceLabel: '気象庁「長周期地震動とは」',
    sourceUrl: 'https://www.jma.go.jp/jma/kishou/know/jishin/choshuki/index.html',
  },
  {
    id: 'eew',
    term: '緊急地震速報',
    reading: 'きんきゅうじしんそくほう',
    category: 'quake',
    shortLabel: {
      ja: '強い揺れが来る前に知らせる速報',
      en: 'Earthquake Early Warning (EEW)',
      zh: '在强烈摇晃到达前发出的紧急预警',
      ko: '강한 흔들림이 도달하기 전 알리는 속보',
    },
    easyExplanation: {
      ja: '強い揺れが来る数秒〜数十秒前に知らせる速報です。見聞きしたら、あわてず頭を守り、丈夫な机の下などで身を守ってください。',
      en: 'Alerts seconds before strong shaking arrives. Protect your head immediately and stay away from falling objects.',
      zh: '在强烈摇晃抵达前数秒至数十秒发出警报。收到后请冷静护头、躲避倒塌物。',
      ko: '강한 흔들림이 오기 수초~수십초 전에 알리는 속보입니다. 즉시 머리를 보호하고 안전한 곳으로 피하세요.',
    },
    detail: {
      ja: '最大震度5弱以上（または長周期地震動階級3以上）が予想され、震度4以上（または階級3以上）が見込まれる地域に警報が発表されます。',
      en: 'Warnings are issued when max intensity 5-Lower+ (or LPGM Class 3+) is forecast, targeting regions expected to experience 4+.',
      zh: '预计最大震度5弱以上（或长周期阶級3以上）时，对预计震度4以上地区发布警报。',
      ko: '최대 진도 5약 이상(또는 장주기 계급 3 이상) 예상 시 진도 4 이상 예상 지역에 경보가 발표됩니다.',
    },
    sourceLabel: '気象庁「緊急地震速報について」',
    sourceUrl: 'https://www.jma.go.jp/jma/kishou/know/eew/index.html',
  },
  {
    id: 'tsunami_advisory',
    term: '津波注意報',
    reading: 'つなみちゅういほう',
    category: 'tsunami',
    shortLabel: {
      ja: '予想高さ1mまでの津波。海・海岸から離れる',
      en: 'Tsunami Advisory (expected height up to 1m)',
      zh: '海啸注意报（预计浪高1米以下，远离海边）',
      ko: '쓰나미 주의보 (예상 높이 1m, 바다·해안 대피)',
    },
    easyExplanation: {
      ja: '高さ0.2m以上1m以下の津波が予想されるときの発表です。海の中にいる人はすぐ陸に上がり、海岸から離れてください。',
      en: 'Expected tsunami height up to 1m. Leave the water and move away from coasts and river mouths immediately.',
      zh: '预计出现0.2m至1m海啸。海中人员须立刻上岸，切勿靠近海岸与河口。',
      ko: '높이 0.2m~1m 쓰나미가 예상됩니다. 바다에서 즉시 나와 해안에서 멀어지세요.',
    },
    detail: {
      ja: '高さ1mでも人は立っていられず流されます。注意報が解除されるまで海や海岸に近づかないでください。',
      en: 'Even a 1m tsunami carries lethal force. Stay away from the coast until officially lifted.',
      zh: '即使1米高海啸也足以将人冲走。解除前请勿靠近海边。',
      ko: '1m 높이에서도 사람이 휩쓸릴 수 있으므로 해제될 때까지 해안에 접근하지 마세요.',
    },
    sourceLabel: '気象庁「津波警報・注意報、津波情報、津波予報について」',
    sourceUrl: 'https://www.jma.go.jp/jma/kishou/know/tsunami/index.html',
  },
  {
    id: 'tsunami_warning',
    term: '津波警報',
    reading: 'つなみけいほう',
    category: 'tsunami',
    shortLabel: {
      ja: '予想高さ1m超〜3m。沿岸・川沿いからすぐ高台へ避難',
      en: 'Tsunami Warning (expected height up to 3m — evacuate now)',
      zh: '海啸警报（预计浪高1～3米，立即向高处避难）',
      ko: '쓰나미 경보 (예상 높이 3m — 즉시 고지대 대피)',
    },
    easyExplanation: {
      ja: '最大3m程度の津波による被害のおそれがあります。海岸や川の近くにいる人は、今すぐ高台や避難ビルなど安全な場所へ避難してください。',
      en: 'Tsunami up to ~3m expected. Evacuate coastal and riverside areas immediately to high ground or evacuation buildings.',
      zh: '预计可达3米左右海啸。沿海和河岸人员请立即撤离至高地或避难建筑。',
      ko: '최대 3m 안팎의 쓰나미 위험이 있습니다. 해안·하천 인근에서는 즉시 고지대나 대피 건물로 대피하세요.',
    },
    detail: {
      ja: '津波は繰り返し押し寄せ、第2波・第3波が高くなることがあります。警報解除まで絶対に戻らないでください。',
      en: 'Tsunamis arrive in multiple waves; later waves can be taller. Never return until the warning is lifted.',
      zh: '海啸会多次来袭且后续波可能更高，警报解除前切勿返回。',
      ko: '쓰나미는 반복해서 밀려오며 후속파가 더 높을 수 있습니다. 경보 해제 전 절대 돌아가지 마세요.',
    },
    sourceLabel: '気象庁「津波警報・注意報について」',
    sourceUrl: 'https://www.jma.go.jp/jma/kishou/know/tsunami/index.html',
  },
  {
    id: 'major_tsunami_warning',
    term: '大津波警報',
    reading: 'おおつなみけいほう',
    category: 'tsunami',
    shortLabel: {
      ja: '予想高さ3m超（5m・10m・10m超）。命を守るため直ちに避難',
      en: 'Major Tsunami Warning (>3m — evacuate immediately for your life)',
      zh: '大海啸警报（超过3米，危及生命，立刻逃往最高处）',
      ko: '대쓰나미 경보 (3m 초과 — 생명을 지키기 위해 즉시 대피)',
    },
    easyExplanation: {
      ja: '3mを超える非常に高い津波が予想される最も重大な警報です。沿岸部や川沿いから、今すぐできるだけ高い場所へ避難してください。',
      en: 'Highest tsunami alert (>3m, 5m, 10m+). Evacuate immediately to the highest safe ground possible.',
      zh: '最高级别海啸警报（预计超过3米、5米、10米以上）。请立刻向尽可能高的安全地点撤离。',
      ko: '3m를 넘는 매우 높은 쓰나미가 예상되는 최고 단계 경보입니다. 즉시 최대한 높은 곳으로 대피하세요.',
    },
    detail: {
      ja: '木造家屋が全壊・流失し、人は津波による流れに巻き込まれます。周囲にも声を掛け合い、迷わず避難してください。',
      en: 'Severe structural destruction and inundation are expected. Evacuate without hesitation and alert others nearby.',
      zh: '可能造成建筑毁坏与大范围淹没，请立即撤离并互相呼喊提醒。',
      ko: '건물 붕괴 및 대규모 침수가 우려되므로 망설이지 말고 주변에도 알리며 대피하세요.',
    },
    sourceLabel: '気象庁「大津波警報」',
    sourceUrl: 'https://www.jma.go.jp/jma/kishou/know/tsunami/index.html',
  },
  {
    id: 'special_warning',
    term: '特別警報',
    reading: 'とくべつけいほう',
    category: 'weather',
    shortLabel: {
      ja: '数十年に一度の重大な災害の危険が迫る最高レベルの警報',
      en: 'Emergency Warning (once-in-decades life-threatening hazard)',
      zh: '特别警报（数十年一遇的重大灾害最高级警报）',
      ko: '특별경보 (수십 년에 한 번 수준의 중대 재해 최고 단계)',
    },
    easyExplanation: {
      ja: '経験したことのないような大雨・暴風・高潮などが起き、命の危険が迫っているときの警報です。直ちに命を守る行動をとってください。',
      en: 'Issued when extraordinary rain, wind, or surge poses imminent danger to life. Take immediate life-saving action.',
      zh: '表示正面临极为罕见的极端暴雨、暴风或风暴潮等致命危险，请立即采取保命行动。',
      ko: '경험해보지 못한 폭우·폭풍 등으로 생명 위험이 임박했을 때 발표됩니다. 즉시 생명을 지키는 행동을 취하세요.',
    },
    detail: {
      ja: 'すでに災害が発生している可能性が高く、外への避難が危険な場合は建物の2階以上や崖と反対側の部屋へ退避します（警戒レベル5相当）。',
      en: 'Disaster may already be underway (Alert Level 5 equivalent). If outdoor evacuation is too dangerous, move to upper floors away from slopes.',
      zh: '灾害可能已经发生（相当于警戒等级5）。若外出避难危险，请转移至坚固建筑二楼以上远离山坡一侧。',
      ko: '이미 재해가 발생했을 가능성이 높습니다(경계레벨 5 상당). 밖이 위험하면 건물 상층부·산비탈 반대편으로 피신하세요.',
    },
    sourceLabel: '気象庁「特別警報について」',
    sourceUrl: 'https://www.jma.go.jp/jma/kishou/know/tokubetsu-keihou/index.html',
  },
  {
    id: 'linear_rainband',
    term: '線状降水帯',
    reading: 'せんじょうこうすいたい',
    category: 'weather',
    shortLabel: {
      ja: '積乱雲が帯状に連なり同じ場所に激しい雨を降らせ続ける現象',
      en: 'Linear Rainband (training thunderstorms causing extreme rainfall)',
      zh: '线状降水带（积雨云带状排列致局部持续特大暴雨）',
      ko: '선상강수대 (적란운이 띠 모양으로 이어져 집중호우 유발)',
    },
    easyExplanation: {
      ja: '強い雨を降らせる雲が線のように連なり、同じ場所で何時間も激しい雨が続く現象です。土砂災害や川の氾濫の危険が急に高まります。',
      en: 'A band of storm cells producing prolonged torrential rain over the same area, rapidly raising landslide and flood risk.',
      zh: '强降雨云团呈带状连续经过同一地区，短时间内极易引发山体滑坡与河水泛滥。',
      ko: '강한 비구름이 띠 모양으로 이어져 같은 지역에 장시간 폭우가 쏟아지는 현상으로 산사태·침수 위험이 급증합니다.',
    },
    detail: {
      ja: '「顕著な大雨に関する気象情報」が発表された地域では、キキクルや自治体の避難情報を直ちに確認してください。',
      en: 'When a Significant Heavy Rain bulletin is issued, check Kikikuru risk maps and local evacuation orders immediately.',
      zh: '发布“显著大雨气象信息”时，请立刻查看 Kikikuru 危险度分布及当地避难信息。',
      ko: '현저한 호우 기상정보가 발표되면 즉시 키키쿠루와 지자체 대피 정보를 확인하세요.',
    },
    sourceLabel: '気象庁「線状降水帯に関する各種情報」',
    sourceUrl: 'https://www.jma.go.jp/jma/kishou/know/bosai/kishojoho_senjoukousuitai.html',
  },
  {
    id: 'landslide_alert',
    term: '土砂災害警戒情報',
    reading: 'どしゃさいがいけいかいじょうほう',
    category: 'weather',
    shortLabel: {
      ja: '大雨でがけ崩れ・土石流の危険が高まったときの情報（警戒レベル4相当）',
      en: 'Landslide Alert (Alert Level 4 equivalent — evacuate risky slopes)',
      zh: '地质灾害警戒信息（相当于警戒等级4，远离斜坡与沟谷）',
      ko: '토사재해 경계정보 (경계레벨 4 상당 — 급경사지 대피)',
    },
    easyExplanation: {
      ja: '大雨で土砂災害（がけ崩れ・土石流など）がいつ起きてもおかしくない危険な状態です。山の近くや急な斜面の近くから避難してください。',
      en: 'Heavy rain has made landslides or debris flows imminent. Evacuate areas near steep slopes or valleys.',
      zh: '强降雨导致滑坡、泥石流随时可能发生，请立即撤离陡坡与山谷周边。',
      ko: '폭우로 산사태·토석류 위험이 매우 높습니다. 급경사지나 산 인근에서 대피하세요.',
    },
    detail: {
      ja: '都道府県と気象庁が共同で発表します。自治体の避難指示の発令基準となる重要な情報です。',
      en: 'Issued jointly by prefectures and JMA; serves as a primary trigger for municipal Evacuation Orders.',
      zh: '由都道府县与日本气象厅联合发布，是地方政府发布避难指示的重要依据。',
      ko: '도도부현과 기상청이 공동 발표하며 지자체 대피 지시 발령의 기준이 됩니다.',
    },
    sourceLabel: '気象庁「土砂災害警戒情報」',
    sourceUrl: 'https://www.jma.go.jp/jma/kishou/know/bosai/doshakeikai.html',
  },
  {
    id: 'volcano_level',
    term: '噴火警戒レベル',
    reading: 'ふんかけいかいれべる',
    category: 'volcano',
    shortLabel: {
      ja: '火山の活動に応じた5段階の行動区分（レベル1〜5）',
      en: 'Volcanic Alert Level (5 stages, Level 1 to 5)',
      zh: '火山喷发警戒等级（1～5级行动区分）',
      ko: '분화 경계 레벨 (화산 활동에 따른 1~5단계)',
    },
    easyExplanation: {
      ja: '火山の危険度を1〜5の数字で表します。レベル2は火口周辺規制、レベル3は入山規制、レベル4は高齢者等避難、レベル5は避難です。',
      en: '5-stage volcanic risk scale: Lv1 normal, Lv2 crater restriction, Lv3 mountain restriction, Lv4 prepare/elderly evacuation, Lv5 evacuate.',
      zh: '用1～5级表示火山危险程度：2级火口周边管制、3级禁止入山、4级高龄者等避难、5级立即避难。',
      ko: '화산 위험도를 1~5단계로 구분합니다. 2: 화구 주변 통제, 3: 입산 통제, 4: 고령자 등 대피, 5: 대피.',
    },
    detail: {
      ja: '自治体の防災マップで立ち入り規制範囲を確認し、噴火速報が出た場合は直ちに火口から離れてください。',
      en: 'Check municipal hazard maps for exclusion zones and move away immediately on Eruption Notices.',
      zh: '请确认地方政府划定的管制范围，收到喷发速报时立即远离火山口。',
      ko: '지자체 방재 지도에서 출입 통제 구역을 확인하고 분화 속보 시 즉시 화구에서 벗어나세요.',
    },
    sourceLabel: '気象庁「噴火警戒レベルの説明」',
    sourceUrl: 'https://www.jma.go.jp/jma/kishou/know/volcano/keikailevel/index.html',
  },
  {
    id: 'kikikuru',
    term: 'キキクル',
    reading: 'ききくる',
    category: 'weather',
    shortLabel: {
      ja: '大雨による土砂・浸水・洪水の危険度を地図で色分け表示する気象庁サービス',
      en: 'Kikikuru (JMA Real-Time Landslide, Inundation & Flood Risk Map)',
      zh: 'Kikikuru（日本气象厅地质/内涝/洪水实时危险度地图）',
      ko: '키키쿠루 (일본 기상청 산사태·침수·홍수 실시간 위험도 지도)',
    },
    easyExplanation: {
      ja: '大雨で「土砂災害」「浸水」「川の氾濫」の危険がどこまで迫っているかを、色と地図でリアルタイムに確認できる気象庁の情報です。',
      en: 'JMA’s real-time color-coded risk map showing where landslide, inundation, and river flood danger is rising.',
      zh: '日本气象厅提供的实时危险度分布图，用颜色标示各地滑坡、内涝与洪水风险上升情况。',
      ko: '폭우로 인한 산사태·침수·하천 범람 위험도를 지도 위에 실시간으로 표시하는 기상청 정보입니다.',
    },
    detail: {
      ja: '黄（注意）→赤（警戒・レベル3相当）→紫（危険・レベル4相当）→黒（災害切迫・レベル5相当）の順で危険度が高くなります。',
      en: 'Risk escalates: Yellow (Advisory) → Red (Alert Lv3) → Purple (Danger Lv4) → Black (Imminent Disaster Lv5).',
      zh: '危险度依次升级：黄（注意）→红（警戒/3级）→紫（危险/4级）→黑（灾害紧迫/5级）。',
      ko: '노랑(주의) → 빨강(경계·레벨3) → 보라(위험·레벨4) → 검정(재해 임박·레벨5) 순으로 위험해집니다.',
    },
    sourceLabel: '気象庁「キキクル（危険度分布）」',
    sourceUrl: 'https://www.jma.go.jp/jma/kishou/know/bosai/riskmap.html',
  },
  {
    id: 'evacuation_order',
    term: '避難指示',
    reading: 'ひなんしじ',
    category: 'evacuation',
    shortLabel: {
      ja: '危険な場所から全員避難するタイミング（警戒レベル4）',
      en: 'Evacuation Order (Alert Level 4 — everyone in risk areas evacuate)',
      zh: '避难指示（警戒等级4 — 危险区域所有人员撤离）',
      ko: '대피 지시 (경계레벨 4 — 위험 지역 전원 대피)',
    },
    easyExplanation: {
      ja: '警戒レベル4です。災害が起きるおそれが高いため、危険な場所にいる人は全員、安全な避難場所や親戚の家などへ避難してください。',
      en: 'Alert Level 4. Disaster is highly likely—everyone in hazard zones must evacuate to a safe shelter or safe residence.',
      zh: '警戒等级4。灾害发生可能性极高，危险区所有人员均须撤离至安全避难场所。',
      ko: '경계레벨 4입니다. 재해 발생 가능성이 높으므로 위험 지역 주민 전원은 안전한 곳으로 대피하세요.',
    },
    detail: {
      ja: '警戒レベル5「緊急安全確保」を待たず、レベル4「避難指示」までに必ず避難を完了することが国（内閣府）の基本方針です。',
      en: 'Cabinet Office guidance states all evacuations must be completed by Level 4 without waiting for Level 5.',
      zh: '内阁府方针强调务必在等级4避难指示阶段完成撤离，切勿等待等级5。',
      ko: '내각부 지침상 경계레벨 5를 기다리지 말고 레벨 4 대피 지시 단계까지 대피를 완료해야 합니다.',
    },
    sourceLabel: '内閣府「避難情報に関するガイドライン」',
    sourceUrl: 'https://www.bousai.go.jp/oukyu/hinanjouhou/r3_hinanjouhou_guideline/',
  },
  {
    id: 'emergency_safety',
    term: '緊急安全確保',
    reading: 'きんきゅうあんぜんかくほ',
    category: 'evacuation',
    shortLabel: {
      ja: 'すでに災害発生または切迫。今いる場所で直ちに命を守る（警戒レベル5）',
      en: 'Emergency Safety Measures (Alert Level 5 — protect your life right now)',
      zh: '紧急安全确保（警戒等级5 — 灾害已发生或紧迫，立即就地保命）',
      ko: '긴급 안전 확보 (경계레벨 5 — 이미 재해 발생·임박, 즉시 생존 행동)',
    },
    easyExplanation: {
      ja: '最も高い警戒レベル5です。すでに災害が起きているか非常に危険な状態です。安全な避難が難しければ、建物の高い階など今いる場所で命を守ってください。',
      en: 'Highest Alert Level 5. Disaster is occurring or imminent; if reaching a shelter is unsafe, immediately move to the safest spot in your building.',
      zh: '最高警戒等级5。灾害可能已发生，若外出危险请立即在建筑物高处等相对安全位置保命。',
      ko: '최고 단계 경계레벨 5입니다. 이동이 위험하다면 건물 상층부 등 현재 위치에서 가장 안전한 곳으로 피신하세요.',
    },
    detail: {
      ja: '状況把握が困難な場合は発令されないこともあります。レベル5を待たずに早めの行動を心がけてください。',
      en: 'May not always be issued if local conditions cannot be verified; never wait for Level 5 to evacuate.',
      zh: '若现场情况难以确认可能无法及时发布，请务必提前避难。',
      ko: '현장 파악이 어려울 경우 발령되지 않을 수도 있으므로 레벨 5를 기다리지 마세요.',
    },
    sourceLabel: '内閣府・消防庁 防災情報ガイドライン',
    sourceUrl: 'https://www.bousai.go.jp/oukyu/hinanjouhou/r3_hinanjouhou_guideline/',
  },
];

const GLOSSARY_BY_TERM = new Map<string, GlossaryEntry>(
  DISASTER_GLOSSARY.map((entry) => [entry.term, entry]),
);

const GLOSSARY_BY_ID = new Map<string, GlossaryEntry>(
  DISASTER_GLOSSARY.map((entry) => [entry.id, entry]),
);

export function getGlossaryEntryById(id: string): GlossaryEntry | undefined {
  return GLOSSARY_BY_ID.get(id);
}

/**
 * Tokenizes Japanese disaster text into plain segments, verified furigana ruby pairs, and glossary links.
 * Never fabricates readings for unknown kanji or unfamiliar place names.
 */
export function tokenizeAssistText(
  text: string,
  furiganaMode: FuriganaMode,
  glossaryEnabled: boolean,
): AssistToken[] {
  if (!text) return [];
  if (furiganaMode === 'off' && !glossaryEnabled) {
    return [{ text }];
  }

  const dict = new Map<string, { reading?: string; glossaryId?: string }>();

  const addReadings = (source: Record<string, string>) => {
    for (const [word, reading] of Object.entries(source)) {
      const existing = dict.get(word);
      dict.set(word, { ...existing, reading });
    }
  };

  if (furiganaMode === 'hard_places' || furiganaMode === 'places_and_terms' || furiganaMode === 'all_known') {
    addReadings(HARD_PLACE_READINGS);
  }
  if (furiganaMode === 'disaster_terms' || furiganaMode === 'places_and_terms' || furiganaMode === 'all_known') {
    addReadings(DISASTER_TERM_READINGS);
  }
  if (furiganaMode === 'all_known') {
    addReadings(COMMON_BULLETIN_READINGS);
  }

  if (glossaryEnabled) {
    for (const [term, entry] of GLOSSARY_BY_TERM.entries()) {
      const existing = dict.get(term);
      dict.set(term, {
        reading: existing?.reading,
        glossaryId: entry.id,
      });
    }
  }

  if (dict.size === 0) return [{ text }];

  // Longest-first greedy match so "大津波警報" matches before "津波警報" or "警報"
  const sortedKeys = Array.from(dict.keys()).sort((a, b) => b.length - a.length);

  const tokens: AssistToken[] = [];
  let cursor = 0;
  let plainBuffer = '';

  const flushPlain = () => {
    if (plainBuffer) {
      tokens.push({ text: plainBuffer });
      plainBuffer = '';
    }
  };

  while (cursor < text.length) {
    let matchedKey: string | null = null;
    for (const key of sortedKeys) {
      if (text.startsWith(key, cursor)) {
        matchedKey = key;
        break;
      }
    }
    if (matchedKey) {
      flushPlain();
      const meta = dict.get(matchedKey)!;
      tokens.push({
        text: matchedKey,
        ...(meta.reading ? { reading: meta.reading } : {}),
        ...(meta.glossaryId ? { glossaryId: meta.glossaryId } : {}),
      });
      cursor += matchedKey.length;
    } else {
      plainBuffer += text[cursor];
      cursor += 1;
    }
  }
  flushPlain();

  return tokens;
}

function formatScaleEasyJa(scale: number): string {
  switch (scale) {
    case 10:
      return '震度1（しんど1）';
    case 20:
      return '震度2（しんど2）';
    case 30:
      return '震度3（しんど3）';
    case 40:
      return '震度4（しんど4）';
    case 45:
      return '震度5弱（しんど5じゃく）';
    case 50:
      return '震度5強（しんど5きょう）';
    case 55:
      return '震度6弱（しんど6じゃく）';
    case 60:
      return '震度6強（しんど6きょう）';
    case 70:
      return '震度7（しんど7）';
    default:
      return '調査中';
  }
}

function formatPlaceWithKnownReading(place: string): string {
  const reading = HARD_PLACE_READINGS[place];
  return reading ? `${place}（${reading}）` : place;
}

function formatDepthEasyJa(depth: number): string {
  if (!Number.isFinite(depth) || depth < 0) return '地震の深さは調査中です。';
  if (depth === 0) return '地震が起きた場所はごく浅いところです。';
  return `地震が起きた場所は地下約${depth}kmです。`;
}

function formatTsunamiEasyJa(domesticTsunami?: string): { sentence: string; action: string } {
  switch (domesticTsunami) {
    case 'None':
      return {
        sentence: 'この地震による津波（つなみ）の心配はありません。',
        action: '落ち着いて周りの安全を確認してください。',
      };
    case 'Checking':
      return {
        sentence: '津波（つなみ）が来るかどうか、いま調べています。',
        action: '海や川の近くにいる人は、最新の情報に注意してください。',
      };
    case 'NonEffective':
      return {
        sentence: '海面の高さが少し変わることがありますが、被害の心配はありません。',
        action: '海の中や海岸では念のため注意してください。',
      };
    case 'Watch':
      return {
        sentence: '津波注意報（つなみちゅういほう）が出ています。',
        action: '海や海岸からすぐに離れてください。',
      };
    case 'Warning':
      return {
        sentence: '津波警報（つなみけいほう）が出ています。とても危険です。',
        action: '海や川の近くから、今すぐ高い場所へ避難（ひなん）してください。',
      };
    default:
      return {
        sentence: '津波（つなみ）の情報は最新の公式発表を確認してください。',
        action: '強い揺れを感じた海岸では、念のため高台へ避難してください。',
      };
  }
}

/**
 * Safe deterministic Easy Japanese generator for JMAQuake551.
 * Strictly preserves official place names, observed max intensity, depth, magnitude, and tsunami status.
 */
export function buildEasyJapaneseForQuake(quake: JMAQuake551): EasyJapaneseResult {
  const hypo = quake.earthquake.hypocenter;
  const place = hypo.name?.trim() || '不明な地域';
  const placeDisplay = formatPlaceWithKnownReading(place);
  const scaleText = formatScaleEasyJa(quake.earthquake.maxScale);
  const depthSentence = formatDepthEasyJa(hypo.depth);
  const magSentence =
    Number.isFinite(hypo.magnitude) && hypo.magnitude >= 0
      ? `地震の大きさ（マグニチュード）はM${hypo.magnitude.toFixed(1)}です。`
      : '';
  const tsunami = formatTsunamiEasyJa(quake.earthquake.domesticTsunami);

  const simplified = [
    `${placeDisplay}で地震がありました。`,
    `一番強く揺れた場所は${scaleText}でした。`,
    depthSentence,
    magSentence,
    tsunami.sentence,
  ]
    .filter(Boolean)
    .join('');

  const origScale =
    quake.earthquake.maxScale > 0 ? formatScaleEasyJa(quake.earthquake.maxScale).replace(/（.*?）/g, '') : '調査中';
  const original = `${quake.earthquake.time || quake.time} 震源地：${place} / 最大震度：${origScale} / M${
    hypo.magnitude >= 0 ? hypo.magnitude.toFixed(1) : '不明'
  } / 深さ：${hypo.depth >= 0 ? `${hypo.depth}km` : '不明'} / 津波：${quake.earthquake.domesticTsunami || '不明'}`;

  return {
    simplified,
    original,
    actionNote: tsunami.action,
    isSimplified: true,
    notice: EASY_JAPANESE_NOTICE,
  };
}

/**
 * Safe deterministic Easy Japanese generator for EEW556.
 */
export function buildEasyJapaneseForEEW(eew: EEW556): EasyJapaneseResult {
  if (eew.cancelled) {
    return {
      simplified: 'さきほどの緊急地震速報（きんきゅうじしんそくほう）は取り消されました。',
      original: `緊急地震速報（第${eew.issue.serial}報）取消`,
      actionNote: '落ち着いて最新の情報を確認してください。',
      isSimplified: true,
      notice: EASY_JAPANESE_NOTICE,
    };
  }

  const place = eew.earthquake?.hypocenter.name?.trim() || '不明な地域';
  const placeDisplay = formatPlaceWithKnownReading(place);
  const areas = (eew.areas ?? []).map((a) => formatPlaceWithKnownReading(a.pref || a.name));
  const uniqueAreas = Array.from(new Set(areas)).slice(0, 6);
  const maxAreaScale = (eew.areas ?? []).reduce((max, a) => Math.max(max, a.scaleTo || a.scaleFrom || 0), 0);

  const simplified = [
    `緊急地震速報（きんきゅうじしんそくほう）です。${placeDisplay}で地震が起きました。`,
    maxAreaScale > 0 ? `最大で${formatScaleEasyJa(maxAreaScale)}の強い揺れが予想されています。` : '強い揺れに警戒してください。',
    uniqueAreas.length > 0 ? `強く揺れるおそれがある地域：${uniqueAreas.join('、')}。` : '',
  ]
    .filter(Boolean)
    .join('');

  const original = `緊急地震速報（警報・第${eew.issue.serial}報）震源：${place}${
    eew.areas?.length ? ` / 対象地域：${eew.areas.map((a) => a.name).join('、')}` : ''
  }`;

  return {
    simplified,
    original,
    actionNote: '今すぐ頭を守って、机の下など安全な場所で揺れがおさまるのを待ってください。',
    isSimplified: true,
    notice: EASY_JAPANESE_NOTICE,
  };
}

/**
 * Safe deterministic Easy Japanese generator for Tsunami bulletins.
 */
export function buildEasyJapaneseForTsunami(tsunami: JmaTsunamiSummaryItem): EasyJapaneseResult {
  const sevMap: Record<JmaTsunamiSummaryItem['highestSeverity'], { label: string; action: string }> = {
    major_warning: {
      label: '大津波警報（おおつなみけいほう）が出ています。とても危険です。',
      action: '海や川の近くにいる人は、今すぐできるだけ高い場所へ避難（ひなん）してください。',
    },
    warning: {
      label: '津波警報（つなみけいほう）が出ています。',
      action: '海や川の近くから、今すぐ高台や避難ビルへ避難（ひなん）してください。',
    },
    watch: {
      label: '津波注意報（つなみちゅういほう）が出ています。',
      action: '海の中にいる人はすぐ陸に上がり、海岸から離れてください。',
    },
    forecast: {
      label: '津波予報（つなみよほう）が出ています。海面の高さが少し変わることがあります。',
      action: '海や海岸での作業は注意してください。',
    },
    lifted: {
      label: '津波警報・注意報はすべて解除されました。',
      action: 'しばらくは海面の変化に注意し、最新の情報を確認してください。',
    },
  };

  const info = sevMap[tsunami.highestSeverity];
  const areaNames = tsunami.areas
    .slice(0, 6)
    .map((a) => `${a.areaName}${a.maxHeight ? `（予想${a.maxHeight}）` : ''}`);

  const simplified = [
    info.label,
    areaNames.length > 0 ? `対象地域：${areaNames.join('、')}。` : '',
  ]
    .filter(Boolean)
    .join('');

  return {
    simplified,
    original: tsunami.headlineText || `${tsunami.title}（${tsunami.epicenter}）`,
    actionNote: info.action,
    isSimplified: true,
    notice: EASY_JAPANESE_NOTICE,
  };
}

/**
 * Safe deterministic Easy Japanese generator for Weather Warnings.
 */
export function buildEasyJapaneseForWeatherWarning(input: {
  areaName: string;
  warningNames: string[];
  hasSpecialWarning: boolean;
}): EasyJapaneseResult {
  const placeDisplay = formatPlaceWithKnownReading(input.areaName);
  const listText = input.warningNames.slice(0, 8).join('、');

  const simplified = input.hasSpecialWarning
    ? `${placeDisplay}に特別警報（とくべつけいほう）が出ています。${listText}が発表されています。命の危険が迫っています。`
    : `${placeDisplay}に気象警報・注意報（${listText}）が出ています。安全に気をつけて最新の情報を確認してください。`;

  const actionNote = input.hasSpecialWarning
    ? '今すぐ命を守る行動をとってください。外が危険なときは建物の高い階など安全な場所へ移動してください。'
    : '最新の天気やキキクル、自治体の避難情報を確認し、危険な場所に近づかないでください。';

  return {
    simplified,
    original: `${input.areaName}：${input.warningNames.join('・')}`,
    actionNote,
    isSimplified: true,
    notice: EASY_JAPANESE_NOTICE,
  };
}
