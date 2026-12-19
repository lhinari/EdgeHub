// Passe chaque widget à l'outil iCUE.
//   node scripts/widgets-cli.mjs validate   vérifie chaque widget
//   node scripts/widgets-cli.mjs package    crée dist/<widget>.icuewidget
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, widgets } from './widgets.mjs';

const cmd = process.argv[2];
if (cmd !== 'validate' && cmd !== 'package') {
  console.error('usage : node scripts/widgets-cli.mjs validate|package');
  process.exit(2);
}
const bin = join(ROOT, 'node_modules', 'icuewidget-cli', 'node-bin', 'icuewidget.js');
if (cmd === 'package') mkdirSync(join(ROOT, 'dist'), { recursive: true });
let failed = 0;
for (const { name, dir } of widgets()) {
  const args = cmd === 'package' ? ['package', dir, '-o', `dist/${name}.icuewidget`] : ['validate', dir];
  try {
    execFileSync(process.execPath, [bin, ...args], { cwd: ROOT, stdio: 'pipe' });
    console.log(`ok  ${dir}`);
  } catch (e) {
    failed++;
    console.error(`ERREUR  ${dir}\n${(e.stdout || '') + (e.stderr || '')}`);
  }
}
if (failed) process.exit(1);
