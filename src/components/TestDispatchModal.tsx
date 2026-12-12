import {
  Activity,
  Bell,
  BellRing,
  CloudLightning,
  Eye,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Subtitles,
  Volume2,
  Waves,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { TestEEWPreset } from '../types/quake';
import { type AppLanguage, getMessages } from '../utils/i18n';

export type VerificationTestId =
  | 'normal_notification'
  | 'tsunami_warning'
  | 'weather_warning'
  | 'alert_chime'
  | 'voice_speech'
  | 'subtitles'
  | 'visual_alert'
  | 'vibration'
  | 'emergency_focus'
  | 'color_vision_check'
  | 'offline_preview';

interface TestDispatchModalProps {
  lang: AppLanguage;
  isOpen: boolean;
  onClose: () => void;
  onDispatch: (preset: TestEEWPreset) => void;
  onRunVerificationTest?: (testId: VerificationTestId) => string | void;
}

export function TestDispatchModal({
  lang,
  isOpen,
  onClose,
  onDispatch,
  onRunVerificationTest,
}: TestDispatchModalProps) {
  const m = getMessages(lang);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFeedback(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const eewPresets: Array<{
    id: TestEEWPreset;
    title: string;
    subtitle: string;
    meta: string;
  }> = [
    {
      id: 'kanto_alert',
      title: m.testModal.kantoTitle,
      subtitle: m.testModal.kantoSub,
      meta: 'Code 556 / M6.9 / 40km',
    },
    {
      id: 'nankai_alert',
      title: m.testModal.nankaiTitle,
      subtitle: m.testModal.nankaiSub,
      meta: 'Code 556 / M7.8 / 20km',
    },
    {
      id: 'eew_detection',
      title: m.testModal.detectTitle,
      subtitle: m.testModal.detectSub,
      meta: 'Code 554 / Full',
    },
    {
      id: 'eew_cancelled',
      title: m.testModal.cancelTitle,
      subtitle: m.testModal.cancelSub,
      meta: 'Code 556 / cancelled: true',
    },
  ];

  const verificationTests: Array<{
    id: VerificationTestId;
    icon: typeof Bell;
    label: Record<AppLanguage, string>;
    desc: Record<AppLanguage, string>;
    closesModal?: boolean;
  }> = [
    {
      id: 'normal_notification',
      icon: Bell,
      label: { ja: '1. 通常通知テスト', en: '1. Normal Notification', zh: '1. 普通通知测试', ko: '1. 일반 알림 테스트' },
      desc: { ja: 'アプリ内通知トーストの動作確認', en: 'Verify in-app toast alert display', zh: '测试应用内通知显示', ko: '앱 내 토스트 알림 확인' },
    },
    {
      id: 'tsunami_warning',
      icon: Waves,
      label: { ja: '3. 津波警報表示テスト', en: '3. Tsunami Warning Display', zh: '3. 海啸警报显示测试', ko: '3. 쓰나미 경보 표시 테스트' },
      desc: { ja: 'TEST津波警報バナー＆フォーカス表示', en: 'Simulated Tsunami Warning focus banner', zh: '模拟海啸警报焦点横幅', ko: '모의 쓰나미 경보 포커스 표시' },
      closesModal: true,
    },
    {
      id: 'weather_warning',
      icon: CloudLightning,
      label: { ja: '4. 気象特別警報表示テスト', en: '4. Special Weather Warning', zh: '4. 气象特别警报测试', ko: '4. 기상 특별경보 테스트' },
      desc: { ja: 'TEST大雨特別警報バナー＆行動案内', en: 'Simulated Heavy Rain Special Warning', zh: '模拟暴雨特别警报横幅', ko: '모의 호우 특별경보 배너' },
      closesModal: true,
    },
    {
      id: 'alert_chime',
      icon: BellRing,
      label: { ja: '5. 警報音テスト', en: '5. Alert Chime Audio', zh: '5. 警报音测试', ko: '5. 경보음 테스트' },
      desc: { ja: 'Web Audio防災チャイムの鳴動確認', en: 'Play Web Audio disaster chime', zh: '播放防灾警报提示音', ko: '방재 경보음 재생 확인' },
    },
    {
      id: 'voice_speech',
      icon: Volume2,
      label: { ja: '6. 音声読み上げテスト', en: '6. Voice Speech Readout', zh: '6. 语音播报测试', ko: '6. 음성 읽기 테스트' },
      desc: { ja: '優先度キュー＆言語音声の再生確認', en: 'Test priority speech queue readout', zh: '测试优先级语音播报', ko: '우선순위 음성 읽기 확인' },
    },
    {
      id: 'subtitles',
      icon: Subtitles,
      label: { ja: '7. 字幕表示テスト', en: '7. Live Subtitle Bar', zh: '7. 实时字幕测试', ko: '7. 실시간 자막 테스트' },
      desc: { ja: '読み上げ字幕バーの表示と正確性確認', en: 'Open & verify live speech caption bar', zh: '显示并验证实时字幕条', ko: '실시간 자막 바 표시 확인' },
      closesModal: true,
    },
    {
      id: 'visual_alert',
      icon: Sparkles,
      label: { ja: '8. 視覚通知テスト（非点滅）', en: '8. Non-Flashing Visual Alert', zh: '8. 视觉通知测试（无闪烁）', ko: '8. 시각 알림 테스트 (비점멸)' },
      desc: { ja: '光過敏配慮の高視認性カード通知確認', en: 'Test calm high-visibility visual cue', zh: '验证安全的无闪烁视觉提醒', ko: '안전한 비점멸 시각 강조 확인' },
    },
    {
      id: 'vibration',
      icon: Smartphone,
      label: { ja: '9. 振動テスト', en: '9. Vibration API Check', zh: '9. 振动通知测试', ko: '9. 진동 테스트' },
      desc: { ja: '端末のVibration API対応とパターン確認', en: 'Trigger navigator.vibrate if supported', zh: '在支持设备上测试振动模式', ko: '지원 기기에서 진동 API 확인' },
    },
    {
      id: 'emergency_focus',
      icon: ShieldAlert,
      label: { ja: '10. 緊急時フォーカスモード', en: '10. Emergency Focus Mode', zh: '10. 紧急聚焦模式测试', ko: '10. 긴급 포커스 모드' },
      desc: { ja: 'EEW＋津波の同時発生・BGM停止検証', en: 'Concurrent EEW + Tsunami focus & BGM pause', zh: '模拟EEW+海啸并发与BGM暂停', ko: 'EEW+쓰나미 동시 발생 및 BGM 정지' },
      closesModal: true,
    },
    {
      id: 'color_vision_check',
      icon: Eye,
      label: { ja: '11. 色覚設定表示確認', en: '11. Color Vision Preview', zh: '11. 色觉模式预览检查', ko: '11. 색각 설정 표시 확인' },
      desc: { ja: '色覚設定・配色プレビューへ移動', en: 'Jump to Color Vision & CVD Simulator', zh: '跳转至色觉模式与模拟预览', ko: '색각 설정・시뮬레이션 미리보기' },
      closesModal: true,
    },
    {
      id: 'offline_preview',
      icon: WifiOff,
      label: { ja: '12. オフライン表示テスト', en: '12. Offline Warning Preview', zh: '12. 离线警示横幅测试', ko: '12. 오프라인 경고 미리보기' },
      desc: { ja: 'オフライン警告バーの表示確認（TEST）', en: 'Preview Offline Mode warning banner', zh: '预览离线状态警告横幅', ko: '오프라인 모드 경고 배너 확인' },
      closesModal: true,
    },
  ];

  const handleTrigger = (item: (typeof verificationTests)[number]) => {
    if (!onRunVerificationTest) return;
    const msg = onRunVerificationTest(item.id);
    if (item.closesModal) {
      onClose();
    } else if (typeof msg === 'string') {
      setFeedback(msg);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[7000] flex items-center justify-center bg-black/65 dark:bg-black/75 p-4"
      data-testid="test-dispatch-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="test-dispatch-title"
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border-2 border-amber-500/70 bg-[var(--nein-surface)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--nein-border-subtle)] bg-[var(--nein-sub)] px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <Activity className="h-4 w-4 text-amber-500" aria-hidden="true" />
            <h2
              id="test-dispatch-title"
              className="text-base font-extrabold text-slate-900 dark:text-slate-50"
            >
              {lang === 'ja' ? '訓練・動作確認テストハブ（12項目）' : 'Verification & Test Hub (12 Checks)'}
            </h2>
            <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[11px] font-extrabold">
              TEST / 訓練・動作確認
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={m.testModal.cancel}
            className="rounded p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-5">
          <div className="rounded-lg border border-amber-400/70 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-950 dark:text-amber-200 font-medium">
            {lang === 'ja'
              ? 'すべてのテスト表示には「TEST / 訓練・動作確認」が明記され、実際の防災履歴へは混入しません。テスト実行中に実際の緊急情報が届いた場合は直ちに本番情報を優先表示します。'
              : 'All tests are explicitly labeled "TEST / 訓練・動作確認", never pollute real disaster history, and immediately yield if a real emergency arrives.'}
          </div>

          {feedback && (
            <div
              role="status"
              className="rounded-lg border border-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-3.5 py-2 text-xs font-bold text-emerald-900 dark:text-emerald-200"
            >
              {feedback}
            </div>
          )}

          {/* Section A: EEW Scenarios (Test #2) */}
          <div className="space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              {lang === 'ja' ? '2. 緊急地震速報（EEW）表示・音声・地図シミュレーション' : '2. EEW Display, Speech & Map Simulation'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {eewPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  data-testid={`test-eew-${preset.id}`}
                  onClick={() => {
                    onClose();
                    onDispatch(preset.id);
                  }}
                  className="rounded-lg border border-[var(--nein-border)] bg-[var(--nein-sub)] px-3.5 py-2.5 text-left transition-colors hover:border-amber-500 hover:bg-amber-500/5 cursor-pointer"
                >
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {preset.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                    {preset.subtitle}
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-slate-500">
                    {preset.meta}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Section B: All Other Verification Checks */}
          {onRunVerificationTest && (
            <div className="space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                {lang === 'ja' ? '通知・アクセシビリティ・緊急時動作 検証項目' : 'Alerts, Accessibility & Emergency Verification'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {verificationTests.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`test-verify-${item.id}`}
                      onClick={() => handleTrigger(item)}
                      className="flex flex-col justify-between rounded-lg border border-[var(--nein-border)] bg-[var(--nein-sub)] p-3 text-left transition-colors hover:border-[var(--nein-accent)] cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                        <Icon className="w-3.5 h-3.5 text-[var(--nein-accent)] shrink-0" aria-hidden="true" />
                        <span>{item.label[lang]}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                        {item.desc[lang]}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-[var(--nein-border-subtle)] bg-[var(--nein-sub)] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--nein-border)] bg-[var(--nein-surface)] px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-200/70 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
          >
            {m.testModal.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}
