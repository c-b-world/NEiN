import React from 'react';
import { AlertTriangle, BookOpen, ShieldAlert, Volume2, VolumeX, X } from 'lucide-react';
import type { AccessibilityAssistSettings } from '../../utils/accessibilitySettings';
import {
  type ColorVisionMode,
  getAccessibleAlertStyle,
  getPatternCssClass,
} from '../../utils/colorVision';
import type { AppLanguage } from '../../utils/i18n';
import { AssistText } from './AssistText';

export interface ActiveEmergencyItem {
  id: string;
  kind: 'eew' | 'tsunami_major' | 'tsunami_warning' | 'weather_special';
  title: string;
  easyTitle?: string;
  regions: string[];
  actionGuidance: string;
  issuedAt: string;
  isTest: boolean;
  isCancelled?: boolean;
}

interface EmergencyFocusOverlayProps {
  emergencies: ActiveEmergencyItem[];
  lang: AppLanguage;
  a11y: AccessibilityAssistSettings;
  colorVisionMode: ColorVisionMode;
  bgmPaused: boolean;
  onDismiss: () => void;
  onSpeakSummary: (text: string) => void;
  onOpenGlossaryTerm: (termId: string) => void;
}

/**
 * Emergency Focus Mode Priority Panel (Section 16).
 * - Displays ALL concurrent emergencies simultaneously (never hiding Tsunami for EEW or vice versa).
 * - Preserves active Color Vision mode & geometric patterns.
 * - Clearly badges TEST simulations and separates them from real events.
 */
export const EmergencyFocusOverlay: React.FC<EmergencyFocusOverlayProps> = ({
  emergencies,
  lang,
  a11y,
  colorVisionMode,
  bgmPaused,
  onDismiss,
  onSpeakSummary,
  onOpenGlossaryTerm,
}) => {
  if (emergencies.length === 0) return null;

  const hasAnyTest = emergencies.some((e) => e.isTest);
  const allTest = emergencies.every((e) => e.isTest);
  const criticalToken = getAccessibleAlertStyle('eew_warning', colorVisionMode);
  const patternClass = getPatternCssClass(criticalToken.pattern);

  const combinedSpeech = emergencies
    .map((e) => `${e.isTest ? '訓練テスト。' : ''}${a11y.easyJapanese && e.easyTitle ? e.easyTitle : e.title}。${e.regions.length ? `対象地域：${e.regions.slice(0, 6).join('、')}。` : ''}${e.actionGuidance}`)
    .join(' ');

  return (
    <section
      role="alert"
      aria-live="assertive"
      data-emergency-card="1"
      data-testid="emergency-focus-panel"
      className="w-full border-b-4 shadow-2xl px-4 py-4"
      style={{
        backgroundColor: colorVisionMode === 'high_contrast' ? '#030712' : '#111827',
        borderBottomColor: criticalToken.bg,
        color: '#ffffff',
      }}
    >
      <div className="max-w-[1440px] mx-auto space-y-3">
        {/* Top Emergency Focus Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-extrabold border-2 ${patternClass}`}
              style={{
                backgroundColor: criticalToken.bg,
                color: criticalToken.fg,
                borderColor: criticalToken.border,
              }}
            >
              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
              {lang === 'ja' ? '緊急時フォーカスモード作動中' : 'EMERGENCY FOCUS MODE ACTIVE'}
            </span>

            {hasAnyTest && (
              <span className="px-2.5 py-1 rounded-md bg-amber-400 text-slate-950 text-xs font-extrabold">
                TEST / 訓練・動作確認
              </span>
            )}

            {bgmPaused && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 border border-slate-600 text-[11px] font-semibold text-slate-200">
                <VolumeX className="w-3 h-3" />
                {lang === 'ja' ? 'BGM一時停止・装飾演出停止中' : 'BGM & Decorative FX Paused'}
              </span>
            )}

            {emergencies.length > 1 && (
              <span className="px-2 py-0.5 rounded bg-rose-800 text-white text-[11px] font-bold">
                {lang === 'ja' ? `同時発生中: ${emergencies.length}件` : `${emergencies.length} Concurrent Emergencies`}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSpeakSummary(combinedSpeech)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-slate-950 text-xs font-extrabold hover:bg-slate-200"
            >
              <Volume2 className="w-3.5 h-3.5" />
              {lang === 'ja' ? '緊急内容を読み上げ' : 'Read Alert Aloud'}
            </button>
            <button
              type="button"
              onClick={() => onOpenGlossaryTerm('eew')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-500 bg-slate-800 text-white text-xs font-bold hover:bg-slate-700"
            >
              <BookOpen className="w-3.5 h-3.5" />
              {lang === 'ja' ? '用語解説' : 'Glossary'}
            </button>
            <button
              type="button"
              data-testid="dismiss-emergency-focus-btn"
              onClick={onDismiss}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-400 bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
            >
              <X className="w-3.5 h-3.5" />
              {allTest
                ? lang === 'ja'
                  ? 'テスト終了・通常復帰'
                  : 'End Test Focus'
                : lang === 'ja'
                ? '確認済み（折りたたむ）'
                : 'Minimize Focus'}
            </button>
          </div>
        </div>

        {/* Concurrent Emergency Cards Grid */}
        <div className={`grid grid-cols-1 ${emergencies.length > 1 ? 'lg:grid-cols-2' : ''} gap-3`}>
          {emergencies.map((item) => {
            const tier =
              item.kind === 'tsunami_major'
                ? 'special_warning'
                : item.kind === 'eew'
                ? 'eew_warning'
                : 'warning';
            const token = getAccessibleAlertStyle(tier, colorVisionMode);
            return (
              <div
                key={item.id}
                className="rounded-xl border-2 p-4 space-y-2 bg-slate-900/95"
                style={{ borderColor: token.bg }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-extrabold text-sm sm:text-base text-white">
                    <AlertTriangle className="w-5 h-5 shrink-0" style={{ color: token.bg }} aria-hidden="true" />
                    <AssistText
                      text={a11y.easyJapanese && item.easyTitle ? item.easyTitle : item.title}
                      furiganaMode={a11y.furiganaMode}
                      glossaryEnabled={a11y.glossaryEnabled}
                      onSelectGlossaryTerm={onOpenGlossaryTerm}
                    />
                  </div>
                  <span className="text-[11px] font-mono text-slate-300">{item.issuedAt}</span>
                </div>

                {item.regions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {item.regions.slice(0, 12).map((reg) => (
                      <span
                        key={reg}
                        className="px-2 py-0.5 rounded text-xs font-bold border"
                        style={{
                          backgroundColor: token.bg,
                          color: token.fg,
                          borderColor: token.border,
                        }}
                      >
                        <AssistText
                          text={reg}
                          furiganaMode={a11y.furiganaMode}
                          glossaryEnabled={false}
                        />
                      </span>
                    ))}
                  </div>
                )}

                <div className="p-2.5 rounded-lg bg-slate-800/90 border border-slate-600 text-xs sm:text-sm font-bold text-amber-200 leading-relaxed">
                  <AssistText
                    text={item.actionGuidance}
                    furiganaMode={a11y.furiganaMode}
                    glossaryEnabled={a11y.glossaryEnabled}
                    onSelectGlossaryTerm={onOpenGlossaryTerm}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
