// Copie le socle commun (shared/lib) dans chaque widget de widgets/<catégorie>/, et dans la fenêtre du Hub.
// Les copies dans <widget>/lib ne se modifient pas à la main : on change shared/, puis npm run build.
// Met aussi à jour la liste des widgets que l'installateur du Hub embarque (bundle.resources de tauri.conf.json).
import { cpSync, mkdirSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { ROOT, widgets } from './widgets.mjs';
process.chdir(ROOT); // marche d'où qu'on le lance (npm, tauri build)

const APPLE = ['apple.css', 'i18n-en.js', 'i18n.js', 'core.js', 'hub.js'];   // tous les widgets
const SB = [...APPLE, 'sha256.js', 'streamerbot.js', 'twitch.js'];
/* Fichiers en plus pour certains widgets ; les autres ont APPLE. */
const LIB = {
  'edge-scenes': [...APPLE, 'sha256.js', 'meld.js', 'obs.js'],
  'edge-chat': SB,
  'edge-alerts': SB,
  'edge-actions': SB,
  'edge-avatar': [...APPLE, 'vts.js']
};

const list = widgets();
for (const { name, dir } of list) {
  rmSync(`${dir}/lib`, { recursive: true, force: true });
  mkdirSync(`${dir}/lib`, { recursive: true });
  for (const f of LIB[name] || APPLE) cpSync(`shared/lib/${f}`, `${dir}/lib/${f}`);
}
console.log(`socle copié dans ${list.length} widgets`);

/* La fenêtre de réglages du Hub utilise le même client que les widgets. */
cpSync('shared/lib/hub.js', 'hub/ui/hub.js');
cpSync('shared/lib/i18n-en.js', 'hub/ui/i18n-en.js');
cpSync('shared/lib/i18n.js', 'hub/ui/i18n.js');
console.log('client du Hub copié dans hub/ui');

/* L'installateur range les widgets à plat : <installation>/widgets/edge-<nom>/. */
const conf = 'hub/src-tauri/tauri.conf.json';
const json = JSON.parse(readFileSync(conf, 'utf8'));
const res = { '../ui/': 'ui/' };
for (const { name, dir } of list) res[`../../${dir}/`] = `widgets/${name}/`;
if (JSON.stringify(json.bundle.resources) !== JSON.stringify(res)) {
  json.bundle.resources = res;
  writeFileSync(conf, JSON.stringify(json, null, 2) + '\n');
  console.log('liste des widgets de l\'installateur mise à jour');
}
