import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COLOR_VISION_OPTIONS,
  COLOR_VISION_SCALES,
  type ColorVisionMode,
  type DisasterAlertTier,
  computePerceptualColorDistance,
  getAccessibleMapPalette,
  getContrastRatio,
  isValidColorVisionMode,
  simulateColorVision,
} from './colorVision';

test('colorVision exposes all 6 required modes with complete 4-language labels & disclosures', () => {
  const ids = COLOR_VISION_OPTIONS.map((o) => o.id);
  assert.deepEqual(ids, [
    'standard',
    'protanopia',
    'deuteranopia',
    'tritanopia',
    'monochrome',
    'high_contrast',
  ]);
  for (const opt of COLOR_VISION_OPTIONS) {
    assert.equal(isValidColorVisionMode(opt.id), true);
    for (const lang of ['ja', 'en', 'zh', 'ko'] as const) {
      assert.ok(opt.label[lang].length > 0);
      assert.ok(opt.description[lang].length > 0);
      assert.ok(opt.mapDisclosure[lang].length > 0);
    }
  }
  assert.equal(isValidColorVisionMode('invalid_mode'), false);
});

test('WCAG 2.2 AA contrast (>= 4.5:1) holds for EVERY intensity level and EVERY alert tier across all 6 modes', () => {
  const modes: ColorVisionMode[] = [
    'standard',
    'protanopia',
    'deuteranopia',
    'tritanopia',
    'monochrome',
    'high_contrast',
  ];
  const tiers: DisasterAlertTier[] = [
    'special_warning',
    'eew_warning',
    'warning',
    'advisory',
    'info',
  ];

  for (const mode of modes) {
    const palette = getAccessibleMapPalette(mode);
    const minRatio = mode === 'high_contrast' ? 5.0 : 4.5;

    for (const scale of COLOR_VISION_SCALES) {
      const style = palette.intensities[scale];
      const ratio = getContrastRatio(style.fill, style.text);
      assert.ok(
        ratio >= minRatio,
        `Mode ${mode} scale ${scale} (${style.fill} / ${style.text}) contrast ${ratio.toFixed(2)} < ${minRatio}`,
      );
      assert.ok(style.tierSymbol.length > 0, `Mode ${mode} scale ${scale} missing non-color symbol`);
    }

    for (const tier of tiers) {
      const alert = palette.alerts[tier];
      const ratio = getContrastRatio(alert.bg, alert.fg);
      assert.ok(
        ratio >= minRatio,
        `Mode ${mode} alert ${tier} (${alert.bg} / ${alert.fg}) contrast ${ratio.toFixed(2)} < ${minRatio}`,
      );
      assert.ok(alert.symbol.length > 0, `Mode ${mode} alert ${tier} missing non-color symbol`);
    }
  }
});

test('CVD simulation verifies critical severity levels remain distinguishable in P/D/T/Monochrome modes', () => {
  const simPairs: Array<{
    mode: ColorVisionMode;
    sim: 'protanopia' | 'deuteranopia' | 'tritanopia' | 'monochrome';
  }> = [
    { mode: 'protanopia', sim: 'protanopia' },
    { mode: 'deuteranopia', sim: 'deuteranopia' },
    { mode: 'tritanopia', sim: 'tritanopia' },
    { mode: 'monochrome', sim: 'monochrome' },
  ];

  for (const { mode, sim } of simPairs) {
    const palette = getAccessibleMapPalette(mode);
    // Pattern support MUST be enabled for all accessibility modes
    assert.equal(palette.useIntensityPatterns, true, `${mode} must enable map hatching patterns`);

    // Compare simulated low intensity (震度2), moderate (震度4), and severe (震度6強 / 震度7)
    const simLow = simulateColorVision(palette.intensities[20].fill, sim);
    const simMid = simulateColorVision(palette.intensities[40].fill, sim);
    const simHigh = simulateColorVision(palette.intensities[60].fill, sim);
    const simMax = simulateColorVision(palette.intensities[70].fill, sim);

    assert.ok(
      computePerceptualColorDistance(simLow, simMid) > 55,
      `${mode} simulated 震度2 vs 震度4 too close (${simLow} vs ${simMid})`,
    );
    assert.ok(
      computePerceptualColorDistance(simMid, simHigh) > 95,
      `${mode} simulated 震度4 vs 震度6強 too close (${simMid} vs ${simHigh})`,
    );
    assert.ok(
      computePerceptualColorDistance(simLow, simMax) > 150,
      `${mode} simulated 震度2 vs 震度7 too close (${simLow} vs ${simMax})`,
    );

    // Advisory vs EEW Warning must also separate clearly under CVD simulation
    const simAdv = simulateColorVision(palette.alerts.advisory.bg, sim);
    const simEew = simulateColorVision(palette.alerts.eew_warning.bg, sim);
    assert.ok(
      computePerceptualColorDistance(simAdv, simEew) > 120,
      `${mode} simulated Advisory vs EEW Warning too close (${simAdv} vs ${simEew})`,
    );
  }
});

test('Standard mode preserves exact official JMA 9-level map colors and EEW #FF4545', () => {
  const std = getAccessibleMapPalette('standard');
  assert.equal(std.intensities[10].fill, '#A9B5C5');
  assert.equal(std.intensities[20].fill, '#6495ED');
  assert.equal(std.intensities[30].fill, '#44C9BF');
  assert.equal(std.intensities[40].fill, '#F5DB43');
  assert.equal(std.intensities[45].fill, '#FFAC32');
  assert.equal(std.intensities[50].fill, '#FF7928');
  assert.equal(std.intensities[55].fill, '#F04444');
  assert.equal(std.intensities[60].fill, '#C51C56');
  assert.equal(std.intensities[70].fill, '#831BAF');
  assert.equal(std.eewWarningFill, '#FF4545');
  assert.equal(std.useIntensityPatterns, false);
});
