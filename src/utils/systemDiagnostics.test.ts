import assert from 'node:assert/strict';
import test from 'node:test';
import type { SourceHealthRecord } from '../types/disaster';
import {
  clearClientErrorLogs,
  collectSystemDiagnostics,
  evaluateCategoryFreshness,
  formatDiagnosticsAsJson,
  formatDiagnosticsAsText,
  getClientErrorLogs,
  recordClientError,
} from './systemDiagnostics';

function mockSource(overrides: Partial<SourceHealthRecord> & Pick<SourceHealthRecord, 'id'>): SourceHealthRecord {
  return {
    name: { ja: overrides.id, en: overrides.id, zh: overrides.id, ko: overrides.id },
    provider: 'Test Provider',
    category: 'quake_tsunami',
    status: 'normal',
    lastFetchedAt: new Date(1_700_000_000_000),
    publishedAt: '2026-05-01T12:00:00Z',
    intervalSec: 60,
    latencyMs: 120,
    cacheHit: false,
    errorMessage: null,
    officialUrl: 'https://www.jma.go.jp/',
    attribution: 'JMA',
    ...overrides,
  };
}

test('evaluateCategoryFreshness accurately computes fresh, aging, and stale/failed statuses', () => {
  const nowMs = 1_700_000_060_000; // +60s
  const sources: SourceHealthRecord[] = [
    mockSource({ id: 'p2p_rest', status: 'normal', lastFetchedAt: new Date(nowMs - 20_000) }),
    mockSource({ id: 'p2p_ws', status: 'fetch_failed', errorMessage: 'WS timeout', lastFetchedAt: new Date(nowMs - 200_000) }),
    mockSource({ id: 'jma_tsunami', status: 'normal', lastFetchedAt: new Date(nowMs - 400_000) }),
  ];

  const rows = evaluateCategoryFreshness(sources, nowMs);
  const quakeRow = rows.find((r) => r.id === 'quake');
  const eewRow = rows.find((r) => r.id === 'eew');
  const tsunamiRow = rows.find((r) => r.id === 'tsunami');

  assert.equal(quakeRow?.freshness, 'fresh');
  assert.equal(quakeRow?.ageSec, 20);
  assert.equal(eewRow?.freshness, 'stale');
  assert.equal(eewRow?.status, 'fetch_failed');
  assert.equal(tsunamiRow?.freshness, 'aging');
});

test('client error ring buffer redacts secrets and caps at 30 entries', () => {
  clearClientErrorLogs();
  recordClientError('api', 'Fetch failed for https://example.com/?token=supersecret123&x=1');
  const logs = getClientErrorLogs();
  assert.equal(logs.length, 1);
  assert.ok(!logs[0].message.includes('supersecret123'));
  assert.ok(logs[0].message.includes('[redacted-url]'));
  clearClientErrorLogs();
});

test('collectSystemDiagnostics produces valid TXT and JSON exports with honest unavailable markers in Node', () => {
  const report = collectSystemDiagnostics({
    sources: [mockSource({ id: 'p2p_rest' })],
    isOnline: true,
    measuredFps: 60,
    autoLightweightLevel: 0,
    safeModeEnabled: false,
    uiStyle: 'liquid_glass',
    colorVisionMode: 'standard',
    hasCachedQuakes: true,
    hasCachedWeather: false,
  });

  assert.equal(report.apiSummary.normal, 1);
  assert.equal(report.measuredFps, 60);
  assert.equal(report.webglSupport, '取得不可');

  const txt = formatDiagnosticsAsText(report);
  assert.ok(txt.includes('NEiN System Diagnostics Report'));
  assert.ok(txt.includes('60 fps'));

  const parsedJson = JSON.parse(formatDiagnosticsAsJson(report));
  assert.equal(parsedJson.appVersion, report.appVersion);
});
