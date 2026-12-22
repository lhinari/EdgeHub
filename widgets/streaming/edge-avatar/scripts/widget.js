/* Edge Avatar : expressions (interrupteurs) et raccourcis du modèle chargé dans VTube Studio (port 8001).
   La première connexion demande l'accès dans VTube Studio ; le jeton est gardé par vts.js. */
(function () {
  'use strict';
  var $ = L.$, el = L.el;
  var DEF = { hubName: 'Avatar', demoMode: false, showExpressions: true, showHotkeys: true, columnCount: '0', themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  var OPT = { expressions: true, hotkeys: true, cols: 0 };
  var o = OPT, cfg = {}, demo = null, linked = false, st = L.store('edge-avatar');
  var vts = L.vts({ name: 'Edge Avatar', store: st, onChange: render, iconImage: function () { return null; } });

  $('badge').append(Hub.icon('M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17M8.5 14.5c1 1.3 2.2 2 3.5 2s2.5-.7 3.5-2M9 9.5v1M15 9.5v1'));
  function render() {
    var s = demo || vts.data, grid = $('grid'), k = demo ? 'demo' : s.state;
    $('dot').className = 'dot ' + (k === 'denied' ? 'auth' : k);
    $('sub').textContent = { demo: 'Démo', on: 'VTube Studio', alert: 'Connexion perdue', off: 'VTube Studio fermé', wait: 'Connexion…', auth: 'Accès à accepter', denied: 'Accès refusé' }[k] || '';
    $('model').textContent = s.loaded && s.model ? s.model : 'Avatar';
    var msg = {
      wait: ['Connexion à VTube Studio…', ''],
      off: ['VTube Studio introuvable', 'Ouvre-le et active « Autoriser l’accès à l’API des plugins » (port 8001).'],
      alert: ['Connexion perdue', 'Nouvel essai dans un instant…'],
      auth: ['Accès à accepter', 'Dans VTube Studio, accepte la demande de « Edge Avatar ».'],
      denied: ['Accès refusé', 'Relance le widget pour redemander l’accès dans VTube Studio.']
    }[k];
    var ex = o.expressions !== false ? s.expr : [], hk = o.hotkeys !== false ? s.hotkeys : [];
    var n = ex.length + hk.length || 1, cols = Number(o.cols) || 0, scr = $('screen');
    if (!cols) cols = Hub.cols(n, grid.clientWidth || scr.clientWidth, grid.clientHeight || scr.clientHeight, 1.6);
    grid.style.setProperty('--cols', cols);
    var ids = msg ? ['~' + k] : ['m' + s.model + s.loaded + cols].concat(ex.map(function (x) { return 'e' + x.file; }), hk.map(function (h) { return 'h' + h.hotkeyID + h.name; }));
    if (!L.same(grid, ids)) {
      if (msg) { var e = el('p', 'empty'); e.append(el('b', '', msg[0]), document.createTextNode(msg[1])); grid.append(e); }
      else if (!s.loaded) grid.append(el('p', 'empty', 'Aucun modèle chargé dans VTube Studio.'));
      else {
        ex.forEach(function (x) {
          var b = L.tile(x.name || x.file.replace(/\.exp3\.json$/i, ''), 'tile expr'); b.dataset.file = x.file; b.append(el('small', '', 'Expression'));
          b.onclick = function () {
            var on = !b.classList.contains('on');
            if (demo) { x.active = on; return render(); }
            b.classList.toggle('on', on); vts.setExpression(x.file, on).catch(function () { L.flash(b, false); });
          };
          grid.append(b);
        });
        hk.forEach(function (h) {
          var b = L.tile(h.name || h.file || h.type, 'tile hk'); b.append(el('small', '', 'Raccourci'));
          b.onclick = function () { if (demo) return L.flash(b, true); vts.hotkey(h.hotkeyID).then(function () { L.flash(b, true); }, function () { L.flash(b, false); }); };
          grid.append(b);
        });
        if (!ex.length && !hk.length) grid.append(el('p', 'empty', 'Ce modèle n’a ni expression ni raccourci.'));
      }
    }
    var act = {}; s.expr.forEach(function (x) { act[x.file] = !!x.active; });
    Array.from(grid.querySelectorAll('.expr')).forEach(function (b) { b.classList.toggle('on', !!act[b.dataset.file]); b.setAttribute('aria-pressed', !!act[b.dataset.file]); });
  }
  addEventListener('resize', function () { $('grid').dataset.k = ''; render(); });

  Hub.on('config', function () { o = Hub.opts(OPT); render(); });
  function init() {
    cfg = L.settings(DEF);
    Hub.local(cfg); Object.assign(OPT, { expressions: cfg.showExpressions !== false, hotkeys: cfg.showHotkeys !== false, cols: Number(cfg.columnCount) || 0 });
    Hub.start({ kind: 'avatar', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    o = Hub.opts(OPT);
    if (cfg.demoMode) {
      vts.stop(); linked = false;
      if (!demo) demo = { state: 'on', loaded: true, model: 'Mon avatar',
        expr: ['😊 Sourire', '😳 Rougir', '😴 Endormie', '✨ Yeux étoilés', '😠 Boude'].map(function (n, i) { return { file: 'e' + i + '.exp3.json', name: n, active: i === 0 }; }),
        hotkeys: ['🌸 Joyeuse', '❄️ Boudeuse', '👋 Coucou', '🎨 Pinceau'].map(function (n, i) { return { hotkeyID: 'h' + i, name: n }; }) };
    } else { demo = null; if (!linked) { linked = true; vts.start(8001); } }
    render();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
