/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AlertCircle, ChevronDown, LayoutDashboard, Settings, ShieldAlert } from 'lucide-react';
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { EEWWarningModal } from './components/EEWWarningModal';
import {
  Header,
  NAV_GROUPS,
  type AppViewMode,
  type NavGroupId,
  isGroupActive,
} from './components/Header';
import { InAppToastContainer } from './components/InAppToastContainer';
import { StartupSplashScreen } from './components/StartupSplashScreen';
import type { VerificationTestId } from './components/TestDispatchModal';
import { WorkspaceToolbar } from './components/WorkspaceToolbar';
import {
  type ActiveEmergencyItem,
  EmergencyFocusOverlay,
} from './components/assist/EmergencyFocusOverlay';
import { LiveSubtitleBar } from './components/assist/LiveSubtitleBar';
import { OfflineWarningBanner } from './components/assist/OfflineWarningBanner';
import { ComprehensiveDashboard } from './components/dashboard/ComprehensiveDashboard';
import { useAutoMapGenerator } from './hooks/useAutoMapGenerator';
import { useDisasterHub } from './hooks/useDisasterHub';
import { useQuakeFeed } from './hooks/useQuakeFeed';
import type { RegisteredRegion } from './types/disaster';
import type { EEW556, JMAQuake551, QuakeFilter } from './types/quake';
import {
  type MapGenerationMode,
  type MapGeneratorSettings,
  loadMapGeneratorSettings,
  saveMapGeneratorSettings,
} from './utils/quakeMapGenerator';
import {
  type AppLanguage,
  applyLanguageToDocument,
  getMessages,
  loadLanguage,
  saveLanguage,
} from './utils/i18n';
import { getExtendedMessages } from './utils/i18nExtended';
import {
  type ColorVisionMode,
  applyColorVisionToDocument,
  hasCompletedA11yOnboarding,
  loadColorVisionMode,
  markA11yOnboardingCompleted,
  saveColorVisionMode,
} from './utils/colorVision';
import {
  type BackgroundMotionId,
  type ColorThemeId,
  DEFAULT_THEME_SETTINGS,
  type ThemeSettings,
  type UiStyleId,
  applyThemeToDocument,
  loadThemeSettings,
  resolveEffectiveBackgroundMotion,
  saveThemeSettings,
} from './utils/themeSettings';
import {
  type BgmSettings,
  clampBgmVolume,
  loadBgmSettings,
  saveBgmSettings,
} from './utils/bgmManager';
import {
  type CurrentLocationContext,
  type EewSpeechSettings,
  analyzeLocalEewImpact,
  buildEewSpeechSegments,
  getSpeechErrorMessage,
  isSpeechSynthesisSupported,
  loadEewSpeechSettings,
  resolveCurrentLocationContext,
  resolveEffectiveSpeechLanguage,
  saveEewSpeechSettings,
  speakDisasterSegments,
  stopDisasterAnnouncement,
} from './utils/eewSpeech';
import { localizeJapanesePlaceName } from './utils/eewSpeechLocale';
import {
  createRegionFromOffice,
  findNearestWeatherOffice,
} from './utils/regionWatchlist';
import {
  type AccessibilityAssistSettings,
  type AccessibilityPresetId,
  type BackupValidationResult,
  applyAccessibilityToDocument,
  computePresetApplication,
  loadAccessibilitySettings,
  saveAccessibilitySettings,
} from './utils/accessibilitySettings';
import { playEEWAlertChime } from './utils/alertSound';
import { selectActiveTsunamiBulletins } from './utils/jmaFeedsParser';
import { parseViewFromHash, viewToHash } from './utils/viewRouting';
import { buildEasyJapaneseForEEW, buildEasyJapaneseForTsunami } from './utils/easyJapanese';
import { recordAndDispatchNotification } from './utils/notificationCenter';
import {
  IDLE_SUBTITLE_STATE,
  type SpeechCategory,
  type SubtitleState,
  disasterSpeechQueue,
} from './utils/speechQueue';


/**
 * Secondary screens and heavy panels are code-split: the dashboard, quake
 * list/detail, and EEW modal stay in the initial bundle so the first paint
 * (and an emergency alert) never waits on weather/map/settings code.
 * Chunks are cached by the service worker after first use, so offline
 * revisits still work.
 */
const QuakeList = lazy(() =>
  import('./components/QuakeList').then((m) => ({ default: m.QuakeList })),
);
const QuakeDetailPanel = lazy(() =>
  import('./components/QuakeDetailPanel').then((m) => ({ default: m.QuakeDetailPanel })),
);
const BackgroundMotionLayer = lazy(() =>
  import('./components/BackgroundMotionLayer').then((m) => ({
    default: m.BackgroundMotionLayer,
  })),
);
const WeatherDashboard = lazy(() =>
  import('./components/weather/WeatherDashboard').then((m) => ({ default: m.WeatherDashboard })),
);
const RadarSatelliteView = lazy(() =>
  import('./components/weather/RadarSatelliteView').then((m) => ({
    default: m.RadarSatelliteView,
  })),
);
const TyphoonMarineView = lazy(() =>
  import('./components/weather/TyphoonMarineView').then((m) => ({
    default: m.TyphoonMarineView,
  })),
);
const DisasterHazardsView = lazy(() =>
  import('./components/weather/DisasterHazardsView').then((m) => ({
    default: m.DisasterHazardsView,
  })),
);
const VolcanoView = lazy(() =>
  import('./components/weather/VolcanoView').then((m) => ({ default: m.VolcanoView })),
);
const DisasterTemplateView = lazy(() =>
  import('./components/weather/DisasterTemplateView').then((m) => ({
    default: m.DisasterTemplateView,
  })),
);
const EnvironmentView = lazy(() =>
  import('./components/weather/EnvironmentView').then((m) => ({ default: m.EnvironmentView })),
);
const NationalDisasterMap = lazy(() =>
  import('./components/map/NationalDisasterMap').then((m) => ({
    default: m.NationalDisasterMap,
  })),
);
const QuakeExtendedPanel = lazy(() =>
  import('./components/quake/QuakeExtendedPanel').then((m) => ({
    default: m.QuakeExtendedPanel,
  })),
);
const NeinMapGeneratorView = lazy(() =>
  import('./components/map/NeinMapGeneratorView').then((m) => ({
    default: m.NeinMapGeneratorView,
  })),
);
const SeismicWaveSimulatorView = lazy(() =>
  import('./components/map/SeismicWaveSimulatorView').then((m) => ({
    default: m.SeismicWaveSimulatorView,
  })),
);
const LifeToolsWorkspace = lazy(() =>
  import('./components/tools/LifeToolsWorkspace').then((m) => ({
    default: m.LifeToolsWorkspace,
  })),
);
const RealtimeMonitorView = lazy(() =>
  import('./components/system/RealtimeMonitorView').then((m) => ({
    default: m.RealtimeMonitorView,
  })),
);
const ReplayArchiveView = lazy(() =>
  import('./components/system/ReplayArchiveView').then((m) => ({
    default: m.ReplayArchiveView,
  })),
);
const SystemStatusPanel = lazy(() =>
  import('./components/system/SystemStatusPanel').then((m) => ({
    default: m.SystemStatusPanel,
  })),
);
const SystemSettingsPanel = lazy(() =>
  import('./components/SystemSettingsPanel').then((m) => ({ default: m.SystemSettingsPanel })),
);
const TestDispatchModal = lazy(() =>
  import('./components/TestDispatchModal').then((m) => ({ default: m.TestDispatchModal })),
);
const AccessibilityOnboardingModal = lazy(() =>
  import('./components/AccessibilityOnboardingModal').then((m) => ({
    default: m.AccessibilityOnboardingModal,
  })),
);
const DisasterGlossaryDrawer = lazy(() =>
  import('./components/assist/DisasterGlossaryDrawer').then((m) => ({
    default: m.DisasterGlossaryDrawer,
  })),
);
const BgmPlayerEngine = lazy(() =>
  import('./components/BgmPlayerEngine').then((m) => ({ default: m.BgmPlayerEngine })),
);

function ViewLoadingFallback({ lang }: { lang: AppLanguage }) {
  const label = {
    ja: '画面を読み込んでいます…',
    en: 'Loading view…',
    zh: '正在加载页面…',
    ko: '화면을 불러오는 중…',
  }[lang];
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-48 items-center justify-center rounded-xl border border-[var(--nein-border)] bg-[var(--nein-surface)] px-4 py-10 text-sm font-semibold text-slate-700 dark:text-slate-200"
    >
      {label}
    </div>
  );
}

export default function App() {
  const {
    records,
    filteredRecords,
    selectedRecord,
    selectedId,
    setSelectedId,
    filter,
    setFilter,
    searchQuery,
    setSearchQuery,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    minScale,
    setMinScale,
    minMagnitude,
    setMinMagnitude,
    resetSearchFilters,
    hasActiveFilters,
    isLoading,
    isRefreshing,
    isLoadingMore,
    canLoadMore,
    loadMoreHistory,
    error,
    lastUpdated,
    autoUpdateEnabled,
    setAutoUpdateEnabled,
    pollIntervalSec,
    setPollIntervalSec,
    nextRefreshIn,
    wsStatus,
    soundEnabled,
    setSoundEnabled,
    notificationEnabled,
    notificationHint,
    dismissNotificationHint,
    toggleNotificationEnabled,
    activeEEW,
    dismissEEW,
    refreshNow,
    triggerTestEEW,
    clearTestRecords,
    hasTestRecords,
    archiveDate,
    selectArchiveDate,
    exitArchiveMode,
    counts,
    latestUserquake,
  } = useQuakeFeed();

  const [activeView, setActiveView] = useState<AppViewMode>(() =>
    typeof window !== 'undefined'
      ? (parseViewFromHash(window.location.hash) ?? 'dashboard')
      : 'dashboard',
  );

  // Hash routing: reflect the current screen in the URL so it can be
  // bookmarked/shared, and let back/forward move between screens.
  useEffect(() => {
    const onHashChange = () => {
      setActiveView(parseViewFromHash(window.location.hash) ?? 'dashboard');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (parseViewFromHash(window.location.hash) !== activeView) {
      window.history.pushState(null, '', viewToHash(activeView));
    }
  }, [activeView]);
  const [mobileOpenGroup, setMobileOpenGroup] = useState<NavGroupId | null>(null);
  const [isTestModalOpen, setIsTestModalOpen] = useState(false);
  const [showStartupSplash, setShowStartupSplash] = useState(true);
  const [themeSettings, setThemeSettings] = useState<ThemeSettings>(() => loadThemeSettings());
  const [colorVisionMode, setColorVisionMode] = useState<ColorVisionMode>(() =>
    loadColorVisionMode(),
  );
  const [showA11yOnboarding, setShowA11yOnboarding] = useState(false);
  const hasTriggeredInitialA11yPromptRef = useRef(false);
  const [bgmSettings, setBgmSettings] = useState<BgmSettings>(() => loadBgmSettings());
  const [eewSpeechSettings, setEewSpeechSettings] = useState<EewSpeechSettings>(() =>
    loadEewSpeechSettings(),
  );
  const [detectedLocation, setDetectedLocation] = useState<RegisteredRegion | null>(null);
  const [isEewSpeaking, setIsEewSpeaking] = useState(false);
  const [lastSpokenScript, setLastSpokenScript] = useState<string | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [lang, setLang] = useState<AppLanguage>(() => loadLanguage());
  const [a11ySettings, setA11ySettings] = useState<AccessibilityAssistSettings>(() =>
    loadAccessibilitySettings(),
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [testOfflinePreview, setTestOfflinePreview] = useState(false);
  const [testFocusEmergencies, setTestFocusEmergencies] = useState<ActiveEmergencyItem[]>([]);
  const [emergencyFocusMinimized, setEmergencyFocusMinimized] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [selectedGlossaryTermId, setSelectedGlossaryTermId] = useState<string | null>(null);
  const [subtitleState, setSubtitleState] = useState<SubtitleState>(IDLE_SUBTITLE_STATE);
  const [isQueueSpeaking, setIsQueueSpeaking] = useState(false);
  const [measuredFps, setMeasuredFps] = useState<number | null>(null);
  const [autoLightweightLevel, setAutoLightweightLevel] = useState<0 | 1 | 2>(0);
  const [srLiveMessage, setSrLiveMessage] = useState('');
  const lastSrAnnounceAtRef = useRef(0);
  const detailContainerRef = useRef<HTMLDivElement | null>(null);
  const mobileNavRef = useRef<HTMLDivElement | null>(null);

  const m = getMessages(lang);
  const ext = getExtendedMessages(lang);

  const hub = useDisasterHub(lang, records);
  const [mapGenSettings, setMapGenSettings] = useState<MapGeneratorSettings>(() =>
    loadMapGeneratorSettings(),
  );
  const [mapGenTargetRecordId, setMapGenTargetRecordId] = useState<string | null>(null);
  const [mapGenInitialMode, setMapGenInitialMode] = useState<MapGenerationMode>('observed');
  const [waveSimTargetRecordId, setWaveSimTargetRecordId] = useState<string | null>(null);

  const { autoGeneratedEntries, clearAutoHistory } = useAutoMapGenerator({
    records,
    settings: mapGenSettings,
    lang,
    colorVisionMode,
  });

  const handleOpenMapGenerator = (
    record: JMAQuake551 | EEW556,
    mode: MapGenerationMode,
  ) => {
    setMapGenTargetRecordId(record.id);
    setMapGenInitialMode(mode);
    if (activeEEW) {
      dismissEEW();
    }
    setActiveView('map_generator');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenWaveSimulator = (record: JMAQuake551 | EEW556) => {
    setWaveSimTargetRecordId(record.id);
    if (activeEEW) {
      dismissEEW();
    }
    setActiveView('wave_simulator');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const speechSupported = isSpeechSynthesisSupported();
  const effectiveSpeechLang = resolveEffectiveSpeechLanguage(eewSpeechSettings.speechLanguage, lang);
  const currentLocation = resolveCurrentLocationContext(detectedLocation, hub.registeredRegions);
  const activeEewImpact = activeEEW
    ? analyzeLocalEewImpact(activeEEW, currentLocation, {
        regionSnapshots: hub.regionSnapshots,
        jmaTsunamis: hub.jmaTsunamis,
      })
    : null;

  const announceToScreenReader = (msg: string) => {
    if (!a11ySettings.screenReaderAnnouncements) return;
    const now = Date.now();
    if (now - lastSrAnnounceAtRef.current < 1500) return;
    lastSrAnnounceAtRef.current = now;
    setSrLiveMessage(msg);
  };

  const enqueueAssistSpeech = (
    text: string,
    category: SpeechCategory = 'manual',
    isTest = false,
  ) => {
    disasterSpeechQueue.enqueue({
      id: `${category}-${Date.now()}`,
      category,
      text,
      lang: effectiveSpeechLang,
      rate: eewSpeechSettings.rate,
      pitch: eewSpeechSettings.pitch,
      volume: eewSpeechSettings.volume,
      voiceURI: eewSpeechSettings.preferredVoiceName,
      repeatCount: a11ySettings.speechRepeatCount,
      isTest,
    });
  };

  // Build concurrent active emergencies (real EEW + real Tsunami Warning/Major + isolated test simulations)
  const realEmergencies = useMemo<ActiveEmergencyItem[]>(() => {
    const items: ActiveEmergencyItem[] = [];
    if (activeEEW && !activeEEW.isTest) {
      const isCancelled = activeEEW.code === 556 && activeEEW.cancelled;
      const easy = activeEEW.code === 556 ? buildEasyJapaneseForEEW(activeEEW) : null;
      items.push({
        id: `real-eew-${activeEEW.id}`,
        kind: 'eew',
        title:
          activeEEW.code === 556
            ? isCancelled
              ? '緊急地震速報（取消）'
              : `緊急地震速報（警報）震源：${activeEEW.earthquake?.hypocenter.name ?? '調査中'}`
            : '緊急地震速報（発表検出）',
        easyTitle: easy?.simplified,
        regions:
          activeEEW.code === 556
            ? Array.from(new Set((activeEEW.areas ?? []).map((a) => a.pref || a.name)))
            : [],
        actionGuidance:
          easy?.actionNote ??
          '強い揺れに警戒し、今すぐ頭を守って安全な場所へ身を寄せてください。',
        issuedAt: activeEEW.time,
        isTest: false,
        isCancelled,
      });
    }
    for (const ts of selectActiveTsunamiBulletins(hub.jmaTsunamis)) {
      if (ts.highestSeverity === 'major_warning' || ts.highestSeverity === 'warning') {
        const easyTs = buildEasyJapaneseForTsunami(ts);
        items.push({
          id: `real-tsunami-${ts.id}`,
          kind: ts.highestSeverity === 'major_warning' ? 'tsunami_major' : 'tsunami_warning',
          title: ts.title,
          easyTitle: easyTs.simplified,
          regions: ts.areas.map((a) => `${a.areaName}${a.maxHeight ? `(${a.maxHeight})` : ''}`),
          actionGuidance: easyTs.actionNote,
          issuedAt: ts.reportDatetime,
          isTest: false,
        });
      }
    }
    return items;
  }, [activeEEW, hub.jmaTsunamis]);

  // Real emergencies immediately supersede any isolated test simulations (Section 22)
  useEffect(() => {
    if (realEmergencies.length > 0 && (testFocusEmergencies.length > 0 || testOfflinePreview)) {
      setTestFocusEmergencies([]);
      setTestOfflinePreview(false);
    }
  }, [realEmergencies.length, testFocusEmergencies.length, testOfflinePreview]);

  const activeEmergencies = useMemo(
    () => (realEmergencies.length > 0 ? realEmergencies : testFocusEmergencies),
    [realEmergencies, testFocusEmergencies],
  );

  const emergencySignature = activeEmergencies.map((e) => e.id).join('|');
  useEffect(() => {
    if (emergencySignature) {
      setEmergencyFocusMinimized(false);
    }
  }, [emergencySignature]);

  const emergencyFocusActive =
    a11ySettings.emergencyFocusAutoEnabled &&
    activeEmergencies.length > 0 &&
    !emergencyFocusMinimized;

  const effectiveSafeMode = a11ySettings.safeModeEnabled;

  // Persist & apply Accessibility & Assist System CSS/DOM variables without restarting feeds
  useEffect(() => {
    saveAccessibilitySettings(a11ySettings);
    applyAccessibilityToDocument(a11ySettings, {
      safeMode: effectiveSafeMode,
      emergencyFocusActive,
      autoLightweightLevel: a11ySettings.autoLightweightEnabled ? autoLightweightLevel : 0,
    });
  }, [a11ySettings, effectiveSafeMode, emergencyFocusActive, autoLightweightLevel]);

  // Subscribe to priority speech queue subtitles & speaking state
  useEffect(() => {
    const unsubSub = disasterSpeechQueue.subscribeSubtitle(setSubtitleState);
    const unsubSpk = disasterSpeechQueue.subscribeSpeaking(setIsQueueSpeaking);
    return () => {
      unsubSub();
      unsubSpk();
    };
  }, []);

  // Online / Offline event listeners with automatic reconnect refresh (Section 19)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOnline = () => {
      setIsOnline(true);
      announceToScreenReader(lang === 'ja' ? 'オンラインに復帰しました。最新情報を再取得します。' : 'Back online. Refreshing feeds.');
      void refreshNow();
      void hub.refreshEverything();
    };
    const onOffline = () => {
      setIsOnline(false);
      announceToScreenReader(lang === 'ja' ? 'オフラインになりました。新しい緊急情報を受信できません。' : 'You are offline.');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [lang]);

  // Real FPS monitor with hysteresis cooldown for Auto-Lightweight (Section 20)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') return;
    let rafId = 0;
    let frames = 0;
    let windowStart = performance.now();
    let lastLevelChange = 0;

    const tick = (now: number) => {
      frames += 1;
      const elapsed = now - windowStart;
      if (elapsed >= 2000) {
        const fps = Math.round((frames * 1000) / elapsed);
        setMeasuredFps(fps);
        if (a11ySettings.autoLightweightEnabled && now - lastLevelChange >= 8000) {
          setAutoLightweightLevel((prev) => {
            let next: 0 | 1 | 2 = prev;
            if (fps < 22) next = 2;
            else if (fps < 36) next = prev === 2 ? 2 : 1;
            else if (fps >= 48 && prev > 0) next = (prev - 1) as 0 | 1;
            if (next !== prev) lastLevelChange = now;
            return next;
          });
        } else if (!a11ySettings.autoLightweightEnabled) {
          setAutoLightweightLevel(0);
        }
        frames = 0;
        windowStart = now;
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [a11ySettings.autoLightweightEnabled]);

  // Customizable Alt-based keyboard shortcuts (Section 14)
  useEffect(() => {
    if (!a11ySettings.keyboardShortcutsEnabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      const keyChar = e.key.length === 1 ? e.key.toUpperCase() : e.key;
      const combo = `${e.altKey ? 'Alt+' : ''}${e.shiftKey ? 'Shift+' : ''}${keyChar}`;
      const sc = a11ySettings.shortcuts;
      if (combo === sc.home) {
        e.preventDefault();
        setActiveView('dashboard');
      } else if (combo === sc.quake) {
        e.preventDefault();
        setActiveView('quake');
      } else if (combo === sc.weather) {
        e.preventDefault();
        setActiveView('weather');
      } else if (combo === sc.map) {
        e.preventDefault();
        setActiveView('map');
      } else if (combo === sc.status) {
        e.preventDefault();
        setActiveView('status');
      } else if (combo === sc.settings) {
        e.preventDefault();
        setActiveView('settings');
      } else if (combo === sc.glossary) {
        e.preventDefault();
        setGlossaryOpen((v) => !v);
      } else if (combo === sc.readLatest) {
        e.preventDefault();
        const latestQuake = records.find((r): r is JMAQuake551 => r.code === 551);
        if (latestQuake) {
          enqueueAssistSpeech(
            `${latestQuake.earthquake.hypocenter.name}で地震。最大震度${latestQuake.earthquake.maxScale / 10}。`,
            'manual',
            false,
          );
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [a11ySettings.keyboardShortcutsEnabled, a11ySettings.shortcuts, records, effectiveSpeechLang, eewSpeechSettings]);

  useEffect(() => {
    applyThemeToDocument(themeSettings);
    saveThemeSettings(themeSettings);
  }, [themeSettings]);

  useEffect(() => {
    applyColorVisionToDocument(colorVisionMode);
    saveColorVisionMode(colorVisionMode);
  }, [colorVisionMode]);

  useEffect(() => {
    saveBgmSettings(bgmSettings);
  }, [bgmSettings]);

  useEffect(() => {
    saveEewSpeechSettings(eewSpeechSettings);
  }, [eewSpeechSettings]);

  useEffect(() => {
    saveMapGeneratorSettings(mapGenSettings);
  }, [mapGenSettings]);

  useEffect(() => {
    applyLanguageToDocument(lang);
    saveLanguage(lang);
  }, [lang]);

  useEffect(() => {
    if (activeEEW && showStartupSplash) {
      setShowStartupSplash(false);
    }
    if (activeEEW && showA11yOnboarding) {
      setShowA11yOnboarding(false);
    }
  }, [activeEEW, showStartupSplash, showA11yOnboarding]);

  // Offer first-launch color-vision selection right after startup splash unless EEW is active or autostart=1
  useEffect(() => {
    if (showStartupSplash || activeEEW || hasTriggeredInitialA11yPromptRef.current) return;
    hasTriggeredInitialA11yPromptRef.current = true;
    const isAutoStart =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('autostart') === '1';
    if (!isAutoStart && !hasCompletedA11yOnboarding()) {
      setShowA11yOnboarding(true);
    }
  }, [showStartupSplash, activeEEW]);

  // Keep latest speech settings & hub context in a ref so activeEEW updates speak once per alert revision
  const speechContextRef = useRef({
    eewSpeechSettings,
    currentLocation,
    regionSnapshots: hub.regionSnapshots,
    jmaTsunamis: hub.jmaTsunamis,
    lang,
    effectiveSpeechLang,
    soundEnabled,
  });
  speechContextRef.current = {
    eewSpeechSettings,
    currentLocation,
    regionSnapshots: hub.regionSnapshots,
    jmaTsunamis: hub.jmaTsunamis,
    lang,
    effectiveSpeechLang,
    soundEnabled,
  };

  const activeEewKey = activeEEW
    ? `${activeEEW.id}:${activeEEW.code === 556 ? `${activeEEW.issue.serial}:${activeEEW.cancelled}` : activeEEW.type}`
    : '';

  useEffect(() => {
    if (!activeEEW || !activeEewKey) {
      stopDisasterAnnouncement();
      setIsEewSpeaking(false);
      setSpeechError(null);
      return;
    }

    const ctx = speechContextRef.current;
    const impact = analyzeLocalEewImpact(activeEEW, ctx.currentLocation, {
      regionSnapshots: ctx.regionSnapshots,
      jmaTsunamis: ctx.jmaTsunamis,
    });
    const segments = buildEewSpeechSegments(
      activeEEW,
      impact,
      ctx.effectiveSpeechLang,
      ctx.eewSpeechSettings.includePreparednessAdvice,
    );
    const script = segments.map((s) => s.text).join(' ');
    setLastSpokenScript(script);
    setSpeechError(null);

    if (!ctx.eewSpeechSettings.enabled || !isSpeechSynthesisSupported()) {
      return;
    }

    // Slight delay when alert chime is enabled so voice readout starts cleanly right after the chime
    const delayMs = ctx.soundEnabled ? 450 : 80;
    const timer = window.setTimeout(() => {
      speakDisasterSegments(segments, {
        lang: ctx.effectiveSpeechLang,
        rate: ctx.eewSpeechSettings.rate,
        pitch: ctx.eewSpeechSettings.pitch,
        volume: ctx.eewSpeechSettings.volume,
        preferredVoiceName: ctx.eewSpeechSettings.preferredVoiceName,
        onStart: () => {
          setSpeechError(null);
          setIsEewSpeaking(true);
        },
        onEnd: () => setIsEewSpeaking(false),
        onError: (reason) => {
          if (reason !== 'interrupted') {
            setSpeechError(getSpeechErrorMessage(reason, ctx.lang));
          }
        },
      });
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [activeEEW, activeEewKey]);

  // Cancel any active voice readout on unmount
  useEffect(() => {
    return () => {
      stopDisasterAnnouncement();
    };
  }, []);

  useEffect(() => {
    if (!mobileOpenGroup) return;
    const handleOutside = (e: MouseEvent) => {
      if (mobileNavRef.current && !mobileNavRef.current.contains(e.target as Node)) {
        setMobileOpenGroup(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpenGroup(null);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [mobileOpenGroup]);

  const handleToggleThemeMode = () => {
    setThemeSettings((prev) => ({
      ...prev,
      mode: prev.mode === 'dark' ? 'light' : 'dark',
    }));
  };

  const handleSelectColorTheme = (colorTheme: ColorThemeId) => {
    setThemeSettings((prev) => ({
      ...prev,
      colorTheme,
    }));
  };

  const handleSelectBackgroundMotion = (backgroundMotion: BackgroundMotionId) => {
    setThemeSettings((prev) => ({
      ...prev,
      backgroundMotion,
    }));
  };

  const handleChangeUiStyle = (uiStyle: UiStyleId) => {
    setThemeSettings((prev) => ({
      ...prev,
      uiStyle,
    }));
  };

  const handleResetTheme = () => {
    setThemeSettings(DEFAULT_THEME_SETTINGS);
  };

  const handleStopEewSpeech = () => {
    stopDisasterAnnouncement();
    setIsEewSpeaking(false);
    setSpeechError(null);
  };

  const handleDismissEEW = () => {
    handleStopEewSpeech();
    dismissEEW();
  };

  const handleReplayActiveEewSpeech = (overrideLang?: AppLanguage) => {
    if (!activeEEW || !activeEewImpact) return;
    const targetLang = overrideLang ?? effectiveSpeechLang;
    const segments = buildEewSpeechSegments(
      activeEEW,
      activeEewImpact,
      targetLang,
      eewSpeechSettings.includePreparednessAdvice,
    );
    const script = segments.map((s) => s.text).join(' ');
    setLastSpokenScript(script);
    setSpeechError(null);
    speakDisasterSegments(segments, {
      lang: targetLang,
      rate: eewSpeechSettings.rate,
      pitch: eewSpeechSettings.pitch,
      volume: eewSpeechSettings.volume,
      preferredVoiceName: overrideLang ? '' : eewSpeechSettings.preferredVoiceName,
      onStart: () => {
        setSpeechError(null);
        setIsEewSpeaking(true);
      },
      onEnd: () => setIsEewSpeaking(false),
      onError: (reason) => {
        if (reason !== 'interrupted') {
          setSpeechError(getSpeechErrorMessage(reason, lang));
        }
      },
    });
  };

  const handleSwitchActiveSpeechLang = (nextLang: AppLanguage) => {
    setEewSpeechSettings((prev) => ({
      ...prev,
      speechLanguage: nextLang,
      preferredVoiceName: '',
    }));
    handleReplayActiveEewSpeech(nextLang);
  };

  const handleTestEewSpeech = () => {
    const loc: CurrentLocationContext = currentLocation;
    const nowStr = new Date().toISOString();
    const sampleAlert: EEW556 = {
      id: `speech-test-${Date.now()}`,
      code: 556,
      time: nowStr,
      isTest: true,
      cancelled: false,
      issue: {
        time: nowStr,
        eventId: `speech-test-evt-${Date.now()}`,
        serial: '1',
      },
      earthquake: {
        originTime: nowStr,
        arrivalTime: nowStr,
        hypocenter: {
          name: `${loc.prefectureName}近海`,
          reduceName: loc.prefectureName,
          latitude: Number((loc.lat - 0.18).toFixed(2)),
          longitude: Number((loc.lon + 0.14).toFixed(2)),
          depth: 30,
          magnitude: 6.4,
        },
      },
      areas: [
        {
          pref: loc.prefectureName,
          name: loc.label,
          scaleFrom: 45,
          scaleTo: 50,
          kindCode: '10',
        },
      ],
    };

    const impact = analyzeLocalEewImpact(sampleAlert, loc, {
      regionSnapshots: hub.regionSnapshots,
      jmaTsunamis: hub.jmaTsunamis,
    });
    const segments = buildEewSpeechSegments(
      sampleAlert,
      impact,
      effectiveSpeechLang,
      eewSpeechSettings.includePreparednessAdvice,
    );
    const script = segments.map((s) => s.text).join(' ');
    setLastSpokenScript(script);
    setSpeechError(null);
    speakDisasterSegments(segments, {
      lang: effectiveSpeechLang,
      rate: eewSpeechSettings.rate,
      pitch: eewSpeechSettings.pitch,
      volume: eewSpeechSettings.volume,
      preferredVoiceName: eewSpeechSettings.preferredVoiceName,
      onStart: () => {
        setSpeechError(null);
        setIsEewSpeaking(true);
      },
      onEnd: () => setIsEewSpeaking(false),
      onError: (reason) => {
        if (reason !== 'interrupted') {
          setSpeechError(getSpeechErrorMessage(reason, lang));
        }
      },
    });
  };

  const handleDetectNearestRegion = (lat: number, lon: number) => {
    const nearest = createRegionFromOffice(findNearestWeatherOffice(lat, lon));
    setDetectedLocation(nearest);
    hub.addNearestRegionByCoords(lat, lon);
  };

  const effectiveBgMotion = resolveEffectiveBackgroundMotion(
    themeSettings.backgroundMotion,
    themeSettings.mode,
  );

  const handleSelectQuakeFilter = (nextFilter: QuakeFilter) => {
    setFilter(nextFilter);
    setActiveView('quake');
  };

  const handleSelectRecord = (id: string) => {
    setSelectedId(id);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      detailContainerRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  };

  const navigateFromViewString = (view: string) => {
    setActiveView(view as AppViewMode);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenGlossaryTerm = (termId: string) => {
    setSelectedGlossaryTermId(termId);
    setGlossaryOpen(true);
  };

  const handleApplyImportedBackup = (payload: NonNullable<BackupValidationResult['payload']>) => {
    const s = payload.settings;
    setLang(s.lang);
    setThemeSettings(s.theme);
    setColorVisionMode(s.colorVisionMode);
    setA11ySettings(s.accessibility);
    setSoundEnabled(s.soundEnabled);
    setAutoUpdateEnabled(s.autoUpdateEnabled);
    setPollIntervalSec(s.pollIntervalSec);
    setEewSpeechSettings(s.eewSpeech);
    setBgmSettings((prev) => ({
      ...prev,
      ...s.bgm,
    }));
  };

  const handleQuickApplyPreset = (presetId: Exclude<AccessibilityPresetId, 'custom'>) => {
    const res = computePresetApplication(presetId, {
      a11y: a11ySettings,
      theme: themeSettings,
      colorVisionMode,
      eewSpeechEnabled: eewSpeechSettings.enabled,
    });
    setA11ySettings(res.a11y);
    setThemeSettings(res.theme);
    setColorVisionMode(res.colorVisionMode);
    if (res.eewSpeechEnabled !== eewSpeechSettings.enabled) {
      setEewSpeechSettings((prev) => ({ ...prev, enabled: res.eewSpeechEnabled }));
    }
  };

  const handleRunVerificationTest = (testId: VerificationTestId): string | void => {
    const nowTime = new Date().toLocaleTimeString('ja-JP');
    switch (testId) {
      case 'normal_notification':
        recordAndDispatchNotification(
          {
            id: `test-normal-${Date.now()}`,
            category: 'quake',
            title: '【TEST / 訓練・動作確認】通常通知テスト',
            body: 'NEiNの通知システムは正常に動作しています（実際の災害情報ではありません）。',
            timestampIso: new Date().toISOString(),
            severity: 'info',
            statusTag: 'issued',
            isTest: true,
          },
          hub.notificationPrefs,
        );
        return lang === 'ja' ? '通常通知テストを送信しました（TEST表記）。' : 'Normal test toast dispatched.';
      case 'tsunami_warning':
        setTestFocusEmergencies([
          {
            id: `test-tsunami-${Date.now()}`,
            kind: 'tsunami_warning',
            title: '【TEST】津波警報発表シミュレーション（相模湾・伊豆諸島）',
            easyTitle: '【テスト】つなみけいほうが出た想定の訓練です。相模湾に高い津波が来る想定です。',
            regions: ['神奈川県（予想3m）', '静岡県（予想3m）', '千葉県内房（予想1m）'],
            actionGuidance: '【訓練確認】実際の津波警報時は、海岸や川沿いから直ちに高台・避難ビルへ避難してください。',
            issuedAt: nowTime,
            isTest: true,
          },
        ]);
        if (soundEnabled) playEEWAlertChime(false);
        return;
      case 'weather_warning':
        setTestFocusEmergencies([
          {
            id: `test-weather-${Date.now()}`,
            kind: 'weather_special',
            title: '【TEST】大雨特別警報シミュレーション（土砂災害・浸水警戒）',
            easyTitle: '【テスト】おおあめとくべつけいほうが出た想定の訓練です。',
            regions: ['東京都23区西部', '神奈川県東部'],
            actionGuidance: '【訓練確認】特別警報時は直ちに命を守る行動をとってください（警戒レベル5相当）。',
            issuedAt: nowTime,
            isTest: true,
          },
        ]);
        if (soundEnabled) playEEWAlertChime(false);
        return;
      case 'alert_chime':
        playEEWAlertChime(false);
        return lang === 'ja' ? '防災警報チャイムを鳴動しました（TEST）。' : 'Played test alert chime.';
      case 'voice_speech':
        enqueueAssistSpeech(
          lang === 'ja'
            ? 'こちらは訓練・動作確認の音声読み上げテストです。実際の災害ではありません。'
            : 'This is a verification test of the NEiN disaster voice readout system. Not a real alert.',
          'test',
          true,
        );
        return lang === 'ja' ? '音声読み上げテストを開始しました（TEST）。' : 'Voice readout test started.';
      case 'subtitles':
        setA11ySettings((prev) => ({ ...prev, subtitleEnabled: true }));
        enqueueAssistSpeech(
          lang === 'ja'
            ? '【TEST】字幕表示テストです。聴覚補助モードでは読み上げ文章を正確に字幕バーへ表示します。'
            : '[TEST] Live subtitle verification. Hearing assist displays exact spoken text here.',
          'test',
          true,
        );
        return;
      case 'visual_alert':
        setA11ySettings((prev) => ({ ...prev, emphasizeEmergencyCards: true }));
        recordAndDispatchNotification(
          {
            id: `test-visual-${Date.now()}`,
            category: 'eew',
            title: '【TEST / 訓練・動作確認】非点滅 視覚通知テスト',
            body: '点滅を使わず、高コントラスト枠線とテキストで安全に緊急度を示します。',
            timestampIso: new Date().toISOString(),
            severity: 'warning',
            statusTag: 'issued',
            isTest: true,
          },
          hub.notificationPrefs,
        );
        return lang === 'ja' ? '非点滅の視覚通知・緊急カード枠強調を確認しました。' : 'Non-flashing visual alert verified.';
      case 'vibration':
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate([180, 90, 180]);
          return lang === 'ja' ? '振動パターン（180ms-90ms-180ms）を送信しました。' : 'Vibration pattern triggered.';
        }
        return lang === 'ja'
          ? 'このブラウザ・端末は Vibration API に非対応です（正常にフォールバックしました）。'
          : 'Vibration API is not supported on this device/browser.';
      case 'emergency_focus':
        setTestFocusEmergencies([
          {
            id: `test-focus-eew-${Date.now()}`,
            kind: 'eew',
            title: '【TEST】緊急地震速報（警報）相模湾 M7.0 予想震度6弱',
            easyTitle: '【テスト】緊急地震速報の訓練です。相模湾で強い揺れが予想されています。',
            regions: ['神奈川県', '東京都', '静岡県', '千葉県'],
            actionGuidance: '【訓練確認】頭を守って、机の下など安全な場所で揺れがおさまるのを待ってください。',
            issuedAt: nowTime,
            isTest: true,
          },
          {
            id: `test-focus-tsunami-${Date.now()}`,
            kind: 'tsunami_major',
            title: '【TEST】大津波警報（同時発生シミュレーション）',
            easyTitle: '【テスト】おおつなみけいほうが同時に出た想定の訓練です。',
            regions: ['相模湾沿岸（予想5m）', '伊豆諸島（予想3m）'],
            actionGuidance: '【訓練確認】複数の緊急警報が同時発生しても、NEiNは双方を見落とさず並列表示します。',
            issuedAt: nowTime,
            isTest: true,
          },
        ]);
        if (soundEnabled) playEEWAlertChime(false);
        return;
      case 'color_vision_check':
        setActiveView('settings');
        return;
      case 'offline_preview':
        setTestOfflinePreview(true);
        return;
    }
  };

  const mobileSubItems: Array<{ id: QuakeFilter; label: string }> = [
    { id: 'all', label: m.list.tabAll },
    { id: 'quake', label: m.list.tabQuake },
    { id: 'eew', label: m.list.tabEew },
    { id: 'other', label: m.list.tabOther },
  ];

  return (
    <div
      id="top"
      className={`relative flex min-h-screen flex-col text-slate-900 transition-colors dark:text-slate-100 ${
        effectiveBgMotion === 'off' || effectiveSafeMode ? 'bg-[var(--nein-canvas)]' : 'bg-transparent'
      }`}
    >
      {/* Skip-to-main-content keyboard link (Section 14) */}
      <a href="#main-content" className="nein-skip-link">
        {lang === 'ja' ? 'メインコンテンツへスキップ' : 'Skip to main content'}
      </a>

      {/* Throttled ARIA Live Region for Screen Readers (Section 13) */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {srLiveMessage}
      </div>

      {!effectiveSafeMode && (
        <Suspense fallback={null}>
          <BackgroundMotionLayer
          motion={themeSettings.backgroundMotion}
          themeMode={themeSettings.mode}
          motionMode={
            emergencyFocusActive || autoLightweightLevel >= 2
              ? 'off'
              : autoLightweightLevel === 1 && a11ySettings.motionMode === 'standard'
              ? 'reduced'
              : a11ySettings.motionMode
            }
          />
        </Suspense>
      )}

      {/* Safe Mode Top Banner (Section 21) */}
      {effectiveSafeMode && (
        <div
          role="status"
          data-testid="safe-mode-banner"
          className="relative z-50 border-b-2 border-amber-500 bg-amber-100 dark:bg-amber-950 text-amber-950 dark:text-amber-100 px-4 py-2 text-xs"
        >
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-extrabold">
              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
              {lang === 'ja'
                ? 'セーフモードで稼働中（Classic UI固定・装飾・背景・BGM停止／防災受信と設定保護は維持）'
                : 'Safe Mode Active (Classic UI, decorative FX & BGM disabled; normal settings safely preserved)'}
            </span>
            <button
              type="button"
              data-testid="exit-safe-mode-banner-btn"
              onClick={() => setA11ySettings((prev) => ({ ...prev, safeModeEnabled: false }))}
              className="px-3 py-1 rounded bg-emerald-700 text-white font-bold"
            >
              {lang === 'ja' ? '通常モードへ復帰' : 'Return to Normal Mode'}
            </button>
          </div>
        </div>
      )}

      {/* Offline Warning Banner (Section 19) */}
      <div className="relative z-50">
        <OfflineWarningBanner
          isOffline={!isOnline}
          isTestPreview={testOfflinePreview}
          lang={lang}
          lastUpdatedAt={lastUpdated}
          onRetryOnline={() => {
            setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
            void refreshNow();
            void hub.refreshEverything();
          }}
          onOpenGlossary={() => setGlossaryOpen(true)}
          onExitTestPreview={() => setTestOfflinePreview(false)}
        />
      </div>

      {/* Emergency Focus Mode Priority Panel (Section 16) */}
      {emergencyFocusActive && (
        <div className="relative z-50">
          <EmergencyFocusOverlay
            emergencies={activeEmergencies}
            lang={lang}
            a11y={a11ySettings}
            colorVisionMode={colorVisionMode}
            bgmPaused={bgmSettings.enabled}
            onDismiss={() => {
              if (activeEmergencies.every((e) => e.isTest)) {
                setTestFocusEmergencies([]);
              } else {
                setEmergencyFocusMinimized(true);
              }
            }}
            onSpeakSummary={(txt) =>
              enqueueAssistSpeech(txt, 'eew', activeEmergencies.every((e) => e.isTest))
            }
            onOpenGlossaryTerm={handleOpenGlossaryTerm}
          />
        </div>
      )}

      <Header
        lang={lang}
        activeView={activeView}
        onSelectView={(v) => {
          setActiveView(v);
          setMobileOpenGroup(null);
          if (typeof window !== 'undefined') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
        onOpenTestModal={() => setIsTestModalOpen(true)}
      />

      {/* Mobile Grouped Navigation (< md) matching [Icon] HOME / [Icon] QUAKE ▾ / [Icon] WEATHER ▾ / [Icon] DISASTER ▾ / [Icon] TOOLS ▾ / ⚙ */}
      <div
        ref={mobileNavRef}
        className="relative z-40 border-b border-[var(--nein-border)] bg-[var(--nein-surface)] px-3.5 py-2.5 md:hidden"
      >
        <div
          role="tablist"
          aria-label={m.nav.mobileModeSwitcher}
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            role="tab"
            data-active={activeView === 'dashboard'}
            aria-selected={activeView === 'dashboard'}
            onClick={() => {
              setActiveView('dashboard');
              setMobileOpenGroup(null);
            }}
            className={`nein-tab-home inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-bold tracking-wide transition-colors cursor-pointer ${
              activeView === 'dashboard'
                ? 'border-[var(--nein-accent-border)] bg-[var(--nein-accent-soft)] text-[var(--nein-accent-text)]'
                : 'border-[var(--nein-border)] bg-[var(--nein-sub)] text-slate-700 dark:text-slate-200'
            }`}
          >
            <LayoutDashboard className="nein-tab-icon h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>HOME</span>
          </button>

          {NAV_GROUPS.map((group) => {
            const active = isGroupActive(group, activeView);
            const expanded = mobileOpenGroup === group.id;
            const GroupIcon = group.icon;
            return (
              <button
                key={group.id}
                type="button"
                role="tab"
                data-testid={group.id === 'quake' ? 'mobile-nav-nein-quack' : undefined}
                data-active={active}
                data-expanded={expanded}
                aria-selected={active}
                aria-expanded={expanded}
                onClick={() =>
                  setMobileOpenGroup((prev) => (prev === group.id ? null : group.id))
                }
                className={`${group.animClass} inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-bold tracking-wide transition-colors cursor-pointer ${
                  active || expanded
                    ? 'border-[var(--nein-accent-border)] bg-[var(--nein-accent-soft)] text-[var(--nein-accent-text)]'
                    : 'border-[var(--nein-border)] bg-[var(--nein-sub)] text-slate-700 dark:text-slate-200'
                }`}
              >
                <GroupIcon className="nein-tab-icon h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{group.title}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
            );
          })}

          <button
            type="button"
            role="tab"
            data-testid="mobile-nav-system-settings"
            data-active={activeView === 'settings'}
            aria-label={m.nav.settings}
            aria-selected={activeView === 'settings'}
            onClick={() => {
              setActiveView('settings');
              setMobileOpenGroup(null);
            }}
            className={`nein-tab-settings inline-flex items-center justify-center rounded-md border p-1.5 transition-colors cursor-pointer ${
              activeView === 'settings'
                ? 'border-[var(--nein-accent-border)] bg-[var(--nein-accent-soft)] text-[var(--nein-accent-text)]'
                : 'border-[var(--nein-border)] bg-[var(--nein-sub)] text-slate-700 dark:text-slate-200'
            }`}
          >
            <Settings className="nein-tab-icon h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {mobileOpenGroup && (
          <div className="nein-dropdown-panel mt-2.5 rounded-lg border border-[var(--nein-border)] bg-[var(--nein-sub)] p-2">
            <div className="mb-1.5 border-b border-[var(--nein-border-subtle)] px-2 pb-1.5 text-[11px] font-extrabold tracking-wider text-slate-500 dark:text-slate-400">
              {NAV_GROUPS.find((g) => g.id === mobileOpenGroup)?.title}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {NAV_GROUPS.find((g) => g.id === mobileOpenGroup)?.items.map((item) => {
                const isItemActive = item.matchViews
                  ? item.matchViews.includes(activeView)
                  : activeView === item.view;
                const ItemIcon = item.icon;
                return (
                  <button
                    key={item.view}
                    type="button"
                    onClick={() => {
                      setActiveView(item.view);
                      setMobileOpenGroup(null);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      isItemActive
                        ? 'border-[var(--nein-accent-border)] bg-[var(--nein-accent-soft)] text-[var(--nein-accent-text)]'
                        : 'border-[var(--nein-border)] bg-[var(--nein-surface)] text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <ItemIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{item.labels[lang]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {activeView === 'quake' && (
          <div className="mt-2.5 space-y-1.5">
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {mobileSubItems.map((sub) => {
                const active = filter === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => handleSelectQuakeFilter(sub.id)}
                    className={`rounded-md border px-2 py-1.5 text-xs font-medium leading-snug transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--nein-accent-border)] bg-[var(--nein-accent-soft)] font-semibold text-[var(--nein-accent-text)]'
                        : 'border-[var(--nein-border)] bg-[var(--nein-sub)] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {sub.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() =>
                handleSelectQuakeFilter(filter === 'userquake' ? 'all' : 'userquake')
              }
              className={`flex w-full items-center justify-between rounded-md border border-dashed px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                filter === 'userquake'
                  ? 'border-[var(--nein-accent-border)] bg-[var(--nein-accent-soft)] text-[var(--nein-accent-text)]'
                  : 'border-[var(--nein-border)] bg-[var(--nein-sub)] text-slate-700 dark:text-slate-300'
              }`}
            >
              <span>
                {lang === 'en'
                  ? 'Userquake Felt Corner (Separate)'
                  : lang === 'zh'
                  ? '地震体感信息专区（独立）'
                  : lang === 'ko'
                  ? '지진 체감 정보 코너 (별도)'
                  : '地震感知情報コーナー（別枠）'}
              </span>
              <span className="font-mono text-[11px] tabular-nums">{counts.userquake}</span>
            </button>
          </div>
        )}
      </div>

      {(activeView === 'quake' ||
        activeView === 'jma_quake' ||
        activeView === 'map_generator' ||
        activeView === 'wave_simulator') && (
        <div className="relative z-10 border-b border-[var(--nein-border)] bg-[var(--nein-surface)]">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-2 px-4 py-2 sm:px-6">
            <button
              type="button"
              onClick={() => setActiveView('quake')}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                activeView === 'quake'
                  ? 'border-[var(--nein-accent)] bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)]'
                  : 'border-[var(--nein-border)] bg-[var(--nein-sub)] text-slate-700 dark:text-slate-300'
              }`}
            >
              {ext.quakeExt.subViewP2P}
            </button>
            <button
              type="button"
              data-testid="quack-submenu-jma"
              onClick={() => setActiveView('jma_quake')}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                activeView === 'jma_quake'
                  ? 'border-[var(--nein-accent)] bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)]'
                  : 'border-[var(--nein-border)] bg-[var(--nein-sub)] text-slate-700 dark:text-slate-300'
              }`}
            >
              {ext.quakeExt.subViewJmaQuake}
            </button>
            <button
              type="button"
              data-testid="quack-submenu-map-generator"
              onClick={() => {
                if (selectedRecord && (selectedRecord.code === 551 || selectedRecord.code === 556)) {
                  handleOpenMapGenerator(
                    selectedRecord,
                    selectedRecord.code === 556 ? 'eew' : 'observed',
                  );
                } else {
                  setActiveView('map_generator');
                }
              }}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                activeView === 'map_generator'
                  ? 'border-[var(--nein-accent)] bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)]'
                  : 'border-[var(--nein-border)] bg-[var(--nein-sub)] text-slate-700 hover:border-[var(--nein-accent-border)] hover:text-[var(--nein-accent-text)] dark:text-slate-200'
              }`}
            >
              {lang === 'en'
                ? 'Map Generator & Settings'
                : lang === 'zh'
                ? '震度地图生成・设置'
                : lang === 'ko'
                ? '진도 지도 생성・설정'
                : '震度マップ生成・設定 (MAP GEN)'}
            </button>
            <button
              type="button"
              data-testid="quack-submenu-wave-simulator"
              onClick={() => {
                if (selectedRecord && (selectedRecord.code === 551 || selectedRecord.code === 556)) {
                  handleOpenWaveSimulator(selectedRecord);
                } else {
                  setActiveView('wave_simulator');
                }
              }}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                activeView === 'wave_simulator'
                  ? 'border-[var(--nein-accent)] bg-[var(--nein-accent)] text-[var(--nein-accent-contrast)]'
                  : 'border-[var(--nein-border)] bg-[var(--nein-sub)] text-slate-700 hover:border-[var(--nein-accent-border)] hover:text-[var(--nein-accent-text)] dark:text-slate-200'
              }`}
            >
              {lang === 'en'
                ? 'P/S Wave Simulator'
                : lang === 'zh'
                ? 'P波・S波 到达预测'
                : lang === 'ko'
                ? 'P파・S파 도달 예측'
                : 'P波・S波 到達予測'}
            </button>
          </div>
        </div>
      )}

      {activeView === 'quake' && (
        <div className="relative z-10">
          <WorkspaceToolbar
            lang={lang}
            wsStatus={wsStatus}
            autoUpdateEnabled={autoUpdateEnabled}
            onToggleAutoUpdate={() => setAutoUpdateEnabled(!autoUpdateEnabled)}
            pollIntervalSec={pollIntervalSec}
            onChangePollInterval={setPollIntervalSec}
            nextRefreshIn={nextRefreshIn}
            lastUpdated={lastUpdated}
            isRefreshing={isRefreshing}
            onRefreshNow={() => void refreshNow()}
            soundEnabled={soundEnabled}
            onToggleSound={() => setSoundEnabled(!soundEnabled)}
            notificationEnabled={notificationEnabled}
            onToggleNotification={() => void toggleNotificationEnabled()}
            notificationHint={notificationHint}
            onDismissNotificationHint={dismissNotificationHint}
            onQuickTestEEW={() => triggerTestEEW('kanto_alert')}
            hasTestRecords={hasTestRecords}
            onClearTestRecords={clearTestRecords}
            archiveDate={archiveDate}
            onExitArchiveMode={exitArchiveMode}
          />
        </div>
      )}

      <main
        id="main-content"
        tabIndex={-1}
        key={activeView}
        className={`nein-view-stage relative z-10 mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-5 px-4 py-5 sm:px-6 ${
          bgmSettings.enabled || a11ySettings.subtitleEnabled ? 'pb-28' : ''
        }`}
      >
        <Suspense fallback={<ViewLoadingFallback lang={lang} />}>
        {activeView === 'dashboard' ? (
          <ComprehensiveDashboard
            lang={lang}
            colorVisionMode={colorVisionMode}
            cards={hub.dashboardCards}
            onMoveCard={hub.moveDashboardCard}
            onToggleVisible={hub.toggleDashboardCardVisible}
            onToggleSize={hub.toggleDashboardCardSize}
            onResetLayout={hub.resetDashboardCards}
            onNavigate={navigateFromViewString}
            onRefreshAll={() => {
              void refreshNow();
              void hub.refreshEverything();
            }}
            p2pRecords={records}
            jmaQuakes={hub.jmaQuakes}
            jmaTsunamis={hub.jmaTsunamis}
            xmlBulletins={hub.xmlBulletins}
            volcanoes={hub.volcanoes}
            typhoons={hub.typhoons}
            registeredRegions={hub.registeredRegions}
            regionSnapshots={hub.regionSnapshots}
            airQuality={hub.airQuality}
            timelineEvents={hub.timelineEvents}
            sourceHealth={hub.sourceHealth}
          />
        ) : activeView === 'weather' ? (
          <WeatherDashboard
            lang={lang}
            isActive={activeView === 'weather'}
            themeMode={themeSettings.mode}
            colorVisionMode={colorVisionMode}
          />
        ) : activeView === 'radar' ? (
          <RadarSatelliteView
            lang={lang}
            timelines={hub.radarTimelines}
            onRefresh={() => void hub.refreshCoreFeeds(true)}
          />
        ) : activeView === 'typhoon' || activeView === 'marine' ? (
          <TyphoonMarineView
            lang={lang}
            section={activeView === 'marine' ? 'marine' : 'typhoon'}
            typhoons={hub.typhoons}
            marine={hub.marine}
            xmlBulletins={hub.xmlBulletins}
            activeOfficeCode={hub.activeRegionOfficeCode}
            onSelectOfficeCode={hub.setActiveRegionOfficeCode}
            onRefresh={() => void hub.refreshEverything()}
          />
        ) : activeView === 'hazards' ? (
          <DisasterHazardsView
            lang={lang}
            colorVisionMode={colorVisionMode}
            xmlBulletins={hub.xmlBulletins}
            timelines={hub.radarTimelines}
            onRefresh={() => void hub.refreshCoreFeeds(true)}
          />
        ) : activeView === 'templates' ? (
          <DisasterTemplateView
            lang={lang}
            xmlBulletins={hub.xmlBulletins}
            typhoons={hub.typhoons}
            volcanoes={hub.volcanoes}
            activeOfficeCode={hub.activeRegionOfficeCode}
            onSelectOfficeCode={hub.setActiveRegionOfficeCode}
            onRefresh={() => void hub.refreshEverything()}
          />
        ) : activeView === 'volcano' ? (
          <VolcanoView
            lang={lang}
            colorVisionMode={colorVisionMode}
            volcanoes={hub.volcanoes}
            xmlBulletins={hub.xmlBulletins}
            onRefresh={() => void hub.refreshEverything()}
          />
        ) : activeView === 'environment' ? (
          <EnvironmentView
            lang={lang}
            airQuality={hub.airQuality}
            xmlBulletins={hub.xmlBulletins}
            activeOfficeCode={hub.activeRegionOfficeCode}
            onSelectOfficeCode={hub.setActiveRegionOfficeCode}
            onRefresh={() => void hub.refreshEverything()}
          />
        ) : activeView === 'map' ? (
          <NationalDisasterMap
            lang={lang}
            colorVisionMode={colorVisionMode}
            config={hub.mapConfig}
            onChangeConfig={hub.setMapConfig}
            onResetConfig={hub.resetMapConfig}
            p2pRecords={records}
            jmaQuakes={hub.jmaQuakes}
            jmaTsunamis={hub.jmaTsunamis}
            volcanoes={hub.volcanoes}
            typhoons={hub.typhoons}
            amedasPoints={hub.amedasPoints}
            onRequestAmedas={() => void hub.loadNationwideAmedas(false)}
            radarTimelines={hub.radarTimelines}
          />
        ) : activeView === 'jma_quake' || activeView === 'tsunami' ? (
          <QuakeExtendedPanel
            lang={lang}
            colorVisionMode={colorVisionMode}
            mode={activeView}
            jmaQuakes={hub.jmaQuakes}
            jmaTsunamis={hub.jmaTsunamis}
            xmlBulletins={hub.xmlBulletins}
            onLoadTsunamiDetail={hub.loadTsunamiEventDetail}
            onRefresh={() => void hub.refreshCoreFeeds(true)}
          />
        ) : activeView === 'map_generator' ? (
          <NeinMapGeneratorView
            lang={lang}
            colorVisionMode={colorVisionMode}
            records={records}
            initialRecordId={mapGenTargetRecordId}
            initialMode={mapGenInitialMode}
            settings={mapGenSettings}
            onChangeSettings={setMapGenSettings}
            autoGeneratedEntries={autoGeneratedEntries}
            onClearAutoHistory={clearAutoHistory}
            showMapTextSummary={a11ySettings.showMapTextSummary}
          />
        ) : activeView === 'wave_simulator' ? (
          <SeismicWaveSimulatorView
            lang={lang}
            colorVisionMode={colorVisionMode}
            records={records}
            registeredRegions={hub.registeredRegions}
            detectedLocation={detectedLocation}
            initialRecordId={waveSimTargetRecordId}
          />
        ) : activeView === 'life_calc' ||
          activeView === 'life_timer' ||
          activeView === 'life_convert' ||
          activeView === 'life_notes' ? (
          <LifeToolsWorkspace
            lang={lang}
            activeTool={activeView}
            onSelectTool={setActiveView}
          />
        ) : activeView === 'monitor' ? (
          <RealtimeMonitorView
            lang={lang}
            wsStatus={wsStatus}
            lastUpdated={lastUpdated}
            p2pRecords={records}
            jmaQuakes={hub.jmaQuakes}
            jmaTsunamis={hub.jmaTsunamis}
            xmlBulletins={hub.xmlBulletins}
            typhoons={hub.typhoons}
            volcanoes={hub.volcanoes}
            regionSnapshots={hub.regionSnapshots}
            sourceHealth={hub.sourceHealth}
            onNavigate={navigateFromViewString}
            onRefreshAll={() => {
              void refreshNow();
              void hub.refreshEverything();
            }}
          />
        ) : activeView === 'replay' || activeView === 'timeline' ? (
          <ReplayArchiveView
            lang={lang}
            events={hub.timelineEvents}
            timelines={hub.radarTimelines}
            onNavigate={navigateFromViewString}
            onRefreshRadar={() => void hub.refreshCoreFeeds(true)}
          />
        ) : activeView === 'status' ? (
          <SystemStatusPanel
            lang={lang}
            sources={hub.sourceHealth}
            onRecheckAll={() => {
              void refreshNow();
              void hub.refreshEverything();
            }}
            isOnline={isOnline}
            measuredFps={measuredFps}
            autoLightweightLevel={autoLightweightLevel}
            safeModeEnabled={effectiveSafeMode}
            uiStyle={effectiveSafeMode ? 'classic' : themeSettings.uiStyle}
            colorVisionMode={colorVisionMode}
            hasCachedQuakes={records.length > 0}
            hasCachedWeather={Object.keys(hub.regionSnapshots).length > 0}
          />
        ) : activeView === 'settings' ? (
          <SystemSettingsPanel
            lang={lang}
            onChangeLang={setLang}
            themeMode={themeSettings.mode}
            onToggleThemeMode={handleToggleThemeMode}
            uiStyle={themeSettings.uiStyle}
            onChangeUiStyle={handleChangeUiStyle}
            colorVisionMode={colorVisionMode}
            onChangeColorVision={setColorVisionMode}
            onReopenA11yOnboarding={() => setShowA11yOnboarding(true)}
            colorTheme={themeSettings.colorTheme}
            onSelectColorTheme={handleSelectColorTheme}
            backgroundMotion={themeSettings.backgroundMotion}
            onSelectBackgroundMotion={handleSelectBackgroundMotion}
            onResetTheme={handleResetTheme}
            soundEnabled={soundEnabled}
            onToggleSound={() => setSoundEnabled(!soundEnabled)}
            notificationEnabled={notificationEnabled}
            onToggleNotification={() => void toggleNotificationEnabled()}
            notificationHint={notificationHint}
            autoUpdateEnabled={autoUpdateEnabled}
            onToggleAutoUpdate={() => setAutoUpdateEnabled(!autoUpdateEnabled)}
            pollIntervalSec={pollIntervalSec}
            onChangePollInterval={setPollIntervalSec}
            registeredRegions={hub.registeredRegions}
            onAddRegion={hub.addRegisteredRegion}
            onRemoveRegion={hub.removeRegisteredRegion}
            onMoveRegion={hub.moveRegisteredRegion}
            onDetectNearestRegion={handleDetectNearestRegion}
            onOpenWeatherForRegion={() => setActiveView('weather')}
            notificationPrefs={hub.notificationPrefs}
            onChangeNotificationPrefs={hub.setNotificationPrefs}
            notificationHistory={hub.notificationHistory}
            onClearNotificationHistory={hub.clearNotificationHistory}
            bgmSettings={bgmSettings}
            onChangeBgmSettings={setBgmSettings}
            eewSpeechSettings={eewSpeechSettings}
            onChangeEewSpeechSettings={setEewSpeechSettings}
            currentLocation={currentLocation}
            isEewSpeaking={isEewSpeaking || isQueueSpeaking}
            lastSpokenScript={lastSpokenScript}
            speechError={speechError}
            onTestEewSpeech={handleTestEewSpeech}
            onStopEewSpeech={() => {
              handleStopEewSpeech();
              disasterSpeechQueue.stopAll();
            }}
            a11ySettings={a11ySettings}
            onChangeA11ySettings={setA11ySettings}
            themeSettings={themeSettings}
            onChangeThemeSettings={setThemeSettings}
            measuredFps={measuredFps}
            autoLightweightLevel={autoLightweightLevel}
            onApplyImportedBackup={handleApplyImportedBackup}
            onOpenGlossary={() => setGlossaryOpen(true)}
            onOpenTestHub={() => setIsTestModalOpen(true)}
            onOpenDiagnostics={() => setActiveView('status')}
            onSpeakSample={(txt) => enqueueAssistSpeech(txt, 'test', true)}
          />
        ) : (
          <>
            {error && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900 dark:border-red-800/80 dark:bg-red-950/50 dark:text-red-200"
              >
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                  <span>
                    {m.errorBanner.fetchErrorPrefix}（{error}）
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void refreshNow()}
                  className="rounded border border-red-400 bg-red-100 px-3 py-1 font-medium text-red-900 hover:bg-red-200 dark:border-red-700 dark:bg-red-900/60 dark:text-red-100 dark:hover:bg-red-800 cursor-pointer"
                >
                  {m.errorBanner.retry}
                </button>
              </div>
            )}

            <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
              <QuakeList
                lang={lang}
                colorVisionMode={colorVisionMode}
                records={filteredRecords}
                totalCount={records.length}
                selectedId={selectedId}
                onSelect={handleSelectRecord}
                filter={filter}
                onFilterChange={setFilter}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                dateFrom={dateFrom}
                onDateFromChange={setDateFrom}
                dateTo={dateTo}
                onDateToChange={setDateTo}
                minScale={minScale}
                onMinScaleChange={setMinScale}
                minMagnitude={minMagnitude}
                onMinMagnitudeChange={setMinMagnitude}
                hasActiveFilters={hasActiveFilters}
                onResetFilters={resetSearchFilters}
                counts={counts}
                latestUserquake={latestUserquake}
                isLoading={isLoading}
                canLoadMore={canLoadMore}
                isLoadingMore={isLoadingMore}
                onLoadMore={() => void loadMoreHistory()}
                archiveDate={archiveDate}
                onSelectArchiveDate={(ymd) => void selectArchiveDate(ymd)}
                onExitArchiveMode={exitArchiveMode}
              />

              <div ref={detailContainerRef} className="min-w-0 flex-1">
                <QuakeDetailPanel
                  lang={lang}
                  colorVisionMode={colorVisionMode}
                  records={records}
                  selectedRecord={selectedRecord}
                  onSelectRecord={setSelectedId}
                  themeMode={themeSettings.mode}
                  colorTheme={themeSettings.colorTheme}
                  mapGenSettings={mapGenSettings}
                  onOpenMapGenerator={handleOpenMapGenerator}
                  onOpenWaveSimulator={handleOpenWaveSimulator}
                  a11ySettings={a11ySettings}
                  onOpenGlossaryTerm={handleOpenGlossaryTerm}
                  onSpeakText={(txt) => enqueueAssistSpeech(txt, 'manual', false)}
                />
              </div>
            </div>
          </>
        )}
        </Suspense>
      </main>

      <footer className="relative z-10 border-t border-[var(--nein-border)] bg-[var(--nein-header)] py-4 text-xs text-slate-600 transition-colors dark:text-slate-500">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-2 px-4 sm:flex-row sm:items-center sm:px-6">
          <span>{m.footer.brandLine}</span>
          <span>{m.footer.sourceLine}</span>
        </div>
      </footer>

      <InAppToastContainer
        lang={lang}
        onNewAlertRecorded={hub.refreshNotificationHistory}
      />

      <EEWWarningModal
        lang={lang}
        colorVisionMode={colorVisionMode}
        speechLang={effectiveSpeechLang}
        alert={activeEEW}
        records={records}
        mapGenSettings={mapGenSettings}
        onOpenMapGenerator={handleOpenMapGenerator}
        onDismiss={handleDismissEEW}
        localImpact={activeEewImpact}
        isSpeaking={isEewSpeaking}
        speechSupported={speechSupported}
        bgmDucked={bgmSettings.enabled && (Boolean(activeEEW) || (isEewSpeaking && eewSpeechSettings.duckBgmDuringSpeech))}
        spokenScript={lastSpokenScript}
        speechError={speechError}
        onReplaySpeech={() => handleReplayActiveEewSpeech()}
        onStopSpeech={handleStopEewSpeech}
        onSwitchSpeechLang={handleSwitchActiveSpeechLang}
      />

      {isTestModalOpen && (
        <Suspense fallback={null}>
          <TestDispatchModal
            lang={lang}
            isOpen={isTestModalOpen}
        onClose={() => setIsTestModalOpen(false)}
            onDispatch={triggerTestEEW}
            onRunVerificationTest={handleRunVerificationTest}
          />
        </Suspense>
      )}

      <LiveSubtitleBar
        subtitle={subtitleState}
        visible={a11ySettings.subtitleEnabled || subtitleState.isTest}
        lang={lang}
        onReplay={() => disasterSpeechQueue.replayLast()}
        onStop={() => disasterSpeechQueue.stopAll()}
        onDismiss={() => disasterSpeechQueue.dismissSubtitle()}
      />

      {glossaryOpen && (
        <Suspense fallback={null}>
          <DisasterGlossaryDrawer
            open={glossaryOpen}
        initialTermId={selectedGlossaryTermId}
        lang={lang}
        hasActiveEmergency={Boolean(activeEEW) || emergencyFocusActive}
            onClose={() => setGlossaryOpen(false)}
            onSpeakText={(txt) => enqueueAssistSpeech(txt, 'manual', false)}
          />
        </Suspense>
      )}

      <Suspense fallback={null}>
        <BgmPlayerEngine
          lang={lang}
        settings={effectiveSafeMode ? { ...bgmSettings, enabled: false } : bgmSettings}
        isEmergencyDucking={Boolean(activeEEW) || emergencyFocusActive || effectiveSafeMode}
        isSpeechReading={(isEewSpeaking || isQueueSpeaking) && eewSpeechSettings.duckBgmDuringSpeech}
        speechStatusText={
          isEewSpeaking
            ? `${localizeJapanesePlaceName(currentLocation.prefectureName, effectiveSpeechLang)} — ${lastSpokenScript ?? ''}`
            : null
        }
        onStopSpeech={() => {
          handleStopEewSpeech();
          disasterSpeechQueue.stopAll();
        }}
        onToggleEnabled={() =>
          setBgmSettings((prev) => ({
            ...prev,
            enabled: !prev.enabled,
          }))
        }
        onToggleMute={() =>
          setBgmSettings((prev) => ({
            ...prev,
            muted: !prev.muted,
          }))
        }
        onChangeVolume={(vol) =>
          setBgmSettings((prev) => {
            const clamped = clampBgmVolume(vol);
            return {
              ...prev,
              volume: clamped,
              muted: clamped === 0,
            };
          })
          }
        />
      </Suspense>

      {showStartupSplash && !activeEEW && (
        <StartupSplashScreen
          lang={lang}
          onComplete={() => setShowStartupSplash(false)}
        />
      )}

      {showA11yOnboarding && !showStartupSplash && !activeEEW && (
        <Suspense fallback={null}>
          <AccessibilityOnboardingModal
            isOpen={showA11yOnboarding && !showStartupSplash && !activeEEW}
        lang={lang}
        colorVisionMode={colorVisionMode}
        onSelectMode={setColorVisionMode}
        onSelectLang={setLang}
        fontScale={a11ySettings.fontScale}
        onSelectFontScale={(fontScale) =>
          setA11ySettings((prev) => ({ ...prev, fontScale, activePreset: 'custom' }))
        }
        speechEnabled={eewSpeechSettings.enabled}
        onToggleSpeech={(enabled) =>
          setEewSpeechSettings((prev) => ({ ...prev, enabled }))
        }
        motionMode={a11ySettings.motionMode}
        onSelectMotionMode={(motionMode) =>
          setA11ySettings((prev) => ({ ...prev, motionMode, activePreset: 'custom' }))
        }
        activePreset={a11ySettings.activePreset}
        onQuickApplyPreset={handleQuickApplyPreset}
            onComplete={() => {
              markA11yOnboardingCompleted();
              setShowA11yOnboarding(false);
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
