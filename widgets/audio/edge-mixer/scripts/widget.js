/* Edge Mixeur : un fader et un muet par canal de Wave Link, dans le mix choisi.
   Wave Link passe par le Edge Hub (lib/hub.js) ; les canaux et les mix se choisissent dans le Hub, le reste dans iCUE. */
(function () {
  'use strict';
  var $ = L.$, el = L.el, st = L.store('edge-mixer'), wl = Hub.wl;
  var DEF = { hubName: 'Mixeur', demoMode: false, showMixLevel: true, showPercent: true, showMutes: true, themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  var OPT = { mix: '', hide: [], master: true, values: true, mutes: true };
  var cfg = {}, o = OPT, mix = st.get('mix') || '', strips = {}, built = '';

  $('badge').append(Hub.icon('sliders'));
  function portrait() { return innerHeight > innerWidth; }
  function pct(v) { return Math.round(v * 100) + ' %'; }
  function current() {
    var W = wl.data;
    return wl.byId(W.mixes, mix) || W.mixes.filter(function (m) { return o.mix && wl.mixName(m.name) === wl.mixName(o.mix); })[0] || W.mixes[0] || null;
  }
  function hidden(c) { var h = o.hide || []; return h.indexOf(c.name) >= 0 || h.indexOf(wl.short(c.name)) >= 0; }

  function strip(key, name, img, glyph, onLevel, onMute, master) {
    var flat = portrait(), ch = el('div', 'ch' + (master ? ' master' : '')), cap = el('div', 'cap' + (flat ? ' flat' : ''));
    var ico = el('span', 'cap-ico'), v = el('span', 'v num', '–'), n = el('span', 'n', Hub.hyph(name)), m = el('button', 'round small mute');
    if (img) { var im = el('img'); im.alt = ''; im.src = img; ico.append(im); } else ico.append(Hub.icon(glyph));
    cap.append(el('i', 'fill'), ico); cap.setAttribute('aria-label', 'Volume ' + name);
    var ctl = Hub.capsule(cap, function (p, end) { v.textContent = pct(p); onLevel(p, end); }, function () { onMute(!cap.classList.contains('muted')); });
    m.append(Hub.icon('volOff')); m.onclick = function () { onMute(!cap.classList.contains('muted')); };
    if (flat) { cap.append(v); ch.append(n, cap, m); } else ch.append(v, cap, m, n);
    v.hidden = !o.values; m.hidden = !o.mutes;
    strips[key] = { cap: cap, ctl: ctl, v: v, m: m, name: name };
    return ch;
  }
  function paintStrip(key, level, muted) {
    var x = strips[key]; if (!x) return;
    x.cap.classList.toggle('muted', !!muted); x.m.classList.toggle('on', !!muted);
    x.m.setAttribute('aria-label', x.name + (muted ? ' : coupé, toucher pour réactiver' : ' : toucher pour couper'));
    if (!x.ctl.held() && typeof level === 'number') { x.ctl.value(level); x.v.textContent = pct(level); }
  }

  function render() {
    var W = wl.data, on = W.state === 'on', mx = on ? current() : null, tabs = $('mixes'), box = $('mixer');
    var tk = on ? W.mixes.map(function (m) { return m.id + m.name; }).join('|') : '';
    if (tabs.dataset.k !== tk) {
      tabs.dataset.k = tk; tabs.textContent = '';
      if (on) W.mixes.forEach(function (m) {
        var b = el('button', '', wl.mixName(m.name)); b.dataset.id = m.id; b.setAttribute('role', 'tab');
        b.onclick = function () { mix = m.id; st.set('mix', m.id); render(); };
        tabs.append(b);
      });
    }
    tabs.hidden = !on || W.mixes.length < 2;
    Array.from(tabs.children).forEach(function (b) { var s = !!mx && b.dataset.id === mx.id; b.classList.toggle('on', s); b.setAttribute('aria-selected', s); });
    $('sub').textContent = mx ? wl.mixName(mx.name) : '';
    var list = on && mx ? W.channels.filter(function (c) { return !hidden(c); }) : [];
    var key = [W.state, W.text, mx && mx.id, portrait(), list.map(function (c) { return c.id + c.name; }).join(), o.master, o.values, o.mutes].join('~');
    if (key !== built) {
      built = key; strips = {}; box.textContent = ''; box.classList.toggle('flat', portrait());
      if (!on) {
        var e = el('p', 'empty'); e.append(el('b', '', W.state === 'wait' ? 'Connexion…' : 'Wave Link indisponible'), document.createTextNode(W.text || ''));
        box.append(e);
      } else if (!mx) box.append(el('p', 'empty', 'Aucun mix dans Wave Link.'));
      else {
        list.forEach(function (c) {
          var img = c.image && c.image.imgData ? 'data:image/png;base64,' + c.image.imgData : '';
          box.append(strip(c.id, wl.short(c.name), img, Hub.glyph(c.name),
            function (p, end) { wl.level(c.id, mx.id, p, end); },
            function (mu) { wl.mute(c.id, mx.id, mu); }));
        });
        if (o.master) box.append(strip('mix', wl.mixName(mx.name), '', 'vol',
          function (p, end) { wl.level(null, mx.id, p, end); },
          function (mu) { wl.mute(null, mx.id, mu); }, true));
      }
    }
    var n = box.children.length; box.classList.toggle('tight', !portrait() && n > 0 && box.clientWidth / n < 80);
    if (mx) {
      W.channels.forEach(function (c) { var cm = wl.chIn(c, mx.id); paintStrip(c.id, cm.level, cm.isMuted); });
      paintStrip('mix', mx.level, mx.isMuted);
    }
  }

  Hub.on('wl', render);
  Hub.on('config', function () { o = Hub.opts(OPT); render(); });
  addEventListener('resize', function () { built = ''; render(); });

  var demo = null;
  function init() {
    cfg = L.settings(DEF);
    Hub.local(cfg); Object.assign(OPT, { master: cfg.showMixLevel !== false, values: cfg.showPercent !== false, mutes: cfg.showMutes !== false });
    Hub.start({ kind: 'mixer', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    if (!!cfg.demoMode !== demo) { demo = !!cfg.demoMode; wl.demo(demo); }
    o = Hub.opts(OPT); render();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
