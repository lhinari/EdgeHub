/* Edge Wave Link compact : le muet du micro en grand, deux faders de mix et des pastilles muet.
   Wave Link passe par le Edge Hub (lib/hub.js) ; les canaux et les mix se choisissent dans le Hub, le reste dans iCUE. */
(function () {
  'use strict';
  var $ = L.$, el = L.el, wl = Hub.wl;
  var DEF = { hubName: 'Compact', demoMode: false, themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  /* micMixes : les mix où le micro est coupé (ceux que les autres entendent). chipMix : le mix des pastilles. */
  var OPT = { mic: '', micMixes: ['Stream', 'Discord'], faders: ['Stream', 'Perso'], chips: ['Discord', 'Music', 'SFX'], chipMix: 'Stream' };
  var cfg = {}, o = OPT, caps = {}, built = '';

  function low(s) { return wl.mixName(s).toLowerCase(); }
  function mixBy(name) { return wl.data.mixes.filter(function (m) { return low(m.name) === low(name); })[0] || null; }
  function chanBy(name) { name = String(name || '').toLowerCase(); return wl.data.channels.filter(function (c) { return c.name.toLowerCase() === name || wl.short(c.name).toLowerCase() === name; })[0] || null; }
  function mic() { return chanBy(o.mic) || wl.data.channels.filter(wl.isMic)[0] || null; }
  /* Noms choisis dans le Hub. Aucun ne correspond (mix nommés autrement que les nôtres) : ceux de `other`, pour que rien ne reste sans effet. */
  function named(names, other) { var l = (names || []).map(mixBy).filter(Boolean); return l.length ? l : other; }
  function micMixes() { return named(o.micMixes, wl.data.mixes); }
  function chipMix() { return mixBy(o.chipMix) || wl.data.mixes[wl.data.mixes.length > 1 ? 1 : 0] || null; }
  function chips() { var l = (o.chips || []).slice(0, 4); return !l.length || l.some(chanBy) ? l : wl.data.channels.filter(function (c) { return !wl.isMic(c); }).slice(0, 3).map(function (c) { return wl.short(c.name); }); }
  function micMuted(c) { var ms = micMixes(); return !!c && ms.length > 0 && ms.every(function (m) { return wl.chIn(c, m.id).isMuted; }); }

  function render() {
    var W = wl.data, on = W.state === 'on', c = on ? mic() : null;
    var key = [W.state, W.text, innerWidth > innerHeight, (o.faders || []).join(), (o.chips || []).join(), o.chipMix, W.mixes.map(function (m) { return m.id; }).join(), W.channels.map(function (x) { return x.id; }).join()].join('~');
    if (key !== built) { built = key; build(on); }
    var b = $('bigmute'), muted = micMuted(c);
    b.disabled = !c; b.classList.toggle('on', muted);
    $('micIco').textContent = ''; $('micIco').append(Hub.icon(muted ? 'micOff' : 'mic'));
    $('micState').textContent = !on ? 'Wave Link' : !c ? 'Aucun micro' : muted ? 'Micro coupé' : 'Micro ouvert';
    $('micName').textContent = !on ? (W.text || 'Connexion…') : c ? wl.short(c.name) + ' · ' + micMixes().map(function (m) { return wl.mixName(m.name); }).join(', ') : '';
    b.setAttribute('aria-label', $('micState').textContent + (c ? ', toucher pour ' + (muted ? 'réactiver' : 'couper') : ''));
    Object.keys(caps).forEach(function (id) { var m = wl.byId(W.mixes, id), x = caps[id]; if (!m) return; x.cap.classList.toggle('muted', !!m.isMuted); if (!x.ctl.held()) { x.ctl.value(m.level || 0); x.v.textContent = Math.round((m.level || 0) * 100) + ' %'; } });
    var cm = chipMix();
    Array.from($('chips').children).forEach(function (ch) {
      var x = chanBy(ch.dataset.name), mu = !!(x && cm && wl.chIn(x, cm.id).isMuted);
      ch.disabled = !x || !cm; ch.classList.toggle('on', !!x && !mu); ch.classList.toggle('off', mu);
      ch.setAttribute('aria-label', ch.dataset.name + (mu ? ' coupé' : ' actif') + (cm ? ' dans ' + wl.mixName(cm.name) : ''));
    });
  }
  function build(on) {
    var fb = $('faders'), cb = $('chips'); fb.textContent = ''; cb.textContent = ''; caps = {};
    if (!on) return;
    ((o.faders || []).length ? named(o.faders, wl.data.mixes.slice(0, 2)) : []).slice(0, 3).forEach(function (m) {
      var cap = el('div', 'cap flat'), v = el('em', 'num', '–');
      cap.append(el('i', 'fill'), el('span', 'lab', wl.mixName(m.name)), v); cap.setAttribute('aria-label', 'Volume ' + m.name);
      var ctl = Hub.capsule(cap, function (p, end) { v.textContent = Math.round(p * 100) + ' %'; wl.level(null, m.id, p, end); });
      caps[m.id] = { cap: cap, ctl: ctl, v: v }; fb.append(cap);
    });
    chips().forEach(function (n) {
      var b = el('button', 'chip', n); b.dataset.name = n;
      b.onclick = function () { var x = chanBy(n), cm = chipMix(); if (x && cm) wl.mute(x.id, cm.id, !wl.chIn(x, cm.id).isMuted); };
      cb.append(b);
    });
  }
  $('bigmute').onclick = function () {
    var c = mic(); if (!c) return; var m = !micMuted(c);
    micMixes().forEach(function (mx) { wl.mute(c.id, mx.id, m); });
  };

  Hub.on('wl', render);
  Hub.on('config', function () { o = Hub.opts(OPT); built = ''; render(); });
  addEventListener('resize', function () { built = ''; render(); });
  var demo = null;
  function init() {
    cfg = L.settings(DEF);
    Hub.local(cfg);
    Hub.start({ kind: 'compact', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    if (!!cfg.demoMode !== demo) { demo = !!cfg.demoMode; wl.demo(demo); }
    o = Hub.opts(OPT); render();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
