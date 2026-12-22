/* Edge Mon PC : jusqu'à quatre capteurs d'iCUE en anneaux (plugin Sensors 1.0).
   Les capteurs se choisissent dans les réglages du widget dans iCUE, comme le style et les plages ;
   si le Edge Hub tourne, ses réglages passent devant. */
(function () {
  'use strict';
  var $ = L.$, el = L.el;
  var DEF = { hubName: 'Mon PC', demoMode: false, sensor1: '', sensor2: '', sensor3: '', sensor4: '', gaugeStyle: 'rings', topTemperature: 100, topSpeed: 3000, topPower: 450, themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  /* Plages des anneaux selon l'unité : maxTemp en °C, maxRpm en tr/min, maxWatt en W. */
  var OPT = { style: 'rings', maxTemp: 100, maxRpm: 3000, maxWatt: 450 };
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
  function build() {
    var box = $('gauges'); box.textContent = ''; box.className = 'gauges ' + (o.style === 'bars' ? 'bars' : 'rings') + ' n' + list.length;
    if (!list.length) { var e = el('p', 'empty'); e.append(el('b', '', 'Aucun capteur'), document.createTextNode(P ? 'Choisis jusqu’à quatre capteurs dans les réglages du widget dans iCUE.' : 'Les capteurs du PC n’arrivent que dans iCUE.')); box.append(e); return; }
    list.forEach(function (s) {
      var g = el('div', 'gauge'), NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 120 120'); svg.setAttribute('class', 'ring');
      ['bg', 'fg'].forEach(function (k) { var c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', 60); c.setAttribute('cy', 60); c.setAttribute('r', 50); c.setAttribute('class', k); c.setAttribute('pathLength', 100); svg.append(c); });
      var val = el('div', 'val'), num = el('b', 'num'), unit = el('small'), bar = el('div', 'bar'), lab = el('div', 'lab');
      val.append(num, unit); bar.append(el('i')); lab.append(el('b', '', s.name || 'Capteur'), el('span', '', s.device || ''));
      g.append(svg, val, bar, lab); s.g = g; s.num = num; s.unit_ = unit; box.append(g);
    });
    paint();
  }
  function paint() {
    list.forEach(function (s) {
      if (!s.g) return;
      var r = ratio(s), d = shown(s), k = r === null ? 0 : Math.max(0, Math.min(1, r));
      s.num.textContent = d.n; s.unit_.textContent = d.u;
      s.g.style.setProperty('--k', k); s.g.classList.toggle('hot', r !== null && r > .85); s.g.classList.toggle('noring', r === null);
    });
    $('sub').textContent = cfg.demoMode || !P ? 'Démo' : '';
  }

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
      list = DEMO.map(function (d) { return Object.assign({}, d); }); build();
      demoT = setInterval(function () { list.forEach(function (s) { s.value = Math.max(1, s.value * (1 + (Math.random() - .5) * .08)); }); paint(); }, 3000);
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

  Hub.on('config', function () { var b = o.style; o = Hub.opts(OPT); if (b !== o.style) build(); else paint(); });
  function init() {
    cfg = L.settings(DEF);
    OPT = { style: cfg.gaugeStyle, maxTemp: Number(cfg.topTemperature) || 100, maxRpm: Number(cfg.topSpeed) || 3000, maxWatt: Number(cfg.topPower) || 450 };
    Hub.local(cfg);
    Hub.start({ kind: 'pc', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    o = Hub.opts(OPT); load();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  window.pluginSensorsdataproviderEvents = { onInitialized: function () { if (!P) load(); } };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
