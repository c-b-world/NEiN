import React from 'react';
import { RotateCcw, Square, Subtitles, Volume2, X } from 'lucide-react';
import type { AppLanguage } from '../../utils/i18n';
import type { SubtitleState } from '../../utils/speechQueue';

interface LiveSubtitleBarProps {
  subtitle: SubtitleState;
  visible: boolean;
  lang: AppLanguage;
  onReplay: () => void;
  onStop: () => void;
  onDismiss: () => void;
}

/**
 * Calm, non-flashing live speech subtitle bar for Hearing Assist (Section 12).
 * Displays exact spoken text simultaneously, clearly badging TEST utterances.
 */
export const LiveSubtitleBar: React.FC<LiveSubtitleBarProps> = ({
  subtitle,
  visible,
  lang,
  onReplay,
  onStop,
  onDismiss,
}) => {
  if (!visible || !subtitle.active || !subtitle.text) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-testid="live-subtitle-bar"
      className="fixed bottom-3 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-[6500] w-auto sm:w-[min(760px,calc(100vw-2rem))] rounded-xl border-2 border-slate-900 dark:border-slate-100 bg-slate-950 text-white shadow-2xl px-4 py-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5 text-xs">
        <div className="flex items-center gap-2 font-bold">
          <Subtitles className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
          <span>{lang === 'ja' ? '読み上げ字幕' : 'Live Speech Subtitles'}</span>
          {subtitle.speaking && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-700 text-white text-[11px]">
              <Volume2 className="w-3 h-3" />
              {lang === 'ja' ? '再生中' : 'Speaking'}
              {subtitle.repeatTotal > 1 ? ` (${subtitle.repeatIndex}/${subtitle.repeatTotal})` : ''}
            </span>
          )}
          {subtitle.isTest && (
            <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[11px] font-extrabold">
              TEST / 訓練・動作確認
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onReplay}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-600 hover:bg-slate-800 text-[11px] font-semibold"
          >
            <RotateCcw className="w-3 h-3" />
            {lang === 'ja' ? 'もう一度' : 'Replay'}
          </button>
          {subtitle.speaking && (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-600 hover:bg-slate-800 text-[11px] font-semibold"
            >
              <Square className="w-3 h-3" />
              {lang === 'ja' ? '停止' : 'Stop'}
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss subtitles"
            className="p-1 rounded border border-slate-600 hover:bg-slate-800"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <p className="text-sm sm:text-base font-semibold leading-relaxed text-white">
        {subtitle.text}
      </p>

      {subtitle.error && (
        <p className="mt-1 text-[11px] text-amber-300">
          {lang === 'ja'
            ? '音声再生が中断または利用不可のため、字幕表示を継続しています。'
            : lang === 'zh'
            ? '语音播报中断或不可用，已继续保留字幕显示。'
            : lang === 'ko'
            ? '음성 재생이 중단되었거나 지원되지 않아 자막 표시를 유지합니다.'
            : subtitle.error}
        </p>
      )}
    </div>
  );
};
