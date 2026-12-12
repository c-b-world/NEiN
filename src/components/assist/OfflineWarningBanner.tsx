import React from 'react';
import { BookOpen, RefreshCw, WifiOff } from 'lucide-react';
import type { AppLanguage } from '../../utils/i18n';

interface OfflineWarningBannerProps {
  isOffline: boolean;
  isTestPreview: boolean;
  lang: AppLanguage;
  lastUpdatedAt: Date | null;
  onRetryOnline: () => void;
  onOpenGlossary: () => void;
  onExitTestPreview?: () => void;
}

/**
 * Offline Mode Banner (Section 19).
 * Explicitly warns that displayed data may be outdated and new emergency alerts cannot be received,
 * and NEVER claims "異常なし" / "警報なし" while offline.
 */
export const OfflineWarningBanner: React.FC<OfflineWarningBannerProps> = ({
  isOffline,
  isTestPreview,
  lang,
  lastUpdatedAt,
  onRetryOnline,
  onOpenGlossary,
  onExitTestPreview,
}) => {
  if (!isOffline && !isTestPreview) return null;

  const formattedCacheTime = lastUpdatedAt
    ? lastUpdatedAt.toLocaleString(lang === 'ja' ? 'ja-JP' : 'en-US')
    : lang === 'ja'
    ? 'キャッシュ時刻不明'
    : 'No cached timestamp';

  const primaryMessage =
    lang === 'ja'
      ? '現在オフラインです。表示されている情報は最新ではない可能性があります。新しい緊急情報を受信できません。'
      : lang === 'zh'
      ? '当前处于离线状态。显示的信息可能不是最新内容，且无法接收新的紧急警报。'
      : lang === 'ko'
      ? '현재 오프라인 상태입니다. 표시된 정보는 최신이 아닐 수 있으며 새로운 긴급 경보를 수신할 수 없습니다.'
      : 'You are currently offline. Displayed information may not be up to date, and new emergency alerts cannot be received.';

  const safetyNote =
    lang === 'ja'
      ? '※ オフライン中は「異常なし」「警報なし」とは判断できません。取得済みキャッシュ・防災用語解説・行動ガイドは閲覧可能です。'
      : 'Do not assume "no warnings" while offline. Cached bulletins, glossary, and preparedness guides remain readable.';

  return (
    <div
      role="alert"
      data-emergency-card="1"
      data-testid="offline-warning-banner"
      className="w-full border-b-2 border-amber-500 bg-amber-950 text-amber-50 px-4 py-3"
    >
      <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <WifiOff className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs sm:text-sm font-extrabold">{primaryMessage}</span>
              {isTestPreview && !isOffline && (
                <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[11px] font-extrabold">
                  TEST / 訓練・動作確認
                </span>
              )}
            </div>
            <p className="text-xs text-amber-200">
              {safetyNote}{' '}
              <span className="font-mono">
                ({lang === 'ja' ? '最終取得' : 'Last cached'}: {formattedCacheTime})
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenGlossary}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-400/70 bg-amber-900/70 text-xs font-bold text-amber-50 hover:bg-amber-800"
          >
            <BookOpen className="w-3.5 h-3.5" />
            {lang === 'ja' ? '防災用語・行動確認' : 'Glossary & Guide'}
          </button>
          {isOffline && (
            <button
              type="button"
              onClick={onRetryOnline}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-extrabold hover:bg-amber-300"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {lang === 'ja' ? '再接続を確認' : 'Check Connection'}
            </button>
          )}
          {isTestPreview && !isOffline && onExitTestPreview && (
            <button
              type="button"
              data-testid="exit-offline-test-btn"
              onClick={onExitTestPreview}
              className="px-3 py-1.5 rounded-lg bg-white text-slate-950 text-xs font-extrabold"
            >
              {lang === 'ja' ? 'テスト終了' : 'Exit Test'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
