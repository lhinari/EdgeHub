// PNG de la boutique pour chaque widget : resources/icon.png (128) et resources/icon@2x.png (256),
// tirés de resources/app-icon.svg par « tauri icon » (le seul outil de rendu SVG déjà installé).
// Lancer depuis la racine : node scripts/icons-png.mjs
import { readdirSync, existsSync, copyFileSync, rmSync, mkdtempSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const root = resolve('.');
const tauri = join(root, 'hub', 'src-tauri');
const dirs = readdirSync(root).filter(d => /^edge-[a-z]+$/.test(d) && existsSync(join(d, 'resources', 'app-icon.svg')));
for (const d of dirs) {
  const out = mkdtempSync(join(tmpdir(), 'edge-icon-'));
  execSync(`npx tauri icon "${join(root, d, 'resources', 'app-icon.svg')}" -o "${out}"`, { cwd: tauri, stdio: 'ignore' });
  copyFileSync(join(out, '128x128.png'), join(root, d, 'resources', 'icon.png'));
  copyFileSync(join(out, '128x128@2x.png'), join(root, d, 'resources', 'icon@2x.png'));
  rmSync(out, { recursive: true, force: true });
  console.log('png', d);
}
