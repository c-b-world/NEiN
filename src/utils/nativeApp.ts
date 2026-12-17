import { Capacitor } from '@capacitor/core';

/**
 * Native (Capacitor) shell integration.
 *
 * Everything here is a no-op on the web/PWA build: plugins are loaded
 * lazily and only when running inside the Android app, so the website
 * bundle and behaviour stay unchanged.
 */
export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

export async function initNativeApp(): Promise<void> {
  if (!isNativeApp()) return;

  try {
    const [{ StatusBar, Style }, { SplashScreen }, { App }] = await Promise.all([
      import('@capacitor/status-bar'),
      import('@capacitor/splash-screen'),
      import('@capacitor/app'),
    ]);

    await StatusBar.setStyle({ style: Style.Dark }).catch(() => undefined);
    await StatusBar.setBackgroundColor({ color: '#020617' }).catch(() => undefined);

    // Android hardware back button: walk the hash-routing history first,
    // and only exit the app when already on the dashboard with nowhere
    // to go back to. Without this, back exits the app from any screen.
    App.addListener('backButton', ({ canGoBack }) => {
      const hash = window.location.hash;
      const onDashboard = hash === '' || hash === '#/' || hash === '#/dashboard';
      if (canGoBack && !onDashboard) {
        window.history.back();
      } else if (!onDashboard) {
        window.location.hash = '#/dashboard';
      } else {
        void App.exitApp();
      }
    });

    await SplashScreen.hide().catch(() => undefined);
  } catch {
    // Native polish is best-effort; the app must run without it.
  }
}
