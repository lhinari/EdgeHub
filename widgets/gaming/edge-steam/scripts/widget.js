/* Edge Jeux : les derniers jeux Steam joués, lus par le Edge Hub dans la bibliothèque Steam.
   Un appui arme la jaquette (« Jouer »), un second lance le jeu par Steam : pas de lancement par erreur. */
(function () {
  'use strict';
  var $ = L.$, el = L.el, BASE = 'http://127.0.0.1:18950/steam/';
  var DEF = { hubName: 'Jeux', demoMode: false, gameCount: 8, coverStyle: 'capsule', twoTapLaunch: true, showGameNames: false, themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  var OPT = { count: 8, art: 'capsule', hidden: [], confirm: true, names: false };
  var DEMO = [['Warframe', '#3B4A6B', '#A6E4F2'], ['Goose Goose Duck', '#E9C46F', '#FF9F0A'], ['Golf It!', '#30D158', '#1B5E3B'], ['Moon Sweepers', '#A99BFF', '#151833'], ['Aniimo', '#FFA6CB', '#A99BFF'], ['Stardew Valley', '#64D2FF', '#2E7D32'], ['Hades II', '#FF375F', '#2A0F1F'], ['Celeste', '#BF5AF2', '#1B2350']];
  var o = OPT, demo = false, games = [], armed = null, armT = 0;

  $('badge').append(Hub.icon('M6 9h4M8 7v4M15 9.5h.01M17.5 11.5h.01M7.5 5h9a5 5 0 0 1 4.9 6l-1 4.6a2.7 2.7 0 0 1-4.7 1.2L13.5 14h-3l-2.2 2.8a2.7 2.7 0 0 1-4.7-1.2l-1-4.6A5 5 0 0 1 7.5 5Z'));
  function solid(d) { var x = Hub.icon(d); x.style.fill = 'currentColor'; x.style.stroke = 'none'; return x; }

  function ago(t) {
    if (!t) return '';
    var s = Date.now() / 1000 - t, d = Math.floor(s / 86400);
    if (s < 3600) return 'À l\u2019instant'; if (d < 1) return 'Aujourd\u2019hui'; if (d < 2) return 'Hier'; if (d < 31) return 'Il y a ' + d + ' j';
    return 'Il y a ' + Math.round(d / 30) + ' mois';
  }
  function hiddenList() { return (Array.isArray(o.hidden) ? o.hidden : String(o.hidden || '').split('\n')).map(function (x) { return String(x).trim().toLowerCase(); }).filter(Boolean); }
  function shown() { var h = hiddenList(); return games.filter(function (g) { return h.indexOf(g.name.toLowerCase()) < 0; }).slice(0, Math.max(1, Number(o.count) || 8)); }

  function launch(g, tile) {
    if (demo) { L.flash(tile, true); return; }
    Hub.call('hub.launch', { appid: g.appid }).then(function () { L.flash(tile, true); }, function () { L.flash(tile, false); });
  }
  function tap(g, tile) {
    if (o.confirm === false || armed === g.appid) { armed = null; clearTimeout(armT); paint(); launch(g, $('games').querySelector('[data-id="' + g.appid + '"]') || tile); return; }
    armed = g.appid; clearTimeout(armT); armT = setTimeout(function () { armed = null; paint(); }, 3500); paint();
  }

  function paint() {
    var box = $('games'), list = shown(), kind = o.art === 'header' ? 'header' : 'capsule';
    $('screen').dataset.art = kind;
    box.textContent = '';
    $('sub').textContent = list.length && list[0].last ? 'Dernier : ' + ago(list[0].last).toLowerCase() : '';
    if (!list.length) {
      var e = el('div', 'empty'); e.append(el('b', '', 'Aucun jeu'), document.createTextNode(Hub.up() ? 'Steam n\u2019a aucun jeu installé, ou ils sont tous masqués.' : 'Ouvre le Edge Hub pour voir tes jeux Steam.'));
      box.append(e); return;
    }
    var w = box.clientWidth || 800, h = box.clientHeight || 400;
    box.style.setProperty('--cols', Hub.cols(list.length, w, h, kind === 'header' ? 2.14 : .667));
    list.forEach(function (g) {
      var t = el('button', 'game' + (armed === g.appid ? ' arm' : '')); t.dataset.id = g.appid; t.setAttribute('aria-label', g.name);
      if (g.color) { t.style.background = 'linear-gradient(150deg,' + g.color[0] + ',' + g.color[1] + ')'; t.append(el('span', 'title', g.name)); }
      else if ((g.art || []).indexOf(kind) >= 0 || (kind === 'header' && (g.art || []).length)) {
        var img = el('img'); img.alt = ''; img.draggable = false; img.loading = 'lazy';
        img.src = BASE + g.appid + '/' + ((g.art || []).indexOf(kind) >= 0 ? kind : g.art[0]);
        img.onerror = function () { img.remove(); t.append(el('span', 'title', g.name)); };
        t.append(img);
      } else t.append(el('span', 'title', g.name));
      if (o.names) t.append(el('span', 'cap', g.name));
      var play = el('span', 'play'); play.append(solid('M7 4.5v15l13-7.5Z'), el('b', '', 'Jouer'));
      t.append(play);
      t.onclick = function () { tap(g, t); };
      box.append(t);
    });
  }

  function load() {
    if (demo) { games = DEMO.map(function (d, i) { return { appid: String(100 + i), name: d[0], color: [d[1], d[2]], last: Date.now() / 1000 - i * 86400 * 1.7 }; }); return paint(); }
    if (!Hub.up()) { games = []; return paint(); }
    Hub.call('hub.steamGames').then(function (l) { games = l || []; paint(); }, function () { games = []; paint(); });
  }

  Hub.on('config', function () { var was = Hub.up(); o = Hub.opts(OPT); if (!games.length || !was) load(); else paint(); });
  setInterval(load, 5 * 60000);
  window.addEventListener('resize', paint);
  function init() {
    var cfg = L.settings(DEF);
    if (demo !== !!cfg.demoMode) games = [];
    demo = !!cfg.demoMode;
    Hub.local(cfg); Object.assign(OPT, { count: Number(cfg.gameCount) || 8, art: String(cfg.coverStyle), confirm: cfg.twoTapLaunch !== false, names: !!cfg.showGameNames });
    Hub.start({ kind: 'steam', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    o = Hub.opts(OPT); if (games.length) paint(); else load();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
