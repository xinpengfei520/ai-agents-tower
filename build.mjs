import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const read = p => readFileSync(join(root, p), 'utf8');
const readPngDataUri = p => 'data:image/png;base64,' + readFileSync(join(root, p)).toString('base64');

const shell = read('src/shell.html');
const css = read('src/style.css');
const faviconLight = readPngDataUri('src/assets/brand-light.png');
const faviconDark = readPngDataUri('src/assets/brand-dark.png');
const files = ['src/00-core.js', 'src/05-i18n.js', 'src/10-sim.js', 'src/20-scene.js', 'src/40-live.js', 'src/30-ui.js'];
const js = files.map(f => `\n/* ── ${f} ───────────────────────────────────────────── */\n` + read(f)).join('\n');

const out = shell
  .replaceAll('/*__FAVICON_LIGHT__*/', () => faviconLight)
  .replaceAll('/*__FAVICON_DARK__*/', () => faviconDark)
  .replace('/*__CSS__*/', () => css)
  .replace('/*__JS__*/', () => `(function(){\n"use strict";\n${js}\n})();`);

writeFileSync(join(root, 'index.html'), out);
writeFileSync(join(root, '.build-check.js'), `(function(){\n"use strict";\n${js}\n})();`);
console.log(`built index.html · ${(out.length / 1024).toFixed(1)} KB`);
