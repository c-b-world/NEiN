import type { AppViewMode } from '../components/Header';

/**
 * Hash-based view routing (`#/weather`, `#/tsunami`, ...).
 *
 * The app is a single-page dashboard hosted on GitHub Pages, so path
 * routing would need server rewrites. Hash routing lets users bookmark or
 * share a specific screen (e.g. send someone the tsunami view during an
 * event) and makes the browser back button move between screens instead
 * of leaving the site.
 */
export const APP_VIEW_MODES: readonly AppViewMode[] = [
  'dashboard',
  'quake',
  'jma_quake',
  'tsunami',
  'weather',
  'radar',
  'typhoon',
  'hazards',
  'templates',
  'volcano',
  'marine',
  'environment',
  'map',
  'map_generator',
  'wave_simulator',
  'life_calc',
  'life_timer',
  'life_convert',
  'life_notes',
  'monitor',
  'replay',
  'timeline',
  'status',
  'settings',
];

export function isAppViewMode(value: string): value is AppViewMode {
  return (APP_VIEW_MODES as readonly string[]).includes(value);
}

/** Parses `#/weather`, `#weather`, or `#/weather?x=1` into a view, else null. */
export function parseViewFromHash(hash: string): AppViewMode | null {
  const raw = hash.replace(/^#\/?/, '').split(/[/?]/)[0]?.trim().toLowerCase() ?? '';
  return isAppViewMode(raw) ? raw : null;
}

export function viewToHash(view: AppViewMode): string {
  return `#/${view}`;
}
