/* Edge Référence : les images du dossier « references » du Edge Hub, une à la fois.
   Flèches ou glisser du doigt pour changer d'image, diaporama en option. */
(function () {
  'use strict';
  var $ = L.$, el = L.el, BASE = 'http://127.0.0.1:18950/ref/';
  var DEF = { hubName: 'Reference', demoMode: false, slideSeconds: '0', imageFit: 'contain', randomOrder: false, showImageName: true, themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  var OPT = { interval: 0, fit: 'contain', shuffle: false, names: true };
  var o = OPT, demo = false, items = [], i = 0, playing = false, timer = 0, st = L.store('edge-reference');

  function solid(d) { var x = Hub.icon(d); x.style.fill = 'currentColor'; x.style.stroke = 'none'; return x; }
  $('badge').append(Hub.icon('M4 5h16v14H4ZM4 15l4.5-4.5 4 4 2.5-2.5L20 17M15.5 8.5h.01'));
  $('prev').append(Hub.icon('M15 5l-7 7 7 7'));
  $('next').append(Hub.icon('M9 5l7 7-7 7'));

  /* Images de démonstration dessinées en SVG (aucune ressource externe). */
  function svg(a, b, shape) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient></defs><rect width="1200" height="800" fill="url(#g)"/>' + shape + '</svg>');
  }
  var DEMO = [
    { name: 'Pose assise.jpg', src: svg('#FFA6CB', '#A99BFF', '<circle cx="600" cy="250" r="90" fill="#fff" opacity=".85"/><path d="M600 340c-120 0-190 120-190 300h380c0-180-70-300-190-300Z" fill="#fff" opacity=".7"/>') },
    { name: 'Lumière du soir.png', src: svg('#E9C46F', '#4A2A4F', '<circle cx="880" cy="230" r="120" fill="#FFF1C9" opacity=".9"/><path d="M0 620l300-180 260 140 300-220 340 260v180H0Z" fill="#1B2350" opacity=".7"/>') },
    { name: 'Mains.jpg', src: svg('#A6E4F2', '#6E8BFF', '<g fill="#fff" opacity=".8"><rect x="430" y="300" width="70" height="260" rx="35"/><rect x="520" y="230" width="70" height="330" rx="35"/><rect x="610" y="250" width="70" height="310" rx="35"/><rect x="700" y="310" width="70" height="250" rx="35"/></g>') },
    { name: 'Drapé.webp', src: svg('#A99BFF', '#151833', '<path d="M200 100c200 150 100 400 300 600M450 100c120 200 60 420 260 600M700 100c160 160 80 420 300 600" stroke="#fff" stroke-width="40" fill="none" opacity=".5" stroke-linecap="round"/>') }
  ];

  function src(it) { return it.src || BASE + encodeURIComponent(it.name); }
  function paint() {
    var it = items[i], img = $('img');
    $('screen').classList.toggle('none', !it);
    $('sub').textContent = items.length ? (i + 1) + ' / ' + items.length : '';
    $('name').textContent = it && o.names !== false ? it.name.replace(/\.[a-z0-9]+$/i, '') : '';
    img.style.objectFit = o.fit === 'cover' ? 'cover' : 'contain';
    if (!it) { img.removeAttribute('src'); return; }
    if (img.getAttribute('src') !== src(it)) img.src = src(it);
    var pb = $('play'); pb.textContent = ''; pb.append(solid(playing ? 'M7 5h3.5v14H7ZM13.5 5H17v14h-3.5Z' : 'M7 4.5v15l13-7.5Z'));
    pb.hidden = items.length < 2; $('prev').hidden = $('next').hidden = items.length < 2;
    pb.classList.toggle('on', playing);
  }
  function go(d) { if (!items.length) return; i = (i + d + items.length) % items.length; st.set('name', items[i].name); paint(); arm(); }
  function arm() { clearTimeout(timer); if (playing) timer = setTimeout(function () { go(1); }, Math.max(3, Number(o.interval) || 10) * 1000); }
  $('prev').onclick = function (e) { e.stopPropagation(); go(-1); };
  $('next').onclick = function (e) { e.stopPropagation(); go(1); };
  $('play').onclick = function () { playing = !playing; paint(); arm(); };
  $('img').onerror = function () { $('name').textContent = 'Image illisible'; };

  /* Glisser du doigt vers la gauche ou la droite. */
  var x0 = null;
  $('view').addEventListener('pointerdown', function (e) { x0 = e.clientX; });
  $('view').addEventListener('pointerup', function (e) { if (x0 === null) return; var dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1); });

  function load() {
    if (demo) { set(DEMO.slice()); return; }
    if (!Hub.up()) { set([]); return; }
    Hub.call('hub.refs').then(function (l) { set((l || []).map(function (x) { return { name: x.name }; })); }, function () { set([]); });
  }
  var seen = '';
  function set(l) {
    /* Mêmes images qu'à la lecture d'avant : on garde l'ordre en place, surtout s'il est au hasard. */
    var k = l.map(function (x) { return x.name; }).join('|') + '~' + !!o.shuffle;
    if (k === seen && items.length) return;
    seen = k;
    if (o.shuffle) for (var n = l.length - 1; n > 0; n--) { var r = Math.floor(Math.random() * (n + 1)), t = l[n]; l[n] = l[r]; l[r] = t; }
    var keep = st.get('name'); items = l; i = Math.max(0, items.map(function (x) { return x.name; }).indexOf(keep));
    paint();
    var v = $('view'), old = v.querySelector('.empty'); if (old) old.remove();
    if (!items.length) v.append(empty());
  }
  function empty() {
    var e = el('div', 'empty');
    e.append(el('b', '', 'Aucune image'), document.createTextNode(Hub.up() ? 'Glisse tes images dans le dossier Références : Edge Hub, Widgets, Référence.' : 'Ouvre le Edge Hub pour voir tes images de référence.'));
    return e;
  }

  var lastIv = null;
  function opts() { o = Hub.opts(OPT); var iv = Number(o.interval) || 0; if (iv !== lastIv) { playing = iv > 0; lastIv = iv; } }
  Hub.on('config', function () { opts(); load(); paint(); arm(); });
  setInterval(load, 20000);
  function init() {
    var cfg = L.settings(DEF);
    demo = !!cfg.demoMode;
    Hub.local(cfg); Object.assign(OPT, { interval: Number(cfg.slideSeconds) || 0, fit: String(cfg.imageFit), shuffle: !!cfg.randomOrder, names: cfg.showImageName !== false });
    Hub.start({ kind: 'reference', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    opts(); load(); paint(); arm();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
