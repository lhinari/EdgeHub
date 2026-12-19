// Icônes des widgets « Edge » : un symbole et une couleur propres à chacun (jamais deux fois les mêmes).
// Dessinées sur une grille de 24, posées au centre d'un carré arrondi de 120. Lancer : node scripts/icons.mjs
// Écrit resources/app-icon.svg (couleur : Hub, simulateur, boutique) et resources/icon.svg (blanc : liste d'iCUE).
// Les PNG de la boutique (icon.png, icon@2x.png) se font ensuite avec : node scripts/icons-png.mjs
import { writeFileSync } from 'node:fs';
import { ROOT, widgets } from './widgets.mjs';
process.chdir(ROOT);
const DIRS = Object.fromEntries(widgets().map(w => [w.name, w.dir]));

const W = '#fff';
const s = (d, c = W, w = 2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const f = (d, c = W) => `<path d="${d}" fill="${c}"/>`;
const o = (cx, cy, r, c = W) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"/>`;
const r = (x, y, w, h, rx, c = W, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${c}"${extra}/>`;

// [haut, bas, dessin]
const ICONS = {
  mixer: ['#7B78FF', '#3B33C4', s('M6 4.5v15M12 4.5v15M18 4.5v15', 'rgba(255,255,255,.45)') + o(6, 14, 2.7) + o(12, 8.5, 2.7) + o(18, 12, 2.7)],
  compact: ['#4A4A4F', '#161618', f('M9 4.5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0Z') + s('M5.5 10.5a6.5 6.5 0 0 0 13 0M12 17v3.5') + o(18.5, 5, 2.2, '#FF453A')],
  music: ['#FF6A88', '#F2193F', s('M9.4 17.5V6.2l10-2v11.3') + o(7, 17.6, 2.8) + o(17, 15.6, 2.8)],
  clock: ['#FFFFFF', '#E2E2E8', o(12, 12, 9.2, '#1C1C1E') + s('M12 12V6.8M12 12l3.6 2.2') + s('M12 12L8.2 16.4', '#FF9F0A', 1.2) + o(12, 12, 1.1, '#FF9F0A')],
  pc: ['#5DBBFF', '#0A63F0', s('M4.6 16.2a8 8 0 1 1 14.8 0', 'rgba(255,255,255,.4)', 2.4) + s('M4.6 16.2a8 8 0 0 1 9.6-11.1', W, 2.4) + s('M12 13.5l3.6-4.2', W, 1.8) + o(12, 13.5, 1.7)],
  graph: ['#34D77E', '#0F8A4C', s('M4 19.5h16', 'rgba(255,255,255,.45)') + s('M4 16l4.5-5 3.5 3 4.2-6.2 3.8 3.8', W, 2.2)],
  timer: ['#FF7B4A', '#E2361F', o(12, 13.6, 7.6) + f('M12 6.4C11 4.7 9.2 4.2 7.8 4.6c1.1.4 2.6 1.1 4.2 1.8Zm0 0c1-1.7 2.8-2.2 4.2-1.8-1.1.4-2.6 1.1-4.2 1.8Z', '#2F9E44') + s('M12 13.6V9.8M12 13.6l2.6 1.6', '#E2361F', 1.8)],
  tasks: ['#FFE36E', '#FFBE0B', s('M4.3 7.3l1.4 1.4 2.4-2.8M4.3 12.3l1.4 1.4 2.4-2.8', '#6B4A00', 1.9) + s('M10.8 7.6h8.7M10.8 12.6h8.7M10.8 17.6h5.8', '#6B4A00', 1.9) + `<circle cx="6.2" cy="17.6" r="1.7" fill="none" stroke="#6B4A00" stroke-width="1.6"/>`],
  nextlive: ['#FF68AD', '#DB1F73', o(12, 12, 2.4) + s('M8.6 8.6a4.8 4.8 0 0 0 0 6.8M15.4 8.6a4.8 4.8 0 0 1 0 6.8M5.7 5.7a8.9 8.9 0 0 0 0 12.6M18.3 5.7a8.9 8.9 0 0 1 0 12.6')],
  weather: ['#8FE1FF', '#2E9BEA', o(9.3, 9, 4.3, '#FFD60A') + f('M7.6 19.4h9.2a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.3 2.9 2.9 0 0 0 0 5.7Z')],
  warframe: ['#2A3B55', '#0B121D', s('M12 3.2l5 8.8-5 8.8-5-8.8Z', '#E9C46F', 1.7) + s('M2.8 12h4.2M17 12h4.2', '#E9C46F', 1.7) + o(12, 12, 2, '#E9C46F')],
  scenes: ['#33D9C3', '#0B8C80', r(3.8, 4.8, 7.4, 6.2, 1.6) + r(12.8, 4.8, 7.4, 6.2, 1.6, 'rgba(255,255,255,.55)') + r(3.8, 13, 7.4, 6.2, 1.6, 'rgba(255,255,255,.55)') + r(12.8, 13, 7.4, 6.2, 1.6, 'rgba(255,255,255,.55)') + o(18.2, 6.9, 1, '#FF453A')],
  chat: ['#B07CFF', '#6D2EE8', f('M5.2 4.8h13.6a2.2 2.2 0 0 1 2.2 2.2v7.6a2.2 2.2 0 0 1-2.2 2.2h-6.6l-4.1 3.4v-3.4H5.2A2.2 2.2 0 0 1 3 14.6V7a2.2 2.2 0 0 1 2.2-2.2Z') + o(8.3, 10.8, 1.2, '#6D2EE8') + o(12, 10.8, 1.2, '#6D2EE8') + o(15.7, 10.8, 1.2, '#6D2EE8')],
  alerts: ['#FFB547', '#FF6E00', f('M12 3.6A5.6 5.6 0 0 0 6.4 9.2v3.4l-2 3.5h15.2l-2-3.5V9.2A5.6 5.6 0 0 0 12 3.6Z') + s('M9.8 18.6a2.2 2.2 0 0 0 4.4 0')],
  actions: ['#22406A', '#0A1626', f('M13.6 2.6 5.2 13.4h6l-1 8 8.6-10.9h-6Z', '#FFD60A')],
  avatar: ['#FFC3A8', '#FF7F7A', o(12, 12.6, 7.8) + o(9.3, 11.6, 1.1, '#E2585A') + o(14.7, 11.6, 1.1, '#E2585A') + s('M9.4 15a3.4 3.4 0 0 0 5.2 0', '#E2585A', 1.6) + s('M7.4 5.6 6.2 3M16.6 5.6 17.8 3', W, 1.8)],
  palette: ['#FFFFFF', '#E4E4EA', f('M12 3.4a8.6 8.6 0 0 0 0 17.2c1.4 0 2-1 1.6-2-.5-1.3.3-2.7 1.8-2.7h1.8a3.4 3.4 0 0 0 3.4-3.4c0-5.1-3.8-9.1-8.6-9.1Z', '#3A3A3C') + o(7.6, 11.2, 1.5, '#FF375F') + o(9.6, 7.2, 1.5, '#FF9F0A') + o(14, 6.6, 1.5, '#30D158') + o(17.2, 9.6, 1.5, '#0A84FF') + o(8.4, 15.4, 1.5, '#BF5AF2')],
  reference: ['#C39C6E', '#7A5634', r(3.6, 4.8, 16.8, 14.4, 2.4, 'none', ' stroke="#fff" stroke-width="2"') + s('M4.6 17.4l4.6-4.6 3.6 3.6 2.6-2.6 4 4', W, 1.9) + o(15.8, 9.2, 1.7)],
  commissions: ['#F6D886', '#D19A1F', s('M19.4 4.6 11.6 12.4', '#5A3A00', 2.6) + f('M11.4 12.6c-2.6-.6-5.1 1-5.1 3.6 0 1.5-1 2.5-2.6 3 3.6.9 8.2.2 8.2-4.3Z', '#5A3A00')],
  steam: ['#2F5674', '#121A26', f('M7.4 7.2h9.2a5 5 0 0 1 4.9 6l-.8 4a2.6 2.6 0 0 1-4.6 1.1l-2.4-2.5h-3.4l-2.4 2.5a2.6 2.6 0 0 1-4.6-1.1l-.8-4a5 5 0 0 1 4.9-6Z') + s('M8 10.2v3.6M6.2 12h3.6', '#1B2B3D', 1.7) + o(15.6, 11, 1.1, '#1B2B3D') + o(17.6, 13, 1.1, '#1B2B3D')],
  agenda: ['#FFFFFF', '#E9E9EE', r(3.6, 4.4, 16.8, 15.6, 3, '#fff', ' stroke="#D1D1D6" stroke-width=".8"') + f('M6.6 4.4h10.8a3 3 0 0 1 3 3v1.8H3.6V7.4a3 3 0 0 1 3-3Z', '#FF3B30') +
    [0, 1, 2].map(y => [0, 1, 2, 3].map(x => r(5.6 + x * 3.4, 11.2 + y * 2.9, 2.2, 1.8, .5, x === 2 && y === 1 ? '#FF3B30' : '#3A3A3C')).join('')).join('')],
  chrono: ['#D2F56A', '#78C21A', `<circle cx="12" cy="13.6" r="7.4" fill="none" stroke="#24430A" stroke-width="2"/>` + s('M10 3.6h4M12 3.6v2.6M18.2 7.2l1.5-1.5', '#24430A', 2) + s('M12 13.6l3-3.2', '#24430A', 2) + o(12, 13.6, 1.3, '#24430A')],
  discord: ['#7A85FF', '#4752E0', f('M6.3 7.1c2.2-1.1 3.9-1.4 4.6-1.4l.4.9c.9-.1 2.3-.1 3.2 0l.4-.9c.7 0 2.4.3 4.6 1.4 1.6 2.5 2.4 5.2 2.2 8.2-1.6 1.2-3.2 1.9-4.6 2.3l-1-1.5c.6-.2 1.1-.5 1.5-.8l-.4-.3c-2.9 1.4-6.4 1.4-9.3 0l-.4.3c.5.3 1 .6 1.5.8l-1 1.5c-1.4-.4-3-1.1-4.6-2.3-.2-3 .6-5.7 2.2-8.2Z') + o(9.6, 12.2, 1.4, '#4752E0') + o(14.4, 12.2, 1.4, '#4752E0')]
};

// Version d'une seule couleur pour la liste d'iCUE (règle Corsair : blanc sur fond transparent).
// Les couleurs « principales » deviennent blanches, les autres sont découpées.
const MAIN = { actions: ['#FFD60A'], warframe: ['#E9C46F'], tasks: ['#6B4A00'], chrono: ['#24430A'], commissions: ['#5A3A00'],
  palette: ['#3A3A3C'], clock: ['#1C1C1E'], agenda: ['#fff', '#FF3B30'], weather: [W, '#FFD60A'], timer: [W, '#2F9E44'] };
function mono(k, art) {
  const main = (MAIN[k] || [W]).map(c => c.toLowerCase());
  return art.replace(/(fill|stroke)="([^"]+)"/g, (m, a, c) => {
    if (c === 'none') return m;
    if (/^rgba\(255,255,255/.test(c)) return m;
    return a + '="' + (main.includes(c.toLowerCase()) ? '#fff' : '#000') + '"';
  });
}

const used = new Set();
for (const [k, [top, bottom, art]] of Object.entries(ICONS)) {
  const key = top + bottom;
  if (used.has(key)) throw new Error('fond déjà pris : ' + k);
  used.add(key);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>` +
    `<rect width="120" height="120" rx="27" fill="url(#bg)"/><rect x=".75" y=".75" width="118.5" height="118.5" rx="26.3" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="1.5"/>` +
    `<g transform="translate(24 24) scale(3)">${art}</g></svg>\n`;
  const dir = DIRS[`edge-${k}`];
  if (!dir) throw new Error('widget introuvable : edge-' + k);
  writeFileSync(`${dir}/resources/app-icon.svg`, svg);
  writeFileSync(`${dir}/resources/icon.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><mask id="m"><g transform="translate(4 4) scale(4.667)">${mono(k, art)}</g></mask><rect width="120" height="120" fill="#fff" mask="url(#m)"/></svg>\n`);
}
console.log(Object.keys(ICONS).length + ' icônes écrites');
