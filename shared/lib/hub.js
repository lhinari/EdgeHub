/* Client du Edge Hub, pour les widgets réglés par le Hub.
   - Se connecte au Hub (ws://127.0.0.1:18950), se présente (type et nom du widget) et reçoit les réglages en direct.
   - Applique l'apparence : thème, fond, couleur et taille du texte viennent d'iCUE, les formes communes viennent du Hub.
   - Garde l'état de Wave Link (mixes, canaux) et envoie les réglages de volume et de muet.
   Source unique : shared/lib/hub.js. npm run build le copie dans <widget>/lib/ (ne pas modifier la copie). */
window.Hub = (function () {
  'use strict';

  /* ---------- Apparence par défaut (modifiable dans le Hub) ---------- */
  var LOOK = { mode: 'auto', accent: '#0A84FF', radius: 34, gap: 16, pad: 26, glass: 55, blur: 30, ts: 100, weight: 'semibold', contrast: false, still: false, wall: 'crepuscule' };
  var WALLS = {
    crepuscule: 'radial-gradient(60% 110% at 0% 15%, #8a4a7c 0%, transparent 62%), radial-gradient(45% 80% at 55% 0%, #5b4cb4 0%, transparent 60%), radial-gradient(60% 110% at 100% 90%, #1d3a86 0%, transparent 62%), linear-gradient(90deg, #3b1f3f, #10183a)',
    aurore: 'radial-gradient(60% 90% at 15% 20%, #6b3cff 0%, transparent 60%), radial-gradient(50% 80% at 70% 80%, #ff4f8b 0%, transparent 60%), radial-gradient(60% 90% at 95% 10%, #18c8ff 0%, transparent 55%), #12101e',
    graphite: 'radial-gradient(70% 120% at 20% 0%, #4a4a52 0%, transparent 60%), radial-gradient(60% 100% at 90% 100%, #2c2c33 0%, transparent 60%), #141417',
    ocean: 'radial-gradient(60% 100% at 10% 90%, #0a84ff 0%, transparent 60%), radial-gradient(60% 100% at 80% 0%, #30d158 0%, transparent 55%), #061a2b',
    peche: 'radial-gradient(60% 100% at 20% 10%, #ffd0a8 0%, transparent 60%), radial-gradient(60% 100% at 85% 90%, #ff9fbf 0%, transparent 60%), #f3e6f0',
    noir: '#000'
  };
  var WEIGHTS = { regular: 500, semibold: 650, bold: 760 };

  var S = { ws: null, n: 0, pending: {}, cfg: {}, me: null, retry: 0, timer: 0, up: false, on: {} };
  function on(ev, fn) { (S.on[ev] = S.on[ev] || []).push(fn); }
  function emit(ev, a) { (S.on[ev] || []).forEach(function (f) { try { f(a); } catch (e) { console.error(e); } }); }

  /* ---------- Connexion ---------- */
  function hello() { if (S.me) call('hub.hello', Object.assign({ w: innerWidth, h: innerHeight }, S.me)).catch(function () {}); }
  /* Appelé à chaque changement des réglages iCUE : se représente au Hub si le nom a changé. */
  function start(me) { var again = S.me && JSON.stringify(S.me) !== JSON.stringify(me); S.me = me; if (window.__icuePV && window.__icuePV.__lang) lang(); apply(); if (S.up) { if (again) hello(); } else connect(); }
  function connect() {
    if (S.ws) return;
    var s;
    try { s = S.ws = new WebSocket('ws://127.0.0.1:18950'); } catch (e) { S.ws = null; return later(); }
    s.onopen = function () {
      S.retry = 0; S.up = true; emit('hub', true); hello();
    };
    s.onmessage = function (m) { var d; try { d = JSON.parse(m.data); } catch (e) { return; } incoming(d); };
    s.onclose = function () {
      if (s !== S.ws) return;
      S.ws = null; S.up = false;
      Object.keys(S.pending).forEach(function (k) { S.pending[k].ko(new Error('Edge Hub est fermé')); }); S.pending = {};
      emit('hub', false); wlState(false); later();
    };
  }
  function later() { clearTimeout(S.timer); S.retry++; S.timer = setTimeout(connect, Math.min(15000, 1500 * S.retry)); }
  function call(method, params, wait) {
    return new Promise(function (ok, ko) {
      if (!S.ws || S.ws.readyState !== 1) return ko(new Error('Edge Hub est fermé'));
      var id = 'h' + (++S.n);
      S.pending[id] = { ok: ok, ko: ko };
      setTimeout(function () { if (S.pending[id]) { delete S.pending[id]; ko(new Error('Pas de réponse')); } }, wait || 6000);
      S.ws.send(JSON.stringify({ id: id, method: method, params: params === undefined ? null : params }));
    });
  }
  function incoming(d) {
    if (d.id && S.pending[d.id]) { var p = S.pending[d.id]; delete S.pending[d.id]; return d.error ? p.ko(new Error(d.error)) : p.ok(d.result); }
    if (d.event === 'config') { S.cfg = d.config || {}; lang(); apply(); emit('config', S.cfg); }
    else if (d.event === 'wavelink') wlState(d.state === 'on');
    else if (d.event === 'widgets') emit('widgets', d.list || []);
    else if (d.event === 'discord') { S.dc = d.state || null; emit('discord', S.dc); }
    else if (d.event === 'discordMsg' || d.event === 'discordNote') emit(d.event, d);
    else if (d.event) wlEvent(d.event, d.params || {});
  }

  /* ---------- Réglages ---------- */
  /* Les widgets suivent la langue d'iCUE. La langue choisie dans le Hub (look.lang) vaut pour sa fenêtre et son aperçu ; le simulateur impose la sienne (__lang). */
  function lang() { if (window.I18N) I18N.use(window.__icuePV && window.__icuePV.__lang || (!S.me || S.me.preview) && (S.cfg.look || {}).lang || 'auto'); }
  function mine() { var w = S.cfg.widgets || {}; return (S.me && w[S.me.name]) || {}; }
  /* Un réglage n'existe qu'à un seul endroit. Tout ce qu'iCUE sait régler est dans iCUE ; le Hub ne garde que ce qu'iCUE ne sait pas faire :
     listes à écrire, canaux de Wave Link, favoris, et les formes communes à tout le dashboard. Le reste d'un ancien config.json est ignoré. */
  var OWNED = {
    mixer: ['mix', 'hide'], compact: ['mic', 'micMixes', 'faders', 'chips', 'chipMix'], tasks: ['items', 'done'], nextlive: ['schedule'], agenda: ['calendars', 'events'],
    palette: ['palettes'], commissions: ['items'], steam: ['hidden'], discord: ['favs']
  };
  var SHAPES = ['radius', 'gap', 'pad', 'glass', 'blur', 'weight', 'contrast', 'still'];
  function pick(src, keys) { var r = {}; keys.forEach(function (k) { if (src && src[k] !== undefined) r[k] = src[k]; }); return r; }
  /* Apparence choisie dans iCUE pour ce widget. */
  function local(c) { S.base = { mode: c.themeMode, accent: c.tintColor, wall: c.wallStyle, ts: Number(c.textSize) || 100 }; }
  function look() { return Object.assign({}, LOOK, S.base || {}, pick(S.cfg.look, SHAPES)); }
  function opts(DEF) { return Object.assign({}, DEF, pick(mine().opts, OWNED[S.me && S.me.kind] || [])); }
  /* Enregistre des réglages de ce widget depuis l'Edge (ex. une tâche cochée). Hors du Hub (aperçu sans Hub), rien n'est enregistré. */
  function saveOpts(patch) {
    if (!S.up || !S.me) return Promise.reject(new Error('Hub absent'));
    var me = S.me;
    /* Le Hub n'ajoute que ces réglages : deux widgets qui enregistrent en même temps ne s'effacent pas. */
    return call('hub.saveOpts', { name: me.name, kind: me.kind, opts: patch }).catch(function (e) { if (/^méthode refusée/.test(e.message)) return saveAll(me, patch); throw e; });
  }
  /* Edge Hub 0.9.0 et avant : il faut renvoyer tous les réglages. */
  function saveAll(me, patch) {
    var c = JSON.parse(JSON.stringify(S.cfg || {})); c.widgets = c.widgets || {};
    var w = c.widgets[me.name] = c.widgets[me.name] || {}; w.kind = w.kind || me.kind; w.opts = Object.assign({}, w.opts || {}, patch);
    return call('hub.setConfig', c);
  }
  var lightQ = matchMedia('(prefers-color-scheme: light)');
  function apply() {
    var k = look(), r = document.documentElement, s = r.style;
    var light = k.mode === 'light' || (k.mode === 'auto' && lightQ.matches);
    r.classList.toggle('light', light); r.classList.toggle('contrast', !!k.contrast); r.classList.toggle('still', !!k.still);
    s.setProperty('--accent', k.accent); s.setProperty('--radius', k.radius + 'px'); s.setProperty('--gap', k.gap + 'px'); s.setProperty('--pad', k.pad + 'px');
    s.setProperty('--glass', k.glass / 100); s.setProperty('--blur', k.blur + 'px'); s.setProperty('--ts', Math.max(1, k.ts / 100));
    s.setProperty('--w-bold', WEIGHTS[k.weight] || 650); s.setProperty('--wall', (!light && k.wall === 'peche' ? 'linear-gradient(rgba(14, 9, 20, .62), rgba(14, 9, 20, .62)), ' : '') + (WALLS[k.wall] || WALLS.crepuscule)); /* fond clair assombri sous un thème sombre, pour garder le texte lisible */
    emit('look', k);
  }
  lightQ.addEventListener('change', apply);

  /* ---------- Wave Link (par le Hub) ---------- */
  var W = { mixes: [], channels: [], state: 'wait', text: 'Connexion au Hub…', demo: false, sendT: {}, sentAt: {} };
  function wlState(up) {
    if (W.demo) return;
    if (up) return wlLoad();
    W.state = S.up ? 'off' : 'nohub';
    W.text = S.up ? 'Wave Link est fermé.' : 'Edge Hub n\u2019est pas lancé.';
    emit('wl', W);
  }
  function wlLoad() {
    Promise.all([call('getMixes'), call('getChannels')]).then(function (r) {
      if (W.demo) return;
      W.mixes = (r[0] && r[0].mixes) || []; W.channels = (r[1] && r[1].channels) || []; W.state = 'on'; W.text = ''; emit('wl', W);
    }, function (e) { if (!W.demo) { W.state = 'off'; W.text = String(e && e.message || 'Wave Link ne répond pas'); emit('wl', W); } });
  }
  function byId(list, id) { for (var i = 0; i < (list || []).length; i++) if (list[i].id === id) return list[i]; return null; }
  function merge(o, p) {
    Object.keys(p || {}).forEach(function (k) {
      if (k === 'mixes' && Array.isArray(p.mixes) && Array.isArray(o.mixes)) p.mixes.forEach(function (m) { var x = byId(o.mixes, m.id); if (x) Object.assign(x, m); else o.mixes.push(m); });
      else o[k] = p[k];
    });
  }
  function wlEvent(e, q) {
    if (W.demo) return;
    if (e === 'channelsChanged' && q.channels) W.channels = q.channels;
    else if (e === 'mixesChanged' && q.mixes) W.mixes = q.mixes;
    else if (e === 'channelChanged') { var c = byId(W.channels, q.id); if (c) merge(c, q); else return wlLoad(); }
    else if (e === 'mixChanged') { var m = byId(W.mixes, q.id); if (m) merge(m, q); else return wlLoad(); }
    else return;
    emit('wl', W);
  }
  /* Au plus 10 envois par seconde et par réglage ; le dernier part toujours au relâché. */
  function send(key, method, params, end) {
    if (W.demo) return;
    clearTimeout(W.sendT[key]);
    var go = function () { W.sentAt[key] = Date.now(); call(method, params).catch(function () {}); };
    var left = 100 - (Date.now() - (W.sentAt[key] || 0));
    if (end || left <= 0) go(); else W.sendT[key] = setTimeout(go, left);
  }
  /* Niveau d'un canal dans un mix (canal absent : niveau du mix lui-même). */
  function level(chId, mixId, v, end) {
    v = Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000;
    if (!chId) { var mx = byId(W.mixes, mixId); if (mx) mx.level = v; return send('m' + mixId, 'setMix', { id: mixId, level: v }, end); }
    var c = byId(W.channels, chId), cm = c && byId(c.mixes, mixId); if (cm) cm.level = v;
    send(chId + mixId, 'setChannel', { id: chId, mixes: [{ id: mixId, level: v }] }, end);
  }
  function mute(chId, mixId, muted) {
    if (!chId) { var mx = byId(W.mixes, mixId); if (mx) mx.isMuted = muted; send('m' + mixId + 'm', 'setMix', { id: mixId, isMuted: muted }, true); }
    else { var c = byId(W.channels, chId), cm = c && byId(c.mixes, mixId); if (cm) cm.isMuted = muted; send(chId + mixId + 'm', 'setChannel', { id: chId, mixes: [{ id: mixId, isMuted: muted }] }, true); }
    emit('wl', W);
  }
  function chIn(c, mixId) { return byId(c.mixes, mixId) || { level: 0, isMuted: false }; }
  /* Noms courts : « Microphone (Yeti Classic) » devient « Yeti », « Son Perso » devient « Perso ». */
  function short(n) { n = String(n || ''); var m = /^micro(phone)?\s*\((.+)\)$/i.exec(n); if (m) n = m[2].split(/\s+/)[0]; return n; }
  function mixName(n) { return String(n || '').replace(/^son\s+/i, ''); }
  function isMic(c) { return /micro|mic\b|yeti|wave:|shure|rode/i.test(c.name || '') || c.type === 'input' || c.type === 'hardware'; }
  function demo(on) {
    W.demo = !!on;
    if (!on) { W.mixes = []; W.channels = []; return wlState(S.up && W.state !== 'nohub'); }
    var mixes = [['Son Perso', 1], ['Son Stream', .9], ['Son Discord', .8], ['Son Micro', 1], ['Son Music', .7]].map(function (m, i) { return { id: 'mix' + i, name: m[0], level: m[1], isMuted: false }; });
    var L = [['Microphone (Yeti Classic)', [.85, .9, .8, 1, 0]], ['Microphone (Logitech PRO X Gaming Headset)', [0, 0, 0, 0, 0]], ['Discord', [.75, .6, 1, 0, 0]], ['Navigateur', [.5, .4, 0, 0, .4]],
      ['System', [.8, .7, .5, 0, .6]], ['Music', [.47, .28, 0, 0, .9]], ['SFX', [1, .8, 0, .6, 0]]];
    W.mixes = mixes;
    W.channels = L.map(function (c, i) { return { id: 'ch' + i, name: c[0], mixes: mixes.map(function (m, k) { return { id: m.id, level: c[1][k], isMuted: i === 1 }; }) }; });
    W.state = 'on'; W.text = ''; emit('wl', W);
  }

  /* Coupures de mots à la française (tiret conditionnel) pour les noms dans des colonnes étroites : « Navi-ga-teur ». */
  function hyph(text) {
    return (window.I18N ? I18N.t(String(text)) : String(text)).split(' ').map(function (w) {
      if (w.length < 7) return w;
      var V = /[aeiouyàâäéèêëîïôöùûü]/i, out = '', last = 0;
      for (var i = 1; i < w.length - 1; i++) {
        var a = w[i - 1], b = w[i], c = w[i + 1];
        var cut = (V.test(a) && !V.test(b) && V.test(c)) || (!V.test(a) && !V.test(b) && V.test(c) && i >= 2 && V.test(w[i - 2]) && !/^(ch|ph|th|gn|[bcdfgkpt][lr])$/i.test(a + b));
        if (cut && i >= 3 && w.length - i >= 3) { out += w.slice(last, i) + '\u00AD'; last = i; }
      }
      return out + w.slice(last);
    }).join(' ');
  }

  /* ---------- Icônes (traits SVG 24 x 24, séparés par |) ---------- */
  var GLYPHS = {
    mic: 'M9 4.5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0Z|M5.5 10.5a6.5 6.5 0 0 0 13 0M12 17v3.5',
    micOff: 'M9 4.5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0Z|M5.5 10.5a6.5 6.5 0 0 0 13 0M12 17v3.5|M4 4l16 16',
    chat: 'M5 5h14v10H10l-4 4v-4H5Z', web: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17|M3.5 12h17M12 3.5c2.5 2.5 2.5 14.5 0 17M12 3.5c-2.5 2.5-2.5 14.5 0 17',
    pc: 'M4 5h16v11H4Z|M9 20h6M12 16v4', note: 'M9 18V5l10-2v13|M9 18a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0M19 16a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0',
    star: 'M12 3l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.3l6-.8Z', vol: 'M4 9h4l5-4v14l-5-4H4Z|M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11',
    volOff: 'M4 9h4l5-4v14l-5-4H4Z|M16 9.5l5 5M21 9.5l-5 5', game: 'M7 8h10a4 4 0 0 1 4 4v1a3 3 0 0 1-5.3 1.9L14.5 13h-5l-1.2 1.9A3 3 0 0 1 3 13v-1a4 4 0 0 1 4-4Z|M8 10.5v3M6.5 12h3',
    sliders: 'M6 4v16M12 4v16M18 4v16|M4 15h4M10 8h4M16 13h4'
  };
  function glyph(name) { name = String(name || '').toLowerCase(); if (/micro|mic\b|yeti/.test(name)) return 'mic'; if (/discord|chat|teams/.test(name)) return 'chat'; if (/navig|browser|chrome|edge|firefox/.test(name)) return 'web'; if (/system|syst/.test(name)) return 'pc'; if (/music|musique|spotify/.test(name)) return 'note'; if (/sfx|alert|son/.test(name)) return 'star'; if (/game|jeu/.test(name)) return 'game'; return 'vol'; }
  function icon(d, cls) {
    var NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls);
    String(GLYPHS[d] || d).split('|').forEach(function (p) { var e = document.createElementNS(NS, 'path'); e.setAttribute('d', p); s.append(e); });
    return s;
  }

  /* ---------- Capsule tactile (verticale ou couchée selon sa forme), plusieurs doigts à la fois ---------- */
  function capsule(el, onInput, onTap) {
    var v = 0, start = null;
    function at(e) { var r = el.getBoundingClientRect(); return r.width > r.height ? (e.clientX - r.left) / r.width : (r.bottom - e.clientY) / r.height; }
    function value(x) { v = Math.max(0, Math.min(1, x)); el.style.setProperty('--v', v); el.setAttribute('aria-valuenow', Math.round(v * 100)); }
    el.setAttribute('role', 'slider'); el.setAttribute('aria-valuemin', 0); el.setAttribute('aria-valuemax', 100); el.tabIndex = 0;
    el.addEventListener('pointerdown', function (e) {
      el.setPointerCapture(e.pointerId); el.classList.add('held'); e.stopPropagation();
      start = { x: e.clientX, y: e.clientY, v: v, moved: false, icon: !!(onTap && e.target.closest('.cap-ico')) };
      if (!start.icon) { value(at(e)); onInput(v, false); }
    });
    el.addEventListener('pointermove', function (e) {
      if (!el.hasPointerCapture(e.pointerId) || !start) return;
      if (!start.moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) start.moved = true;
      if (start.moved || !start.icon) { value(at(e)); onInput(v, false); }
    });
    function end() {
      if (!start) return; var s = start; start = null; el.classList.remove('held');
      if (s.icon && !s.moved) onTap(); else onInput(v, true);
    }
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('keydown', function (e) { var d = { ArrowUp: .05, ArrowRight: .05, ArrowDown: -.05, ArrowLeft: -.05 }[e.key]; if (d) { value(v + d); onInput(v, true); e.preventDefault(); } });
    return { value: value, held: function () { return el.classList.contains('held'); } };
  }

  /* Colonnes d'une grille de n tuiles dans w x h : tuiles proches de la forme visée, le moins de cases vides. */
  function cols(n, w, h, aim) {
    var best = 1, score = Infinity; aim = aim || 1.5; n = Math.max(1, n);
    for (var c = 1; c <= n; c++) {
      var r = Math.ceil(n / c), shape = Math.abs(Math.log((w / c) / (h / r) / aim)), s = shape + (c * r - n) / n * 0.8;
      if (s < score) { score = s; best = c; }
    }
    return best;
  }
  return {
    cols: cols, local: local, OWNED: OWNED, start: start, on: on, call: call, opts: opts, saveOpts: saveOpts, look: look, up: function () { return S.up; }, discord: function () { return S.up ? S.dc : null; }, config: function () { return S.cfg; },
    WALLS: WALLS, LOOK: LOOK, icon: icon, hyph: hyph, glyph: glyph, capsule: capsule,
    wl: { data: W, level: level, mute: mute, chIn: chIn, byId: byId, short: short, mixName: mixName, isMic: isMic, demo: demo, reload: wlLoad }
  };
})();
