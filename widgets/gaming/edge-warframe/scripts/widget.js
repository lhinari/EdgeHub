/* Edge Warframe : cycles des mondes ouverts, fissures, Baro Ki'Teer et sortie, par api.warframestat.us.
   Les cycles sont recalculés ici à partir de leurs durées connues : les comptes à rebours restent justes
   même quand le service a quelques minutes de retard. */
(function () {
  'use strict';
  var $ = L.$, el = L.el;
  var DEF = { hubName: 'Warframe', demoMode: false, gamePlatform: 'pc', showCetus: true, showVallis: true, showCambion: true, showDuviri: true, showEarth: true, themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  var OPT = { platform: 'pc', cycles: ['cetus', 'vallis', 'cambion', 'duviri', 'earth'] };
  var M = 60000;
  var CYCLES = {
    cetus: { name: 'Plaines d’Eidolon', key: 'cetusCycle', states: [['day', 'Jour', 100 * M, 'day'], ['night', 'Nuit', 50 * M, 'night']] },
    vallis: { name: 'Vallée Orbis', key: 'vallisCycle', states: [['warm', 'Chaud', 400000, 'day'], ['cold', 'Froid', 1200000, 'night']] },
    cambion: { name: 'Gouffre de Cambion', key: 'cambionCycle', states: [['fass', 'Fass', 100 * M, 'day'], ['vome', 'Vome', 50 * M, 'night']] },
    duviri: { name: 'Duviri', key: 'duviriCycle', states: [['sorrow', 'Tristesse', 120 * M, 'm1'], ['fear', 'Peur', 120 * M, 'm2'], ['joy', 'Joie', 120 * M, 'day'], ['anger', 'Colère', 120 * M, 'm3'], ['envy', 'Envie', 120 * M, 'm4']] },
    earth: { name: 'Terre', key: 'earthCycle', states: [['day', 'Jour', 240 * M, 'day'], ['night', 'Nuit', 240 * M, 'night']] }
  };
  var TIERS = ['Lith', 'Meso', 'Neo', 'Axi', 'Requiem', 'Omnia'];
  var o = OPT, cfg = {}, ws = null, got = 0, timer = 0;

  $('badge').append(Hub.icon('M12 3 20.5 12 12 21 3.5 12ZM12 7.5 16.5 12 12 16.5 7.5 12Z'));
  function dur(ms) {
    var t = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(t / 86400), h = Math.floor(t % 86400 / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
    if (d) return d + ' j ' + h + ' h';
    if (h) return h + ' h ' + String(m).padStart(2, '0');
    return m + ' min ' + String(s).padStart(2, '0');
  }
  /* Fait avancer un cycle jusqu'à maintenant. */
  function cycle(id, now) {
    var C = CYCLES[id], src = ws && ws[C.key]; if (!src) return null;
    var i = C.states.findIndex(function (s) { return s[0] === src.state; }); if (i < 0) i = 0;
    var end = new Date(src.expiry).getTime(); if (!isFinite(end)) return null;
    var guard = 0;
    while (end <= now && guard++ < 500) { i = (i + 1) % C.states.length; end += C.states[i][2]; }
    var nx = C.states[(i + 1) % C.states.length];
    return { name: C.name, label: C.states[i][1], tone: C.states[i][3], left: end - now, next: nx[1] };
  }
  function paintCycles(now) {
    var box = $('cycles'); box.textContent = '';
    (o.cycles || []).forEach(function (id) {
      if (!CYCLES[id]) return; var c = cycle(id, now); if (!c) return;
      var d = el('div', 'cy tone-' + c.tone), st = el('div', 'st');
      st.append(el('i'), el('b', '', c.label));
      d.append(el('small', '', c.name), st, el('span', 'left num', dur(c.left)), el('span', 'nx', 'puis ' + c.next));
      box.append(d);
    });
  }
  function paintInfo(now) {
    var f = (ws.fissures || []).filter(function (x) { return new Date(x.expiry).getTime() > now; });
    var tiers = $('tiers'); tiers.textContent = '';
    TIERS.forEach(function (t) {
      var n = f.filter(function (x) { return x.tier === t && !x.isStorm; });
      if (!n.length) return;
      var hard = n.filter(function (x) { return x.isHard; }).length, c = el('span', 'tier');
      c.append(el('b', '', t)); if (n.length - hard) c.append(el('span', 'num', String(n.length - hard)));
      if (hard) c.append(el('span', 'hard num', '+' + hard));
      tiers.append(c);
    });
    var storms = f.filter(function (x) { return x.isStorm; }).length, hardAll = f.filter(function (x) { return x.isHard; }).length;
    $('fissExtra').textContent = f.length ? (hardAll ? hardAll + ' en Route de l’Acier' : '') + (hardAll && storms ? ' · ' : '') + (storms ? storms + (storms > 1 ? ' tempêtes du Néant' : ' tempête du Néant') : '') : 'Aucune fissure pour l’instant';
    var b = ws.voidTrader, baro = $('baro'), where = $('baroWhere');
    if (b) {
      var a = new Date(b.activation).getTime(), e = new Date(b.expiry).getTime();
      if (now < a) { baro.textContent = 'Dans ' + dur(a - now); where.textContent = b.location || ''; $('baroBox').classList.remove('here'); }
      else if (now < e) { baro.textContent = 'Là encore ' + dur(e - now); where.textContent = b.location || ''; $('baroBox').classList.add('here'); }
      else { baro.textContent = 'Parti'; where.textContent = ''; }
    }
    var s = ws.sortie, ol = $('sortie'); ol.textContent = '';
    if (s && s.variants) {
      s.variants.forEach(function (v) { var li = el('li'); li.append(el('b', '', v.missionType || ''), el('span', '', (v.node || '').replace(/\s*\(.*\)$/, ''))); ol.append(li); });
      $('sortieLeft').textContent = 'Fin dans ' + dur(new Date(s.expiry).getTime() - now);
    }
  }
  function tick() {
    var now = Date.now();
    if (ws) { paintCycles(now); paintInfo(now); }
    clearTimeout(tick.t); tick.t = setTimeout(tick, 1000);
  }
  var turn = 0;
  async function load() {
    clearTimeout(timer); timer = setTimeout(load, 120000);
    if (cfg.demoMode) { ws = demo(); got = Date.now(); $('sub').textContent = 'Démo'; return tick(); }
    var mine = ++turn;
    try {
      var r = await fetch('https://api.warframestat.us/' + encodeURIComponent(o.platform || 'pc') + '/?language=' + I18N.lang);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      var j = await r.json(); if (mine !== turn) return;
      ws = j; got = Date.now();
      $('sub').textContent = 'à ' + new Date().toLocaleTimeString(I18N.loc(), { hour: '2-digit', minute: '2-digit' }); $('screen').classList.remove('err');
      tick();
    } catch (e) {
      if (mine !== turn) return;
      $('screen').classList.add('err'); $('sub').textContent = ws ? 'Hors ligne, données de ' + new Date(got).toLocaleTimeString(I18N.loc(), { hour: '2-digit', minute: '2-digit' }) : 'Hors ligne, nouvel essai bientôt';
      if (!ws) { var c = $('cycles'); c.textContent = ''; var p = el('p', 'empty'); p.append(el('b', '', 'Pas de données'), document.createTextNode('api.warframestat.us ne répond pas.')); c.append(p); }
      clearTimeout(timer); timer = setTimeout(load, 60000);
    }
  }
  function demo() {
    var n = Date.now(), iso = function (ms) { return new Date(n + ms).toISOString(); };
    var fiss = []; TIERS.forEach(function (t, i) { for (var k = 0; k < 6 - i % 3; k++) fiss.push({ tier: t, expiry: iso(40 * M), isHard: k === 0, isStorm: false }); });
    fiss.push({ tier: 'Neo', expiry: iso(30 * M), isStorm: true });
    return { cetusCycle: { state: 'day', expiry: iso(37 * M) }, vallisCycle: { state: 'cold', expiry: iso(12 * M) }, cambionCycle: { state: 'fass', expiry: iso(37 * M) },
      duviriCycle: { state: 'joy', expiry: iso(64 * M) }, earthCycle: { state: 'night', expiry: iso(130 * M) }, fissures: fiss,
      voidTrader: { activation: iso(6.2 * 864e5), expiry: iso(8.2 * 864e5), location: 'Relais Kronia (Saturne)' },
      sortie: { expiry: iso(15 * 36e5), variants: [{ missionType: 'Perturbation', node: 'Berehynia (Sedna)' }, { missionType: 'Survie', node: 'Hydron (Sedna)' }, { missionType: 'Assassinat', node: 'Merrow (Sedna)' }] } };
  }

  var lastKey = '';
  function init() {
    cfg = L.settings(DEF);
    Hub.local(cfg); Object.assign(OPT, { platform: String(cfg.gamePlatform), cycles: [['cetus', cfg.showCetus], ['vallis', cfg.showVallis], ['cambion', cfg.showCambion], ['duviri', cfg.showDuviri], ['earth', cfg.showEarth]].filter(function (x) { return x[1] !== false; }).map(function (x) { return x[0]; }) });
    Hub.start({ kind: 'warframe', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    o = Hub.opts(OPT); var k = [o.platform, cfg.demoMode].join('|'); if (k !== lastKey) { lastKey = k; load(); } else if (ws) tick();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
