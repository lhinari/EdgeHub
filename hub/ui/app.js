/* Edge Hub : fenêtre de réglages.
   Lit et enregistre les réglages par le Hub (hub.getConfig / hub.setConfig) ; chaque widget branché les reçoit en direct.
   L'aperçu montre les vrais widgets du projet (/w/<widget>/), à leur taille dans l'Edge. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  var wl = Hub.wl;

  /* ---------- Les widgets réglés par le Hub ---------- */
  var KINDS = {
    mixer: { label: 'Mixeur Wave Link', dir: 'edge-mixer', name: 'Mixeur', desc: 'Un fader et un muet par canal, sélecteur de mix.' },
    compact: { label: 'Wave Link compact', dir: 'edge-compact', name: 'Compact', desc: 'Muet du micro en grand, deux faders de mix, pastilles muet.' },
    music: { label: 'Music', dir: 'edge-music', name: 'Music', desc: 'Pochette et lecture : Apple Music, FocalSonic…', demo: true },
    clock: { label: 'Horloge', dir: 'edge-clock', name: 'Horloge', desc: 'Heure, date et trois fuseaux horaires.' },
    pc: { label: 'Mon PC', dir: 'edge-pc', name: 'Mon PC', desc: 'Capteurs du PC en anneaux ou en barres.', demo: true },
    timer: { label: 'Minuteur', dir: 'edge-timer', name: 'Minuteur', desc: 'Pomodoro pour les sessions de dessin.' },
    tasks: { label: 'Liste', dir: 'edge-tasks', name: 'Liste', desc: 'Tâches écrites ici, cochées au doigt sur l\u2019Edge.' },
    nextlive: { label: 'Prochain live', dir: 'edge-nextlive', name: 'Prochain live', desc: 'Compte à rebours d\u2019après ton planning.' },
    weather: { label: 'Météo', dir: 'edge-weather', name: 'Meteo', desc: 'Temps actuel, heures et jours à venir.' },
    warframe: { label: 'Warframe', dir: 'edge-warframe', name: 'Warframe', desc: 'Cycles, fissures, Baro Ki\u2019Teer et sortie.' },
    scenes: { label: 'Scènes', dir: 'edge-scenes', name: 'Scenes', desc: 'Scènes d’OBS Studio ou de Meld Studio, live, REC, clip et capture.' },
    chat: { label: 'Chat', dir: 'edge-chat', name: 'Chat', desc: 'Chat Twitch par Streamer.bot.' },
    alerts: { label: 'Événements', dir: 'edge-alerts', name: 'Evenements', desc: 'Follows, abos, bits et raids, avec les compteurs.' },
    actions: { label: 'Actions', dir: 'edge-actions', name: 'Actions', desc: 'Les actions d\u2019un groupe Streamer.bot en boutons.' },
    avatar: { label: 'Avatar', dir: 'edge-avatar', name: 'Avatar', desc: 'Expressions et raccourcis VTube Studio.' },
    palette: { label: 'Palette', dir: 'edge-palette', name: 'Palette', desc: 'Palettes de couleurs, valeurs en grand au toucher.' },
    reference: { label: 'Référence', dir: 'edge-reference', name: 'Reference', desc: 'Images de référence en grand, en diaporama.', demo: true },
    commissions: { label: 'Commissions', dir: 'edge-commissions', name: 'Commissions', desc: 'Étape et échéance de chaque commission.', demo: true },
    steam: { label: 'Jeux', dir: 'edge-steam', name: 'Jeux', desc: 'Derniers jeux Steam joués, lancés d\u2019un appui.' },
    graph: { label: 'Courbes', dir: 'edge-graph', name: 'Courbes', desc: 'Courbes des capteurs du PC sur les dernières minutes.', demo: true },
    agenda: { label: 'Agenda', dir: 'edge-agenda', name: 'Agenda', desc: 'Prochains rendez-vous de tes calendriers.' },
    chrono: { label: 'Chrono', dir: 'edge-chrono', name: 'Chrono', desc: 'Chronomètre de session, tours et total du jour.' },
    discord: { label: 'Discord', dir: 'edge-discord', name: 'Discord', desc: 'Serveurs, salons, messages, notifications et appel vocal.' }
  };
  /* Rangement de la page Widgets. */
  var CATS = [['Son', ['mixer', 'compact', 'music']], ['Organisation', ['clock', 'weather', 'agenda', 'tasks', 'timer']], ['Création', ['palette', 'reference', 'commissions', 'chrono']],
    ['Stream', ['scenes', 'chat', 'alerts', 'actions', 'avatar', 'nextlive']], ['Jeux et amis', ['steam', 'warframe', 'discord']], ['Mon ordinateur', ['pc', 'graph']]];
  /* ---------- Disposition de l'Edge ----------
     L'écran compte 6 emplacements : 3 colonnes de 2 à l'horizontale, 6 rangées à la verticale.
     S en prend 1, M 2, L 4, XL 6. À l'horizontale, M, L et XL commencent en haut d'une colonne.
     Ce n'est qu'un aperçu : la vraie place des widgets se choisit dans iCUE. */
  var UNITS = { S: 1, M: 2, L: 4, XL: 6 };
  var DIMS = { h: { S: [840, 344], M: [840, 696], L: [1688, 696], XL: [2536, 696] }, v: { S: [696, 416], M: [696, 840], L: [696, 1688], XL: [696, 2536] } };
  var PRESETS = [
    { name: 'Tableau de bord', orient: 'h', items: [['mixer', 'M'], ['music', 'S'], ['clock', 'S'], ['pc', 'S'], ['compact', 'S']] },
    { name: 'Mixeur L et Music M', orient: 'h', items: [['mixer', 'L'], ['music', 'M']] },
    { name: 'Music L et deux petits', orient: 'h', items: [['music', 'L'], ['clock', 'S'], ['compact', 'S']] },
    { name: 'Mixeur seul', orient: 'h', items: [['mixer', 'XL']] },
    { name: 'Dessin', orient: 'h', items: [['timer', 'M'], ['tasks', 'M'], ['music', 'S'], ['nextlive', 'S']] },
    { name: 'Atelier', orient: 'h', items: [['reference', 'L'], ['palette', 'S'], ['chrono', 'S']] },
    { name: 'Commissions', orient: 'h', items: [['commissions', 'L'], ['timer', 'S'], ['palette', 'S']] },
    { name: 'Jeux', orient: 'h', items: [['steam', 'L'], ['compact', 'S'], ['pc', 'S']] },
    { name: 'Jeu', orient: 'h', items: [['warframe', 'L'], ['compact', 'S'], ['pc', 'S']] },
    { name: 'Live', orient: 'h', items: [['scenes', 'M'], ['chat', 'M'], ['alerts', 'S'], ['actions', 'S']] },
    { name: 'Matin', orient: 'h', items: [['clock', 'M'], ['weather', 'L']] },
    { name: 'Journée', orient: 'h', items: [['agenda', 'M'], ['clock', 'S'], ['weather', 'S'], ['tasks', 'M']] },
    { name: 'Performances', orient: 'h', items: [['graph', 'L'], ['pc', 'M']] },
    { name: 'Colonne', orient: 'v', items: [['clock', 'S'], ['mixer', 'L'], ['compact', 'S']] },
    { name: 'Colonne musique', orient: 'v', items: [['music', 'M'], ['mixer', 'M'], ['pc', 'M']] }
  ];
  function layout() {
    var l = cfg.layout;
    if (!l || !Array.isArray(l.items)) { var p = PRESETS[0]; l = { orient: p.orient, items: p.items.map(function (x) { return { kind: x[0], size: x[1] }; }) }; }
    return l;
  }
  function itemName(it) { return it.name || (KINDS[it.kind] ? KINDS[it.kind].name : it.kind); }
  /* Place les widgets dans l'ordre ; ceux qui ne tiennent pas sont marqués « out ». */
  function pack(l) {
    var c = 0;
    return l.items.map(function (it) {
      var u = UNITS[it.size] || 1, d = DIMS[l.orient][it.size] || DIMS[l.orient].S;
      if (l.orient === 'h' && u > 1 && c % 2) c++;
      if (!KINDS[it.kind] || c + u > 6) return { it: it, out: true };
      var x = l.orient === 'h' ? Math.floor(c / 2) * 848 : 0, y = l.orient === 'h' ? (c % 2) * 352 : c * 424;
      c += u;
      return { it: it, x: x, y: y, w: d[0], h: d[1] };
    });
  }
  function freeCells(l) { var p = pack(l), used = 0; p.forEach(function (q) { if (!q.out) used += UNITS[q.it.size]; }); return 6 - used; }

  var cfg = { look: {}, widgets: {} }, loaded = false, sel = null, page = 'look', live = [], sent = '', kindSel = 'clock', kindSize = 'M';

  /* ---------- Enregistrement (une fois les doigts posés, 200 ms après le dernier changement) ---------- */
  /* Texte comparable d'un réglage : le Hub range les clés dans un autre ordre que nous. */
  function canon(v) { return JSON.stringify(v, function (_, x) { return x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce(function (r, k) { r[k] = x[k]; return r; }, {}) : x; }); }
  /* Recopie les réglages reçus dans les nôtres sans changer d'objets : un champ ouvert continue d'écrire au bon endroit. */
  function into(a, b) {
    function map(x) { return x && typeof x === 'object' && !Array.isArray(x); }
    Object.keys(a).forEach(function (k) { if (!(k in b)) delete a[k]; });
    Object.keys(b).forEach(function (k) { if (map(a[k]) && map(b[k])) into(a[k], b[k]); else a[k] = b[k]; });
    return a;
  }
  function take(c) { into(cfg, c || {}); cfg.look = cfg.look || {}; cfg.widgets = cfg.widgets || {}; loaded = true; if (!typing()) { inspector(); if (page === 'widget') pageWidget(); } stage(); }
  function typing() { var a = document.activeElement; return !!a && /^(TEXTAREA|INPUT)$/.test(a.tagName) && a.type !== 'range' && a.type !== 'checkbox' && ($('insp').contains(a) || $('p-widget').contains(a)); }
  var saveT = 0;
  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(function () {
      sent = canon(cfg);
      Hub.call('hub.setConfig', cfg).then(function () { quiet('Enregistré'); stage(); reshow(); }, function (e) { toast('Non enregistré : ' + e.message, true); });
    }, 200);
  }
  function quiet(t) { var s = $('saved'); s.textContent = t; s.style.opacity = 1; clearTimeout(quiet.t); quiet.t = setTimeout(function () { s.style.opacity = 0; }, 1600); }

  /* ---------- Éléments communs ---------- */
  var I = { back: 'M14 6l-6 6 6 6', next: 'M10 6l6 6-6 6', ok: 'M5 12.5l4.5 4.5L19 7.5', bad: 'M12 7v6M12 16.6v.1M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Z', up: 'M12 19V6M6.5 11.5 12 6l5.5 5.5', del: 'M7 7l10 10M17 7 7 17', plus: 'M12 5v14M5 12h14', out: 'M9 6H6v12h12v-3M13 5h6v6M19 5l-8 8',
    hub: 'M4 6h16v9H4ZM9 19h6M12 15v4', sound: 'M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2', live: 'M12 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM8 16a5.7 5.7 0 0 1 0-8M16 8a5.7 5.7 0 0 1 0 8M5 19a10 10 0 0 1 0-14M19 5a10 10 0 0 1 0 14' };
  function svg(k) { var d = el('span'); d.innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="' + I[k] + '"/></svg>'; return d.firstChild; }
  function btn(text, act, cls) { var b = el('button', 'btn' + (cls ? ' ' + cls : ''), text); b.onclick = act; return b; }
  function pic(src, cls) { var s = el('span', cls || 'ic'), i = el('img'); i.src = src; i.alt = ''; s.append(i); return s; }
  function kindPic(k) { return pic('/w/' + KINDS[k].dir + '/resources/app-icon.svg'); }
  function glyph(k) { var s = el('span', 'ic'); s.append(svg(k)); return s; }
  function sec(t) { return el('h3', 'sec', t); }
  function group(rows) { var g = el('div', 'group'); rows.forEach(function (x) { if (x) g.append(x); }); return g; }
  function titled(title, rows) { var f = document.createDocumentFragment(); f.append(sec(title), group(rows)); return f; }
  /* Ligne d'un groupe : titre, explication, commandes à droite. */
  function row(title, text, ctl, lead) {
    var r = el('div', 'row'), x = el('div', 'tx'); if (lead) r.append(lead);
    x.append(el('b', '', title)); if (text) x.append(el('small', '', text)); r.append(x);
    if (ctl) { var a = el('div', 'acts'); a.append.apply(a, [].concat(ctl)); r.append(a); } return r;
  }
  function switcher(label, on, change) {
    var b = el('button', 'sw'); b.setAttribute('role', 'switch'); b.setAttribute('aria-label', label); b.setAttribute('aria-checked', !!on);
    b.onclick = function () { var v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', v); change(v, b); }; return b;
  }
  function segment(opts, cur, change) {
    var s = el('div', 'seg'); s.setAttribute('role', 'group');
    opts.forEach(function (o) { var b = el('button', o[0] === cur ? 'on' : '', o[1]); b.setAttribute('aria-pressed', o[0] === cur); b.onclick = function () { Array.from(s.children).forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); change(o[0]); }; s.append(b); });
    return s;
  }
  function dropdown(label, opts, cur, change) { var s = el('select'); s.setAttribute('aria-label', label); opts.forEach(function (o) { var x = el('option', '', o[1]); x.value = o[0]; s.append(x); }); s.value = cur; s.onchange = function () { change(s.value); }; return s; }

  /* Message bref en bas de la fenêtre. */
  function toast(text, bad, act) {
    var t = el('div', 'toast' + (bad ? ' bad' : '')); t.append(svg(bad ? 'bad' : 'ok'), el('span', '', text));
    if (act) { var b = el('button', 'link', act[0]); b.onclick = function () { t.remove(); act[1](); }; t.append(b); }
    var box = $('toasts'); while (box.children.length > 2) box.firstChild.remove(); box.append(t);
    setTimeout(function () { t.classList.add('bye'); setTimeout(function () { t.remove(); }, 220); }, act ? 9000 : bad ? 6000 : 2600);
  }
  function fail(e) { toast(e.message, true); }
  /* Question avant une action importante : rend vrai si la personne accepte. Échap ou un clic à côté = Annuler. */
  function ask(o) {
    return new Promise(function (done) {
      var d = $('ask'), a = el('div', 'acts'), yes = btn(o.ok, function () { d.returnValue = 'ok'; d.close('ok'); }, o.danger ? 'solid-red' : 'blue'), no = btn('Annuler', function () { d.close(''); });
      d.textContent = ''; d.returnValue = ''; d.append(el('h2', '', o.title), el('p', '', o.text)); a.append(no, yes); d.append(a);
      d.onclick = function (e) { if (e.target === d) { var r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(''); } };
      d.onclose = function () { done(d.returnValue === 'ok'); };
      d.showModal(); (o.danger ? no : yes).focus();
    });
  }

  /* ---------- Réglages du panneau de droite ---------- */
  function val(t, k, def) { return t[k] === undefined ? def : t[k]; }
  function col(label) { var r = el('div', 'row col'), h = el('div', 'h'); h.append(el('span', '', label)); r.append(h); r.h = h; return r; }
  function rowRange(label, t, k, def, min, max, unit) {
    var r = col(label), o = el('output'), i = el('input'); r.h.append(o); i.setAttribute('aria-label', label);
    i.type = 'range'; i.min = min; i.max = max; i.value = val(t, k, def);
    function upd() { o.textContent = i.value + unit; i.style.setProperty('--p', ((i.value - min) / (max - min) * 100) + '%'); }
    i.oninput = function () { t[k] = Number(i.value); upd(); save(); }; upd(); r.append(i); return r;
  }
  function rowSeg(label, t, k, def, opts) { var r = col(label); r.append(segment(opts, val(t, k, def), function (v) { t[k] = v; save(); })); return r; }
  function rowSwitch(label, t, k, def) { return row(label, '', switcher(label, val(t, k, def), function (v) { t[k] = v; save(); })); }
  function rowSelect(label, t, k, def, opts) { var r = col(label); r.append(dropdown(label, opts, val(t, k, def), function (v) { t[k] = v; save(); })); return r; }
  function checks(items, on, change) {
    var box = el('div', 'checks');
    items.forEach(function (it) { var l = el('label'), i = el('input'); i.type = 'checkbox'; i.checked = on(it[0]); i.onchange = function () { change(it[0], i, box); }; l.append(i, el('span', '', it[1])); box.append(l); });
    return box;
  }
  function rowChecks(label, t, k, def, items, max) {
    var r = col(label), cur = val(t, k, def) || []; if (max) r.h.append(el('output', '', max + ' au plus'));
    r.append(checks(items, function (v) { return cur.indexOf(v) >= 0; }, function (v, i, box) {
      var now = items.filter(function (_, n) { return box.querySelectorAll('input')[n].checked; }).map(function (x) { return x[0]; });
      if (max && now.length > max) { i.checked = false; return toast(max + ' au plus : décoche-en un d\u2019abord', true); }
      t[k] = now; save();
    })); return r;
  }
  /* Liste « inverse » : cocher = afficher, enregistré comme la liste des masqués. */
  function rowShown(label, t, k, items) {
    var r = col(label);
    r.append(checks(items, function (v) { return (t[k] || []).indexOf(v) < 0; }, function (v, i) { var h = (t[k] || []).filter(function (x) { return x !== v; }); if (!i.checked) h.push(v); t[k] = h; save(); })); return r;
  }
  /* Zone de texte : enregistrée 600 ms après la dernière frappe, ou en quittant le champ. */
  function rowArea(label, t, k, apply) {
    var r = col(label), a = el('textarea'), tm = 0; a.setAttribute('aria-label', label); a.spellcheck = false; a.value = t[k] || ''; a.rows = 6;
    function done() { if (!tm) return; clearTimeout(tm); tm = 0; t[k] = a.value; apply(a.value); save(); }
    a.oninput = function () { clearTimeout(tm); tm = setTimeout(done, 600); }; a.onblur = done;
    r.append(a); return r;
  }

  /* ---------- Widgets connus : ceux du projet, de la disposition, des réglages et ceux branchés ---------- */
  function instances() {
    var m = {};
    Object.keys(KINDS).forEach(function (k) { m[KINDS[k].name] = k; });
    layout().items.forEach(function (it) { if (KINDS[it.kind]) m[itemName(it)] = it.kind; });
    Object.keys(cfg.widgets || {}).forEach(function (n) { if (KINDS[cfg.widgets[n].kind]) m[n] = cfg.widgets[n].kind; });
    live.forEach(function (w) { if (w.name && KINDS[w.kind]) m[w.name] = w.kind; });
    return Object.keys(m).map(function (n) { return { name: n, kind: m[n] }; });
  }
  function shown(it) { return it.name === KINDS[it.kind].name ? KINDS[it.kind].label : it.name; }
  function onEdge(k) { return live.filter(function (w) { return w.kind === k && !w.preview; }); }

  /* Un réglage n'existe qu'à un seul endroit : ici, on dit seulement où il est. */
  function icueCard(title, text) { var d = el('div', 'icue'), b = el('div'); b.append(el('b', '', title), el('small', '', text)); d.append(Hub.icon('M4 6h16v10H4ZM9 20h6M12 16v4'), b); return d; }

  /* Pupitre sous l'écran : trois onglets. sel vaut null (Apparence), '#layout', '#list' ou le nom d'un widget. */
  function inspector() {
    var b = $('ibody'), key = String(sel), top = b.dataset.key === key ? b.scrollTop : 0, tab = sel === null ? 'look' : sel === '#layout' ? sel : '#list', tabs = $('tabs');
    if (tabs.dataset.tab !== tab || !tabs.firstChild) { tabs.dataset.tab = tab; tabs.textContent = ''; tabs.append(segment([['look', 'Apparence'], ['#list', 'Widgets'], ['#layout', 'Disposition']], tab, function (v) { select(v === 'look' ? null : v); })); }
    b.textContent = ''; b.dataset.key = key; b.className = 'ibody ' + (sel === null ? 'cols' : sel === '#layout' ? 'lays' : sel === '#list' ? 'lists' : 'one');
    if (!loaded) b.append(el('p', 'sub', 'Connexion à Edge Hub…'));
    else if (sel === null) lookEditor(b); else if (sel === '#layout') layoutEditor(b); else if (sel === '#list') widgetList(b); else widgetEditor(b);
    b.scrollTop = top;
  }
  function pane(title, kids, cls) { var d = el('div', 'pane' + (cls ? ' ' + cls : '')); if (title) d.append(el('h3', '', title)); kids.forEach(function (k) { if (k) d.append(k); }); return d; }
  function lookEditor(p) {
    var L = cfg.look, D = Hub.LOOK, reset = el('button', 'link', 'Rétablir l\u2019apparence d\u2019origine');
    reset.onclick = function () { var was = JSON.parse(JSON.stringify(cfg.look)); cfg.look = L.lang ? { lang: L.lang } : {}; save(); inspector(); toast('Apparence d\u2019origine rétablie', false, ['Annuler', function () { cfg.look = was; save(); inspector(); }]); };
    p.append(pane('Formes', [rowRange('Arrondi des coins', L, 'radius', D.radius, 8, 48, ' px'), rowRange('Espace entre les widgets', L, 'gap', D.gap, 0, 32, ' px'), rowRange('Marge intérieure', L, 'pad', D.pad, 14, 40, ' px')]),
      pane('Verre', [rowRange('Opacité des cartes', L, 'glass', D.glass, 20, 95, ' %'), rowRange('Flou de l\u2019arrière-plan', L, 'blur', D.blur, 0, 60, ' px'), el('p', 'note', 'Le thème, la couleur, le fond et la taille du texte se règlent dans iCUE, pour chaque widget.')]),
      pane('Lisibilité', [rowSeg('Graisse des titres', L, 'weight', D.weight, [['regular', 'Normale'], ['semibold', 'Moyenne'], ['bold', 'Grasse']]), rowSwitch('Contraste renforcé', L, 'contrast', D.contrast), rowSwitch('Réduire les animations', L, 'still', D.still), reset]));
  }
  function widgetList(p) {
    var used = layout().items.map(itemName), all = instances();
    /* Ceux de l'écran d'abord. */
    all.sort(function (a, b) { return (used.indexOf(b.name) >= 0) - (used.indexOf(a.name) >= 0); });
    all.forEach(function (it) { var b = el('button', 'witem'); b.append(kindPic(it.kind), el('b', '', shown(it))); b.onclick = function () { select(it.name); }; p.append(b); });
  }
  /* Réglages d'un widget que le Hub garde (listes, planning…) ; ailleurs, on renvoie vers iCUE. */
  function widgetForm(name, kind) {
    var w = cfg.widgets[name] = cfg.widgets[name] || {}; w.kind = kind; w.look = w.look || {}; w.opts = w.opts || {};
    var c = contents(kind, w.opts), out = c.slice();
    out.push(c.length ? icueCard('Tout le reste se règle dans iCUE', 'Affichage, thème, couleur, fond et taille du texte.') : icueCard('Ce widget se règle dans iCUE', 'Ouvre iCUE, choisis le XENEON EDGE, puis touche ce widget : tous ses réglages sont là.'));
    if (kind === 'discord') out.push(btn('Relier Discord', function () { go('links'); }, 'blue'));
    return out;
  }
  function howTo(k) {
    var G = (window.GUIDES || {})[k], g = G && G[I18N.lang === 'en' ? 'en' : 'fr']; if (!g || !g.how) return null;
    var ol = el('ol'), more = el('button', 'link', 'Lire le guide complet'); g.how.forEach(function (t) { ol.append(el('li', '', t)); }); ol.setAttribute('translate', 'no');
    more.onclick = function () { guideSel = k; go('guides'); }; return pane('Comment l\u2019utiliser', [ol, more], 'how');
  }
  function widgetEditor(p) {
    var it = instances().filter(function (x) { return x.name === sel; })[0]; if (!it) { sel = '#list'; p.className = 'ibody lists'; return widgetList(p); }
    var K = KINDS[it.kind], h = el('div', 'whead'), x = el('div'), acts = el('div', 'stack');
    x.append(el('h2', '', shown(it)), el('p', 'sub', it.name === K.name ? K.desc : K.label)); h.append(kindPic(it.kind), x);
    acts.append(btn('Ouvrir la fiche', function () { openKind(it.kind); }), btn('Tous les widgets', function () { select('#list'); }));
    p.append(pane('', [h, acts], 'id'), pane('', widgetForm(sel, it.kind), 'form')); var how = howTo(it.kind); if (how) p.append(how);
  }

  function mixItems() { return wl.data.mixes.map(function (m) { return [wl.mixName(m.name), wl.mixName(m.name)]; }); }
  function chanItems() { return wl.data.channels.map(function (c) { return [wl.short(c.name), wl.short(c.name)]; }); }
  function contents(kind, o) {
    var noWl = wl.data.state !== 'on' ? el('p', 'note', 'Ouvre Wave Link pour choisir les mix et les canaux.') : null;
    if (kind === 'mixer') return noWl ? [noWl] : [rowSelect('Mix au démarrage', o, 'mix', '', [['', 'Le premier']].concat(mixItems())), rowShown('Canaux affichés', o, 'hide', chanItems())];
    if (kind === 'compact') return noWl ? [noWl] : [rowSelect('Micro', o, 'mic', '', [['', 'Le premier micro']].concat(chanItems())),
      rowChecks('Micro coupé dans', o, 'micMixes', ['Stream', 'Discord'], mixItems()), rowChecks('Faders', o, 'faders', ['Stream', 'Perso'], mixItems(), 3),
      rowChecks('Pastilles muet', o, 'chips', ['Discord', 'Music', 'SFX'], chanItems(), 4), rowSelect('Les pastilles coupent dans', o, 'chipMix', 'Stream', mixItems())];
    if (kind === 'tasks') {
      var lt = { text: (o.items || ['Esquisse de la commission', 'Encrage', 'Préparer le live de samedi', 'Répondre aux messages VGen']).join('\n') };
      var area = rowArea('Tâches, une par ligne', lt, 'text', function (v) { o.items = v.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); o.done = (o.done || []).filter(function (d) { return o.items.indexOf(d) >= 0; }); });
      var clear = el('button', 'btn', 'Retirer les tâches faites');
      clear.onclick = function () { var done = o.done || []; o.items = (o.items || []).filter(function (x) { return done.indexOf(x) < 0; }); o.done = []; save(); inspector(); };
      var uncheck = el('button', 'btn', 'Tout décocher'); uncheck.onclick = function () { o.done = []; save(); inspector(); };
      var acts = el('div', 'row'); acts.append(clear, uncheck);
      return [area, acts];
    }
    if (kind === 'nextlive') {
      var nt = { text: (o.schedule || ['Mercredi 19:00 = Jeu', 'Dimanche 15:00 = Discussion']).join('\n') };
      return [rowArea('Planning, un live par ligne', nt, 'text', function (v) { o.schedule = v.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }),
        el('p', 'note', 'Forme : « Jour HH:MM = Nom », par exemple « Mercredi 19:00 = Jeu ».')];
    }
    if (kind === 'palette') {
      var pt = { text: (o.palettes || ['Aube = #FFA6CB Rose, #E9C46F Or, #A6E4F2 Glace, #A99BFF Violet, #4A2A4F Prune, #1B2350 Nuit', 'Pastel = #FFA6CB Rose, #FFD3E4 Pétale, #E9C46F Or, #FFF1C9 Halo, #FFFFFF Blanc', 'Givre = #A6E4F2 Glace, #6E8BFF Azur, #A99BFF Violet, #2E2A6B Indigo, #151833 Nuit']).join('\n') };
      return [rowArea('Palettes, une par ligne', pt, 'text', function (v) { o.palettes = v.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }),
        el('p', 'note', 'Forme : « Nom = #FFA6CB Rose, #E9C46F Or ». Le nom de chaque couleur est facultatif.')];
    }
    if (kind === 'reference') {
      var open = el('button', 'btn', 'Ouvrir le dossier Références'); open.onclick = function () { Hub.call('hub.openFolder', { what: 'refs' }); };
      var orow = el('div', 'row'); orow.append(open);
      return [orow, el('p', 'note', 'Glisse tes images (PNG, JPG, WebP, GIF) dans ce dossier : elles apparaissent sur l\u2019Edge, les plus récentes d\u2019abord.')];
    }
    if (kind === 'commissions') {
      var ct = { text: (o.items || []).join('\n') };
      return [rowArea('Commissions, une par ligne', ct, 'text', function (v) { o.items = v.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }),
        el('p', 'note', 'Forme : « Client ; Type ; Étape ; Échéance », par exemple « Mira ; Portrait buste ; Couleur ; 24/12 ». Le bouton › de l\u2019Edge passe à l\u2019étape suivante.')];
    }
    if (kind === 'steam') {
      var ht = { text: (Array.isArray(o.hidden) ? o.hidden : []).join('\n') };
      return [rowArea('Masqués, un nom par ligne', ht, 'text', function (v) { o.hidden = v.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }),
        el('p', 'note', 'Les jeux viennent de ta bibliothèque Steam, du plus récent au plus ancien. Écris ici le nom exact d\u2019un jeu ou d\u2019un logiciel pour le masquer.')];
    }
    if (kind === 'agenda') {
      var ag = { text: (o.calendars || []).join('\n') }, ev = { text: (o.events || []).join('\n') };
      return [rowArea('Calendriers iCal, un par ligne', ag, 'text', function (v) { o.calendars = v.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }),
        el('p', 'note', 'Forme : « Nom = lien ». Google Agenda : Paramètres de l\u2019agenda, « Adresse secrète au format iCal ». Outlook : Calendrier, Partager, lien ICS. Ce lien donne accès à ton agenda : ne le partage pas.'),
        rowArea('Rendez-vous écrits ici, un par ligne', ev, 'text', function (v) { o.events = v.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }),
        el('p', 'note', 'Forme : « 24/12 14:00 = Titre », « Lundi 18:00 = Titre » (chaque semaine) ou « 31/12 = Titre » (journée).')];
    }
    return [];
  }

  /* Petit dessin d'une disposition. */
  function thumb(orient, items) {
    var t = el('span', 'th'), W = orient === 'h' ? 2536 : 696, H = orient === 'h' ? 696 : 2536; t.style.aspectRatio = W + ' / ' + H; if (orient === 'v') { t.style.width = '34px'; }
    pack({ orient: orient, items: items }).forEach(function (q) { if (q.out) return; var i = el('i'); i.style.cssText = 'left:' + q.x / W * 100 + '%;top:' + q.y / H * 100 + '%;width:calc(' + q.w / W * 100 + '% - 2px);height:calc(' + q.h / H * 100 + '% - 2px)'; t.append(i); });
    return t;
  }
  function layoutEditor(p) {
    var l = cfg.layout = JSON.parse(JSON.stringify(layout()));
    function changed() { save(); stage(); inspector(); }
    var side = segment([['h', 'Horizontal'], ['v', 'Vertical']], l.orient, function (v) { l.orient = v; changed(); });
    var pl = el('div', 'presets ' + l.orient), cur = JSON.stringify(l.items.map(function (x) { return [x.kind, x.size]; }));
    PRESETS.filter(function (x) { return x.orient === l.orient; }).forEach(function (x) {
      var items = x.items.map(function (y) { return { kind: y[0], size: y[1] }; }), b = el('button', 'preset' + (JSON.stringify(x.items) === cur ? ' on' : ''));
      b.append(thumb(x.orient, items), document.createTextNode(x.name)); b.onclick = function () { l.items = items; changed(); }; pl.append(b);
    });
    var placed = pack(l), rows = l.items.map(function (it, i) {
      var r = el('div', 'row lay' + (placed[i].out ? ' out' : ''));
      var kind = dropdown('Widget', Object.keys(KINDS).map(function (k) { return [k, KINDS[k].label]; }), it.kind, function (v) { it.kind = v; delete it.name; changed(); });
      var size = segment(['S', 'M', 'L', 'XL'].map(function (z) { return [z, z]; }), it.size, function (z) { it.size = z; changed(); }); size.classList.add('sizes');
      function mini(k, title, act) { var b = el('button', 'mini'); b.title = title; b.setAttribute('aria-label', title); b.append(svg(k)); b.onclick = act; return b; }
      var up = mini('up', 'Monter', function () { l.items.splice(i - 1, 0, l.items.splice(i, 1)[0]); changed(); }); up.disabled = i === 0;
      r.append(kind, up, mini('del', 'Retirer', function () { l.items.splice(i, 1); changed(); })); r.insertBefore(size, up); return r;
    });
    var free = freeCells(l), full = placed.some(function (q) { return q.out; });
    var add = btn('Ajouter un widget', function () { l.items.push({ kind: 'clock', size: 'S' }); changed(); }); add.disabled = !free || full;
    var list = el('div', 'lrows'); rows.forEach(function (r) { list.append(r); });
    p.append(pane('Modèles', [side, pl], 'mods'), pane('Widgets, dans l\u2019ordre', [list, el('p', 'note', full ? 'Les widgets en rouge ne tiennent plus sur l\u2019écran.' : free ? 'Place libre : ' + free + ' emplacement' + (free > 1 ? 's' : '') + ' S.' : 'L\u2019écran est plein.'), add, el('p', 'note', 'Pour essayer une composition. La vraie place des widgets se choisit dans iCUE.')], 'ord'));
  }

  function select(name) {
    sel = name;
    Array.from(document.querySelectorAll('.slot')).forEach(function (s) { s.classList.toggle('sel', s.dataset.name === name); });
    inspector();
  }
  function hint() { $('hint').textContent = $('stage').classList.contains('try') ? 'Touche les widgets comme sur l\u2019écran.' : layout().items.some(function (it) { return KINDS[it.kind] && sample(it.kind, itemName(it)); }) ? 'Clique sur un widget pour le régler. Certains montrent un exemple.' : 'Clique sur un widget pour le régler.'; }

  /* Sans son logiciel, un widget n'aurait rien à montrer : l'aperçu passe alors en exemple. */
  function sample(k, name) {
    var o = ((cfg.widgets || {})[name] || {}).opts || {}; function none(x) { return !Array.isArray(x) || !x.length; }
    if (k === 'agenda') return none(o.calendars) && none(o.events);
    if (k === 'commissions') return none(o.items);
    if (k === 'mixer' || k === 'compact') return wl.data.state !== 'on';
    if (k === 'discord') return (Hub.discord() || {}).phase !== 'on';
    return !!KINDS[k].demo || /^(scenes|chat|alerts|actions|avatar)$/.test(k);
  }
  function frame(kind, name) { var f = el('iframe'); f.title = KINDS[kind].label; f.tabIndex = -1; f.src = '/w/' + KINDS[kind].dir + '/index.html?pv=' + encodeURIComponent(JSON.stringify({ hubName: name, demoMode: sample(kind, name) })); return f; }

  /* ---------- Aperçu : les vrais widgets, dans un Edge à l'échelle ---------- */
  var stageKey = '';
  function stage() {
    var l = layout(), placed = pack(l).filter(function (q) { return !q.out; }), key = l.orient + JSON.stringify(placed.map(function (q) { return [q.it.kind, sample(q.it.kind, itemName(q.it)), itemName(q.it), q.x, q.y, q.w, q.h]; }));
    if (key === stageKey) return fit();
    stageKey = key;
    hint(); $('main').classList.toggle('tall', l.orient === 'v'); var e = $('edge'); e.textContent = ''; e.style.width = (l.orient === 'h' ? 2536 : 696) + 'px'; e.style.height = (l.orient === 'h' ? 696 : 2536) + 'px';
    placed.forEach(function (q) {
      var K = KINDS[q.it.kind], name = itemName(q.it), s = el('div', 'slot'), f = frame(q.it.kind, name), pick = el('button', 'pick');
      s.style.left = q.x + 'px'; s.style.top = q.y + 'px'; s.style.width = q.w + 'px'; s.style.height = q.h + 'px'; s.dataset.name = name;
      s.classList.toggle('sel', sel === name);
      pick.setAttribute('aria-label', 'Régler ' + K.label);
      pick.onclick = function () { select(name); };
      s.append(f, pick); e.append(s);
    });
    fit();
  }
  function fit() {
    var st = $('stage'), b = $('bezel'), e = $('edge'), W = e.offsetWidth + 88, H = e.offsetHeight + 88, k = Math.min((st.clientWidth - 72) / W, (st.clientHeight - 56) / H);
    b.style.transform = 'translate(-50%, -50%) scale(' + Math.max(.1, k) + ')';
  }
  addEventListener('resize', fit);
  Array.from($('mode').children).forEach(function (b) {
    b.onclick = function () { Array.from($('mode').children).forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); $('stage').classList.toggle('try', b.dataset.m === 'try'); hint(); };
  });

  /* ---------- Page Widgets ---------- */
  function plain(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  /* Cherche dans les textes français et leur traduction affichée. */
  function match(q) { q = plain(q).trim(); if (!q) return true; var all = Array.prototype.slice.call(arguments, 1).map(function (x) { return plain(x) + ' ' + plain(I18N.t(x)); }).join(' '); return q.split(/\s+/).every(function (w) { return all.indexOf(w) >= 0; }); }
  var cat = '';
  function shot(k) { return '/ui/shots/' + k + '-' + (I18N.lang === 'en' ? 'en' : 'fr') + '.webp'; }
  function openKind(k) { kindSel = k; go('widget'); $('p-widget').scrollTop = 0; }
  function pageWidgets() {
    var p = $('p-widgets'), q = $('q').value, top = p.scrollTop, none = !live.some(function (w) { return !w.preview; }); p.textContent = '';
    var f = el('div', 'chips'); f.setAttribute('role', 'group'); f.setAttribute('aria-label', 'Catégories');
    [['', 'Tous']].concat(CATS.map(function (c) { return [c[0], c[0]]; })).forEach(function (c) { var b = el('button', c[0] === cat ? 'on' : '', c[1]); b.setAttribute('aria-pressed', c[0] === cat); b.onclick = function () { cat = c[0]; pageWidgets(); }; f.append(b); });
    p.append(f);
    var g = el('div', 'grid'); p.append(g);
    CATS.forEach(function (c) {
      if (cat && c[0] !== cat) return;
      c[1].filter(function (k) { return match(q, KINDS[k].label, KINDS[k].desc, c[0]); }).forEach(function (k) {
        var K = KINDS[k], n = onEdge(k), b = el('button', 'wcard'), s = el('span', 'shot'), im = el('img'), t = el('span', 'tx'); im.src = shot(k); im.alt = ''; im.width = 840; im.height = 344; im.decoding = 'async'; s.append(im); t.append(el('b', '', K.label), el('small', '', K.desc));
        if (n.length) { var o = el('span', 'on-edge'); o.append(el('i', 'dot on'), document.createTextNode(n.length > 1 ? n.length + ' sur l\u2019Edge' : 'Sur l\u2019Edge')); o.title = n.map(function (w) { return w.name + ' (' + w.w + ' × ' + w.h + ')'; }).join(', '); s.append(o); }
        b.append(s, t); b.onclick = function () { openKind(k); }; g.append(b);
      });
    });
    if (!g.children.length) { g.remove(); p.append(el('p', 'empty', 'Aucun widget trouvé')); }
    else if (none && !q) {
      var d = el('div', 'start'), x = el('div', 'tx'); x.append(el('b', '', 'Aucun widget branché pour l\u2019instant'), el('small', '', 'Télécharge les widgets, importe-les dans iCUE, puis pose-les sur ton écran : ils apparaîtront ici.'));
      d.append(x, btn('Comment faire', function () { guideSel = 'start'; go('guides'); }), btn('Télécharger les widgets', function () { Hub.call('hub.openUrl', { what: 'widgets' }).catch(fail); }, 'blue')); p.insertBefore(d, g);
    }
    p.scrollTop = top;
  }

  /* ---------- Fiche d'un widget : le vrai widget en grand, à la taille voulue, ses réglages et son mode d'emploi ---------- */
  function pageWidget() {
    var p = $('p-widget'), k = kindSel, K = KINDS[k], n = onEdge(k)[0], name = (n && n.name) || K.name;
    var old = p.querySelector('.show'), key = [k, name, kindSize, sample(k, name)].join(), keep = old && old.dataset.key === key;
    var bk = el('button', 'back'); bk.append(svg('back'), el('span', '', 'Tous les widgets')); bk.onclick = function () { go('widgets'); };
    var h = el('div', 'fhead'), x = el('div', 'tx'); x.append(el('h1', '', K.label), el('p', '', K.desc));
    var sz = segment(['S', 'M', 'L', 'XL'].map(function (z) { return [z, z]; }), kindSize, function (z) { kindSize = z; drawShow(); }); sz.setAttribute('aria-label', 'Taille'); h.append(kindPic(k), x, sz);
    var show = keep ? old : el('div', 'show'), cols = el('div', 'fcols');
    Array.from(p.children).forEach(function (c) { if (c !== show) c.remove(); });
    function drawShow() { show.textContent = ''; show.dataset.key = [k, name, kindSize, sample(k, name)].join(); var b = el('div', 'solo'), d = DIMS.h[kindSize]; b.style.width = d[0] + 'px'; b.style.height = d[1] + 'px'; b.append(frame(k, name)); show.append(b); fitShow(); }
    cols.append(pane('Réglages', loaded ? widgetForm(name, k) : [el('p', 'sub', 'Connexion à Edge Hub…')], 'form'));
    var how = howTo(k); if (how) cols.append(how);
    p.prepend(bk, h); if (!keep) p.append(show); p.append(cols); reshow = function () { if (page === 'widget' && show.dataset.key !== [k, name, kindSize, sample(k, name)].join()) drawShow(); }; if (!keep) drawShow(); else fitShow();
  }
  var reshow = function () {};
  function fitShow() { var s = document.querySelector('#p-widget .show'), b = s && s.firstChild; if (!b) return; var w = b.offsetWidth, h = b.offsetHeight, k = Math.min((s.clientWidth - 64) / w, (s.clientHeight - 56) / h); b.style.transform = 'translate(-50%, -50%) scale(' + Math.max(.05, k) + ')'; }
  addEventListener('resize', fitShow);
  $('q').oninput = pageWidgets;

  /* ---------- Page Connexions ---------- */
  function state(k, text) { var s = el('span', 'pillst'); s.append(el('i', 'dot' + (k ? ' ' + k : '')), document.createTextNode(text)); return s; }
  function pageLinks() {
    var p = $('p-links'), on = wl.data.state === 'on'; p.textContent = '';
    p.append(sec('Sur ce PC'), group([
      row('Edge Hub', 'Relie tes widgets à tes logiciels, sur ce PC seulement.', state(Hub.up() ? 'on' : 'warn', Hub.up() ? 'En marche' : 'Injoignable'), glyph('hub')),
      row('Elgato Wave Link', on ? wl.data.mixes.length + ' mix, ' + wl.data.channels.length + ' canaux' : 'Ouvre Wave Link : la connexion se fait toute seule.', on ? state('on', 'Connecté') : [state('', 'Fermé'), btn('Réessayer', function () { wl.reload(); })], glyph('sound')),
      row('OBS Studio, Meld Studio, Streamer.bot, VTube Studio', 'Les widgets de stream s\u2019y connectent directement. Leurs réglages sont dans iCUE.', btn('Voir les guides', function () { guideSel = 'scenes'; go('guides'); }), glyph('live'))
    ]), sec('Compte'), discordCard());
  }

  /* ---------- Discord : appli à créer une fois, puis autorisation dans Discord ----------
     La carte est gardée d'un dessin à l'autre pour ne pas effacer ce qu'on est en train de taper. */
  var dcBox = null, dcInfo = null, dcMore = null;
  function discordCard() {
    if (!dcBox) {
      dcBox = el('div', 'dc'); var tgl = btn('Configurer', function () { dcMore = $('dcMore').hidden; dcPaint(); }); tgl.id = 'dcTgl';
      var st = el('span', 'pillst'); st.id = 'dcSt'; dcBox.append(row('Discord', 'Salons, messages, notifications et vocal sur l\u2019Edge.', [st, tgl], kindPic('discord')));
      var more = el('div', 'more'), steps = el('ol', 'steps'); more.id = 'dcMore';
      function step(t, extra) { var li = el('li'); li.append(el('span', '', t)); if (extra) li.append(extra); steps.append(li); }
      step('Ouvre le portail des développeurs de Discord et connecte-toi avec ton compte.', btn('Ouvrir le portail Discord', function () { Hub.call('hub.openUrl', { what: 'discordPortal' }).catch(fail); }));
      step('Touche « New Application », donne-lui un nom (par exemple Edge Hub), accepte les conditions.');
      var red = el('code', '', 'http://127.0.0.1:18950/discord'), rw = el('span', 'inl');
      rw.append(red, btn('Copier', function () { navigator.clipboard.writeText(red.textContent).then(function () { toast('Adresse copiée'); }, fail); }));
      step('Page OAuth2 : touche « Add Redirect », colle cette adresse, puis « Save Changes ».', rw);
      step('Toujours dans OAuth2, copie le « Client ID », puis touche « Reset Secret » et copie le « Client Secret ». Colle-les ci-dessous.');
      step('Enregistre, ouvre Discord sur ce PC, puis touche « Autoriser dans Discord » : Discord te demande d\u2019accepter.');
      var form = el('div', 'dcform'), acts = el('div', 'acts'), idI = el('input'), seI = el('input');
      idI.type = 'text'; idI.id = 'dcId'; idI.placeholder = 'Client ID (chiffres)'; idI.spellcheck = false; seI.type = 'password'; seI.id = 'dcSecret'; seI.placeholder = 'Client Secret'; idI.autocomplete = seI.autocomplete = 'off';
      var au = btn('Autoriser dans Discord', function () {
        au.disabled = true; au.textContent = 'Accepte dans Discord…';
        Hub.call('discord.authorize', null, 200000).then(function () { toast('Discord relié'); dcMore = null; }, fail).then(function () { au.disabled = false; au.textContent = 'Autoriser dans Discord'; dcPaint(); });
      }, 'blue');
      acts.append(btn('Enregistrer', function () { Hub.call('discord.setup', { clientId: idI.value, clientSecret: seI.value }).then(function (i) { dcInfo = i; seI.value = ''; toast('Appli Discord enregistrée'); dcPaint(); }, fail); }), au,
        btn('Oublier', function () { ask({ title: 'Oublier Discord ?', text: 'L\u2019appli Discord et son autorisation seront effacées de ce PC.', ok: 'Oublier', danger: true }).then(function (y) { if (y) Hub.call('discord.forget').then(function (i) { dcInfo = i; idI.value = ''; dcPaint(); toast('Discord oublié'); }, fail); }); }, 'red'));
      form.append(idI, seI, acts);
      more.append(el('p', 'note', 'Discord réserve cette fonction aux applis qu\u2019il a approuvées. Tu crées donc ta propre appli, une seule fois ; elle ne marche que pour ton compte.'), steps, form, el('p', 'note', 'Le secret et l\u2019autorisation restent sur ce PC. Ils ne sont envoyés qu\u2019à Discord, jamais aux widgets.'));
      more.firstChild.style.margin = '0 0 16px'; dcBox.append(more);
      Hub.call('discord.info').then(function (i) { dcInfo = i; idI.value = i.clientId || ''; dcPaint(); }, function () {});
    }
    dcPaint();
    return dcBox;
  }
  function dcPaint() {
    if (!dcBox) return;
    var d = Hub.discord() || {}, ph = d.phase || 'setup', stt = dcBox.querySelector('#dcSt');
    var T = { setup: ['', 'À relier'], closed: ['warn', 'Discord est fermé'], auth: ['warn', 'À autoriser'], error: ['warn', 'Refusé par Discord'], on: ['on', d.chat === false ? 'Vocal seulement' : 'Connecté'] }[ph] || ['', ph];
    stt.textContent = ''; stt.append(el('i', 'dot' + (T[0] ? ' ' + T[0] : '')), document.createTextNode(T[1]));
    stt.title = ph === 'error' ? d.text || 'Vérifie le Client ID' : ph === 'on' && d.chat === false ? 'Autorise à nouveau pour les messages' : '';
    dcBox.querySelector('#dcSecret').placeholder = dcInfo && dcInfo.secret ? 'Client Secret (déjà enregistré)' : 'Client Secret';
    /* Ouvert tout seul tant qu'il reste une étape ; replié une fois relié ou avant de commencer. */
    var open = dcMore === null ? ph === 'auth' || ph === 'error' : dcMore; dcBox.querySelector('#dcMore').hidden = !open;
    dcBox.querySelector('#dcTgl').textContent = open ? 'Replier' : ph === 'setup' ? 'Configurer' : 'Modifier';
  }
  Hub.on('discord', function () { dcPaint(); if (loaded) stage(); });

  /* ---------- Page Réglages : langue, démarrage, sauvegardes ---------- */
  var info = null;
  function fmtDate(t) { return new Date(t * 1000).toLocaleString(I18N.loc(), { dateStyle: 'long', timeStyle: 'short' }); }
  function pageData() {
    var p = $('p-data'); p.textContent = '';
    var gen = [row('Langue', 'Celle de cette fenêtre. Les widgets suivent la langue d\u2019iCUE.', dropdown('Langue', [['auto', 'Automatique (Windows)'], ['fr', 'Français'], ['en', 'English']], cfg.look.lang || 'auto', function (v) { cfg.look.lang = v; save(); }))];
    if (info && typeof info.autostart === 'boolean') gen.push(row('Lancer avec Windows', 'Edge Hub démarre sans fenêtre, près de l\u2019horloge : tes widgets sont prêts tout de suite.', switcher('Lancer avec Windows', info.autostart, function (v, b) {
      Hub.call('hub.autostart', { on: v }).then(function (now) { info.autostart = now; b.setAttribute('aria-checked', now); if (now !== v) toast('Windows a refusé ce changement', true); }, fail);
    })));
    var file = el('input'); file.type = 'file'; file.accept = '.json,application/json'; file.hidden = true; file.onchange = function () { var f = file.files[0]; if (f) importCfg(f); file.value = ''; };
    p.append(sec('Général'), group(gen), sec('Mes réglages'), group([
      row('Exporter', 'Un fichier à garder ou à passer sur un autre PC : apparence, disposition et listes de chaque widget.', btn('Exporter', exportCfg)),
      row('Importer', 'Remplace les réglages actuels, après les avoir sauvegardés.', btn('Choisir un fichier…', function () { file.click(); })),
      row('Tout remettre à zéro', 'Revient aux réglages d\u2019origine, après une sauvegarde.', btn('Remettre à zéro', resetAll, 'red'))
    ]), file, sec('Sauvegardes automatiques'));
    var box = group([el('p', 'row', 'Chargement…')]); p.append(box, el('p', 'note', 'Une sauvegarde toutes les 10 minutes au plus quand tu changes un réglage. Les 30 dernières sont gardées.'));
    Hub.call('hub.backups').then(function (list) {
      box.textContent = '';
      if (!list.length) box.append(row('Aucune sauvegarde pour l\u2019instant', 'La première se fera à ton prochain changement.'));
      var all = false;
      function draw() {
        box.textContent = '';
        list.slice(0, all ? 30 : 5).forEach(function (b) {
          box.append(row(fmtDate(b.time), Math.max(1, Math.round(b.size / 1024)) + ' Ko', btn('Restaurer', function () {
            ask({ title: 'Restaurer cette sauvegarde ?', text: 'Tes réglages reviendront à ceux du ' + fmtDate(b.time) + '. Les réglages actuels seront sauvegardés avant.', ok: 'Restaurer' }).then(function (y) { if (y) Hub.call('hub.restore', { file: b.file }).then(function () { toast('Réglages restaurés'); }, fail); });
          })));
        });
        if (!all && list.length > 5) { var m = el('div', 'row'), l = el('button', 'link', 'Afficher les ' + list.length + ' sauvegardes'); l.onclick = function () { all = true; draw(); }; m.append(l); box.append(m); }
      }
      if (list.length) draw();
    }, function (e) { box.textContent = ''; box.append(row('Liste indisponible', e.message)); });
  }
  function exportCfg() {
    var blob = new Blob([JSON.stringify({ app: 'Edge Hub', version: info ? info.version : '', saved: new Date().toISOString(), config: cfg }, null, 2)], { type: 'application/json' });
    var a = el('a'); a.href = URL.createObjectURL(blob); a.download = 'edge-hub-reglages-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    toast('Fichier exporté dans Téléchargements');
  }
  function importCfg(f) {
    var r = new FileReader(), no = 'Ce fichier n\u2019est pas un export d\u2019Edge Hub.';
    r.onload = function () {
      var c;
      try { var j = JSON.parse(r.result); c = j && j.config ? j.config : j; } catch (e) { return toast(no, true); }
      if (!c || typeof c !== 'object' || Array.isArray(c) || (!c.look && !c.widgets && !c.layout)) return toast(no, true);
      ask({ title: 'Importer ces réglages ?', text: 'Ils remplaceront les réglages actuels, qui seront sauvegardés avant.', ok: 'Importer' }).then(function (y) { if (y) replaceAll(c, 'Réglages importés'); });
    };
    r.readAsText(f);
  }
  function resetAll() { ask({ title: 'Tout remettre à zéro ?', text: 'Apparence, disposition et listes des widgets reviendront à l\u2019origine. Les réglages actuels seront sauvegardés avant.', ok: 'Remettre à zéro', danger: true }).then(function (y) { if (y) replaceAll({}, 'Réglages remis à zéro'); }); }
  function replaceAll(c, done) { Hub.call('hub.backupNow').then(function () { return Hub.call('hub.setConfig', c); }).then(function () { toast(done); }, fail); }

  /* ---------- Mises à jour (GitHub) ---------- */
  var upd = { state: 'unknown' }, updT = 0;
  var WHY = { offline: 'Pas de connexion à GitHub. Vérifie ton accès à internet.', limit: 'GitHub limite les demandes pour l\u2019instant. Réessaie dans une heure.', checksum: 'Le fichier reçu ne correspond pas à celui publié : il a été supprimé. Réessaie.', disk: 'Impossible d\u2019écrire le fichier sur ce PC.', blocked: 'Windows a empêché l\u2019installation de démarrer.' };
  function busyUpd() { return /^(checking|downloading|installing)$/.test(upd.state); }
  function setUpd(u) {
    var was = JSON.stringify(upd); upd = u || upd;
    if (JSON.stringify(upd) !== was) { paintUpd(); }
    clearTimeout(updT); updT = setTimeout(readUpd, busyUpd() ? 350 : 5000);
  }
  function readUpd() { Hub.call('hub.updateState').then(setUpd, function () { clearTimeout(updT); updT = setTimeout(readUpd, 5000); }); }
  function checkUpd() { setUpd(Object.assign({}, upd, { state: 'checking', detail: '' })); return Hub.call('hub.updateCheck', null, 30000).then(setUpd, function () { setUpd(Object.assign({}, upd, { state: 'error', detail: 'offline' })); }); }
  function installUpd() {
    ask({ title: 'Installer la version ' + upd.version + ' ?', text: 'Edge Hub se ferme, se met à jour et se rouvre tout seul en quelques secondes. Tes réglages sont gardés.', ok: 'Installer' }).then(function (y) {
      if (!y) return; Hub.call('hub.updateInstall').then(function () { setUpd(Object.assign({}, upd, { state: 'downloading', pct: 0, detail: '' })); }, fail);
    });
  }
  function updRow() {
    var s = upd.state, t = upd.version ? 'Version ' + upd.version + ' disponible' : 'Mises à jour', c = [], sub, bad = upd.detail && !busyUpd();
    if (s === 'available') { sub = 'Tu as la version ' + upd.current + (upd.size ? ' · ' + (upd.size / 1048576).toLocaleString(I18N.loc(), { maximumFractionDigits: 1 }) + ' Mo à télécharger' : ''); c = [btn('Installer', installUpd, 'blue')]; }
    else if (s === 'downloading') { t = 'Téléchargement de la version ' + upd.version; sub = (upd.pct || 0) + ' %'; }
    else if (s === 'installing') { t = 'Installation de la version ' + upd.version; sub = 'Edge Hub va se fermer puis se rouvrir.'; c = [el('i', 'spin')]; }
    else if (s === 'checking') { t = 'Mises à jour'; sub = 'Recherche en cours…'; c = [el('i', 'spin')]; }
    else { t = 'Mises à jour'; sub = s === 'uptodate' ? 'Edge Hub est à jour' + (upd.checked ? ' · vérifié ' + ago(upd.checked) : '') : 'Pas encore vérifié'; c = [btn('Rechercher', checkUpd)]; }
    if (bad) sub = WHY[upd.detail] || 'GitHub ne répond pas correctement. Réessaie plus tard.';
    var r = row(t, sub, c); if (bad) r.querySelector('small').className = 'err';
    if (s === 'downloading') { var b = el('div', 'bar'), i = el('i'); i.style.width = (upd.pct || 0) + '%'; b.append(i); r.querySelector('.tx').append(b); }
    return r;
  }
  function ago(t) { var m = Math.round((Date.now() / 1000 - t) / 60); return m < 1 ? 'à l\u2019instant' : m < 60 ? 'il y a ' + m + ' min' : m < 1440 ? 'il y a ' + Math.round(m / 60) + ' h' : 'le ' + new Date(t * 1000).toLocaleDateString(I18N.loc()); }
  function paintUpd() {
    var av = upd.state === 'available', b = $('updSide'); $('nUpdate').hidden = !av; b.hidden = !av || page === 'about'; b.textContent = '';
    if (av) { b.textContent = 'Mise à jour ' + upd.version; b.onclick = function () { go('about'); }; }
    if (page !== 'about') return;
    var old = $('updRow'); if (old) { var r = updRow(); r.id = 'updRow'; old.replaceWith(r); }
    var h = $('hist'); if (h && h.dataset.key !== histKey()) drawHistory(h);
  }
  /* Notes de version : petit Markdown (titres, listes, gras) écrit en éléments, jamais en HTML. */
  function notes(text) {
    var parts = String(text || '').replace(/\r/g, '').split(/^---+\s*$/m), fr = parts.filter(function (x) { return /^\s*\*\*Français\.\*\*/.test(x); })[0];
    var src = I18N.lang === 'fr' && fr ? fr.replace(/^\s*\*\*Français\.\*\*/, '') : parts[0], box = el('div', 'notes'), list = null, skip = false; box.setAttribute('translate', 'no');
    function inline(n, s) { s.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').split(/(\*\*[^*]+\*\*|`[^`]+`)/).forEach(function (x) { if (/^\*\*/.test(x)) n.append(el('b', '', x.slice(2, -2))); else n.append(x.replace(/^`|`$/g, '')); }); return n; }
    src.split('\n').forEach(function (line) {
      var m; if ((m = /^#{1,4}\s+(.*)/.exec(line))) { skip = /^Install/i.test(m[1]); list = null; if (!skip) box.append(el('h4', '', m[1])); return; }
      if (skip) return; if (!line.trim()) { list = null; return; }
      if ((m = /^\s*(?:[-*]|(\d+)\.)\s+(.*)/.exec(line))) { if (!list) { list = el(m[1] ? 'ol' : 'ul'); box.append(list); } list.append(inline(el('li'), m[2])); return; }
      list = null; box.append(inline(el('p'), line.trim()));
    });
    return box;
  }
  function histKey() { return (upd.history || []).map(function (x) { return x.version; }).join() + I18N.lang; }
  function drawHistory(h) {
    h.textContent = ''; h.dataset.key = histKey();
    (upd.history || []).slice(0, 5).forEach(function (v, i) {
      var d = el('details', 'rel'), s = el('summary'); d.open = i === 0; s.append(svg('next'), el('b', '', 'Version ' + v.version)); if (v.beta) s.append(el('span', 'tag', 'Bêta')); if (v.version === upd.current) s.append(el('span', 'pillst', '(installée)'));
      s.append(el('small', '', v.date ? new Date(v.date).toLocaleDateString(I18N.loc(), { dateStyle: 'long' }) : '')); d.append(s, notes(v.notes)); h.append(d);
    });
    if (!h.children.length) h.append(group([row('Notes indisponibles', 'Elles s\u2019afficheront après la recherche de mises à jour.')]));
  }

  /* ---------- Page À propos ---------- */
  function channelNote() { return upd.channel === 'beta' ? 'Bêta : les nouveautés en avance, avec parfois des bugs. Une version stable plus récente t\u2019est aussi proposée.' : 'Stable : les versions finies, recommandé.'; }
  function pageAbout() {
    var p = $('p-about'); p.textContent = '';
    var h = el('div', 'hero'), im = el('img'), d = el('div'), t = el('h1', '', 'Edge Hub'), ver = info ? info.version : '…'; im.src = '/ui/icon.svg'; im.alt = '';
    if (/-/.test(ver)) t.append(el('span', 'tag', 'Bêta'));
    d.append(t, el('p', '', 'Tes widgets pour le Corsair XENEON EDGE, reliés à tes logiciels.'), el('small', 'sel', 'Version ' + ver)); h.append(im, d);
    var ur = updRow(); ur.id = 'updRow'; var cn = el('p', 'note', channelNote()), hist = el('div'); hist.id = 'hist';
    var ch = segment([['stable', 'Stable'], ['beta', 'Bêta']], upd.channel || 'stable', function (v) {
      if (v === upd.channel) return;
      (v === 'beta' ? ask({ title: 'Passer au canal bêta ?', text: 'Tu recevras les nouveautés en avance, mais une bêta peut contenir des bugs. Tu pourras revenir au canal stable quand tu veux.', ok: 'Passer en bêta' }) : Promise.resolve(true)).then(function (y) {
        if (!y) return pageAbout();
        upd.channel = v; cn.textContent = channelNote(); setUpd(Object.assign({}, upd, { state: 'checking', detail: '' }));
        Hub.call('hub.updatePrefs', { channel: v }, 30000).then(setUpd, fail);
      });
    });
    function web(what) { var b = btn('Ouvrir', function () { Hub.call('hub.openUrl', { what: what }).catch(fail); }); b.append(svg('out')); return b; }
    function dir(name, path, what) { return row(name, path, btn('Ouvrir', function () { Hub.call('hub.openFolder', { what: what }).catch(fail); })); }
    var A = el('div', 'col'), B = el('div', 'col'), two = el('div', 'two'); two.append(A, B); p.append(h, two);
    A.append(sec('Mises à jour'), group([ur, row('Canal de mise à jour', '', ch),
      row('Installer automatiquement', 'Au lancement d\u2019Edge Hub seulement, jamais pendant que tu t\u2019en sers.', switcher('Installer automatiquement', upd.auto, function (v) { Hub.call('hub.updatePrefs', { auto: v }).then(setUpd, fail); }))]), cn,
      sec('Aide'), group([row('Guides', 'À quoi sert chaque widget et comment le personnaliser.', btn('Lire', function () { go('guides'); })), row('Signaler un problème', 'Sur GitHub. Copie d\u2019abord les informations techniques et colle-les dans ton message.', [btn('Copier les infos', copyDiag), web('issues')]), row('Toutes les versions', 'Edge Hub et ses widgets, sur GitHub.', web('releases'))]));
    if (info) A.append(sec('Fichiers'), group([dir('Réglages', info.config, 'config'), dir('Sauvegardes', info.backups, 'backups'), dir('Journal', info.log, 'log')]));
    B.append(sec('Nouveautés'), hist);
    A.append(el('p', 'note', 'Fermer cette fenêtre n\u2019arrête pas Edge Hub : il reste près de l\u2019horloge pour tes widgets. Pour le quitter, clic droit sur son icône, puis « Quitter le Hub ».'),
      el('p', 'note', 'Edge Hub est un projet indépendant, sans lien avec Corsair ou Elgato.'));
    drawHistory(hist);
  }
  /* Rien de personnel : ni chemin, ni nom, ni contenu des listes. */
  function copyDiag() {
    var w = live.filter(function (x) { return !x.preview; }).map(function (x) { return x.kind + ' ' + x.w + 'x' + x.h; }), wb = /(?:Edg|Chrome)\/([\d.]+)/.exec(navigator.userAgent);
    navigator.clipboard.writeText(['Edge Hub ' + (info ? info.version : '?') + ' (' + (upd.channel || 'stable') + ')', 'WebView ' + (wb ? wb[1] : '?'), 'Wave Link: ' + wl.data.state, 'Discord: ' + ((Hub.discord() || {}).phase || 'setup'), 'Widgets: ' + (w.join(', ') || 'none'), 'Language: ' + I18N.lang].join('\n')).then(function () { toast('Informations copiées'); }, fail);
  }

  /* ---------- Guides : un par widget, dans la langue choisie ---------- */
  var guideSel = 'start';
  function pageGuides() {
    var p = $('p-guides'), en = I18N.lang === 'en', G = window.GUIDES || {}, old = p.querySelector('.gnav'), top = old ? old.scrollTop : 0; p.textContent = '';
    var nav = el('div', 'gnav'), body = el('div', 'gbody'); body.setAttribute('translate', 'no');
    ['start'].concat(Object.keys(KINDS).filter(function (k) { return G[k]; })).forEach(function (k) {
      var b = el('button', 'gitem' + (k === guideSel ? ' on' : '')); if (k === guideSel) b.setAttribute('aria-current', 'true');
      b.append(k === 'start' ? pic('/ui/icon-small.svg') : kindPic(k), el('span', '', k === 'start' ? G[k][en ? 'en' : 'fr'].t : KINDS[k].label)); b.onclick = function () { guideSel = k; pageGuides(); }; nav.append(b);
    });
    var g = (G[guideSel] || G.start)[en ? 'en' : 'fr'], K = KINDS[guideSel], hd = el('div', 'ghead'), ht = el('div');
    ht.append(el('h1', '', K ? I18N.t(K.label) : g.t), el('p', '', g.use)); hd.append(K ? kindPic(guideSel) : pic('/ui/icon.svg'), ht); if (K) { var im = el('img', 'gshot'); im.src = shot(guideSel); im.alt = ''; im.width = 840; im.height = 344; body.append(im); } body.append(hd);
    var H = en ? ['How to use it', 'Settings in iCUE', 'Good to know', 'Settings in Edge Hub'] : ['Comment l\u2019utiliser', 'Réglages dans iCUE', 'Bon à savoir', 'Réglages dans Edge Hub'];
    [['how', H[0]], ['hub', H[3]], ['custom', H[1]], ['tips', H[2]]].forEach(function (x) {
      if (!g[x[0]] || !g[x[0]].length) return;
      var s = el('section'), ul = el(x[0] === 'how' ? 'ol' : 'ul'); s.append(el('h2', '', x[1])); g[x[0]].forEach(function (t) { ul.append(el('li', '', t)); }); s.append(ul); body.append(s);
    });
    var acts = el('div', 'gacts'); function act(t, f, c) { acts.append(btn(t, f, c)); }
    if (K) act(en ? 'Set up this widget' : 'Régler ce widget', function () { openKind(guideSel); }, 'blue');
    else act(en ? 'Download the widgets' : 'Télécharger les widgets', function () { Hub.call('hub.openUrl', { what: 'widgets' }).catch(fail); }, 'blue');
    if (guideSel === 'discord') act(en ? 'Link Discord' : 'Relier Discord', function () { go('links'); });
    if (guideSel === 'reference') act(en ? 'Open the References folder' : 'Ouvrir le dossier Références', function () { Hub.call('hub.openFolder', { what: 'refs' }).catch(fail); });
    body.append(acts); p.append(nav, body); nav.scrollTop = top;
  }

  /* ---------- Navigation : la page est gardée dans l'adresse (#widgets), pour survivre à un rechargement ---------- */
  var PAGES = {
    look: ['Mon Edge', '', function () { inspector(); fit(); }], widgets: ['Widgets', '', pageWidgets], links: ['Connexions', 'Les logiciels que tes widgets commandent.', pageLinks],
    guides: ['Guides', '', pageGuides], data: ['Réglages', '', pageData], about: ['À propos', '', pageAbout], widget: ['Widget', '', pageWidget]
  };
  function go(pg) {
    var same = page === pg, was = page, h = '#' + (pg === 'widget' ? 'widget/' + kindSel : pg); page = pg;
    if (location.hash !== h) { if (pg === 'widget' || was === 'widget') history.pushState(null, '', h); else history.replaceState(null, '', h); }
    Array.from(document.querySelectorAll('.nav')).forEach(function (x) { var on = x.dataset.page === (pg === 'widget' ? 'widgets' : pg); x.classList.toggle('on', on); if (on) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
    $('pageTitle').textContent = PAGES[pg][0]; $('pageSub').textContent = PAGES[pg][1]; $('pageSub').hidden = !PAGES[pg][1];
    var look = pg === 'look'; $('stage').hidden = $('insp').hidden = !look; $('top').hidden = /^(look|widget|guides|about)$/.test(pg); $('top').className = 'top' + (/^(links|data)$/.test(pg) ? ' narrow' : ''); $('search').hidden = pg !== 'widgets'; $('main').classList.toggle('desk', look);
    ['widgets', 'widget', 'links', 'guides', 'data', 'about'].forEach(function (x) { $('p-' + x).hidden = x !== pg; if (x === pg && !same) $('p-' + x).scrollTop = 0; });
    if (pg !== 'widget') $('p-widget').textContent = '';
    PAGES[pg][2](); paintUpd(); if (pg === 'about' && Hub.up()) readUpd();
  }
  function fromHash() { var h = location.hash.slice(1); if (h === 'update') { go('about'); if (upd.state !== 'available' && !busyUpd()) whenUp(checkUpd); } else if (/^widget\/\w+$/.test(h) && KINDS[h.slice(7)]) { kindSel = h.slice(7); go('widget'); } else go(PAGES[h] && h !== 'widget' ? h : 'look'); }
  function whenUp(f) { if (Hub.up()) f(); else setTimeout(function () { whenUp(f); }, 300); }
  addEventListener('hashchange', fromHash); addEventListener('popstate', fromHash);
  Array.from(document.querySelectorAll('.nav')).forEach(function (n) { n.onclick = function () { go(n.dataset.page); }; });
  Array.from(document.querySelectorAll('[data-go]')).forEach(function (n) { n.onclick = function () { go(n.dataset.go); }; });
  /* Clavier : Ctrl+1 à 6 pour les pages, Ctrl+F pour chercher. Les raccourcis de navigateur (imprimer, enregistrer la page…) n'ont rien à faire ici. */
  addEventListener('keydown', function (e) {
    var k = e.key.toLowerCase(); if (!e.ctrlKey || e.altKey) { if (k === 'f3' || k === 'f7') e.preventDefault(); if (k === 'escape' && page === 'widget' && !$('ask').open && !typing()) go('widgets'); return; }
    var n = /^Digit([1-6])$/.exec(e.code); if (n && !$('ask').open) { e.preventDefault(); go(Object.keys(PAGES)[n[1] - 1]); }
    else if (k === 'f') { e.preventDefault(); if (!$('ask').open) { if (page !== 'widgets') go('widgets'); $('q').focus(); $('q').select(); } }
    else if ('pgjsuo'.indexOf(k) >= 0) e.preventDefault();
  });
  addEventListener('contextmenu', function (e) { if (!e.target.closest('input, textarea, .sel, code, .gbody, .notes')) e.preventDefault(); });
  addEventListener('dragover', function (e) { e.preventDefault(); }); addEventListener('drop', function (e) { e.preventDefault(); });

  /* ---------- État ---------- */
  var liveKey = '';
  function status() {
    var up = Hub.up(), on = wl.data.state === 'on';
    $('dHub').className = 'dot' + (up ? ' on' : ' warn'); $('tHub').textContent = !up ? 'Edge Hub injoignable' : on ? 'Wave Link connecté' : 'Wave Link fermé';
    $('dWl').className = 'dot' + (on ? ' on' : ''); $('dHub').hidden = up; $('dWl').hidden = !up;
    $('offline').hidden = up || !status.seen; if (up) status.seen = true;
    var l = live.filter(function (w) { return !w.preview; }), n = l.length; $('nWidgets').textContent = n || ''; $('nWidgets').title = n ? n + ' sur l\u2019Edge' : '';
    var k = JSON.stringify(l) + up + wl.data.state + wl.data.mixes.length + wl.data.channels.length; if (k === liveKey) return; liveKey = k;
    if (page === 'links') pageLinks(); if (page === 'widgets') pageWidgets(); if (page === 'widget' && !typing()) pageWidget(); if (loaded) stage();
  }
  Hub.on('hub', function (up) {
    status(); if (!up) return;
    Hub.call('hub.getConfig').then(take);
    Hub.call('hub.info').then(function (i) {
      info = i; if (page === 'about' || page === 'data') PAGES[page][2]();
      /* Première ouverture après une mise à jour. */
      try { var was = localStorage.getItem('edgehub.version'); localStorage.setItem('edgehub.version', i.version); if (was && was !== i.version) toast('Edge Hub est passé à la version ' + i.version, false, ['Voir les nouveautés', function () { go('about'); $('hist').previousSibling.scrollIntoView({ block: 'start' }); }]); } catch (e) {}
    }, function () {});
    Hub.call('hub.widgets').then(function (l) { live = l || []; status(); }); readUpd();
  });
  Hub.on('config', function (c) {
    /* Nos propres envois reviennent : on ne redessine que si quelqu'un d'autre a changé quelque chose. */
    var k = canon(c); if (k === sent || k === canon(cfg)) return;
    take(c);
    if (page === 'data') pageData();
  });
  Hub.on('widgets', function (l) { live = l || []; status(); });
  var wlKey = '';
  Hub.on('wl', function () {
    status();
    var k = wl.data.state + wl.data.mixes.map(function (m) { return m.name; }).join() + wl.data.channels.map(function (c) { return c.name; }).join();
    if (k !== wlKey) { wlKey = k; if (sel && !typing()) inspector(); }
  });

  Hub.start(null);
  stage(); status(); fromHash();
})();
