import type { AppLanguage } from './i18n';
import {
  loadNotificationPrefs,
  recordAndDispatchNotification,
} from './notificationCenter';

export type ImageCopyResult =
  | { ok: true; method: 'clipboard_png' }
  | { ok: false; reason: 'unsupported' | 'denied' | 'blob_error' };

export function isImageClipboardSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.clipboard) &&
    typeof navigator.clipboard.write === 'function' &&
    typeof ClipboardItem !== 'undefined'
  );
}

/**
 * Section 08: Copies the generated PNG image itself (binary image/png Blob) to the system clipboard
 * via Clipboard API + ClipboardItem, never as base64, URL, HTML, or plain text.
 */
export async function copyPngBlobToClipboard(blob: Blob | null): Promise<ImageCopyResult> {
  if (!blob) {
    return { ok: false, reason: 'blob_error' };
  }
  if (!isImageClipboardSupported()) {
    return { ok: false, reason: 'unsupported' };
  }
  try {
    const pngBlob = blob.type === 'image/png' ? blob : new Blob([blob], { type: 'image/png' });
    const item = new ClipboardItem({ 'image/png': pngBlob });
    await navigator.clipboard.write([item]);
    return { ok: true, method: 'clipboard_png' };
  } catch {
    return { ok: false, reason: 'denied' };
  }
}

export function downloadPngBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.png') ? filename : `${filename}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function buildMapImageFilename(params: {
  mode: 'observed' | 'eew' | 'combined';
  width: number;
  height: number;
  isTraining: boolean;
  date?: Date;
}): string {
  const d = params.date ?? new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  const prefix = params.isTraining ? 'NEiN_TEST_MAP' : 'NEiN_MAP';
  return `${prefix}_${params.mode.toUpperCase()}_${params.width}x${params.height}_${stamp}.png`;
}

export function notifyMapImageAction(
  kind: 'copied' | 'downloaded' | 'copy_fallback',
  lang: AppLanguage,
  detailText?: string,
): void {
  const titles: Record<AppLanguage, Record<typeof kind, string>> = {
    ja: {
      copied: '地図画像（PNG）をクリップボードにコピーしました',
      downloaded: '地図画像（PNG）をダウンロードしました',
      copy_fallback: '画像コピー非対応のためPNGダウンロードをお使いください',
    },
    en: {
      copied: 'Map PNG image copied to clipboard',
      downloaded: 'Map PNG image downloaded',
      copy_fallback: 'Clipboard PNG copy unavailable — use PNG Download',
    },
    zh: {
      copied: '已将地图图像（PNG）复制到剪贴板',
      downloaded: '已下载地图图像（PNG）',
      copy_fallback: '当前环境不支持图像复制，请使用PNG下载',
    },
    ko: {
      copied: '지도 이미지(PNG)를 클립보드에 복사했습니다',
      downloaded: '지도 이미지(PNG)를 다운로드했습니다',
      copy_fallback: '이미지 복사를 지원하지 않는 환경입니다. PNG 다운로드를 이용해 주세요',
    },
  };

  const prefs = loadNotificationPrefs();
  recordAndDispatchNotification(
    {
      id: `map-img-${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      category: 'quake',
      severity: kind === 'copy_fallback' ? 'warning' : 'info',
      title: titles[lang][kind],
      body: detailText ?? 'NEiN MAP GENERATOR',
      timestampIso: new Date().toISOString(),
      isTest: false,
      statusTag: 'issued',
    },
    {
      ...prefs,
      enabledCategories: { ...prefs.enabledCategories, quake: true },
      inAppToasts: true,
    },
  );
}
