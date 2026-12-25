// Icône d'Edge Hub, à partir de deux dessins de hub/src-tauri/icons/ :
//   source.svg        grandes tailles (À propos, installateur, 64 px et plus)
//   source-small.svg  petites tailles (barre des tâches, près de l'horloge, 48 px et moins), sans les détails
// Lancer : npm run app-icon
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { ROOT } from './widgets.mjs';

const tauri = join(ROOT, 'hub', 'src-tauri'), icons = join(tauri, 'icons');
const out = mkdtempSync(join(tmpdir(), 'edge-hub-icon-'));
const render = (svg, dir, sizes) => { execSync(`npx tauri icon "${join(icons, svg)}" -o "${join(out, dir)}" ${sizes.map(s => `-p ${s}`).join(' ')}`, { cwd: tauri, stdio: 'ignore' }); return s => readFileSync(join(out, dir, `${s}x${s}.png`)); };
const small = render('source-small.svg', 's', [16, 20, 24, 32, 40, 48, 64]), big = render('source.svg', 'b', [64, 128, 256, 512]);

/* .ico : une image PNG par taille. */
const list = [16, 20, 24, 32, 40, 48].map(s => [s, small(s)]).concat([64, 128, 256].map(s => [s, big(s)]));
const head = Buffer.alloc(6 + 16 * list.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(list.length, 4);
let at = head.length;
list.forEach(([s, b], i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = s === 256 ? 0 : s; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(b.length, o + 8); head.writeUInt32LE(at, o + 12); at += b.length; });
writeFileSync(join(icons, 'icon.ico'), Buffer.concat([head, ...list.map(x => x[1])]));

writeFileSync(join(icons, '32x32.png'), small(32));
writeFileSync(join(icons, 'tray.png'), small(64));
writeFileSync(join(icons, '64x64.png'), big(64));
writeFileSync(join(icons, '128x128.png'), big(128));
writeFileSync(join(icons, '128x128@2x.png'), big(256));
writeFileSync(join(icons, 'icon.png'), big(512));
for (const ui of ['hub/ui', 'hub/setup/ui']) copyFileSync(join(icons, 'source.svg'), join(ROOT, ui, 'icon.svg'));
copyFileSync(join(icons, 'source-small.svg'), join(ROOT, 'hub/ui/icon-small.svg'));
rmSync(out, { recursive: true, force: true });
console.log('icône d\'Edge Hub refaite');
