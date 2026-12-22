/* Edge Music : lit le lecteur actif de Windows (Apple Music, FocalSonic…) par le plugin Media 1.1 d'iCUE.
   L'apparence et la pochette en fond se règlent dans le Edge Hub. */
(function () {
  'use strict';
  var $ = L.$;
  var DEF = { hubName: 'Music', demoMode: false, blurCover: true, themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  var OPT = { artWall: true };
  var cfg = {}, o = OPT, plugin = null, reqId = 0, waitTimer = 0, refreshTimer = 0, waited = 0, demo = null, last = {};
  var PLAY = 'M7 4.5v15l13-7.5Z', PAUSE = 'M7 5h3.5v14H7ZM13.5 5H17v14h-3.5Z';
  function solid(d) { var s = Hub.icon(d); s.style.fill = 'currentColor'; s.style.stroke = 'none'; return s; }
  $('prev').append(solid('M6 5h2v14H6ZM20 5v14l-10-7Z')); $('next').append(solid('M16 5h2v14h-2ZM4 5v14l10-7Z')); $('note').append(Hub.icon('note'));

  /* ---------- Affichage ---------- */
  function show(t) {
    last = t;
    var has = !!(t.title || t.artist);
    $('title').textContent = has ? t.title || 'Titre inconnu' : 'Rien en lecture';
    $('artist').textContent = has ? t.artist || '' : t.hint || 'Lance un titre dans Apple Music ou FocalSonic.';
    $('album').textContent = has && t.album && t.album !== t.title ? t.album : '';
    var ok = /^data:image\//.test(t.art || '');
    if (ok && $('art').src !== t.art) $('art').src = t.art;
    $('art').hidden = !ok; $('note').hidden = ok;
    $('artWall').style.backgroundImage = ok && o.artWall ? 'url("' + t.art + '")' : '';
    $('screen').classList.toggle('idle', !has); playing(has && t.playing);
  }
  function playing(on) {
    var b = $('play'); b.textContent = ''; b.append(solid(on ? PAUSE : PLAY));
    b.setAttribute('aria-label', on ? 'Pause' : 'Lecture'); $('screen').classList.toggle('playing', !!on);
    $('state').textContent = $('screen').classList.contains('idle') ? 'Rien en lecture' : on ? 'En lecture' : 'En pause';
  }

  /* ---------- Plugin iCUE ---------- */
  function ask(method) {
    return new Promise(function (ok) {
      var id = ++reqId, timer = setTimeout(function () { end(undefined); }, 4000);
      function end(v) { clearTimeout(timer); try { plugin.asyncResponse.disconnect(h); } catch (e) { /* déjà retiré */ } ok(v); }
      function h(rid, v) { if (rid === id) end(v); }
      plugin.asyncResponse.connect(h); try { plugin[method](id); } catch (e) { end(undefined); }
    });
  }
  var turn = 0;
  async function refresh() {
    if (!plugin || cfg.demoMode) return;
    var mine = ++turn, v = await Promise.all(['getSongName', 'getArtist', 'getAlbum', 'getThumbnail', 'getIsPlaying'].map(ask));
    if (mine === turn && !cfg.demoMode) show({ title: v[0], artist: v[1], album: v[2], art: v[3], playing: v[4] });
  }
  function soon() { clearTimeout(refreshTimer); refreshTimer = setTimeout(refresh, 150); }
  function connect() {
    if (plugin) return;
    var p = window.plugins && window.plugins.Mediadataprovider;
    if (!p) { if (++waited === 12 && !cfg.demoMode) show({ hint: 'iCUE ne donne pas accès à la musique. Mets iCUE à jour puis réimporte le widget.' }); return; }
    clearInterval(waitTimer); plugin = p;
    ['songNameChanged', 'artistChanged', 'albumChanged', 'thumbnailChanged', 'isPlayingChanged'].forEach(function (s) { if (p[s]) p[s].connect(soon); });
    refresh(); setInterval(refresh, 20000);
  }
  function control(method, step) {
    if (demo) { if (step) demo.i = (demo.i + step + DEMO.length) % DEMO.length; else demo.playing = !demo.playing; return showDemo(); }
    if (!plugin) return;
    plugin[method](); if (!step) playing(!$('screen').classList.contains('playing')); setTimeout(refresh, 700);
  }
  $('play').onclick = function () { control('triggerPlayPause', 0); };
  $('next').onclick = function () { control('triggerNextTrack', 1); };
  $('prev').onclick = function () { control('triggerPreviousTrack', -1); };

  /* ---------- Démo (titres et pochettes inventés) ---------- */
  function cover(a, b, c, shape) { return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="600" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><g fill="none" stroke="' + c + '" stroke-width="7">' + shape + '</g></svg>'); }
  var waves = ''; for (var y = 0; y < 5; y++) waves += '<path d="M-20 ' + (250 + y * 34) + 'q55-46 110 0t110 0 110 0 110 0"/>';
  var DEMO = [
    { title: 'Deux ailes, une nuit', artist: 'Les Marées de Thau', album: 'Éclipse douce', art: cover('#ff9ec4', '#2b2f7a', '#e9c46f', '<circle cx="200" cy="150" r="74"/><circle cx="200" cy="150" r="90" stroke-width="3"/>' + waves) },
    { title: 'Bleu minuit', artist: 'Ozen Quartet', album: 'Cornes et lanternes', art: cover('#16204f', '#7fc9dd', '#a99bff', '<path d="M200 60 330 290H70Z"/><path d="M200 130 270 255H130Z"/><circle cx="200" cy="205" r="150" stroke-width="3"/>') },
    { title: 'La chanson beaucoup trop longue du dimanche où il a plu sur le port', artist: 'Petite Houle feat. Mikan', album: 'Laurier rose', art: cover('#f7cf8a', '#c2417c', '#fff1f6', '<circle cx="130" cy="200" r="80"/><circle cx="200" cy="200" r="80"/><circle cx="270" cy="200" r="80"/>') }
  ];
  function showDemo() { show(Object.assign({ playing: demo.playing }, DEMO[demo.i])); }

  Hub.on('config', function () { o = Hub.opts(OPT); show(last); });
  var ready = false;
  function init() {
    cfg = L.settings(DEF);
    Hub.local(cfg); Object.assign(OPT, { artWall: cfg.blurCover !== false });
    Hub.start({ kind: 'music', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    o = Hub.opts(OPT);
    if (!ready) { ready = true; show({}); waitTimer = setInterval(connect, 500); connect(); }
    if (cfg.demoMode) { if (!demo) demo = { i: 0, playing: true }; showDemo(); }
    else if (demo) { demo = null; if (plugin) refresh(); else show({}); }
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  window.pluginMediadataproviderEvents = { onInitialized: connect };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
