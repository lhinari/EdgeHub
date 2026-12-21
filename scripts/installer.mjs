// Construit le Hub puis l'installateur (hub/setup/target/release/EdgeHubSetup.exe).
// Les chemins du dossier personnel sont retirés des programmes, et on le vérifie à la fin.
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';

const home = homedir();
const env = { ...process.env, CARGO_ENCODED_RUSTFLAGS: `--remap-path-prefix=${home}=~` };
const run = cwd => cmd => execSync(cmd, { cwd, env, stdio: 'inherit' });
run('hub/src-tauri')('npx tauri build');
run('hub/setup')('npx tauri build --no-bundle');
for (const f of ['hub/src-tauri/target/release/EdgeHub.exe', 'hub/setup/target/release/EdgeHubSetup.exe']) {
  const bin = readFileSync(f);
  for (const h of [home, home.replaceAll('\\', '/')]) if (bin.includes(h) || bin.includes(Buffer.from(h, 'utf16le'))) { console.error(`${f} contient encore ${h}`); process.exit(1); }
  console.log(`${f} : aucun chemin personnel`);
}
