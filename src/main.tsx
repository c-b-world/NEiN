import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';
import {
  applyAccessibilityToDocument,
  loadAccessibilitySettings,
} from './utils/accessibilitySettings';
import { applyColorVisionToDocument, loadColorVisionMode } from './utils/colorVision';
import { applyLanguageToDocument, loadLanguage } from './utils/i18n';
import { recordClientError } from './utils/systemDiagnostics';
import { applyThemeToDocument, loadThemeSettings } from './utils/themeSettings';

applyThemeToDocument(loadThemeSettings());
applyColorVisionToDocument(loadColorVisionMode());
applyAccessibilityToDocument(loadAccessibilitySettings());
applyLanguageToDocument(loadLanguage());

if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    recordClientError('window.error', event.message || event.error || 'Runtime error');
  });
  window.addEventListener('unhandledrejection', (event) => {
    recordClientError('unhandledrejection', event.reason || 'Unhandled promise rejection');
  });
}

// Offline app shell (PWA): register only in production builds so dev/HMR
// and the desktop shell are unaffected. Live disaster data is never cached
// by the worker; see public/sw.js.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .catch(() => {
        // Offline support is best-effort; the app must run without it.
      });
  });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
