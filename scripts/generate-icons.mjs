// Materializes PWA icons and the OG image into public/ from the base64
// payloads in icon-data.mjs. Runs automatically before `dev` and `build`
// (see package.json). Generated files are gitignored.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ICON_DATA } from './icon-data.mjs';

const publicDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');

for (const [name, base64] of Object.entries(ICON_DATA)) {
  const target = join(publicDir, name);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, Buffer.from(base64, 'base64'));
}
