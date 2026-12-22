/* Edge Courbes : jusqu'à quatre capteurs d'iCUE en courbes sur les dernières minutes (plugin Sensors 1.0).
   Les capteurs se choisissent dans les réglages du widget dans iCUE, comme la durée et les plages. */
(function () {
  'use strict';
  var $ = L.$, el = L.el;
  var DEF = { hubName: 'Courbes', demoMode: false, sensor1: '', sensor2: '', sensor3: '', sensor4: '', timeSpan: '5', scaleMode: 'fixed', fillCurve: true, topTemperature: 100, topSpeed: 3000, topPower: 450, themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  /* Plages des anneaux selon l'unité : maxTemp en °C, maxRpm en tr/min, maxWatt en W. */
  var OPT = { minutes: 5, scale: 'fixed', fill: true, maxTemp: 100, maxRpm: 3000, maxWatt: 450 };
  var cfg = {}, o = OPT, P = null, req = 0, waits = {}, list = [], demoT = 0, pollT = 0;
  var DEMO = [{ name: 'Processeur', device: 'Température', unit: '°C', value: 58 }, { name: 'Carte graphique', device: 'Charge', unit: '%', value: 71 },
    { name: 'Ventilateurs', device: 'Vitesse', unit: 'RPM', value: 1140 }, { name: 'Pompe', device: 'Vitesse', unit: 'RPM', value: 2400 }];

  $('badge').append(Hub.icon('M6 6h12v12H6Z|M9 2.5v3M15 2.5v3M9 18.5v3M15 18.5v3M2.5 9h3M2.5 15h3M18.5 9h3M18.5 15h3'));
  function ratio(s) {
    var u = String(s.unit || '').toLowerCase(), v = Number(s.value) || 0;
    if (u.indexOf('%') >= 0) return v / 100;
    if (u.indexOf('c') >= 0 && u.indexOf('°') >= 0 || u === 'c') return (v - 20) / (o.maxTemp - 20);
    if (u.indexOf('f') >= 0 && u.indexOf('°') >= 0) return (v - 68) / (o.maxTemp * 1.8 + 32 - 68);
    if (u.indexOf('rpm') >= 0) return v / o.maxRpm;
    if (u === 'w') return v / o.maxWatt;
    return null;
  }
  function shown(s) {
    var v = Number(s.value), u = String(s.unit || '');
    if (!isFinite(v)) return { n: '–', u: '' };
    if (/rpm/i.test(u)) return { n: Math.round(v).toLocaleString(I18N.loc()), u: 'tr/min' };
    return { n: (Math.abs(v) < 10 && v % 1 ? v.toLocaleString(I18N.loc(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : Math.round(v)), u: u === 'C' ? '°C' : u };
  }
  /* Historique de chaque capteur : un point toutes les 2 secondes, gardé sur la durée choisie. */
  var NS = 'http://www.w3.org/2000/svg';
  function sample() { var t = Date.now(), keep = (Number(o.minutes) || 5) * 60000; list.forEach(function (s) { var v = Number(s.value); if (!isFinite(v)) return; s.h = (s.h || []).filter(function (p) { return t - p[0] <= keep; }); s.h.push([t, v]); }); }
  function range(s) {
    var u = String(s.unit || '').toLowerCase(), vs = (s.h || []).map(function (p) { return p[1]; });
    if (o.scale !== 'auto') {
      if (u.indexOf('%') >= 0) return [0, 100];
      if (u.indexOf('°') >= 0 && u.indexOf('f') >= 0) return [68, o.maxTemp * 1.8 + 32];
      if (u.indexOf('°') >= 0 || u === 'c') return [20, o.maxTemp];
      if (u.indexOf('rpm') >= 0) return [0, o.maxRpm];
      if (u === 'w') return [0, o.maxWatt];
    }
    var lo = Math.min.apply(0, vs), hi = Math.max.apply(0, vs), pad = Math.max((hi - lo) * .15, Math.abs(hi) * .02, 1);
    return [lo - pad, hi + pad];
  }
  function build() {
    var box = $('plots'); box.textContent = ''; box.className = 'plots n' + list.length;
    if (!list.length) { var e = el('p', 'empty'); e.append(el('b', '', 'Aucun capteur'), document.createTextNode(P ? 'Choisis jusqu\u2019à quatre capteurs dans les réglages du widget dans iCUE.' : 'Les capteurs du PC n\u2019arrivent que dans iCUE.')); box.append(e); return; }
    var w = box.clientWidth || 800, hh = box.clientHeight || 400;
    box.style.setProperty('--cols', Hub.cols(list.length, w, hh, 2));
    list.forEach(function (s, i) {
      var g = el('div', 'plot c' + i), top = el('div', 'top'), lab = el('div', 'lab'), val = el('div', 'val'), num = el('b', 'num'), unit = el('small');
      lab.append(el('b', '', s.name || 'Capteur'), el('span', '', s.device || '')); val.append(num, unit); top.append(lab, val);
      var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 1000 300'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('class', 'chart');
      var area = document.createElementNS(NS, 'path'), line = document.createElementNS(NS, 'path'); area.setAttribute('class', 'area'); line.setAttribute('class', 'line');
      svg.append(area, line);
      var foot = el('div', 'foot num'); g.append(top, svg, foot);
      s.g = g; s.num = num; s.unit_ = unit; s.area = area; s.line = line; s.foot = foot; box.append(g);
    });
    paint();
  }
  function paint() {
    var now = Date.now(), win = (Number(o.minutes) || 5) * 60000;
    list.forEach(function (s) {
      if (!s.g) return;
      var d = shown(s); s.num.textContent = d.n; s.unit_.textContent = d.u;
      var h = s.h || [], r = range(s), k = ratio(s);
      s.g.classList.toggle('hot', k !== null && k > .85);
      if (h.length < 2) { s.line.setAttribute('d', ''); s.area.setAttribute('d', ''); s.foot.textContent = ''; return; }
      var pts = h.map(function (p) { var x = 1000 - (now - p[0]) / win * 1000, y = 300 - Math.max(0, Math.min(1, (p[1] - r[0]) / (r[1] - r[0]))) * 290 - 5; return x.toFixed(1) + ',' + y.toFixed(1); });
      var dl = 'M' + pts.join('L'); s.line.setAttribute('d', dl);
      s.area.setAttribute('d', o.fill === false ? '' : dl + 'L' + pts[pts.length - 1].split(',')[0] + ',300L' + pts[0].split(',')[0] + ',300Z');
      var vs = h.map(function (p) { return p[1]; }), mn = shown({ value: Math.min.apply(0, vs), unit: s.unit }), mx = shown({ value: Math.max.apply(0, vs), unit: s.unit });
      s.foot.textContent = 'Min ' + mn.n + ' · Max ' + mx.n + ' · ' + (Number(o.minutes) || 5) + ' min';
    });
    $('sub').textContent = cfg.demoMode || !P ? 'Démo' : '';
  }
  setInterval(function () { sample(); paint(); }, 2000);
  window.addEventListener('resize', function () { if (list.length) build(); });

  /* ---------- Plugin Sensors d'iCUE (réponses asynchrones par numéro de demande) ---------- */
  function ask(method, id) {
    return new Promise(function (ok) {
      var r = ++req, t = setTimeout(function () { delete waits[r]; ok(undefined); }, 4000);
      waits[r] = function (v) { clearTimeout(t); ok(v); };
      try { P[method](r, id); } catch (e) { clearTimeout(t); delete waits[r]; ok(undefined); }
    });
  }
  function connect() {
    if (P) return true;
    var p = window.plugins && window.plugins.Sensorsdataprovider; if (!p) return false;
    P = p;
    P.asyncResponse.connect(function (rid, v) { var f = waits[rid]; if (f) { delete waits[rid]; f(v); } });
    if (P.sensorValueChanged) P.sensorValueChanged.connect(function (sid, v) { list.forEach(function (s) { if (s.id === sid) s.value = v; }); paint(); });
    return true;
  }
  var turn = 0;
  async function load() {
    clearInterval(demoT); clearInterval(pollT); var mine = ++turn;
    if (cfg.demoMode || !connect()) {
      list = DEMO.map(function (d) { var x = Object.assign({}, d), t = Date.now(), v = d.value; x.h = []; for (var i = 150; i >= 0; i--) { v = Math.max(1, v * (1 + (Math.random() - .5) * .06) + (d.value - v) * .08); x.h.push([t - i * 2000, v]); } x.value = v; return x; }); build();
      demoT = setInterval(function () { list.forEach(function (s) { s.value = Math.max(1, s.value * (1 + (Math.random() - .5) * .06)); }); }, 2000);
      return;
    }
    var ids = [cfg.sensor1, cfg.sensor2, cfg.sensor3, cfg.sensor4].filter(function (x) { return x; });
    var got = await Promise.all(ids.map(async function (id) {
      var r = await Promise.all([ask('getSensorName', id), ask('getSensorDeviceName', id), ask('getSensorUnits', id), ask('getSensorValue', id)]);
      return { id: id, name: r[0], device: r[1], unit: r[2], value: r[3] };
    }));
    if (mine !== turn) return;
    list = got; build();
    /* Au cas où iCUE n'envoie pas les changements : relecture toutes les 2 secondes. */
    pollT = setInterval(function () { list.forEach(async function (s) { var v = await ask('getSensorValue', s.id); if (v !== undefined) { s.value = v; paint(); } }); }, 2000);
  }

  var lastKey = null;
  function init() {
    cfg = L.settings(DEF);
    Hub.local(cfg); Object.assign(OPT, { minutes: Number(cfg.timeSpan) || 5, scale: String(cfg.scaleMode), fill: cfg.fillCurve !== false, maxTemp: Number(cfg.topTemperature) || 100, maxRpm: Number(cfg.topSpeed) || 3000, maxWatt: Number(cfg.topPower) || 450 });
    Hub.start({ kind: 'graph', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    o = Hub.opts(OPT);
    /* Mêmes capteurs : on garde l'historique et on redessine. */
    var k = [cfg.sensor1, cfg.sensor2, cfg.sensor3, cfg.sensor4, cfg.demoMode].join('|'); if (k !== lastKey) { lastKey = k; load(); } else paint();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  window.pluginSensorsdataproviderEvents = { onInitialized: function () { if (!P) load(); } };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
