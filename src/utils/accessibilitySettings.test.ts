import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACCESSIBILITY_PRESETS,
  DEFAULT_ACCESSIBILITY_SETTINGS,
  FONT_MODE_META,
  FONT_SCALE_OPTIONS,
  buildSettingsBackupJson,
  computePresetApplication,
  computePresetDiff,
  isSafeCustomShortcut,
  parseAndValidateSettingsBackup,
  resetAccessibilityCategory,
  sanitizeAccessibilitySettings,
} from './accessibilitySettings';
import { DEFAULT_BGM_SETTINGS } from './bgmManager';
import { DEFAULT_EEW_SPEECH_SETTINGS } from './eewSpeech';
import { DEFAULT_THEME_SETTINGS } from './themeSettings';

test('FONT_SCALE_OPTIONS covers exact 75% to 200% required steps', () => {
  assert.deepEqual([...FONT_SCALE_OPTIONS], [75, 85, 100, 110, 125, 150, 175, 200]);
  assert.equal(Object.keys(FONT_MODE_META).length, 5);
  assert.ok(FONT_MODE_META.ud.stack.includes('BIZ UDPGothic'));
});

test('sanitizeAccessibilitySettings rejects out-of-range values and clamps Liquid Glass tuning', () => {
  const sanitized = sanitizeAccessibilitySettings({
    // @ts-expect-error testing invalid runtime input
    fontScale: 999,
    // @ts-expect-error testing invalid runtime input
    fontMode: 'comic_sans',
    liquidGlass: {
      opacity: 250,
      blurStrength: -10,
      sheenStrength: 55.4,
      refractionEnabled: false,
      emphasizeBorders: true,
      opaqueTextBackdrop: true,
    },
    shortcuts: {
      ...DEFAULT_ACCESSIBILITY_SETTINGS.shortcuts,
      home: 'Ctrl+W', // forbidden browser conflict -> falls back to Alt+1
      glossary: 'alt+k',
    },
  });

  assert.equal(sanitized.fontScale, 100);
  assert.equal(sanitized.fontMode, 'standard');
  assert.equal(sanitized.liquidGlass.opacity, 100);
  assert.equal(sanitized.liquidGlass.blurStrength, 0);
  assert.equal(sanitized.liquidGlass.sheenStrength, 55);
  assert.equal(sanitized.shortcuts.home, 'Alt+1');
  assert.equal(sanitized.shortcuts.glossary, 'Alt+K');
});

test('isSafeCustomShortcut prevents browser/OS conflicts and enforces Alt modifier', () => {
  assert.equal(isSafeCustomShortcut('Alt+1'), true);
  assert.equal(isSafeCustomShortcut('Alt+Shift+G'), true);
  assert.equal(isSafeCustomShortcut('Ctrl+W'), false);
  assert.equal(isSafeCustomShortcut('Ctrl+C'), false);
  assert.equal(isSafeCustomShortcut('F5'), false);
  assert.equal(isSafeCustomShortcut('G'), false);
});

test('all 6 named Accessibility Presets produce valid diffs and never wipe user shortcuts', () => {
  assert.equal(ACCESSIBILITY_PRESETS.length, 6);
  const current = {
    a11y: {
      ...DEFAULT_ACCESSIBILITY_SETTINGS,
      shortcuts: { ...DEFAULT_ACCESSIBILITY_SETTINGS.shortcuts, glossary: 'Alt+Z' },
    },
    theme: { ...DEFAULT_THEME_SETTINGS },
    colorVisionMode: 'standard' as const,
    eewSpeechEnabled: false,
  };

  const visibility = computePresetApplication('visibility', current);
  assert.equal(visibility.a11y.fontScale, 150);
  assert.equal(visibility.colorVisionMode, 'high_contrast');
  assert.equal(visibility.a11y.motionMode, 'off');
  assert.equal(visibility.a11y.shortcuts.glossary, 'Alt+Z');

  const diffs = computePresetDiff(current, visibility);
  assert.ok(diffs.length >= 5);

  const easyRead = computePresetApplication('easy_read', current);
  assert.equal(easyRead.a11y.easyJapanese, true);
  assert.equal(easyRead.a11y.furiganaMode, 'places_and_terms');
  assert.equal(easyRead.a11y.fontMode, 'ud');

  const perf = computePresetApplication('performance', current);
  assert.equal(perf.theme.uiStyle, 'classic');
  assert.equal(perf.theme.backgroundMotion, 'off');
});

test('resetAccessibilityCategory resets only the target category', () => {
  const modified = {
    ...DEFAULT_ACCESSIBILITY_SETTINGS,
    fontScale: 175 as const,
    easyJapanese: true,
    subtitleEnabled: true,
  };
  const afterVisualReset = resetAccessibilityCategory(modified, 'visual');
  assert.equal(afterVisualReset.fontScale, 100);
  assert.equal(afterVisualReset.easyJapanese, true);
  assert.equal(afterVisualReset.subtitleEnabled, true);
});

test('Settings Backup export excludes uploaded blobs and import rejects malformed or prototype-pollution JSON', () => {
  const json = buildSettingsBackupJson({
    lang: 'ja',
    theme: { ...DEFAULT_THEME_SETTINGS, uiStyle: 'liquid_glass' },
    colorVisionMode: 'deuteranopia',
    accessibility: { ...DEFAULT_ACCESSIBILITY_SETTINGS, fontScale: 150, easyJapanese: true },
    soundEnabled: true,
    autoUpdateEnabled: true,
    pollIntervalSec: 15,
    eewSpeech: { ...DEFAULT_EEW_SPEECH_SETTINGS, enabled: true },
    bgm: { ...DEFAULT_BGM_SETTINGS, selectedTrackId: 'custom-uploaded-mp3-1' },
  });

  const currentState = {
    lang: 'ja' as const,
    theme: { ...DEFAULT_THEME_SETTINGS },
    colorVisionMode: 'standard' as const,
    accessibility: { ...DEFAULT_ACCESSIBILITY_SETTINGS },
    eewSpeechEnabled: false,
  };

  const valid = parseAndValidateSettingsBackup(json, currentState);
  assert.equal(valid.valid, true);
  assert.equal(valid.payload?.settings.bgm.selectedTrackId, 'builtin-calm-horizon');
  assert.equal(valid.payload?.settings.accessibility.fontScale, 150);
  assert.ok(valid.changes.length >= 3);

  const badJson = parseAndValidateSettingsBackup('{not valid', currentState);
  assert.equal(badJson.valid, false);

  const protoAttack = parseAndValidateSettingsBackup(
    '{"app":"NEiN","schemaVersion":1,"settings":{"__proto__":{"polluted":true}}}',
    currentState,
  );
  assert.equal(protoAttack.valid, false);

  const wrongApp = parseAndValidateSettingsBackup('{"app":"OTHER","schemaVersion":1,"settings":{}}', currentState);
  assert.equal(wrongApp.valid, false);
});
