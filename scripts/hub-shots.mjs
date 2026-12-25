/* Photos des widgets pour la galerie du Hub : hub/ui/shots/<widget>-<langue>.webp
   Mode démo, heure fixe, avec Microsoft Edge sans fenêtre. Usage : npm run shots [widget…] */
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(root, 'hub/ui/shots');
const SIZES = { s: [840, 344] };
/* Fond, couleur et thème de chaque photo : des réglages que tout le monde a dans iCUE. */
const LOOKS = {
  mixer: ['crepuscule', '#8E7BFF'], compact: ['noir', '#FF453A'], music: ['crepuscule', '#FF6B8F'], clock: ['peche', '#D9632B', 'light'], weather: ['ocean', '#5AC8FA'], agenda: ['graphite', '#FF6961'],
  tasks: ['noir', '#FFC94D'], timer: ['graphite', '#FF7A4D'], palette: ['graphite', '#E98BB2'], reference: ['noir', '#C79A6B'], commissions: ['peche', '#B07A12', 'light'], chrono: ['noir', '#A6DB3C'],
  scenes: ['ocean', '#1FB5A6'], chat: ['crepuscule', '#A970FF'], alerts: ['graphite', '#FF9F0A'], actions: ['aurore', '#FF5FA2'], avatar: ['peche', '#E2568F', 'light'], nextlive: ['aurore', '#FF5A5F'],
  steam: ['graphite', '#66C0F4'], warframe: ['noir', '#D8B45A'], discord: ['graphite', '#5865F2'], pc: ['noir', '#30D158'], graph: ['ocean', '#5AC8FA']
};
const only = process.argv.slice(2);
const dirs = fs.readdirSync(path.join(root, 'widgets')).flatMap((c) => fs.readdirSync(path.join(root, 'widgets', c)).map((w) => [w, path.join(root, 'widgets', c, w)]))
  .filter(([w, d]) => { try { return JSON.parse(fs.readFileSync(path.join(d, 'manifest.json'), 'utf8')).id.startsWith('com.edgehub.'); } catch { return false; } })
  .filter(([w]) => !only.length || only.includes(w));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname).split('/').filter(Boolean), d = dirs.find(([w]) => w === p[0]), f = d && path.join(d[1], ...p.slice(1));
  if (!f || p.includes('..') || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': (TYPES[path.extname(f)] || 'application/octet-stream') + '; charset=utf-8' }); fs.createReadStream(f).pipe(r);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`, wait = (t) => new Promise((ok) => setTimeout(ok, t));

const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find((x) => fs.existsSync(x));
if (!exe) throw new Error('Microsoft Edge introuvable');
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'edgehub-shots-'));
const edge = spawn(exe, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + prof, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
let port; for (let i = 0; i < 80 && !port; i++) { await wait(150); try { port = fs.readFileSync(path.join(prof, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { /* pas encore prêt */ } }

/* Heure figée : 10:09, un mercredi, pour des photos toujours pareilles. */
const CLOCK = `(()=>{const D=Date,t=new D(2026,8,16,10,9,24).getTime(),z=D.now();class F extends D{constructor(...a){super(...(a.length?a:[t+D.now()-z]));}static now(){return t+D.now()-z;}}window.Date=F;})()`;
async function tab() {
  const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json(), ws = new WebSocket(t.webSocketDebuggerUrl), P = {}; let n = 0;
  await new Promise((ok) => { ws.onopen = ok; }); ws.onmessage = (m) => { const d = JSON.parse(m.data); if (P[d.id]) { P[d.id](d.result || {}); delete P[d.id]; } };
  const cdp = (method, params = {}) => new Promise((ok) => { const id = ++n; P[id] = ok; ws.send(JSON.stringify({ id, method, params })); setTimeout(() => ok({}), 8000); });
  await cdp('Page.enable'); await cdp('Page.addScriptToEvaluateOnNewDocument', { source: CLOCK }); return cdp;
}
const jobs = dirs.flatMap(([w]) => Object.keys(SIZES).flatMap((s) => ['fr', 'en'].map((l) => [w, s, l]))); let bytes = 0;
fs.mkdirSync(out, { recursive: true });
await Promise.all(Array.from({ length: 6 }, async () => {
  const cdp = await tab();
  for (let j; (j = jobs.shift());) {
    const [w, s, l] = j, [width, height] = SIZES[s];
    await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await cdp('Page.navigate', { url: `${base}/${w}/index.html?pv=` + encodeURIComponent(JSON.stringify({ demoMode: true, __lang: l, wallStyle: (LOOKS[w.slice(5)] || [])[0], tintColor: (LOOKS[w.slice(5)] || [])[1], themeMode: (LOOKS[w.slice(5)] || [])[2] || 'dark' })) }); await wait(1900);
    let r = {}; for (let k = 0; k < 3 && !r.data; k++) { await cdp('Page.bringToFront'); r = await cdp('Page.captureScreenshot', { format: 'webp', quality: 84 }); }
    if (!r.data) throw new Error('capture impossible : ' + j.join(' '));
    const b = Buffer.from(r.data, 'base64'); bytes += b.length;
    fs.writeFileSync(path.join(out, `${w.slice(5)}-${l}.webp`), b);
  }
}));
console.log(`${dirs.length} widgets photographiés, ${Math.round(bytes / 1024)} Ko`);
edge.kill(); server.close(); await wait(500); try { fs.rmSync(prof, { recursive: true, force: true }); } catch { /* Edge finit de se fermer */ } process.exit();
