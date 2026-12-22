/* Edge Minuteur : Pomodoro pour les sessions de dessin. Durées réglées dans iCUE, ou dans le Edge Hub s'il tourne.
   L'état (phase, heure de fin) est gardé, donc le minuteur continue si iCUE recharge le widget. */
(function () {
  'use strict';
  var $ = L.$, el = L.el;
  var DEF = { hubName: 'Minuteur', demoMode: false, focusMinutes: 25, breakMinutes: 5, longBreakMinutes: 15, sessionCount: 4, endSound: true, autoStart: false, themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  var OPT = { work: 25, short: 5, long: 15, cycles: 4, sound: true, auto: false };
  var NAMES = { work: 'Concentration', short: 'Pause', long: 'Longue pause' };
  var o = OPT, st = L.store('edge-timer');
  /* s : { phase, end (ms, si en marche), left (ms, si en pause), done (sessions finies dans le cycle) } */
  var s = { phase: 'work', end: 0, left: 0, done: 0 };
  var demo = false;
  function read() { s = { phase: 'work', end: 0, left: 0, done: 0 }; try { var saved = JSON.parse(st.get('state') || 'null'); if (saved && NAMES[saved.phase]) s = saved; } catch (e) { /* état illisible */ } }
  read();
  function keep() { if (!demo) st.set('state', JSON.stringify(s)); }
  function total(p) { return Math.max(1, Number(o[p]) || OPT[p]) * 60000; }
  function left() { return s.end ? Math.max(0, s.end - Date.now()) : (s.left || total(s.phase)); }

  function solid(d) { var x = Hub.icon(d); x.style.fill = 'currentColor'; x.style.stroke = 'none'; return x; }
  $('badge').append(Hub.icon('M9 2.5h6M12 5.5a8 8 0 1 0 0 16a8 8 0 1 0 0-16M12 9.5v4l2.5 1.5'));
  $('reset').append(Hub.icon('M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v4h4'));
  $('skip').append(solid('M16 5h2v14h-2ZM4 5v14l10-7Z'));
  Object.keys(NAMES).forEach(function (p) {
    var b = el('button', '', NAMES[p]); b.dataset.p = p; b.setAttribute('role', 'tab');
    b.onclick = function () { go(p, false); }; $('phases').append(b);
  });

  /* Petit carillon de fin (Web Audio, aucune ressource). */
  function chime() {
    if (!o.sound) return;
    try {
      var C = window.AudioContext || window.webkitAudioContext, a = new C();
      [880, 1175, 1568].forEach(function (f, i) {
        var g = a.createGain(), n = a.createOscillator(), t = a.currentTime + i * .18;
        n.type = 'sine'; n.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.18, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .9);
        n.connect(g); g.connect(a.destination); n.start(t); n.stop(t + 1);
      });
      setTimeout(function () { a.close(); }, 2000);
    } catch (e) { /* pas de son */ }
  }
  function next() {
    if (s.phase === 'work') { s.done++; var long = s.done >= (Number(o.cycles) || 4); return long ? 'long' : 'short'; }
    if (s.phase === 'long') s.done = 0;
    return 'work';
  }
  function go(p, run) { s.phase = p; s.left = 0; s.end = run ? Date.now() + total(p) : 0; keep(); paint(); }
  function finish() {
    chime();
    if (s.phase === 'work' && !demo) { var k = 'day-' + new Date().toDateString(); st.set(k, String((Number(st.get(k)) || 0) + 1)); }
    go(next(), !!o.auto);
    $('screen').classList.add('ding'); setTimeout(function () { $('screen').classList.remove('ding'); }, 1600);
  }
  $('play').onclick = function () {
    if (s.end) { s.left = left(); s.end = 0; } else { s.end = Date.now() + left(); s.left = 0; }
    keep(); paint();
  };
  $('reset').onclick = function () { go(s.phase, false); };
  $('skip').onclick = function () { go(next(), false); };

  function fmt(ms) { var t = Math.ceil(ms / 1000), m = Math.floor(t / 60), x = t % 60; return m + ':' + (x < 10 ? '0' : '') + x; }
  function paint() {
    var l = left(), k = 1 - l / total(s.phase), on = !!s.end;
    $('time').textContent = fmt(l);
    $('phase').textContent = NAMES[s.phase];
    $('arc').style.strokeDasharray = (Math.max(0, Math.min(1, k)) * 100) + ' 100';
    $('screen').classList.toggle('running', on); $('screen').dataset.phase = s.phase;
    var b = $('play'); if (b.dataset.on !== String(on)) { b.dataset.on = on; b.textContent = ''; b.append(solid(on ? 'M7 5h3.5v14H7ZM13.5 5H17v14h-3.5Z' : 'M7 4.5v15l13-7.5Z')); b.setAttribute('aria-label', on ? 'Pause' : 'Démarrer'); }
    Array.from($('phases').children).forEach(function (x) { x.classList.toggle('on', x.dataset.p === s.phase); });
    var n = Number(o.cycles) || 4, dots = $('dots');
    if (dots.children.length !== n) { dots.textContent = ''; for (var j = 0; j < n; j++) dots.append(el('i')); }
    for (var i = 0; i < n; i++) dots.children[i].className = i < s.done ? 'on' : '';
    $('sub').textContent = on ? 'En cours' : (l < total(s.phase) ? 'En pause' : '');
    var today = Number(st.get('day-' + new Date().toDateString())) || 0;
    $('today').textContent = today ? today + ' session' + (today > 1 ? 's' : '') + ' aujourd\u2019hui' : 'Aucune session aujourd\u2019hui';
  }
  function tick() { if (s.end && Date.now() >= s.end) finish(); else paint(); }
  setInterval(tick, 250);

  Hub.on('config', function () { o = Hub.opts(OPT); paint(); });
  function init() {
    var cfg = L.settings(DEF);
    OPT = { work: Number(cfg.focusMinutes) || 25, short: Number(cfg.breakMinutes) || 5, long: Number(cfg.longBreakMinutes) || 15, cycles: Number(cfg.sessionCount) || 4, sound: cfg.endSound !== false, auto: !!cfg.autoStart };
    Hub.local(cfg);
    Hub.start({ kind: 'timer', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    o = Hub.opts(OPT);
    /* La démo a son propre minuteur ; en la quittant, on retrouve le vrai. */
    if (demo && !cfg.demoMode) read();
    var enter = cfg.demoMode && !demo; demo = !!cfg.demoMode;
    if (enter) { s = { phase: 'work', end: Date.now() + total('work') * .62, left: 0, done: 2 }; }
    paint();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
