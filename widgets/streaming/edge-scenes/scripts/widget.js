/* Edge Scènes : les scènes d'OBS Studio ou de Meld Studio en tuiles, avec live, enregistrement, clip et capture.
   En automatique, on écoute les deux et on garde le premier qui répond.
   Meld ne donne pas l'heure de départ du live : on la note au passage et on la garde (localStorage). OBS donne la durée. */
(function () {
  'use strict';
  var $ = L.$, el = L.el;
  var DEF = { hubName: 'Scenes', demoMode: false, streamApp: 'auto', obsPassword: '', showControls: true, twoTapLive: true, verticalScenes: false, columnCount: '0', themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  var OPT = { vertical: false, controls: true, confirmLive: true, cols: 0 };
  var o = OPT, cfg = {}, demo = null, st = L.store('edge-scenes'), liveSince = Number(st.get('liveSince')) || 0, armed = 0, armTimer = 0, was = false;
  var APP = { obs: 'OBS Studio', meld: 'Meld Studio' }, use = 'auto', link = '', key = '';
  var meld = L.meld({ onChange: change }), obs = L.obs({ onChange: change });
  /* Un ordre par logiciel. Clip dans OBS = le tampon de relecture ; capture = son raccourci, rangée avec les vidéos. */
  var DO = {
    meld: { scene: ['showScene', function (id) { return [id]; }], live: ['toggleStream'], rec: ['toggleRecord'], clip: ['sendCommand', ['meld.recordClip']], shot: ['sendCommand', ['meld.screenshot']] },
    obs: { scene: ['SetCurrentProgramScene', function (id) { return { sceneName: id }; }], live: ['ToggleStream'], rec: ['ToggleRecord'], clip: ['SaveReplayBuffer'], shot: ['TriggerHotkeyByName', { hotkeyName: 'OBSBasic.Screenshot' }] }
  };

  $('badge').append(Hub.icon('M3.5 6.5h17v11h-17ZM8 20.5h8M12 17.5v3'));
  function change() {
    var m = meld.state(), b = obs.state();
    if (use !== 'auto') link = use;
    else if (!(link === 'obs' ? b.ok : link === 'meld' && m.ok)) link = b.ok ? 'obs' : m.ok ? 'meld' : b.auth ? 'obs' : '';
    render();
  }
  function state() {
    if (demo) return demo;
    if (link) return link === 'obs' ? obs.state() : meld.state();
    return { ok: false, retry: Math.min(meld.state().retry, obs.state().retry), scenes: [] };
  }
  function empty(s, k) {
    var app = APP[link], e = el('p', 'empty'), t, d;
    if (s.auth) { t = s.auth === 'bad' ? 'Mot de passe refusé par OBS' : 'OBS demande un mot de passe'; d = 'Copie-le depuis OBS (Outils > Paramètres du serveur WebSocket) dans les réglages iCUE du widget.'; }
    else if (link === 'obs') { t = k === 'wait' ? 'Connexion à OBS…' : 'OBS Studio introuvable'; d = 'Ouvre OBS Studio et active son serveur WebSocket (menu Outils).'; }
    else if (app) { t = k === 'wait' ? 'Connexion à Meld…' : 'Meld Studio introuvable'; d = 'Ouvre Meld Studio : tes scènes apparaîtront ici.'; }
    else { t = k === 'wait' ? 'Connexion…' : 'Aucun logiciel de stream trouvé'; d = 'Ouvre OBS Studio ou Meld Studio : tes scènes apparaîtront ici.'; }
    e.append(el('b', '', t), document.createTextNode(d)); return e;
  }
  function act(btn, what, id, demoFn) {
    if (demo) { if (demoFn) demoFn(); L.flash(btn, true); return render(); }
    if (!link) return L.flash(btn, false);
    var c = DO[link][what], a = typeof c[1] === 'function' ? c[1](id) : c[1];
    (link === 'obs' ? obs : meld).call(c[0], a).then(function () { L.flash(btn, true); }, function () { L.flash(btn, false); });
  }
  function render() {
    var s = state(), screen = $('screen');
    if (s.ok) was = true;
    if (s.streaming && !liveSince) { liveSince = Date.now(); if (!demo) st.set('liveSince', String(liveSince)); }
    if (s.streaming && s.since) liveSince = s.since;
    if (!s.streaming && liveSince && s.ok) { liveSince = 0; if (!demo) st.set('liveSince', null); }
    var k = demo ? 'demo' : s.ok ? 'on' : s.auth ? 'alert' : s.retry > 1 ? (was ? 'alert' : 'off') : 'wait';
    $('dot').className = 'dot ' + k;
    $('sub').textContent = { demo: 'Démo', on: APP[link], alert: s.auth ? 'Mot de passe' : 'Connexion perdue', off: link === 'obs' ? 'OBS fermé' : link ? 'Meld fermé' : 'Hors ligne', wait: 'Connexion…' }[k];

    var scenes = s.scenes.filter(function (x) { return !x.vertical || o.vertical; }), grid = $('grid');
    var n = scenes.length || 1, cols = Number(o.cols) || 0;
    if (!cols) cols = Hub.cols(n, grid.clientWidth || screen.clientWidth, grid.clientHeight || screen.clientHeight, 1.8);
    grid.style.setProperty('--cols', cols);
    if (!L.same(grid, s.ok ? scenes.map(function (x) { return x.id + x.name; }) : ['~' + k + link + (s.auth || '')])) {
      if (!s.ok) grid.append(empty(s, k));
      else if (!scenes.length) grid.append(el('p', 'empty', 'Aucune scène pour le moment.'));
      scenes.forEach(function (sc) {
        var b = L.tile(sc.name, 'tile scene'); b.dataset.id = sc.id; b.append(el('small', 'air', 'À l’antenne'));
        b.onclick = function () { act(b, 'scene', sc.id, function () { demo.scenes.forEach(function (x) { x.current = x.id === sc.id; }); }); };
        grid.append(b);
      });
    }
    var cur = {}; scenes.forEach(function (x) { cur[x.id] = x.current; });
    Array.from(grid.children).forEach(function (b) { if (!b.dataset.id) return; var on = !!cur[b.dataset.id]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });

    $('ctl').hidden = o.controls === false;
    ['bLive', 'bRec', 'bClip', 'bShot'].forEach(function (id) { $(id).disabled = !s.ok; });
    if (link === 'obs' && !demo) $('bClip').disabled = !s.replay;   // tampon de relecture arrêté : rien à garder
    $('bLive').classList.toggle('off', s.streaming && !armed); $('bLive').classList.toggle('on', !!armed);
    $('bRec').classList.toggle('off', s.recording); $('bRec').textContent = s.recording ? 'Arrêter REC' : 'REC';
    $('recChip').classList.toggle('on', s.recording);
    tick();
  }
  function tick() {
    var s = state(), sec = s.streaming && liveSince ? Math.max(0, (Date.now() - liveSince) / 1000 | 0) : -1;
    $('liveChip').classList.toggle('on', !!s.streaming);
    $('liveTxt').textContent = s.streaming ? 'EN LIVE' + (sec >= 0 ? ' · ' + L.clock(sec) : '') : 'HORS LIGNE';
    $('bLive').textContent = armed ? (s.streaming ? 'Toucher encore pour couper' : 'Toucher encore pour lancer') : s.streaming ? 'Couper le live' : 'Lancer le live';
  }
  setInterval(tick, 500);
  /* Le live se lance ou se coupe en deux appuis (réglable dans iCUE), pour éviter un faux contact. */
  $('bLive').onclick = function () {
    var b = this, s = state();
    if (o.confirmLive !== false && !armed) { armed = 1; clearTimeout(armTimer); armTimer = setTimeout(function () { armed = 0; render(); }, 3000); return render(); }
    armed = 0; clearTimeout(armTimer);
    act(b, 'live', 0, function () { demo.streaming = !s.streaming; if (!s.streaming) liveSince = 0; });
    render();
  };
  $('bRec').onclick = function () { var s = state(); act(this, 'rec', 0, function () { demo.recording = !s.recording; }); };
  $('bClip').onclick = function () { act(this, 'clip'); };
  $('bShot').onclick = function () { act(this, 'shot'); };
  addEventListener('resize', function () { $('grid').dataset.k = ''; render(); });

  function demoState() {
    return { ok: true, retry: 0, streaming: true, recording: false, gains: {}, tracks: [],
      scenes: ['🎨 Dessin', '💬 Discussion', '☕ Pause', '🎮 Jeu', '🌙 Fin du live', 'Vertical'].map(function (n, i) { return { id: 's' + i, name: n, current: i === 0, vertical: i === 5 }; }) };
  }
  Hub.on('config', function () { o = Hub.opts(OPT); $('grid').dataset.k = ''; render(); });
  function init() {
    cfg = L.settings(DEF);
    Hub.local(cfg); Object.assign(OPT, { controls: cfg.showControls !== false, confirmLive: cfg.twoTapLive !== false, vertical: !!cfg.verticalScenes, cols: Number(cfg.columnCount) || 0 });
    Hub.start({ kind: 'scenes', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    o = Hub.opts(OPT);
    if (cfg.demoMode) { key = ''; meld.stop(); obs.stop(); if (!demo) { demo = demoState(); liveSince = Date.now() - 4321000; } }
    else {
      if (demo) { demo = null; liveSince = Number(st.get('liveSince')) || 0; }
      /* Seuls le logiciel et le mot de passe demandent une nouvelle connexion ; les autres réglages redessinent. */
      var k = [cfg.streamApp, cfg.obsPassword].join('|');
      if (k === key) { $('grid').dataset.k = ''; return render(); }
      key = k; use = APP[cfg.streamApp] ? cfg.streamApp : 'auto'; link = use === 'auto' ? '' : use; was = false;
      if (use === 'obs') meld.stop(); else meld.start(13376);
      if (use === 'meld') obs.stop(); else obs.start(4455, String(cfg.obsPassword || ''));
    }
    $('grid').dataset.k = ''; render();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
