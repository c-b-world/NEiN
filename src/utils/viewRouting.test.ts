import assert from 'node:assert/strict';
import test from 'node:test';
import { APP_VIEW_MODES, parseViewFromHash, viewToHash } from './viewRouting';

test('parseViewFromHash accepts #/view and #view forms', () => {
  assert.equal(parseViewFromHash('#/weather'), 'weather');
  assert.equal(parseViewFromHash('#tsunami'), 'tsunami');
  assert.equal(parseViewFromHash('#/map_generator'), 'map_generator');
  assert.equal(parseViewFromHash('#/quake?record=abc'), 'quake');
});

test('parseViewFromHash rejects empty and unknown hashes', () => {
  assert.equal(parseViewFromHash(''), null);
  assert.equal(parseViewFromHash('#'), null);
  assert.equal(parseViewFromHash('#/'), null);
  assert.equal(parseViewFromHash('#/no-such-view'), null);
  assert.equal(parseViewFromHash('#main-content'), null);
});

test('viewToHash round-trips every view mode', () => {
  for (const view of APP_VIEW_MODES) {
    assert.equal(parseViewFromHash(viewToHash(view)), view);
  }
});
