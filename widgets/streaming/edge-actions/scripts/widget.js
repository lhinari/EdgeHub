/* Edge Actions : les actions d'un groupe Streamer.bot (« Edge » par défaut) en tuiles tactiles.
   Un emoji en tête du nom de l'action devient l'icône de la tuile (« 🎉 Confettis »). */
(function () {
  'use strict';
  var $ = L.$, el = L.el;
  var DEF = { hubName: 'Actions', sbPassword: '', demoMode: false, actionGroup: 'Edge', customTitle: '', columnCount: '0', themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  var OPT = { group: 'Edge', cols: 0, title: '' };
  var o = OPT, cfg = {}, key = '', all = [];
  var sb = L.streamerbot({ onChange: render, onReady: load });

  $('badge').append(Hub.icon('M13 2.5 4.5 13.5H12l-1 8 8.5-11H12Z'));
  function load() { sb.request({ request: 'GetActions' }).then(function (r) { all = r.actions || []; render(); }).catch(function () {}); }
  /* Actions ajoutées ou renommées dans Streamer.bot : relues chaque minute. */
  setInterval(function () { if (!cfg.demoMode && sb.data.state === 'on') load(); }, 60000);
  function render() {
    var k = cfg.demoMode ? 'demo' : sb.data.state;
    $('dot').className = 'dot ' + k;
    $('sub').textContent = { demo: 'Démo', on: 'Streamer.bot', alert: 'Connexion perdue', off: 'Streamer.bot fermé', wait: 'Connexion…', auth: sb.data.text || 'Mot de passe refusé' }[k] || '';
    $('title').textContent = o.title || o.group || 'Actions';
    var g = String(o.group || '').trim().toLowerCase(), on = all.filter(function (a) { return a.enabled !== false; });
    var list = g ? on.filter(function (a) { return String(a.group || '').toLowerCase() === g; }) : on;
    var grid = $('grid'), screen = $('screen'), n = list.length || 1, cols = Number(o.cols) || 0;
    if (!cols) cols = Hub.cols(n, grid.clientWidth || screen.clientWidth, grid.clientHeight || screen.clientHeight, 1.4);
    grid.style.setProperty('--cols', cols);
    if (L.same(grid, list.length ? list.map(function (a) { return a.id + a.name; }).concat(cols) : ['~' + on.length + g + k])) return;
    if (!list.length) {
      var e = el('p', 'empty');
      if (k === 'on' || k === 'demo') e.append(el('b', '', on.length ? 'Groupe « ' + (o.group || '') + ' » vide' : 'Aucune action'), document.createTextNode(on.length ? 'Dans Streamer.bot, range des actions dans ce groupe : elles deviendront des boutons ici. Le groupe se choisit dans les réglages iCUE du widget.' : 'Crée des actions dans Streamer.bot.'));
      else e.append(el('b', '', k === 'auth' ? 'Mot de passe' : 'Streamer.bot introuvable'), document.createTextNode(k === 'auth' ? 'Saisis le mot de passe WebSocket dans les réglages iCUE du widget.' : 'Ouvre Streamer.bot et lance son serveur WebSocket (port 8080).'));
      grid.append(e); return;
    }
    list.forEach(function (a) {
      var b = L.tile(a.name, 'tile');
      b.onclick = function () {
        if (cfg.demoMode) return L.flash(b, true);
        sb.request({ request: 'DoAction', action: { id: a.id, name: a.name } }).then(function (r) { L.flash(b, r.status === 'ok'); }, function () { L.flash(b, false); });
      };
      grid.append(b);
    });
  }
  addEventListener('resize', function () { $('grid').dataset.k = ''; render(); });

  Hub.on('config', function () { o = Hub.opts(OPT); render(); });
  function init() {
    cfg = L.settings(DEF);
    Hub.local(cfg); Object.assign(OPT, { group: String(cfg.actionGroup), title: String(cfg.customTitle), cols: Number(cfg.columnCount) || 0 });
    Hub.start({ kind: 'actions', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    o = Hub.opts(OPT);
    var k = [cfg.sbPassword, cfg.demoMode].join('|');
    if (k !== key) {
      key = k; all = [];
      if (cfg.demoMode) { sb.stop(); all = ['🎉 Confettis', '💧 Hydratation', '📸 Capture du dessin', '🎵 Musique calme', '⏱️ Pause 5 min', '🌸 Ambiance douce', '❄️ Ambiance froide', '👋 Fin du live'].map(function (n, i) { return { id: 'a' + i, name: n, group: o.group || 'Edge', enabled: true }; }); }
      else sb.start(8080, cfg.sbPassword);
    }
    render();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
