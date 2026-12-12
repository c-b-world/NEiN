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

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
