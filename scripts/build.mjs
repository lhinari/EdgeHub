// Copie le socle commun (shared/lib et shared/resources) dans chaque widget qui l'utilise.
// Les copies dans <widget>/lib et <widget>/resources ne se modifient pas à la main : on change shared/, puis npm run build.
// Pour chaque widget : les fichiers de shared/lib dont il a besoin.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('..', import.meta.url))); // marche d'où qu'on le lance (npm, tauri build)
const APPLE = ['apple.css', 'i18n-en.js', 'i18n.js', 'core.js', 'hub.js'];   // widgets réglés par le Edge Hub
const SB = [...APPLE, 'sha256.js', 'streamerbot.js', 'twitch.js'];
export const WIDGETS = {
  'edge-music': { lib: APPLE },
  'edge-mixer': { lib: APPLE },
  'edge-compact': { lib: APPLE },
  'edge-clock': { lib: APPLE },
  'edge-pc': { lib: APPLE },
  'edge-timer': { lib: APPLE },
  'edge-tasks': { lib: APPLE },
  'edge-nextlive': { lib: APPLE },
  'edge-weather': { lib: APPLE },
  'edge-warframe': { lib: APPLE },
  'edge-scenes': { lib: [...APPLE, 'meld.js'] },
  'edge-chat': { lib: SB },
  'edge-alerts': { lib: SB },
  'edge-actions': { lib: SB },
  'edge-avatar': { lib: [...APPLE, 'vts.js'] },
  'edge-palette': { lib: APPLE },
  'edge-reference': { lib: APPLE },
  'edge-commissions': { lib: APPLE },
  'edge-steam': { lib: APPLE },
  'edge-chrono': { lib: APPLE },
  'edge-discord': { lib: APPLE },
  'edge-graph': { lib: APPLE },
  'edge-agenda': { lib: APPLE }
};
for (const [w, { lib }] of Object.entries(WIDGETS)) {
  rmSync(`${w}/lib`, { recursive: true, force: true });
  mkdirSync(`${w}/lib`, { recursive: true });
  for (const f of lib) cpSync(`shared/lib/${f}`, `${w}/lib/${f}`);
  console.log(`socle copié dans ${w}`);
}
/* La fenêtre de réglages du Hub utilise le même client que les widgets. */
cpSync('shared/lib/hub.js', 'hub/ui/hub.js');
cpSync('shared/lib/i18n-en.js', 'hub/ui/i18n-en.js');
cpSync('shared/lib/i18n.js', 'hub/ui/i18n.js');
console.log('client du Hub copié dans hub/ui');
