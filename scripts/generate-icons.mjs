// Materializes PWA icons and the OG image into public/ from the base64
// payloads in scripts/icon-data/. Runs automatically before `dev` and
// `build` (see package.json). Generated files are gitignored, which keeps
// the repository free of binary blobs while dist/ gets real PNG/JPEG files.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import appleTouchIcon from './icon-data/apple-touch-icon.mjs';
import favicon from './icon-data/favicon.mjs';
import favicon32 from './icon-data/favicon-32.mjs';
import favicon48 from './icon-data/favicon-48.mjs';
import icon192 from './icon-data/icon-192.mjs';
import icon512 from './icon-data/icon-512.mjs';
import iconMaskable512 from './icon-data/icon-maskable-512.mjs';
import ogImage from './icon-data/og-image.mjs';

const ICON_DATA = {
  'favicon.ico': favicon,
  'icons/favicon-32.png': favicon32,
  'icons/favicon-48.png': favicon48,
  'icons/apple-touch-icon.png': appleTouchIcon,
  'icons/icon-192.png': icon192,
  'icons/icon-512.png': icon512,
  'icons/icon-maskable-512.png': iconMaskable512,
  'og-image.jpg': ogImage,
};

const publicDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');

for (const [name, base64] of Object.entries(ICON_DATA)) {
  const target = join(publicDir, name);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, Buffer.from(base64, 'base64'));
}
