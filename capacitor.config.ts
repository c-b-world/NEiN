import type { CapacitorConfig } from '@capacitor/cli';

/**
 * NEiN Android (Capacitor) configuration.
 *
 * The same React build that powers the website runs inside the app.
 * Build + sync with:  bun run build:android
 * Then open the android/ folder in Android Studio to run / sign / release.
 */
const config: CapacitorConfig = {
  // Reverse-domain application id. Must stay stable once published to
  // Google Play; changing it later means a brand-new store listing.
  appId: 'jp.idio.nein',
  appName: 'NEiN防災',
  webDir: 'dist',
  backgroundColor: '#020617',
  android: {
    // Live disaster feeds are all HTTPS; never allow cleartext traffic.
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 800,
      launchAutoHide: true,
      backgroundColor: '#020617',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#020617',
    },
  },
};

export default config;
