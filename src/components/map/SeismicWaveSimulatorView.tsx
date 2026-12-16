import {
  Activity,
  Crosshair,
  Globe,
  MapPin,
  Pause,
  Play,
  Radio,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { RegisteredRegion } from '../../types/disaster';
import type { P2PQuakeRecord } from '../../types/quake';
import { playWaveArrivalCue } from '../../utils/alertSound';
import {
  type ColorVisionMode,
  getAccessibleScaleStyle,
  getPatternCssClass,
} from '../../utils/colorVision';
import type { AppLanguage } from '../../utils/i18n';
import { getScalePresentation } from '../../utils/quakeParser';
import {
  SEISMIC_WAVE_SCENARIOS,
  type SeismicWaveEvent,
  type TargetArrivalEvaluation,
  type WaveSourceKind,
  buildMergedWaveTargets,
  computeWaveVelocities,
  computeWavefrontRadiiKm,
  evaluateAllTargets,
  extractLiveWaveEvents,
  getRecommendedSimulationDurationSec,
} from '../../utils/seismicWavePhysics';
import {
  SeismicWaveCanvas,
  type WaveMapClickMode,
  type WaveMapFraming,
} from './SeismicWaveCanvas';

interface SeismicWaveSimulatorViewProps {
  lang: AppLanguage;
  colorVisionMode: ColorVisionMode;
  records: P2PQuakeRecord[];
  registeredRegions: RegisteredRegion[];
  detectedLocation: RegisteredRegion | null;
  initialRecordId?: string | null;
}

const SPEED_OPTIONS = [0.5, 1, 2, 5] as const;

const COPY = {
  ja: {
    title: 'P波・S波 到達予測シミュレーター',
    subtitle: '震源から広がる初期微動（P波）と主要動（S波）の伝播・登録地点への到達猶予時間・予測震度をリアルタイムに可視化します。',
    tabLive: '受信中の地震',
    tabScenario: '防災訓練シナリオ',
    tabCustom: 'カスタム震源ラボ',
    noLiveQuakes: '座標付きの受信データがありません。訓練シナリオを使用してください。',
    selectLiveLabel: '対象の受信地震を選択',
    magnitudeLabel: 'マグニチュード',
    depthLabel: '震源の深さ',
    epicenterCoords: '震源座標',
    play: '再生',
    pause: '一時停止',
    reset: 'リセット',
    speed: '速度',
    framingFocus: '震源ズーム',
    framingNation: '全国表示',
    modePin: '地点計測',
    modeEpicenter: '震源移動',
    soundOn: '到達音 ON',
    soundOff: '到達音 OFF',
    primaryTargetHeading: '注目地点の到達カウントダウン',
    phasePending: '到達前（接近中）',
    phaseP: 'P波到達・初期微動中',
    phaseS: 'S波到達・主要動',
    untilS: 'S波到達まで',
    untilP: 'P波到達まで',
    secUnit: '秒',
    distance: '震央距離',
    spMargin: 'S-P猶予時間',
    estIntensity: '予測震度',
    unfelt: '震度1未満',
    pArrivedAt: 'P波到達',
    sArrivedAt: 'S波到達',
    clearPin: 'ピン解除',
    cityTableHeading: '登録地点・主要都市の到達予測一覧',
    colLocation: '地点',
    colDist: '距離',
    colArrival: 'P波 / S波',
    colStatus: '状態・予測震度',
    tagWatch: '登録',
    tagPin: '指定',
    wavePhysicsLine: (vp: number, vs: number, pSurf: number, sSurf: number) =>
      `伝播速度: P波 ${vp.toFixed(1)} km/s · S波 ${vs.toFixed(1)} km/s · 地表到達: P ${pSurf.toFixed(1)}秒 / S ${sSurf.toFixed(1)}秒`,
    actionStrong: '強い揺れが予測されます。机の下などで頭部を保護し、落下物に注意してください。',
    actionModerate: '揺れに備えて安全な姿勢をとり、火気や転倒しやすい家具から離れてください。',
    actionLight: '小さな揺れが予測されます。最新の気象庁発表を確認してください。',
    disclaimer:
      '※ 到達時間および予測震度は1次元速度構造モデルと司・翠川(1999)距離減衰式に基づく理論推定値です。実際の避難判断は気象庁の公式発表に従ってください。',
  },
  en: {
    title: 'P-Wave & S-Wave Arrival Simulator',
    subtitle: 'Visualize Primary (P) and Secondary (S) seismic wave propagation, warning lead times, and estimated JMA intensity for your monitored locations.',
    tabLive: 'Live Quakes',
    tabScenario: 'Drill Scenarios',
    tabCustom: 'Custom Lab',
    noLiveQuakes: 'No live earthquakes with hypocenter coordinates yet. Try a drill scenario.',
    selectLiveLabel: 'Select Live Earthquake',
    magnitudeLabel: 'Magnitude',
    depthLabel: 'Hypocenter Depth',
    epicenterCoords: 'Epicenter',
    play: 'Play',
    pause: 'Pause',
    reset: 'Reset',
    speed: 'Speed',
    framingFocus: 'Epicenter Zoom',
    framingNation: 'Nationwide',
    modePin: 'Pin Location',
    modeEpicenter: 'Move Epicenter',
    soundOn: 'Cue Sound ON',
    soundOff: 'Cue Sound OFF',
    primaryTargetHeading: 'Primary Location Countdown',
    phasePending: 'Approaching',
    phaseP: 'P-Wave Arrived (Warning)',
    phaseS: 'S-Wave Arrived (Shaking)',
    untilS: 'S-Wave In',
    untilP: 'P-Wave In',
    secUnit: 's',
    distance: 'Distance',
    spMargin: 'S-P Lead Time',
    estIntensity: 'Est. Intensity',
    unfelt: 'Below Shindo 1',
    pArrivedAt: 'P Arrival',
    sArrivedAt: 'S Arrival',
    clearPin: 'Clear Pin',
    cityTableHeading: 'Monitored & Major Cities Arrival Table',
    colLocation: 'Location',
    colDist: 'Dist.',
    colArrival: 'P / S Arrival',
    colStatus: 'Phase / Est.',
    tagWatch: 'Saved',
    tagPin: 'Pinned',
    wavePhysicsLine: (vp: number, vs: number, pSurf: number, sSurf: number) =>
      `Velocity: P ${vp.toFixed(1)} km/s · S ${vs.toFixed(1)} km/s · Surface emergence: P ${pSurf.toFixed(1)}s / S ${sSurf.toFixed(1)}s`,
    actionStrong: 'Strong shaking expected. Drop, cover your head under sturdy furniture, and stay away from glass.',
    actionModerate: 'Moderate shaking expected. Brace yourself and step away from unstable shelves or stoves.',
    actionLight: 'Light shaking expected. Monitor official JMA updates calmly.',
    disclaimer:
      'Note: Arrival times and intensities are theoretical estimates (1D velocity model & Si & Midorikawa 1999 attenuation) for preparedness training, not official JMA forecasts.',
  },
  zh: {
    title: 'P波・S波 到达预测模拟器',
    subtitle: '实时可视化震源扩散的P波（纵波）与S波（横波）传播过程、关注地点的预警缓冲时间及预估震度。',
    tabLive: '实时地震',
    tabScenario: '防灾演练场景',
    tabCustom: '自定义震源',
    noLiveQuakes: '暂无带坐标的实时地震数据，请切换至防灾演练场景。',
    selectLiveLabel: '选择实时地震记录',
    magnitudeLabel: '震级',
    depthLabel: '震源深度',
    epicenterCoords: '震中坐标',
    play: '播放',
    pause: '暂停',
    reset: '重置',
    speed: '倍速',
    framingFocus: '震中缩放',
    framingNation: '日本全国',
    modePin: '测量地点',
    modeEpicenter: '移动震中',
    soundOn: '提示音 开',
    soundOff: '提示音 关',
    primaryTargetHeading: '重点地点到达倒计时',
    phasePending: '波前接近中',
    phaseP: 'P波已到达（初期微动）',
    phaseS: 'S波已到达（主要震动）',
    untilS: '距离S波到达',
    untilP: '距离P波到达',
    secUnit: '秒',
    distance: '震中距',
    spMargin: 'S-P预警缓冲',
    estIntensity: '预估震度',
    unfelt: '震度1以下',
    pArrivedAt: 'P波到达',
    sArrivedAt: 'S波到达',
    clearPin: '清除标点',
    cityTableHeading: '关注地点与主要城市到达时间表',
    colLocation: '地点',
    colDist: '距离',
    colArrival: 'P波 / S波',
    colStatus: '状态・预估震度',
    tagWatch: '关注',
    tagPin: '标点',
    wavePhysicsLine: (vp: number, vs: number, pSurf: number, sSurf: number) =>
      `波速: P波 ${vp.toFixed(1)} km/s · S波 ${vs.toFixed(1)} km/s · 地表出现: P ${pSurf.toFixed(1)}秒 / S ${sSurf.toFixed(1)}秒`,
    actionStrong: '预计将出现强烈摇晃，请立即躲入坚固桌下保护头部并远离坠落物。',
    actionModerate: '预计将出现明显摇晃，请保持安全姿势并远离明火和易倒家具。',
    actionLight: '预计有轻微摇晃，请保持冷静并关注气象厅最新信息。',
    disclaimer:
      '※ 到达时间及预估震度基于一维速度模型与司·翠川(1999)衰减公式计算，仅供防灾学习参考，请以气象厅官方信息为准。',
  },
  ko: {
    title: 'P파・S파 도달 예측 시뮬레이터',
    subtitle: '진원에서 확산되는 P파(초기미동)와 S파(주요동)의 전파, 관심 지역 도달 여유 시간 및 예상 진도를 실시간으로 시각화합니다.',
    tabLive: '실시간 지진',
    tabScenario: '방재 훈련 시나리오',
    tabCustom: '사용자 진원 연구실',
    noLiveQuakes: '좌표가 포함된 실시간 지진 데이터가 없습니다. 훈련 시나리오를 선택하세요.',
    selectLiveLabel: '실시간 지진 선택',
    magnitudeLabel: '규모 (M)',
    depthLabel: '진원 깊이',
    epicenterCoords: '진앙 좌표',
    play: '재생',
    pause: '일시정지',
    reset: '초기화',
    speed: '배속',
    framingFocus: '진원 확대',
    framingNation: '일본 전국',
    modePin: '지점 측정',
    modeEpicenter: '진앙 이동',
    soundOn: '도달음 ON',
    soundOff: '도달음 OFF',
    primaryTargetHeading: '주요 지점 도달 카운트다운',
    phasePending: '접근 중',
    phaseP: 'P파 도달 (초기미동)',
    phaseS: 'S파 도달 (주요동)',
    untilS: 'S파 도달까지',
    untilP: 'P파 도달까지',
    secUnit: '초',
    distance: '진앙 거리',
    spMargin: 'S-P 여유 시간',
    estIntensity: '예상 진도',
    unfelt: '진도 1 미만',
    pArrivedAt: 'P파 도달',
    sArrivedAt: 'S파 도달',
    clearPin: '핀 해제',
    cityTableHeading: '등록 지역·주요 도시 도달 예측 목록',
    colLocation: '지역',
    colDist: '거리',
    colArrival: 'P파 / S파',
    colStatus: '상태·예상 진도',
    tagWatch: '등록',
    tagPin: '지정',
    wavePhysicsLine: (vp: number, vs: number, pSurf: number, sSurf: number) =>
      `전파 속도: P파 ${vp.toFixed(1)} km/s · S파 ${vs.toFixed(1)} km/s · 지표 도달: P ${pSurf.toFixed(1)}초 / S ${sSurf.toFixed(1)}초`,
    actionStrong: '강한 흔들림이 예상됩니다. 튼튼한 책상 아래에서 머리를 보호하고 낙하물에 주의하세요.',
    actionModerate: '흔들림에 대비해 안전한 자세를 취하고 화기 및 넘어지기 쉬운 가구에서 떨어지세요.',
    actionLight: '약한 흔들림이 예상됩니다. 기상청의 최신 발표를 침착하게 확인하세요.',
    disclaimer:
      '※ 도달 시간과 예상 진도는 1차원 속도 구조 모델과 Si & Midorikawa(1999) 감쇠식을 이용한 이론 추정치이며, 실제 대피는 기상청 공식 발표를 따르세요.',
  },
} as const;

export function SeismicWaveSimulatorView({
  lang,
  colorVisionMode,
  records,
  registeredRegions,
  detectedLocation,
  initialRecordId,
}: SeismicWaveSimulatorViewProps) {
  const t = COPY[lang];
  const liveEvents = useMemo(() => extractLiveWaveEvents(records, 30), [records]);

  const [sourceKind, setSourceKind] = useState<WaveSourceKind>(() => {
    if (initialRecordId && liveEvents.some((e) => e.recordId === initialRecordId)) {
      return 'live';
    }
    return liveEvents.length > 0 ? 'live' : 'scenario';
  });

  const [selectedLiveId, setSelectedLiveId] = useState<string>(() => {
    if (initialRecordId) {
      const match = liveEvents.find((e) => e.recordId === initialRecordId);
      if (match) return match.id;
    }
    return liveEvents[0]?.id ?? '';
  });

  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    SEISMIC_WAVE_SCENARIOS[0].id,
  );

  const [customEvent, setCustomEvent] = useState<SeismicWaveEvent>({
    id: 'custom_lab',
    sourceKind: 'custom',
    name: {
      ja: 'カスタム仮想震源',
      en: 'Custom Simulated Hypocenter',
      zh: '自定义虚拟震源',
      ko: '사용자 지정 가상 진원',
    },
    latitude: 35.45,
    longitude: 139.65,
    depthKm: 25,
    magnitude: 6.8,
  });

  const [customPin, setCustomPin] = useState<{ latitude: number; longitude: number } | null>(null);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [framing, setFraming] = useState<WaveMapFraming>('epicenter_focus');
  const [clickMode, setClickMode] = useState<WaveMapClickMode>('pin_target');
  const [cueSoundEnabled, setCueSoundEnabled] = useState(false);

  const [elapsedSec, setElapsedSec] = useState(14);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<(typeof SPEED_OPTIONS)[number]>(1);

  // Sync ONLY when user launches simulator from QuakeDetailPanel for a new earthquake ID
  // (never snap back to 'live' when liveEvents refreshes in the background during Scenario/Custom mode)
  const lastAppliedInitialRecordIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!initialRecordId || initialRecordId === lastAppliedInitialRecordIdRef.current) return;
    const match = liveEvents.find((e) => e.recordId === initialRecordId);
    if (match) {
      lastAppliedInitialRecordIdRef.current = initialRecordId;
      setSourceKind('live');
      setSelectedLiveId(match.id);
      setElapsedSec(0);
      setIsPlaying(true);
    }
  }, [initialRecordId, liveEvents]);

  // Keep selectedLiveId valid as live records arrive
  useEffect(() => {
    if (liveEvents.length === 0) return;
    if (!liveEvents.some((e) => e.id === selectedLiveId)) {
      setSelectedLiveId(liveEvents[0].id);
    }
  }, [liveEvents, selectedLiveId]);

  const activeEvent: SeismicWaveEvent = useMemo(() => {
    if (sourceKind === 'live') {
      const found = liveEvents.find((e) => e.id === selectedLiveId) ?? liveEvents[0];
      if (found) return found;
    }
    if (sourceKind === 'custom') {
      return customEvent;
    }
    return (
      SEISMIC_WAVE_SCENARIOS.find((s) => s.id === selectedScenarioId) ??
      SEISMIC_WAVE_SCENARIOS[0]
    );
  }, [sourceKind, liveEvents, selectedLiveId, customEvent, selectedScenarioId]);

  const maxDurationSec = useMemo(
    () => getRecommendedSimulationDurationSec(activeEvent.magnitude),
    [activeEvent.magnitude],
  );

  // Playback animation loop (throttled state sync ~16fps to stay silky smooth without over-rendering)
  const lastFrameRef = useRef<number | null>(null);
  const accumTimeRef = useRef<number>(elapsedSec);
  const lastUiSyncRef = useRef<number>(0);

  useEffect(() => {
    accumTimeRef.current = elapsedSec;
  }, [elapsedSec]);

  useEffect(() => {
    if (!isPlaying) {
      lastFrameRef.current = null;
      return;
    }
    let rafId = 0;
    const tick = (now: number) => {
      if (lastFrameRef.current !== null) {
        const dtSec = Math.min(0.2, (now - lastFrameRef.current) / 1000);
        accumTimeRef.current += dtSec * speed;
        if (accumTimeRef.current >= maxDurationSec) {
          accumTimeRef.current = maxDurationSec;
          setElapsedSec(maxDurationSec);
          setIsPlaying(false);
          return;
        }
        if (now - lastUiSyncRef.current >= 100) {
          lastUiSyncRef.current = now;
          setElapsedSec(Number(accumTimeRef.current.toFixed(1)));
        }
      }
      lastFrameRef.current = now;
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      lastFrameRef.current = null;
    };
  }, [isPlaying, speed, maxDurationSec]);

  const targets = useMemo(
    () => buildMergedWaveTargets(registeredRegions, detectedLocation, customPin),
    [registeredRegions, detectedLocation, customPin],
  );

  const evaluations = useMemo(
    () => evaluateAllTargets(activeEvent, targets, elapsedSec),
    [activeEvent, targets, elapsedSec],
  );

  const primaryEval: TargetArrivalEvaluation | null = useMemo(() => {
    if (evaluations.length === 0) return null;
    if (selectedTargetId) {
      const found = evaluations.find((e) => e.target.id === selectedTargetId);
      if (found) return found;
    }
    return evaluations[0];
  }, [evaluations, selectedTargetId]);

  // Optional arrival chime when primary target transitions phase during playback
  const prevPrimaryPhaseRef = useRef<string | null>(null);
  useEffect(() => {
    if (!primaryEval || !isPlaying) {
      prevPrimaryPhaseRef.current = primaryEval?.phase ?? null;
      return;
    }
    const prev = prevPrimaryPhaseRef.current;
    if (cueSoundEnabled && prev && prev !== primaryEval.phase) {
      if (primaryEval.phase === 'p_arrived') {
        playWaveArrivalCue('p');
      } else if (primaryEval.phase === 's_arrived') {
        playWaveArrivalCue('s');
      }
    }
    prevPrimaryPhaseRef.current = primaryEval.phase;
  }, [primaryEval, isPlaying, cueSoundEnabled]);

  const velocities = useMemo(
    () => computeWaveVelocities(activeEvent.depthKm),
    [activeEvent.depthKm],
  );
  const radii = useMemo(
    () => computeWavefrontRadiiKm(elapsedSec, activeEvent.depthKm),
    [elapsedSec, activeEvent.depthKm],
  );

  const handleSwitchSource = (next: WaveSourceKind) => {
    setSourceKind(next);
    setElapsedSec(0);
    setIsPlaying(true);
    if (next === 'custom') {
      setClickMode('place_epicenter');
    } else if (clickMode === 'place_epicenter') {
      setClickMode('pin_target');
    }
  };

  const handleMapClickCoordinate = (lat: number, lon: number) => {
    if (clickMode === 'place_epicenter') {
      setSourceKind('custom');
      setCustomEvent((prev) => ({
        ...prev,
        latitude: lat,
        longitude: lon,
      }));
      setElapsedSec(0);
      setIsPlaying(true);
      return;
    }
    setCustomPin({ latitude: lat, longitude: lon });
    setSelectedTargetId('custom_pin');
  };

  const handleReset = () => {
    setElapsedSec(0);
    accumTimeRef.current = 0;
    setIsPlaying(true);
  };

  const handleTogglePlay = () => {
    if (!isPlaying && elapsedSec >= maxDurationSec - 0.1) {
      setElapsedSec(0);
      accumTimeRef.current = 0;
      setIsPlaying(true);
      return;
    }
    setIsPlaying((p) => !p);
  };

  const primaryScaleStyle =
    primaryEval && primaryEval.estimatedScale > 0
      ? getAccessibleScaleStyle(primaryEval.estimatedScale, colorVisionMode)
      : null;

  const primaryActionAdvice =
    primaryEval && primaryEval.estimatedScale >= 50
      ? t.actionStrong
      : primaryEval && primaryEval.estimatedScale >= 30
      ? t.actionModerate
      : t.actionLight;

  return (
    <section
      aria-label={t.title}
      data-testid="seismic-wave-simulator-view"
      className="flex flex-col gap-5"
    >
      {/* Top Header & Source Selector */}
      <div className="rounded-xl border border-[var(--nein-border)] bg-[var(--nein-surface)] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--nein-accent-text)]">
              <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{activeEvent.subtitle?.[lang] ?? t.title}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                M{activeEvent.magnitude.toFixed(1)} · {activeEvent.depthKm} km
              </span>
            </div>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-950 dark:text-slate-50 sm:text-2xl">
              {t.title}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {t.subtitle}
            </p>
          </div>

          {/* Source Mode Segmented Switch */}
          <div
            role="tablist"
            aria-label={t.title}
            className="inline-flex flex-wrap items-center gap-1 self-start rounded-lg border border-[var(--nein-border)] bg-[var(--nein-sub)] p-1 shrink-0"
          >
            {(
              [
                { id: 'live', label: t.tabLive, icon: Activity },
                { id: 'scenario', label: t.tabScenario, icon: ShieldAlert },
                { id: 'custom', label: t.tabCustom, icon: Sliders },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = sourceKind === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`wave-tab-${tab.id}`}
                  onClick={() => handleSwitchSource(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[var(--nein-accent)] text-white shadow-sm'
                      : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Contextual Source Controls Bar */}
        <div className="mt-4 border-t border-[var(--nein-border)] pt-4">
          {sourceKind === 'live' ? (
            liveEvents.length > 0 ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <label
                  htmlFor="wave-live-select"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap"
                >
                  {t.selectLiveLabel}
                </label>
                <select
                  id="wave-live-select"
                  data-testid="wave-live-select"
                  value={selectedLiveId}
                  onChange={(e) => {
                    setSelectedLiveId(e.target.value);
                    setElapsedSec(0);
                    setIsPlaying(true);
                  }}
                  className="min-w-0 flex-1 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-sub)] px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100"
                >
                  {liveEvents.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.originTime ? `${ev.originTime} · ` : ''}
                      {ev.name[lang]} (M{ev.magnitude.toFixed(1)} / {ev.depthKm}km)
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span>{t.noLiveQuakes}</span>
                <button
                  type="button"
                  onClick={() => handleSwitchSource('scenario')}
                  className="rounded-md border border-[var(--nein-accent-border)] bg-[var(--nein-accent-soft)] px-3 py-1.5 font-semibold text-[var(--nein-accent-text)] cursor-pointer"
                >
                  {t.tabScenario}
                </button>
              </div>
            )
          ) : sourceKind === 'scenario' ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {SEISMIC_WAVE_SCENARIOS.map((sc) => {
                const active = activeEvent.id === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    data-testid={`wave-scenario-${sc.id}`}
                    onClick={() => {
                      setSelectedScenarioId(sc.id);
                      setElapsedSec(0);
                      setIsPlaying(true);
                    }}
                    className={`flex flex-col items-start rounded-lg border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--nein-accent)] bg-[var(--nein-accent-soft)] text-slate-950 dark:text-slate-50'
                        : 'border-[var(--nein-border)] bg-[var(--nein-sub)] text-slate-800 hover:border-[var(--nein-accent-border)] dark:text-slate-200'
                    }`}
                  >
                    <span className="text-xs font-bold leading-snug">{sc.name[lang]}</span>
                    <span className="mt-1 font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
                      M{sc.magnitude.toFixed(1)} · {sc.depthKm} km
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <label htmlFor="wave-custom-mag">{t.magnitudeLabel}</label>
                  <span className="font-mono tabular-nums text-[var(--nein-accent-text)]">
                    M {customEvent.magnitude.toFixed(1)}
                  </span>
                </div>
                <input
                  id="wave-custom-mag"
                  data-testid="wave-custom-mag"
                  type="range"
                  min={4.0}
                  max={9.0}
                  step={0.1}
                  value={customEvent.magnitude}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setCustomEvent((prev) => ({ ...prev, magnitude: val }));
                  }}
                  className="w-full accent-[var(--nein-accent)] cursor-pointer"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <label htmlFor="wave-custom-depth">{t.depthLabel}</label>
                  <span className="font-mono tabular-nums text-[var(--nein-accent-text)]">
                    {customEvent.depthKm} km
                  </span>
                </div>
                <input
                  id="wave-custom-depth"
                  data-testid="wave-custom-depth"
                  type="range"
                  min={5}
                  max={150}
                  step={5}
                  value={customEvent.depthKm}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setCustomEvent((prev) => ({ ...prev, depthKm: val }));
                  }}
                  className="w-full accent-[var(--nein-accent)] cursor-pointer"
                />
              </div>

              <div className="flex flex-col justify-center rounded-lg border border-[var(--nein-border)] bg-[var(--nein-sub)] px-3.5 py-2 text-xs">
                <span className="font-semibold text-slate-600 dark:text-slate-400">
                  {t.epicenterCoords}
                </span>
                <span className="mt-0.5 font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {customEvent.latitude.toFixed(2)}°N, {customEvent.longitude.toFixed(2)}°E
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main 2-Column Interactive Workspace */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
        {/* Left/Main Stage: Interactive Canvas + Playback Controls */}
        <div className="flex flex-col gap-3 xl:col-span-7">
          <SeismicWaveCanvas
            lang={lang}
            colorVisionMode={colorVisionMode}
            event={activeEvent}
            elapsedSec={elapsedSec}
            evaluations={evaluations}
            selectedTargetId={primaryEval?.target.id ?? null}
            framing={framing}
            clickMode={clickMode}
            onMapClickCoordinate={handleMapClickCoordinate}
          />

          {/* Transport & Map Controls Bar */}
          <div className="rounded-xl border border-[var(--nein-border)] bg-[var(--nein-surface)] p-4 space-y-3">
            {/* Scrubber Row */}
            <div className="flex items-center gap-3">
              <span
                data-testid="wave-elapsed-readout"
                className="w-20 shrink-0 font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100"
              >
                T+{elapsedSec.toFixed(1)}s
              </span>
              <input
                type="range"
                aria-label={t.title}
                data-testid="wave-timeline-scrubber"
                min={0}
                max={maxDurationSec}
                step={0.5}
                value={Math.min(elapsedSec, maxDurationSec)}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setElapsedSec(val);
                  accumTimeRef.current = val;
                }}
                className="min-w-0 flex-1 accent-[var(--nein-accent)] cursor-pointer"
              />
              <span className="w-12 shrink-0 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {maxDurationSec}s
              </span>
            </div>

            {/* Playback Buttons + Speed + Map Toggles */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="wave-play-pause-btn"
                  onClick={handleTogglePlay}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--nein-accent)] px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.pause}</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.play}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  data-testid="wave-reset-btn"
                  onClick={handleReset}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-sub)] px-3 py-2 text-xs font-semibold text-slate-800 hover:border-[var(--nein-accent)] dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.reset}</span>
                </button>

                {/* Speed selector */}
                <div className="inline-flex items-center rounded-lg border border-[var(--nein-border)] bg-[var(--nein-sub)] p-0.5">
                  {SPEED_OPTIONS.map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setSpeed(sp)}
                      className={`rounded-md px-2 py-1 font-mono text-[11px] font-bold tabular-nums transition-colors cursor-pointer ${
                        speed === sp
                          ? 'bg-[var(--nein-surface)] text-[var(--nein-accent-text)] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              </div>

              {/* Framing, Click Mode & Cue Sound */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="wave-toggle-framing-btn"
                  onClick={() =>
                    setFraming((f) => (f === 'epicenter_focus' ? 'nationwide' : 'epicenter_focus'))
                  }
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-sub)] px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:border-[var(--nein-accent)] dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {framing === 'epicenter_focus' ? (
                    <>
                      <Globe className="h-3.5 w-3.5 text-[var(--nein-accent-text)]" aria-hidden="true" />
                      <span>{t.framingNation}</span>
                    </>
                  ) : (
                    <>
                      <ZoomIn className="h-3.5 w-3.5 text-[var(--nein-accent-text)]" aria-hidden="true" />
                      <span>{t.framingFocus}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  data-testid="wave-toggle-click-mode-btn"
                  onClick={() =>
                    setClickMode((m) => (m === 'pin_target' ? 'place_epicenter' : 'pin_target'))
                  }
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    clickMode === 'place_epicenter'
                      ? 'border-[var(--nein-accent)] bg-[var(--nein-accent-soft)] text-[var(--nein-accent-text)]'
                      : 'border-[var(--nein-border)] bg-[var(--nein-sub)] text-slate-800 hover:border-[var(--nein-accent)] dark:text-slate-100'
                  }`}
                >
                  {clickMode === 'place_epicenter' ? (
                    <>
                      <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.modeEpicenter}</span>
                    </>
                  ) : (
                    <>
                      <MapPin className="h-3.5 w-3.5 text-[var(--nein-accent-text)]" aria-hidden="true" />
                      <span>{t.modePin}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  data-testid="wave-toggle-sound-btn"
                  onClick={() => setCueSoundEnabled((s) => !s)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    cueSoundEnabled
                      ? 'border-[var(--nein-accent)] bg-[var(--nein-accent-soft)] text-[var(--nein-accent-text)]'
                      : 'border-[var(--nein-border)] bg-[var(--nein-sub)] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {cueSoundEnabled ? (
                    <>
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.soundOn}</span>
                    </>
                  ) : (
                    <>
                      <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.soundOff}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <p className="border-t border-[var(--nein-border)] pt-2.5 font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
              {t.wavePhysicsLine(
                velocities.vPKmPerSec,
                velocities.vSKmPerSec,
                radii.pSurfaceEmergenceSec,
                radii.sSurfaceEmergenceSec,
              )}
            </p>
          </div>
        </div>

        {/* Right Column: Focal Primary Countdown + Multi-City Arrival Table */}
        <div className="flex flex-col gap-4 xl:col-span-5">
          {/* Primary Target Highlight Card */}
          {primaryEval && (
            <div
              data-testid="wave-primary-target-card"
              data-phase={primaryEval.phase}
              className="rounded-xl border border-[var(--nein-border)] bg-[var(--nein-surface)] p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {t.primaryTargetHeading}
                  </p>
                  <h2 className="mt-0.5 text-lg font-bold text-slate-950 dark:text-slate-50 truncate">
                    {primaryEval.target.label[lang]}
                  </h2>
                </div>
                {primaryEval.target.kind === 'custom' && (
                  <button
                    type="button"
                    data-testid="wave-clear-pin-btn"
                    onClick={() => {
                      setCustomPin(null);
                      setSelectedTargetId(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--nein-border)] bg-[var(--nein-sub)] px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-red-400 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                    <span>{t.clearPin}</span>
                  </button>
                )}
              </div>

              {/* Dynamic Countdown / Shaking Hero Display */}
              <div
                className={`rounded-xl border p-4 ${
                  primaryEval.phase === 's_arrived'
                    ? 'border-red-500/45 bg-red-500/10'
                    : primaryEval.phase === 'p_arrived'
                    ? 'border-sky-500/50 bg-sky-500/10'
                    : 'border-[var(--nein-border)] bg-[var(--nein-sub)]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {primaryEval.phase === 's_arrived'
                        ? t.phaseS
                        : primaryEval.phase === 'p_arrived'
                        ? t.phaseP
                        : t.phasePending}
                    </p>
                    {primaryEval.phase === 's_arrived' ? (
                      <p className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-slate-950 dark:text-slate-50">
                        {primaryEval.estimatedScale > 0
                          ? getScalePresentation(primaryEval.estimatedScale, lang).label
                          : t.unfelt}
                      </p>
                    ) : (
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                          {t.untilS}
                        </span>
                        <span className="font-mono text-3xl font-extrabold tabular-nums text-slate-950 dark:text-slate-50">
                          {primaryEval.remainingToSSec.toFixed(1)}
                          <span className="ml-0.5 text-sm font-bold">{t.secUnit}</span>
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Official Color Vision Accessible Scale Box */}
                  {primaryScaleStyle && primaryEval.estimatedScale > 0 ? (
                    <div
                      className={`flex h-14 min-w-[64px] flex-col items-center justify-center rounded-lg border-2 px-2.5 text-center font-mono ${getPatternCssClass(
                        primaryScaleStyle.pattern,
                      )}`}
                      style={{
                        backgroundColor: primaryScaleStyle.fill,
                        color: primaryScaleStyle.text,
                        borderColor: primaryScaleStyle.border,
                      }}
                    >
                      <span className="text-[10px] font-bold opacity-90">{t.estIntensity}</span>
                      <span className="text-xl font-black leading-none tabular-nums">
                        {getScalePresentation(primaryEval.estimatedScale, lang).short}
                      </span>
                    </div>
                  ) : (
                    <div className="flex h-14 min-w-[64px] flex-col items-center justify-center rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)] px-2.5 text-center">
                      <span className="text-[10px] font-semibold text-slate-500">
                        {t.estIntensity}
                      </span>
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        {t.unfelt}
                      </span>
                    </div>
                  )}
                </div>

                {/* Dual P / S Wave Progress Bars */}
                <div className="mt-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    <span>
                      {t.pArrivedAt}: {primaryEval.pArrivalSec.toFixed(1)}s
                    </span>
                    <span>
                      {primaryEval.remainingToPSec > 0
                        ? `-${primaryEval.remainingToPSec.toFixed(1)}s`
                        : '✓'}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-300/60 dark:bg-slate-800">
                    <div
                      className="h-full w-full origin-left rounded-full bg-sky-500"
                      style={{ transform: `scaleX(${Math.max(0, Math.min(1, primaryEval.pProgressRatio))})` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    <span>
                      {t.sArrivedAt}: {primaryEval.sArrivalSec.toFixed(1)}s
                    </span>
                    <span>
                      {primaryEval.remainingToSSec > 0
                        ? `-${primaryEval.remainingToSSec.toFixed(1)}s`
                        : '✓'}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-300/60 dark:bg-slate-800">
                    <div
                      className="h-full w-full origin-left rounded-full bg-rose-500"
                      style={{ transform: `scaleX(${Math.max(0, Math.min(1, primaryEval.sProgressRatio))})` }}
                    />
                  </div>
                </div>
              </div>

              {/* 3 Key Telemetry Metrics */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border border-[var(--nein-border)] bg-[var(--nein-sub)] px-2.5 py-2">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.distance}</p>
                  <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {Math.round(primaryEval.epicentralDistanceKm)} km
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--nein-border)] bg-[var(--nein-sub)] px-2.5 py-2">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.spMargin}</p>
                  <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {primaryEval.spLeadTimeSec.toFixed(1)} s
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--nein-border)] bg-[var(--nein-sub)] px-2.5 py-2">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.estIntensity}</p>
                  <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {primaryEval.estimatedInstrumentalIntensity.toFixed(1)}
                  </p>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {primaryActionAdvice}
              </p>
            </div>
          )}

          {/* Multi-City Arrival Countdown Table */}
          <div className="rounded-xl border border-[var(--nein-border)] bg-[var(--nein-surface)] p-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t.cityTableHeading}
            </h2>
            <div className="mt-3 max-h-[340px] overflow-y-auto pr-1">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 bg-[var(--nein-surface)] text-[11px] text-slate-500 dark:text-slate-400">
                  <tr className="border-b border-[var(--nein-border)]">
                    <th className="py-2 font-semibold">{t.colLocation}</th>
                    <th className="py-2 text-right font-semibold">{t.colDist}</th>
                    <th className="py-2 text-right font-semibold">{t.colArrival}</th>
                    <th className="py-2 text-right font-semibold">{t.colStatus}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--nein-border)]">
                  {evaluations.map((ev) => {
                    const isFocused = primaryEval?.target.id === ev.target.id;
                    const scStyle =
                      ev.estimatedScale > 0
                        ? getAccessibleScaleStyle(ev.estimatedScale, colorVisionMode)
                        : null;
                    return (
                      <tr
                        key={ev.target.id}
                        onClick={() => setSelectedTargetId(ev.target.id)}
                        className={`cursor-pointer transition-colors ${
                          isFocused
                            ? 'bg-[var(--nein-accent-soft)]'
                            : 'hover:bg-[var(--nein-sub)]'
                        }`}
                      >
                        <td className="py-2.5 pr-2 font-semibold text-slate-900 dark:text-slate-100">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate max-w-[130px]">
                              {ev.target.label[lang].split(' (')[0]}
                            </span>
                            {ev.target.kind === 'custom' && (
                              <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                                {t.tagPin}
                              </span>
                            )}
                            {ev.target.kind === 'watchlist' && (
                              <span className="text-[10px] font-bold text-[var(--nein-accent-text)]">
                                {t.tagWatch}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-1 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {Math.round(ev.epicentralDistanceKm)}km
                        </td>
                        <td className="py-2.5 px-1 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {Math.round(ev.pArrivalSec)}s / {Math.round(ev.sArrivalSec)}s
                        </td>
                        <td className="py-2.5 pl-1 text-right font-mono tabular-nums">
                          {ev.phase === 's_arrived' && scStyle && ev.estimatedScale > 0 ? (
                            <span
                              className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-bold ${getPatternCssClass(
                                scStyle.pattern,
                              )}`}
                              style={{
                                backgroundColor: scStyle.fill,
                                color: scStyle.text,
                                border: `1px solid ${scStyle.border}`,
                              }}
                            >
                              {getScalePresentation(ev.estimatedScale, lang).label}
                            </span>
                          ) : ev.phase === 's_arrived' ? (
                            <span className="text-[11px] text-slate-500">{t.unfelt}</span>
                          ) : ev.phase === 'p_arrived' ? (
                            <span className="font-bold text-sky-600 dark:text-sky-400">
                              S -{ev.remainingToSSec.toFixed(0)}s
                            </span>
                          ) : (
                            <span className="text-slate-600 dark:text-slate-400">
                              S -{ev.remainingToSSec.toFixed(0)}s
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Scientific Disclaimer */}
      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        {t.disclaimer}
      </p>
    </section>
  );
}
