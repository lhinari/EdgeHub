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
    scenes: { label: 'Scènes', dir: 'edge-scenes', name: 'Scenes', desc: 'Scènes de Meld Studio, live, REC, clip et capture.' },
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
  var ACCENTS = [['Bleu', '#0A84FF'], ['Violet', '#BF5AF2'], ['Rose', '#FF375F'], ['Orange', '#FF9F0A'], ['Jaune', '#FFD60A'], ['Vert', '#30D158'], ['Turquoise', '#64D2FF'], ['Graphite', '#8E8E93'], ['Rose pastel', '#FFA6CB'], ['Or', '#E9C46F'], ['Glace', '#A6E4F2'], ['Lavande', '#A99BFF']];
  var WALL_NAMES = { crepuscule: 'Crépuscule', aurore: 'Aurore', graphite: 'Graphite', ocean: 'Océan', peche: 'Pêche', noir: 'Noir' };

  var cfg = { look: {}, widgets: {} }, loaded = false, sel = null, page = 'look', live = [], sentJson = '';

  /* ---------- Enregistrement (une fois les doigts posés, 200 ms après le dernier changement) ---------- */
  var saveT = 0;
  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(function () {
      sentJson = JSON.stringify(cfg);
      Hub.call('hub.setConfig', cfg).then(function () { saved('Enregistré'); }, function (e) { saved('Non enregistré : ' + e.message); });
    }, 200);
  }
  function saved(t) { var s = $('saved'); s.textContent = t; s.style.opacity = 1; clearTimeout(saved.t); saved.t = setTimeout(function () { s.style.opacity = 0; }, 1800); }

  /* ---------- Contrôles de l'inspecteur ---------- */
  function val(t, k, def) { return t[k] === undefined ? def : t[k]; }
  function rowRange(label, t, k, def, min, max, unit, step) {
    var r = el('div', 'row col'), head = el('div'), o = el('output'), i = el('input');
    head.append(el('span', '', label), o); i.type = 'range'; i.min = min; i.max = max; i.step = step || 1; i.value = val(t, k, def);
    function upd() { o.textContent = i.value + unit; i.style.setProperty('--p', ((i.value - min) / (max - min) * 100) + '%'); }
    i.oninput = function () { t[k] = Number(i.value); upd(); save(); }; upd(); r.append(head, i); return r;
  }
  function rowSeg(label, t, k, def, opts) {
    var r = el('div', 'row col'), head = el('div'), seg = el('div', 'seg'); head.append(el('span', '', label));
    opts.forEach(function (op) {
      var b = el('button', '', op[1]); b.classList.toggle('on', val(t, k, def) === op[0]);
      b.onclick = function () { t[k] = op[0]; Array.from(seg.children).forEach(function (x) { x.classList.toggle('on', x === b); }); save(); };
      seg.append(b);
    });
    r.append(head, seg); return r;
  }
  function rowSwitch(label, t, k, def, after) {
    var r = el('div', 'row'), b = el('button', 'sw'); b.setAttribute('role', 'switch');
    b.classList.toggle('on', !!val(t, k, def));
    b.onclick = function () { t[k] = !val(t, k, def); b.classList.toggle('on', !!t[k]); save(); if (after) after(); };
    r.append(el('span', '', label), b); return r;
  }
  function rowSelect(label, t, k, def, opts) {
    var r = el('div', 'row col'), head = el('div'), s = el('select'); head.append(el('span', '', label));
    opts.forEach(function (op) { var o = el('option', '', op[1]); o.value = op[0]; s.append(o); });
    s.value = val(t, k, def); s.onchange = function () { t[k] = s.value; save(); };
    r.append(head, s); return r;
  }
  function rowChecks(label, t, k, def, items, max) {
    var r = el('div', 'row col'), head = el('div'), box = el('div', 'checks'); head.append(el('span', '', label));
    var cur = (val(t, k, def) || []).slice();
    items.forEach(function (it) {
      var l = el('label'), i = el('input'); i.type = 'checkbox'; i.checked = cur.indexOf(it[0]) >= 0;
      i.onchange = function () {
        var now = Array.from(box.querySelectorAll('input')).map(function (x, n) { return x.checked ? items[n][0] : null; }).filter(function (x) { return x !== null; });
        if (max && now.length > max) { i.checked = false; return; }
        t[k] = now; save();
      };
      l.append(i, el('span', '', it[1])); box.append(l);
    });
    if (max) head.append(el('output', '', max + ' au plus'));
    r.append(head, box); return r;
  }
  /* Liste « inverse » : cocher = afficher, enregistré comme la liste des masqués. */
  function rowShown(label, t, k, items) {
    var r = el('div', 'row col'), head = el('div'), box = el('div', 'checks'); head.append(el('span', '', label));
    items.forEach(function (it) {
      var l = el('label'), i = el('input'); i.type = 'checkbox'; i.checked = (t[k] || []).indexOf(it[0]) < 0;
      i.onchange = function () { var h = (t[k] || []).filter(function (x) { return x !== it[0]; }); if (!i.checked) h.push(it[0]); t[k] = h; save(); };
      l.append(i, el('span', '', it[1])); box.append(l);
    });
    r.append(head, box); return r;
  }
  function rowText(label, t, k, def, ph) {
    var r = el('div', 'row col'), head = el('div'), i = el('input'); head.append(el('span', '', label));
    i.type = 'text'; i.value = val(t, k, def); i.placeholder = ph || ''; i.oninput = function () { t[k] = i.value; save(); };
    r.append(head, i); return r;
  }
  /* Zone de texte : enregistrée 600 ms après la dernière frappe. */
  function rowArea(label, t, k, apply) {
    var r = el('div', 'row col'), head = el('div'), a = el('textarea'), tm = 0; head.append(el('span', '', label));
    a.value = t[k] || ''; a.rows = 6;
    a.oninput = function () { clearTimeout(tm); tm = setTimeout(function () { t[k] = a.value; apply(a.value); save(); }, 600); };
    r.append(head, a); return r;
  }
  function rowAccent(t, def) {
    var r = el('div', 'row col'), head = el('div'), o = el('output'), box = el('div', 'swatches'); head.append(el('span', '', 'Couleur d\u2019accent'), o);
    function mark() {
      var cur = String(val(t, 'accent', def)).toLowerCase();
      Array.from(box.querySelectorAll('button')).forEach(function (b) { b.classList.toggle('on', b.dataset.c.toLowerCase() === cur); });
      var n = ACCENTS.filter(function (a) { return a[1].toLowerCase() === cur; })[0]; o.textContent = n ? n[0] : cur.toUpperCase();
    }
    ACCENTS.forEach(function (a) { var b = el('button'); b.style.setProperty('--c', a[1]); b.dataset.c = a[1]; b.title = a[0]; b.onclick = function () { t.accent = a[1]; mark(); save(); }; box.append(b); });
    var l = el('label'), c = el('input'); l.title = 'Autre couleur'; c.type = 'color'; c.value = val(t, 'accent', def);
    c.oninput = function () { t.accent = c.value; mark(); save(); }; l.append(c); box.append(l); mark();
    r.append(head, box); return r;
  }
  function rowWall(t, def) {
    var r = el('div', 'row col'), head = el('div'), o = el('output'), box = el('div', 'walls'); head.append(el('span', '', 'Fond des widgets'), o);
    Object.keys(Hub.WALLS).forEach(function (k) {
      var b = el('button', '', WALL_NAMES[k] || k); b.style.setProperty('--w', Hub.WALLS[k]);
      b.classList.toggle('on', val(t, 'wall', def) === k);
      b.onclick = function () { t.wall = k; Array.from(box.children).forEach(function (x) { x.classList.toggle('on', x === b); }); o.textContent = WALL_NAMES[k]; save(); };
      box.append(b);
    });
    o.textContent = WALL_NAMES[val(t, 'wall', def)] || ''; r.append(head, box); return r;
  }
  function group(title, rows) { var f = document.createDocumentFragment(), h = el('h3', '', title), g = el('div', 'group'); rows.forEach(function (x) { if (x) g.append(x); }); f.append(h, g); return f; }
  var MODES = [['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']];

  /* ---------- Liste des widgets à régler ---------- */
  function instances() {
    var m = {};
    Object.keys(KINDS).forEach(function (k) { m[KINDS[k].name] = k; });
    layout().items.forEach(function (it) { if (KINDS[it.kind]) m[itemName(it)] = it.kind; });
    Object.keys(cfg.widgets || {}).forEach(function (n) { if (cfg.widgets[n].kind) m[n] = cfg.widgets[n].kind; });
    live.forEach(function (w) { if (w.name && KINDS[w.kind]) m[w.name] = w.kind; });
    return Object.keys(m).map(function (n) { return { name: n, kind: m[n] }; });
  }
  function chooser() {
    var box = el('div', 'who'), all = el('button', sel ? '' : 'on', 'Tout le dashboard'), lay = el('button', sel === '#layout' ? 'on' : '', 'Disposition');
    all.onclick = function () { select(null); }; lay.onclick = function () { select('#layout'); }; box.append(all, lay);
    instances().forEach(function (it) { var b = el('button', sel === it.name ? 'on' : '', it.name); b.onclick = function () { select(it.name); }; box.append(b); });
    return box;
  }

  function inspector() {
    var p = $('insp'); p.textContent = '';
    if (!loaded) { p.append(el('p', 'sub', 'Connexion au Hub…')); return; }
    p.append(chooser());
    if (sel === '#layout') return layoutEditor(p);
    if (!sel) {
      var L = cfg.look = cfg.look || {}, D = Hub.LOOK;
      p.append(el('h2', '', 'Tout le dashboard'), el('p', 'sub', 'Chaque widget suit ces réglages, sauf s\u2019il a les siens.'),
        group('ASPECT', [rowSeg('Apparence', L, 'mode', D.mode, MODES), rowAccent(L, D.accent), rowWall(L, D.wall)]),
        group('FORMES ET ESPACES', [rowRange('Arrondi des coins', L, 'radius', D.radius, 8, 48, ' px'), rowRange('Espace entre les widgets', L, 'gap', D.gap, 0, 32, ' px'), rowRange('Marge intérieure', L, 'pad', D.pad, 14, 40, ' px')]),
        group('VERRE', [rowRange('Opacité des cartes', L, 'glass', D.glass, 20, 95, ' %'), rowRange('Flou de l\u2019arrière-plan', L, 'blur', D.blur, 0, 60, ' px')]),
        group('TEXTE', [rowRange('Taille du texte', L, 'ts', D.ts, 100, 140, ' %', 5), rowSeg('Graisse des titres', L, 'weight', D.weight, [['regular', 'Normale'], ['semibold', 'Semi-grasse'], ['bold', 'Grasse']])]),
        group('ACCESSIBILITÉ', [rowSwitch('Contraste renforcé', L, 'contrast', D.contrast), rowSwitch('Réduire les animations', L, 'still', D.still)]),
        group('LANGUE', [rowSeg('Langue', L, 'lang', 'auto', [['auto', 'Langue de Windows'], ['fr', 'Français'], ['en', 'English']])]));
      var reset = el('button', 'pill', 'Revenir aux réglages d\u2019origine'); reset.style.marginTop = '18px';
      reset.onclick = function () { cfg.look = cfg.look.lang ? { lang: cfg.look.lang } : {}; save(); inspector(); }; p.append(reset);
      return;
    }
    var kind = instances().filter(function (x) { return x.name === sel; })[0], K = kind && KINDS[kind.kind];
    var w = cfg.widgets[sel] = cfg.widgets[sel] || {}; w.kind = kind ? kind.kind : w.kind; w.look = w.look || {}; w.opts = w.opts || {};
    var G = Object.assign({}, Hub.LOOK, cfg.look || {});
    p.append(el('h2', '', sel), el('p', 'sub', (K ? K.label : 'Widget') + ' · réglages de ce widget seulement'));
    var app = [rowSwitch('Apparence propre à ce widget', w, 'own', false, inspector)];
    if (w.own) app.push(rowSeg('Apparence', w.look, 'mode', G.mode, MODES), rowAccent(w.look, G.accent), rowRange('Arrondi des coins', w.look, 'radius', G.radius, 8, 48, ' px'), rowRange('Opacité des cartes', w.look, 'glass', G.glass, 20, 95, ' %'), rowWall(w.look, G.wall));
    p.append(group('APPARENCE', app));
    var c = contents(kind ? kind.kind : '', w.opts);
    if (c.length) p.append(group('CONTENU', c));
    if (kind && window.GUIDES && GUIDES[kind.kind]) { var gb = el('button', 'pill', 'Voir le guide de ce widget'); gb.style.marginTop = '14px'; gb.onclick = function () { guideSel = kind.kind; go('guides'); }; p.append(gb); }
    p.append(el('p', 'note', 'Dans iCUE, le réglage « Nom dans le Hub » d\u2019un widget relie ce widget à ces réglages. Deux copies avec deux noms ont chacune les leurs.'));
  }

  function mixItems() { return wl.data.mixes.map(function (m) { return [wl.mixName(m.name), wl.mixName(m.name)]; }); }
  function chanItems() { return wl.data.channels.map(function (c) { return [wl.short(c.name), wl.short(c.name)]; }); }
  function contents(kind, o) {
    var noWl = wl.data.state !== 'on' ? el('p', 'note', 'Ouvre Wave Link pour choisir les mix et les canaux.') : null;
    if (kind === 'mixer') return [rowSelect('Mix au démarrage', o, 'mix', '', [['', 'Le premier']].concat(mixItems())), noWl || rowShown('Canaux affichés', o, 'hide', chanItems()),
      rowSwitch('Niveau du mix', o, 'master', true), rowSwitch('Pourcentages', o, 'values', true), rowSwitch('Boutons muet', o, 'mutes', true)];
    if (kind === 'compact') return noWl ? [noWl] : [rowSelect('Micro', o, 'mic', '', [['', 'Le premier micro']].concat(chanItems())),
      rowChecks('Micro coupé dans', o, 'micMixes', ['Stream', 'Discord'], mixItems()), rowChecks('Faders', o, 'faders', ['Stream', 'Perso'], mixItems(), 3),
      rowChecks('Pastilles muet', o, 'chips', ['Discord', 'Music', 'SFX'], chanItems(), 4), rowSelect('Les pastilles coupent dans', o, 'chipMix', 'Stream', mixItems())];
    if (kind === 'clock') {
      var z = (o.zones || ['Tokyo = Asia/Tokyo', 'Montréal = America/Toronto', 'Los Angeles = America/Los_Angeles']).slice(); while (z.length < 3) z.push('');
      var zt = { a: z[0], b: z[1], c: z[2] }, sync = function () { o.zones = [zt.a, zt.b, zt.c].filter(function (x) { return String(x).trim(); }); };
      var rows = ['a', 'b', 'c'].map(function (k, i) { var r = rowText('Fuseau ' + (i + 1), zt, k, '', 'Nom = Europe/Paris'); r.querySelector('input').addEventListener('input', sync); return r; });
      return [rowSwitch('Secondes', o, 'sec', false), rowSeg('Format', o, 'h12', false, [[false, '24 h'], [true, '12 h']]), rowSwitch('Date', o, 'date', true)].concat(rows);
    }
    if (kind === 'pc') return [rowSeg('Style', o, 'style', 'rings', [['rings', 'Anneaux'], ['bars', 'Barres']]), rowRange('Température max', o, 'maxTemp', 100, 60, 110, ' °C'),
      rowRange('Vitesse max', o, 'maxRpm', 3000, 1000, 5000, ' tr/min', 100), el('p', 'note', 'Les capteurs se choisissent dans les réglages du widget dans iCUE.')];
    if (kind === 'music') return [rowSwitch('Pochette floutée en fond', o, 'artWall', true)];
    var COLS = [[0, 'Auto'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']];
    if (kind === 'scenes') return [rowSwitch('Commandes (live, REC, clip, capture)', o, 'controls', true), rowSwitch('Lancer et couper le live en deux appuis', o, 'confirmLive', true),
      rowSwitch('Scènes verticales', o, 'vertical', false), rowSelect('Colonnes', o, 'cols', 0, COLS)];
    if (kind === 'chat') return [rowRange('Taille du texte', o, 'size', 100, 80, 160, ' %', 10), rowSwitch('Masquer les commandes (!)', o, 'hideCommands', true), rowSwitch('Badges', o, 'badges', true),
      rowText('Comptes ignorés (virgules)', o, 'ignored', 'streamelements, nightbot, streamlabs', 'nightbot, streamelements')];
    if (kind === 'alerts') return [rowChecks('Événements affichés', o, 'kinds', ['follow', 'sub', 'bits', 'raid', 'redeem', 'tip'], [['follow', 'Follows'], ['sub', 'Abos'], ['bits', 'Bits'], ['raid', 'Raids'], ['redeem', 'Récompenses'], ['tip', 'Dons']]),
      rowSwitch('Compteurs de la session', o, 'counters', true)];
    if (kind === 'actions') return [rowText('Groupe Streamer.bot', o, 'group', 'Edge', 'Edge'), rowText('Titre (vide : nom du groupe)', o, 'title', '', ''), rowSelect('Colonnes', o, 'cols', 0, COLS)];
    if (kind === 'avatar') return [rowSwitch('Expressions', o, 'expressions', true), rowSwitch('Raccourcis', o, 'hotkeys', true), rowSelect('Colonnes', o, 'cols', 0, COLS)];
    if (kind === 'timer') return [rowRange('Concentration', o, 'work', 25, 5, 90, ' min', 5), rowRange('Pause', o, 'short', 5, 1, 30, ' min'), rowRange('Longue pause', o, 'long', 15, 5, 60, ' min', 5),
      rowRange('Sessions avant la longue pause', o, 'cycles', 4, 2, 8, ''), rowSwitch('Son à la fin', o, 'sound', true), rowSwitch('Enchaîner automatiquement', o, 'auto', false)];
    if (kind === 'tasks') {
      var lt = { text: (o.items || ['Esquisse de la commission', 'Encrage', 'Préparer le live de samedi', 'Répondre aux messages VGen']).join('\n') };
      var area = rowArea('Tâches, une par ligne', lt, 'text', function (v) { o.items = v.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); o.done = (o.done || []).filter(function (d) { return o.items.indexOf(d) >= 0; }); });
      var clear = el('button', 'pill', 'Retirer les tâches faites');
      clear.onclick = function () { var done = o.done || []; o.items = (o.items || []).filter(function (x) { return done.indexOf(x) < 0; }); o.done = []; save(); inspector(); };
      var uncheck = el('button', 'pill', 'Tout décocher'); uncheck.onclick = function () { o.done = []; save(); inspector(); };
      var acts = el('div', 'row'); acts.append(clear, uncheck);
      return [rowText('Titre', o, 'title', 'À faire'), area, acts, rowSwitch('Tâches faites en bas', o, 'doneLast', true)];
    }
    if (kind === 'nextlive') {
      var nt = { text: (o.schedule || ['Mercredi 19:00 = Jeu', 'Dimanche 15:00 = Discussion']).join('\n') };
      return [rowArea('Planning, un live par ligne', nt, 'text', function (v) { o.schedule = v.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }),
        el('p', 'note', 'Forme : « Jour HH:MM = Nom », par exemple « Mercredi 19:00 = Jeu ».'), rowRange('Durée d\u2019un live', o, 'hours', 3, 1, 8, ' h'), rowSwitch('Secondes le jour J', o, 'seconds', true)];
    }
    if (kind === 'weather') return [rowText('Ville', o, 'city', 'Paris', 'Paris'), rowRange('Heures affichées', o, 'hours', 8, 4, 12, ''), rowRange('Jours affichés', o, 'days', 5, 3, 7, ''), rowSwitch('Vent', o, 'wind', true)];
    if (kind === 'warframe') return [rowSeg('Plateforme', o, 'platform', 'pc', [['pc', 'PC'], ['ps4', 'PlayStation'], ['xb1', 'Xbox'], ['swi', 'Switch']]),
      rowChecks('Cycles affichés', o, 'cycles', ['cetus', 'vallis', 'cambion', 'duviri', 'earth'], [['cetus', 'Plaines'], ['vallis', 'Vallée Orbis'], ['cambion', 'Cambion'], ['duviri', 'Duviri'], ['earth', 'Terre']])];
    if (kind === 'palette') {
      var pt = { text: (o.palettes || ['Aube = #FFA6CB Rose, #E9C46F Or, #A6E4F2 Glace, #A99BFF Violet, #4A2A4F Prune, #1B2350 Nuit', 'Pastel = #FFA6CB Rose, #FFD3E4 Pétale, #E9C46F Or, #FFF1C9 Halo, #FFFFFF Blanc', 'Givre = #A6E4F2 Glace, #6E8BFF Azur, #A99BFF Violet, #2E2A6B Indigo, #151833 Nuit']).join('\n') };
      return [rowArea('Palettes, une par ligne', pt, 'text', function (v) { o.palettes = v.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }),
        el('p', 'note', 'Forme : « Nom = #FFA6CB Rose, #E9C46F Or ». Le nom de chaque couleur est facultatif.'), rowSwitch('Codes des couleurs', o, 'hex', true)];
    }
    if (kind === 'reference') {
      var open = el('button', 'pill', 'Ouvrir le dossier Références'); open.onclick = function () { Hub.call('hub.openFolder', { what: 'refs' }); };
      var orow = el('div', 'row'); orow.append(open);
      return [orow, el('p', 'note', 'Glisse tes images (PNG, JPG, WebP, GIF) dans ce dossier : elles apparaissent sur l\u2019Edge, les plus récentes d\u2019abord.'),
        rowSelect('Diaporama', o, 'interval', 0, [[0, 'Manuel'], [5, 'Toutes les 5 s'], [10, 'Toutes les 10 s'], [30, 'Toutes les 30 s'], [60, 'Toutes les minutes'], [300, 'Toutes les 5 minutes']]),
        rowSeg('Cadrage', o, 'fit', 'contain', [['contain', 'Image entière'], ['cover', 'Remplir']]), rowSwitch('Ordre au hasard', o, 'shuffle', false), rowSwitch('Nom de l\u2019image', o, 'names', true)];
    }
    if (kind === 'commissions') {
      var ct = { text: (o.items || []).join('\n') };
      return [rowArea('Commissions, une par ligne', ct, 'text', function (v) { o.items = v.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }),
        el('p', 'note', 'Forme : « Client ; Type ; Étape ; Échéance », par exemple « Mira ; Portrait buste ; Couleur ; 24/12 ». Le bouton › de l\u2019Edge passe à l\u2019étape suivante.'),
        rowText('Étapes (virgules)', o, 'stages', 'Attente, Croquis, Lineart, Couleur, Rendu, Livrée', 'Attente, Croquis, Lineart, Couleur, Rendu, Livrée'), rowSwitch('Montrer les commissions livrées', o, 'showDone', true)];
    }
    if (kind === 'steam') {
      var ht = { text: (Array.isArray(o.hidden) ? o.hidden : []).join('\n') };
      return [rowRange('Jeux affichés', o, 'count', 8, 2, 16, ''), rowSeg('Jaquettes', o, 'art', 'capsule', [['capsule', 'Portrait'], ['header', 'Bandeau']]),
        rowSwitch('Lancer en deux appuis', o, 'confirm', true), rowSwitch('Noms sous les jaquettes', o, 'names', false),
        rowArea('Masqués, un nom par ligne', ht, 'text', function (v) { o.hidden = v.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }),
        el('p', 'note', 'Les jeux viennent de ta bibliothèque Steam, du plus récent au plus ancien. Écris ici le nom exact d\u2019un jeu ou d\u2019un logiciel pour le masquer.')];
    }
    if (kind === 'graph') return [rowSelect('Durée affichée', o, 'minutes', 5, [[1, '1 minute'], [5, '5 minutes'], [15, '15 minutes'], [30, '30 minutes']]),
      rowSeg('Échelle', o, 'scale', 'fixed', [['fixed', 'Fixe'], ['auto', 'Automatique']]), rowSwitch('Courbe remplie', o, 'fill', true),
      rowRange('Température max', o, 'maxTemp', 100, 60, 110, ' °C'), rowRange('Vitesse max', o, 'maxRpm', 3000, 1000, 5000, ' tr/min', 100),
      el('p', 'note', 'Les capteurs se choisissent dans les réglages du widget dans iCUE. L\u2019historique repart de zéro quand iCUE recharge le widget.')];
    if (kind === 'agenda') {
      var ag = { text: (o.calendars || []).join('\n') }, ev = { text: (o.events || []).join('\n') };
      return [rowArea('Calendriers iCal, un par ligne', ag, 'text', function (v) { o.calendars = v.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }),
        el('p', 'note', 'Forme : « Nom = lien ». Google Agenda : Paramètres de l\u2019agenda, « Adresse secrète au format iCal ». Outlook : Calendrier, Partager, lien ICS. Ce lien donne accès à ton agenda : ne le partage pas.'),
        rowArea('Rendez-vous écrits ici, un par ligne', ev, 'text', function (v) { o.events = v.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }),
        el('p', 'note', 'Forme : « 24/12 14:00 = Titre », « Lundi 18:00 = Titre » (chaque semaine) ou « 31/12 = Titre » (journée).'),
        rowRange('Jours affichés', o, 'days', 7, 1, 14, ''), rowSwitch('Garder les rendez-vous passés du jour', o, 'past', false)];
    }
    if (kind === 'discord') return [rowSelect('S\u2019ouvre sur (tailles S et M)', o, 'start', 'call', [['call', 'Appel'], ['chat', 'Chat'], ['chans', 'Salons']]), rowSwitch('Notifications de Discord', o, 'notes', true), rowSwitch('Noms sous les pastilles', o, 'names', true), rowSwitch('Volume de chacun sur sa pastille', o, 'volumes', false), rowSwitch('Me montrer dans la liste', o, 'self', true), rowSwitch('Bouton Quitter le salon', o, 'leave', true),
      el('p', 'note', 'Touche la pastille de quelqu\u2019un sur l\u2019Edge pour régler son volume pour toi (0 à 200 %) ou le couper pour toi. L\u2019étoile en haut d\u2019un salon l\u2019ajoute à tes favoris. Le lien avec Discord se fait dans Connexions.')];
    if (kind === 'chrono') return [rowSwitch('Tours', o, 'laps', true), rowSwitch('Dixièmes de seconde', o, 'tenths', false)];
    return [];
  }

  function layoutEditor(p) {
    var l = cfg.layout = JSON.parse(JSON.stringify(layout()));
    function changed() { save(); stage(); inspector(); }
    p.append(el('h2', '', 'Disposition de l\u2019Edge'), el('p', 'sub', 'Pour voir tes widgets comme sur ton écran. La vraie place se choisit dans iCUE.'));
    var o = el('div', 'row col'), oh = el('div'), seg = el('div', 'seg'); oh.append(el('span', '', 'Écran'));
    [['h', 'Horizontal'], ['v', 'Vertical']].forEach(function (x) { var b = el('button', l.orient === x[0] ? 'on' : '', x[1]); b.onclick = function () { l.orient = x[0]; changed(); }; seg.append(b); });
    o.append(oh, seg);
    var pr = el('div', 'row col'), ph = el('div'), pl = el('div', 'presets'); ph.append(el('span', '', 'Modèles'));
    PRESETS.filter(function (x) { return x.orient === l.orient; }).forEach(function (x) {
      var b = el('button', 'pill', x.name); b.onclick = function () { l.items = x.items.map(function (y) { return { kind: y[0], size: y[1] }; }); changed(); }; pl.append(b);
    });
    pr.append(ph, pl);
    p.append(group('ÉCRAN', [o, pr]));
    var rows = [], placed = pack(l);
    l.items.forEach(function (it, i) {
      var r = el('div', 'row lay' + (placed[i].out ? ' out' : '')), kind = el('select'), size = el('div', 'seg sizes');
      Object.keys(KINDS).forEach(function (k) { var op = el('option', '', KINDS[k].label); op.value = k; kind.append(op); });
      kind.value = it.kind; kind.onchange = function () { it.kind = kind.value; delete it.name; changed(); };
      ['S', 'M', 'L', 'XL'].forEach(function (z) { var b = el('button', it.size === z ? 'on' : '', z); b.onclick = function () { it.size = z; changed(); }; size.append(b); });
      var up = el('button', 'mini', '\u2191'), del = el('button', 'mini', '\u2715');
      up.title = 'Monter'; del.title = 'Retirer'; up.disabled = i === 0;
      up.onclick = function () { l.items.splice(i - 1, 0, l.items.splice(i, 1)[0]); changed(); };
      del.onclick = function () { l.items.splice(i, 1); changed(); };
      r.append(kind, size, up, del); rows.push(r);
    });
    var add = el('button', 'pill', 'Ajouter un widget'); add.onclick = function () { l.items.push({ kind: 'clock', size: 'S' }); changed(); };
    var free = freeCells(l), info = el('p', 'note', placed.some(function (q) { return q.out; }) ? 'Les widgets en rouge ne tiennent plus sur l\u2019écran.' : free ? 'Place libre : ' + free + ' emplacement' + (free > 1 ? 's' : '') + ' S.' : 'L\u2019écran est plein.');
    rows.push(add);
    p.append(group('WIDGETS, DANS L\u2019ORDRE', rows), info,
      el('p', 'note', 'Pour deux copies d\u2019un même widget, donne-leur deux noms différents dans iCUE (réglage « Nom dans le Hub ») : chacune a alors ses propres réglages ici.'));
  }

  function select(name) {
    sel = name;
    Array.from(document.querySelectorAll('.slot')).forEach(function (s) { s.classList.toggle('sel', s.dataset.name === name); });
    inspector();
  }

  /* ---------- Aperçu : les vrais widgets, dans un Edge à l'échelle ---------- */
  var stageKey = '';
  function stage() {
    var l = layout(), placed = pack(l).filter(function (q) { return !q.out; }), key = l.orient + JSON.stringify(placed.map(function (q) { return [q.it.kind, itemName(q.it), q.x, q.y, q.w, q.h]; }));
    if (key === stageKey) return fit();
    stageKey = key;
    var e = $('edge'); e.textContent = ''; e.style.width = (l.orient === 'h' ? 2536 : 696) + 'px'; e.style.height = (l.orient === 'h' ? 696 : 2536) + 'px';
    placed.forEach(function (q) {
      var K = KINDS[q.it.kind], name = itemName(q.it), s = el('div', 'slot'), f = el('iframe'), pick = el('div', 'pick');
      s.style.left = q.x + 'px'; s.style.top = q.y + 'px'; s.style.width = q.w + 'px'; s.style.height = q.h + 'px'; s.dataset.name = name;
      s.classList.toggle('sel', sel === name);
      f.title = K.label; f.src = '/w/' + K.dir + '/index.html?pv=' + encodeURIComponent(JSON.stringify({ hubName: name, demoMode: !!K.demo }));
      pick.onclick = function () { select(name); };
      s.append(f, pick); e.append(s);
    });
    fit();
  }
  function fit() {
    var st = $('stage'), b = $('bezel'), e = $('edge'), W = e.offsetWidth + 28, H = e.offsetHeight + 28, k = Math.min((st.clientWidth - 40) / W, (st.clientHeight - 60) / H);
    b.style.transform = 'translate(-50%, -50%) scale(' + Math.max(.1, k) + ')';
  }
  addEventListener('resize', fit);
  Array.from($('mode').children).forEach(function (b) {
    b.onclick = function () { Array.from($('mode').children).forEach(function (x) { x.classList.toggle('on', x === b); }); $('stage').classList.toggle('try', b.dataset.m === 'try'); };
  });

  /* ---------- Pages Widgets et Connexions ---------- */
  function pageWidgets() {
    var p = $('p-widgets'); p.textContent = '';
    p.append(el('p', 'sec', 'Réglés ici'));
    Object.keys(KINDS).forEach(function (k) {
      var K = KINDS[k], n = live.filter(function (w) { return w.kind === k && !w.preview; });
      var c = el('div', 'card'), ic = el('span', 'ic'), im = el('img'), d = el('div'), stt = el('span', 'st');
      im.src = '/w/' + K.dir + '/resources/app-icon.svg'; im.alt = ''; ic.append(im);
      stt.append(el('i', 'dot' + (n.length ? ' on' : '')), document.createTextNode(n.length ? n.length + ' sur l\u2019Edge : ' + n.map(function (w) { return w.name + ' (' + w.w + ' × ' + w.h + ')'; }).join(', ') : 'Pas encore posé dans iCUE'));
      d.append(el('b', '', K.label), el('small', '', K.desc), stt); c.append(ic, d); p.append(c);
    });
  }
  function pageLinks() {
    var p = $('p-links'); p.textContent = '';
    function card(name, text, k, btn, act) {
      var c = el('div', 'card'), d = el('div'), stt = el('span', 'st');
      stt.append(el('i', 'dot' + (k === 'on' ? ' on' : k === 'warn' ? ' warn' : '')), document.createTextNode({ on: 'Connecté', warn: 'À vérifier', off: 'Hors ligne', na: 'Dans le widget' }[k]));
      d.append(el('b', '', name), el('small', '', text), stt); c.append(d);
      if (btn) { var b = el('button', 'pill', btn); b.onclick = act; c.append(b); }
      p.append(c);
    }
    card('Edge Hub', 'Réglages et pont vers Wave Link, sur ce PC seulement (port 18950).', Hub.up() ? 'on' : 'off');
    var s = wl.data.state;
    card('Elgato Wave Link', s === 'on' ? wl.data.mixes.length + ' mix, ' + wl.data.channels.length + ' canaux.' : wl.data.text || 'Wave Link est fermé.', s === 'on' ? 'on' : 'off', 'Recharger', function () { wl.reload(); });
    card('Streamer.bot, Meld Studio, VTube Studio', 'Les widgets Scènes, Chat, Événements, Actions et Avatar s\u2019y connectent eux-mêmes.', 'na');
    p.append(discordCard());
  }

  /* ---------- Discord : appli à créer une fois, puis autorisation dans Discord ----------
     La carte est gardée d'un dessin à l'autre pour ne pas effacer ce qu'on est en train de taper. */
  var dcBox = null, dcInfo = null;
  function discordCard() {
    if (!dcBox) {
      dcBox = el('div', 'card dc'); dcBox.style.gridColumn = '1 / -1';
      var ic = el('span', 'ic'), im = el('img'); im.src = '/w/edge-discord/resources/app-icon.svg'; im.alt = ''; ic.append(im);
      var d = el('div'), stt = el('span', 'st'); stt.id = 'dcSt';
      d.append(el('b', '', 'Discord'), el('small', '', 'Salons, messages, notifications et vocal sur l\u2019Edge. Discord réserve cette fonction aux applis qu\u2019il a approuvées : tu crées donc ta propre appli, une seule fois, et elle ne marche que pour ton compte. Si tu avais déjà autorisé le vocal, autorise une nouvelle fois pour les messages.'), stt);
      var steps = el('ol', 'steps');
      function step(t, extra) { var li = el('li'); li.append(el('span', '', t)); if (extra) li.append(extra); steps.append(li); }
      var portal = el('button', 'pill', 'Ouvrir le portail Discord'); portal.onclick = function () { Hub.call('hub.openUrl', { what: 'discordPortal' }); };
      step('Ouvre le portail des développeurs de Discord et connecte-toi avec ton compte.', portal);
      step('Touche « New Application », donne-lui un nom (par exemple Edge Hub), accepte les conditions.');
      var red = el('code', '', 'http://127.0.0.1:18950/discord'), cp = el('button', 'pill', 'Copier');
      cp.onclick = function () { navigator.clipboard.writeText(red.textContent).then(function () { saved('Adresse copiée'); }); };
      var rw = el('span', 'inl'); rw.append(red, cp);
      step('Page OAuth2 : touche « Add Redirect », colle cette adresse, puis « Save Changes ».', rw);
      step('Toujours dans OAuth2, copie le « Client ID », puis touche « Reset Secret » et copie le « Client Secret ». Colle-les ci-dessous.');
      step('Enregistre, ouvre Discord sur ce PC, puis touche « Autoriser dans Discord » : Discord te demande d\u2019accepter.');
      var form = el('div', 'dcform');
      var idI = el('input'); idI.type = 'text'; idI.id = 'dcId'; idI.placeholder = 'Client ID (chiffres)'; idI.autocomplete = 'off'; idI.spellcheck = false;
      var seI = el('input'); seI.type = 'password'; seI.id = 'dcSecret'; seI.placeholder = 'Client Secret'; seI.autocomplete = 'off';
      var sv = el('button', 'pill', 'Enregistrer'), au = el('button', 'pill blue', 'Autoriser dans Discord'), fg = el('button', 'pill danger', 'Oublier');
      sv.onclick = function () {
        Hub.call('discord.setup', { clientId: idI.value, clientSecret: seI.value }).then(function (i) { dcInfo = i; seI.value = ''; saved('Appli Discord enregistrée'); dcPaint(); }, function (e) { alert(e.message); });
      };
      au.onclick = function () {
        au.disabled = true; au.textContent = 'Accepte dans Discord…';
        Hub.call('discord.authorize', null, 200000).then(function () { saved('Discord relié'); }, function (e) { alert(e.message); }).then(function () { au.disabled = false; au.textContent = 'Autoriser dans Discord'; dcPaint(); });
      };
      fg.onclick = function () { if (confirm('Oublier l\u2019appli Discord et son autorisation sur ce PC ?')) Hub.call('discord.forget').then(function (i) { dcInfo = i; idI.value = ''; dcPaint(); }); };
      form.append(idI, seI, sv, au, fg);
      d.append(steps, form, el('p', 'note', 'Le secret et l\u2019autorisation restent sur ce PC (dans le dossier des réglages, à part) : ils ne sont jamais envoyés aux widgets ni ailleurs qu\u2019à Discord.'));
      dcBox.append(ic, d);
      Hub.call('discord.info').then(function (i) { dcInfo = i; idI.value = i.clientId || ''; dcPaint(); }, function () {});
    }
    dcPaint();
    return dcBox;
  }
  function dcPaint() {
    if (!dcBox) return;
    var d = Hub.discord() || {}, ph = d.phase || 'setup', stt = dcBox.querySelector('#dcSt');
    var T = { setup: ['', 'À relier : suis les étapes ci-dessous'], closed: ['warn', 'Discord est fermé sur ce PC'], auth: ['warn', 'Appli enregistrée : reste à autoriser dans Discord'], error: ['warn', 'Discord refuse : ' + (d.text || 'vérifie le Client ID')], on: ['on', d.chat === false ? 'Connecté · vocal seulement, autorise à nouveau pour les messages' : d.channel ? 'Connecté · en vocal dans ' + d.channel.name : 'Connecté · pas en vocal'] }[ph] || ['', ph];
    stt.textContent = ''; stt.append(el('i', 'dot' + (T[0] ? ' ' + T[0] : '')), document.createTextNode(T[1]));
    var sec = dcBox.querySelector('#dcSecret'); sec.placeholder = dcInfo && dcInfo.secret ? 'Client Secret (déjà enregistré)' : 'Client Secret';
    dcBox.querySelector('.steps').hidden = ph === 'on';
  }
  Hub.on('discord', function () { dcPaint(); });

  /* ---------- Mes données : sauvegardes, export, import ---------- */
  var info = null;
  function fmtDate(t) { return new Date(t * 1000).toLocaleString(I18N.loc(), { dateStyle: 'long', timeStyle: 'short' }); }
  function pageData() {
    var p = $('p-data'); p.textContent = '';
    function card(title, text, btns) {
      var c = el('div', 'card'), d = el('div'), act = el('div', 'acts');
      d.append(el('b', '', title), el('small', '', text)); c.append(d);
      btns.forEach(function (b) { var x = el('button', 'pill' + (b[2] ? ' ' + b[2] : ''), b[0]); x.onclick = b[1]; act.append(x); });
      if (btns.length) c.append(act); p.append(c); return c;
    }
    card('Exporter mes réglages', 'Un fichier à garder ou à passer sur un autre PC : apparence, disposition et réglages de chaque widget.', [['Exporter', exportCfg]]);
    var file = el('input'); file.type = 'file'; file.accept = '.json,application/json'; file.hidden = true;
    file.onchange = function () { var f = file.files[0]; if (f) importCfg(f); file.value = ''; };
    card('Importer des réglages', 'Remplace les réglages actuels. Ils sont d\u2019abord sauvegardés, tu peux donc revenir en arrière.', [['Choisir un fichier…', function () { file.click(); }]]).append(file);
    card('Tout remettre à zéro', 'Apparence, disposition et réglages des widgets reviennent à l\u2019origine. Sauvegardés d\u2019abord.', [['Remettre à zéro', resetAll, 'danger']]);
    p.append(el('p', 'sec', 'Sauvegardes automatiques'));
    var box = el('div', 'list'); p.append(box);
    box.append(el('p', 'note', 'Chargement…'));
    Hub.call('hub.backups').then(function (list) {
      box.textContent = '';
      if (!list.length) { box.append(el('p', 'note', 'Aucune sauvegarde pour l\u2019instant. Le Hub en fait une au plus toutes les 10 minutes quand tu changes un réglage, et en garde 30.')); return; }
      list.forEach(function (b) {
        var r = el('div', 'item'), t = el('div'); t.append(el('b', '', fmtDate(b.time)), el('small', '', Math.max(1, Math.round(b.size / 1024)) + ' Ko'));
        var x = el('button', 'pill', 'Restaurer'); x.onclick = function () {
          if (!confirm('Revenir aux réglages du ' + fmtDate(b.time) + ' ? Les réglages actuels seront sauvegardés avant.')) return;
          Hub.call('hub.restore', { file: b.file }).then(function () { saved('Réglages restaurés'); }, function (e) { alert(e.message); });
        };
        r.append(t, x); box.append(r);
      });
    }, function (e) { box.textContent = ''; box.append(el('p', 'note', 'Liste indisponible : ' + e.message)); });
    var o = el('button', 'pill', 'Ouvrir le dossier des sauvegardes'); o.onclick = function () { Hub.call('hub.openFolder', { what: 'backups' }); }; p.append(o);
  }
  function exportCfg() {
    var blob = new Blob([JSON.stringify({ app: 'Edge Hub', version: info ? info.version : '', saved: new Date().toISOString(), config: cfg }, null, 2)], { type: 'application/json' });
    var a = el('a'); a.href = URL.createObjectURL(blob); a.download = 'edge-hub-reglages-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    saved('Fichier exporté dans Téléchargements');
  }
  function importCfg(f) {
    var r = new FileReader();
    r.onload = function () {
      var c;
      try { var j = JSON.parse(r.result); c = j && j.config ? j.config : j; } catch (e) { return alert('Ce fichier n\u2019est pas un export du Edge Hub.'); }
      if (!c || typeof c !== 'object' || Array.isArray(c) || (!c.look && !c.widgets && !c.layout)) return alert('Ce fichier n\u2019est pas un export du Edge Hub.');
      if (!confirm('Remplacer les réglages actuels par ceux de « ' + f.name + ' » ? Les réglages actuels seront sauvegardés avant.')) return;
      Hub.call('hub.backupNow').then(function () { return Hub.call('hub.setConfig', c); }).then(function () { saved('Réglages importés'); }, function (e) { alert(e.message); });
    };
    r.readAsText(f);
  }
  function resetAll() {
    if (!confirm('Tout remettre à zéro ? Les réglages actuels seront sauvegardés avant.')) return;
    Hub.call('hub.backupNow').then(function () { return Hub.call('hub.setConfig', {}); }).then(function () { saved('Réglages remis à zéro'); }, function (e) { alert(e.message); });
  }

  /* ---------- À propos ---------- */
  function pageAbout() {
    var p = $('p-about'); p.textContent = '';
    var c = el('div', 'card about'), d = el('div'), ic = el('span', 'ic big'), im = el('img'); im.src = '/ui/icon.png'; im.alt = ''; ic.append(im);
    d.append(el('b', '', 'Edge Hub'), el('small', '', 'Version ' + (info ? info.version : '…') + ' · widgets pour Corsair XENEON EDGE'));
    c.append(ic, d); p.append(c);
    function line(t, v, what) { var r = el('div', 'item'), x = el('div'); x.append(el('b', '', t), el('small', '', v)); r.append(x); if (what) { var b = el('button', 'pill', 'Ouvrir le dossier'); b.onclick = function () { Hub.call('hub.openFolder', { what: what }); }; r.append(b); } return r; }
    var l = el('div', 'list');
    if (info) l.append(line('Réglages', info.config, 'config'), line('Sauvegardes', info.backups, 'backups'), line('Journal', info.log, 'log'), line('Adresse locale', 'http://127.0.0.1:' + info.port + ' (ce PC seulement)'));
    p.append(el('p', 'sec', 'Fichiers'), l, el('p', 'sec', 'Bon à savoir'),
      el('p', 'note', 'Le Hub démarre avec Windows et reste près de l\u2019horloge. Fermer cette fenêtre ne l\u2019arrête pas : les widgets en ont besoin pour leurs réglages et pour Wave Link. Pour le quitter, clic droit sur son icône, puis « Quitter le Hub ».'),
      el('p', 'note', 'Les widgets se placent et se redimensionnent dans iCUE. Ici, tu règles leur apparence et leur contenu.'));
  }

  /* ---------- Guides : un par widget, dans la langue choisie ---------- */
  var guideSel = 'start';
  function pageGuides() {
    var p = $('p-guides'), en = I18N.lang === 'en', G = window.GUIDES || {}; p.textContent = '';
    var nav = el('div', 'gnav'), body = el('div', 'gbody'); body.setAttribute('translate', 'no');
    var keys = ['start'].concat(Object.keys(KINDS).filter(function (k) { return G[k]; }));
    keys.forEach(function (k) {
      var b = el('button', 'gitem' + (k === guideSel ? ' on' : '')), g = G[k][en ? 'en' : 'fr'];
      if (k === 'start') { var s = el('span', 'ic'); s.append(Object.assign(el('img'), { src: '/ui/icon.svg', alt: '' })); b.append(s, el('span', '', g.t)); }
      else { var i = el('span', 'ic'); i.append(Object.assign(el('img'), { src: '/w/' + KINDS[k].dir + '/resources/app-icon.svg', alt: '' })); b.append(i, el('span', '', KINDS[k].label)); }
      b.onclick = function () { guideSel = k; pageGuides(); };
      nav.append(b);
    });
    var g = (G[guideSel] || G.start)[en ? 'en' : 'fr'], K = KINDS[guideSel];
    var hd = el('div', 'ghead'), hi = el('span', 'ic big'), him = el('img'); him.alt = ''; him.src = K ? '/w/' + K.dir + '/resources/app-icon.svg' : '/ui/icon.svg'; hi.append(him);
    var ht = el('div'); ht.append(el('h2', '', K ? I18N.t(K.label) : g.t), el('p', '', g.use)); hd.append(hi, ht); body.append(hd);
    var H = en ? ['How to use it', 'Make it yours', 'Good to know'] : ['Comment l\u2019utiliser', 'Le personnaliser', 'Bon à savoir'];
    [['how', H[0]], ['custom', H[1]], ['tips', H[2]]].forEach(function (x) {
      if (!g[x[0]] || !g[x[0]].length) return;
      var sec = el('section'), ul = el(x[0] === 'how' ? 'ol' : 'ul'); sec.append(el('h3', '', x[1]));
      g[x[0]].forEach(function (t) { ul.append(el('li', '', t)); }); sec.append(ul); body.append(sec);
    });
    var acts = el('div', 'gacts');
    function act(t, f) { var b = el('button', 'pill', t); b.onclick = f; acts.append(b); }
    if (K) act(en ? 'Set up this widget' : 'Régler ce widget', function () { var it = instances().filter(function (x) { return x.kind === guideSel; })[0]; go('look'); if (it) select(it.name); });
    if (guideSel === 'discord') act(en ? 'Link Discord' : 'Relier Discord', function () { go('links'); });
    if (guideSel === 'reference') act(en ? 'Open the References folder' : 'Ouvrir le dossier Références', function () { Hub.call('hub.openFolder', { what: 'refs' }); });
    if (acts.children.length) body.append(acts);
    p.append(nav, body);
  }

  var TITLES = { guides: ['Guides', 'À quoi sert chaque widget, comment l\u2019utiliser et le personnaliser.'], look: ['Apparence', 'Appliquée en direct à tous les widgets de l\u2019Edge.'], widgets: ['Widgets', 'Ceux qui existent, et ceux posés sur l\u2019Edge en ce moment.'], links: ['Connexions', 'Les logiciels que le Hub relie aux widgets.'], data: ['Mes données', 'Sauvegardes, export et import de tes réglages.'], about: ['À propos', 'Version, fichiers et fonctionnement du Hub.'] };
  function go(pg) {
    page = pg;
    Array.from(document.querySelectorAll('.nav')).forEach(function (x) { x.classList.toggle('on', x.dataset.page === pg); });
    $('pageTitle').textContent = TITLES[pg][0]; $('pageSub').textContent = TITLES[pg][1];
    $('stage').hidden = $('mode').hidden = pg !== 'look'; $('insp').hidden = pg !== 'look'; $('app').classList.toggle('wide', pg !== 'look');
    $('p-guides').hidden = pg !== 'guides'; $('p-widgets').hidden = pg !== 'widgets'; $('p-links').hidden = pg !== 'links'; $('p-data').hidden = pg !== 'data'; $('p-about').hidden = pg !== 'about';
    if (pg === 'guides') pageGuides(); if (pg === 'widgets') pageWidgets(); if (pg === 'links') pageLinks(); if (pg === 'data') pageData(); if (pg === 'about') pageAbout(); if (pg === 'look') fit();
  }
  Array.from(document.querySelectorAll('.nav')).forEach(function (n) { n.onclick = function () { go(n.dataset.page); }; });

  /* ---------- État ---------- */
  function status() {
    var up = Hub.up(), s = wl.data.state;
    $('dHub').className = 'dot' + (up ? ' on' : ''); $('tHub').textContent = up ? 'Hub en marche' : 'Hub injoignable';
    $('dWl').className = 'dot' + (s === 'on' ? ' on' : up ? ' warn' : ''); $('tWl').textContent = s === 'on' ? 'Wave Link connecté' : 'Wave Link fermé';
    $('offline').hidden = up;
    var n = live.filter(function (w) { return !w.preview; }).length; $('nWidgets').textContent = n ? n + ' branché' + (n > 1 ? 's' : '') : '';
    if (page === 'links') pageLinks(); if (page === 'widgets') pageWidgets();
  }
  Hub.on('hub', function (up) { status(); if (up) { Hub.call('hub.getConfig').then(function (c) { cfg = c || {}; cfg.look = cfg.look || {}; cfg.widgets = cfg.widgets || {}; loaded = true; inspector(); stage(); }); Hub.call('hub.info').then(function (i) { info = i; $('foot').textContent = 'Edge Hub ' + i.version; if (page === 'about') pageAbout(); }, function () {}); Hub.call('hub.widgets').then(function (l) { live = l || []; status(); }); } });
  Hub.on('config', function (c) {
    /* Nos propres envois reviennent : on ne redessine que si quelqu'un d'autre a changé quelque chose. */
    if (JSON.stringify(c) === sentJson || JSON.stringify(c) === JSON.stringify(cfg)) return;
    cfg = c || {}; cfg.look = cfg.look || {}; cfg.widgets = cfg.widgets || {}; loaded = true; inspector(); stage();
    if (page === 'data') pageData();
  });
  Hub.on('widgets', function (l) { live = l || []; status(); });
  var wlKey = '';
  Hub.on('wl', function () {
    status();
    var k = wl.data.state + wl.data.mixes.map(function (m) { return m.name; }).join() + wl.data.channels.map(function (c) { return c.name; }).join();
    if (k !== wlKey) { wlKey = k; if (sel) inspector(); }
  });

  Hub.start(null);
  stage(); inspector(); status(); go('look');
})();
