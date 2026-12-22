/* Edge Chrono : chronomètre de session de dessin, avec tours et temps total du jour.
   L'état est gardé : le chrono continue si iCUE recharge le widget. */
(function () {
  'use strict';
  var $ = L.$, el = L.el;
  var DEF = { hubName: 'Chrono', demoMode: false, showLaps: true, showTenths: false, themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  var OPT = { laps: true, tenths: false };
  var o = OPT, st = L.store('edge-chrono'), demo = false;
  /* s : { start (ms, si en marche), acc (ms accumulées), laps:[ms au tour] } ; jour : { date, ms } */
  var s = { start: 0, acc: 0, laps: [] }, day = { date: '', ms: 0 };
  function read() {
    s = { start: 0, acc: 0, laps: [] }; day = { date: '', ms: 0 };
    try { var a = JSON.parse(st.get('state') || 'null'); if (a && Array.isArray(a.laps)) s = a; var b = JSON.parse(st.get('day') || 'null'); if (b) day = b; } catch (e) { /* état illisible */ }
  }
  read();
  function keep() { if (demo) return; st.set('state', JSON.stringify(s)); st.set('day', JSON.stringify(day)); }
  function today() { return new Date().toDateString(); }
  function elapsed() { return s.acc + (s.start ? Date.now() - s.start : 0); }
  /* Ajoute au total du jour le temps écoulé depuis le dernier ajout. */
  var mark = 0;
  function bank() {
    if (day.date !== today()) day = { date: today(), ms: 0 };
    if (s.start) { var n = Date.now(); day.ms += n - (mark || n); mark = n; }
  }

  function solid(d) { var x = Hub.icon(d); x.style.fill = 'currentColor'; x.style.stroke = 'none'; return x; }
  $('badge').append(Hub.icon('M12 8v5l3 2M9 2.5h6M12 5a8 8 0 1 0 0 16 8 8 0 1 0 0-16'));
  $('reset').append(Hub.icon('M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v4h4'));
  $('lap').append(Hub.icon('M5 21V4M5 4h11l-2 4 2 4H5'));

  function fmt(ms, tenths) {
    var t = Math.floor(ms / 1000), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, x = t % 60;
    var r = h + ':' + (m < 10 ? '0' : '') + m + ':' + (x < 10 ? '0' : '') + x;
    return tenths ? r + (I18N.lang === 'en' ? '.' : ',') + Math.floor(ms % 1000 / 100) : r;
  }
  function short(ms) { var t = Math.round(ms / 60000), h = Math.floor(t / 60); return h ? h + ' h ' + (t % 60 < 10 ? '0' : '') + t % 60 : t + ' min'; }

  $('play').onclick = function () {
    bank();
    if (s.start) { s.acc = elapsed(); s.start = 0; mark = 0; } else { s.start = Date.now(); mark = s.start; }
    keep(); paint();
  };
  $('lap').onclick = function () { var e = elapsed(); if (!e) return; s.laps.unshift(e); s.laps = s.laps.slice(0, 50); keep(); paint(); };
  $('reset').onclick = function () { bank(); s = { start: 0, acc: 0, laps: [] }; mark = 0; keep(); paint(); };

  function paint() {
    var e = elapsed(), on = !!s.start;
    $('time').textContent = fmt(e, o.tenths);
    $('screen').classList.toggle('running', on);
    var pb = $('play'); if (pb.dataset.on !== String(on)) { pb.dataset.on = on; pb.textContent = ''; pb.append(solid(on ? 'M7 5h3.5v14H7ZM13.5 5H17v14h-3.5Z' : 'M7 4.5v15l13-7.5Z')); pb.setAttribute('aria-label', on ? 'Pause' : 'Démarrer'); }
    $('sub').textContent = on ? 'En cours' : (e ? 'En pause' : '');
    var tot = day.date === today() ? day.ms : 0;
    $('today').textContent = tot >= 60000 ? short(tot) + ' de dessin aujourd\u2019hui' : 'Aujourd\u2019hui : moins d\u2019une minute';
    $('screen').classList.toggle('nolaps', o.laps === false || !s.laps.length);
    $('lap').hidden = o.laps === false;
    var box = $('laps'), key = s.laps.join(); if (box.dataset.k === key) return; box.dataset.k = key; box.textContent = '';
    s.laps.forEach(function (t, i) {
      var prev = s.laps[i + 1] || 0, li = el('li');
      li.append(el('span', '', 'Tour ' + (s.laps.length - i)), el('b', 'num', fmt(t - prev)), el('small', 'num', fmt(t)));
      box.append(li);
    });
  }
  /* Gardé toutes les 5 secondes, et à chaque appui. */
  var kept = 0;
  setInterval(function () { bank(); if (s.start && Date.now() - kept > 5000) { kept = Date.now(); keep(); } paint(); }, 200);

  Hub.on('config', function () { o = Hub.opts(OPT); paint(); });
  function init() {
    var cfg = L.settings(DEF);
    bank(); keep();
    if (demo && !cfg.demoMode) read();
    demo = !!cfg.demoMode;
    if (demo) { s = { start: Date.now() - 2843000, acc: 0, laps: [2843000 - 912000, 1170000, 541000] }; day = { date: today(), ms: 9420000 }; mark = Date.now(); }
    Hub.local(cfg); Object.assign(OPT, { laps: cfg.showLaps !== false, tenths: !!cfg.showTenths });
    Hub.start({ kind: 'chrono', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    o = Hub.opts(OPT); mark = s.start ? Date.now() : 0; paint();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
