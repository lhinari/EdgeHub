/* Edge Palette : palettes de couleurs écrites dans le Edge Hub, une par ligne :
   « Nom = #FFA6CB Rose, #E9C46F Or, … ». Toucher une couleur l'affiche en grand avec ses valeurs. */
(function () {
  'use strict';
  var $ = L.$, el = L.el;
  var DEF = { hubName: 'Palette', demoMode: false, showCodes: true, themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  var OPT = {
    palettes: [
      'Aube = #FFA6CB Rose, #E9C46F Or, #A6E4F2 Glace, #A99BFF Violet, #4A2A4F Prune, #1B2350 Nuit',
      'Pastel = #FFA6CB Rose, #FFD3E4 Pétale, #E9C46F Or, #FFF1C9 Halo, #FFFFFF Blanc',
      'Givre = #A6E4F2 Glace, #6E8BFF Azur, #A99BFF Violet, #2E2A6B Indigo, #151833 Nuit'
    ],
    hex: true
  };
  var o = OPT, st = L.store('edge-palette'), cur = st.get('cur') || '';

  $('badge').append(Hub.icon('M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.9 1.4-2-.4-1.2.4-2.3 1.6-2.3H17a4 4 0 0 0 4-4c0-5.2-4-9.7-9-9.7ZM7.5 11.5h.01M10 7.5h.01M15 7.5h.01'));

  /* « Nom = #hex nom, #hex » → { name, colors:[{hex, name}] } */
  function parse(line) {
    var s = String(line || ''), i = s.indexOf('='), name = i >= 0 ? s.slice(0, i).trim() : 'Palette', rest = i >= 0 ? s.slice(i + 1) : s;
    var colors = [];
    rest.split(',').forEach(function (p) {
      var m = p.trim().match(/^#?([0-9a-f]{6}|[0-9a-f]{3})\b\s*(.*)$/i);
      if (!m) return;
      var h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1];
      colors.push({ hex: '#' + h.toUpperCase(), name: m[2].trim() });
    });
    return colors.length ? { name: name || 'Palette', colors: colors } : null;
  }
  function list() { return (o.palettes || []).map(parse).filter(Boolean); }
  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function light(hex) { var c = rgb(hex).map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2] > .45; }
  function hsl(hex) {
    var c = rgb(hex).map(function (v) { return v / 255; }), mx = Math.max.apply(0, c), mn = Math.min.apply(0, c), l = (mx + mn) / 2, d = mx - mn, h = 0, s = 0;
    if (d) {
      s = d / (1 - Math.abs(2 * l - 1));
      h = mx === c[0] ? ((c[1] - c[2]) / d) % 6 : mx === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4;
      h = Math.round(h * 60); if (h < 0) h += 360;
    }
    return 'TSL ' + h + '° ' + Math.round(s * 100) + ' % ' + Math.round(l * 100) + ' %';
  }

  function show(c) {
    $('big').style.background = c.hex; $('zHex').textContent = c.hex; $('zName').textContent = c.name;
    $('zRgb').textContent = 'RVB ' + rgb(c.hex).join(' · '); $('zHsl').textContent = hsl(c.hex);
    $('zoom').hidden = false;
  }
  $('zoom').onclick = function () { $('zoom').hidden = true; };

  function paint() {
    var ps = list(), p = ps.filter(function (x) { return x.name === cur; })[0] || ps[0];
    var tabs = $('tabs'); tabs.textContent = ''; tabs.hidden = ps.length < 2;
    ps.forEach(function (x) {
      var b = el('button', x === p ? 'on' : '', x.name); b.setAttribute('role', 'tab');
      b.onclick = function () { cur = x.name; st.set('cur', cur); $('zoom').hidden = true; paint(); };
      tabs.append(b);
    });
    var box = $('sw'); box.textContent = '';
    if (!p) { $('title').textContent = 'Palette'; $('sub').textContent = ''; var e = el('div', 'empty'); e.append(el('b', '', 'Aucune palette'), document.createTextNode('Écris tes palettes dans le Edge Hub, une par ligne.')); box.append(e); return; }
    $('title').textContent = p.name; $('sub').textContent = p.colors.length + ' couleurs';
    var w = box.clientWidth || 800, h = box.clientHeight || 400;
    box.style.setProperty('--cols', Math.min(Hub.cols(p.colors.length, w, h, w > h ? .55 : 2.4), o.hex === false ? 99 : Math.max(1, Math.floor((w + 10) / (140 * Math.max(1, Hub.look().ts / 100))))) /* le code doit tenir */);
    p.colors.forEach(function (c) {
      var b = el('button', 'c' + (light(c.hex) ? ' lt' : '')); b.style.background = c.hex;
      if (o.hex !== false) { var t = el('span', 'lab'); t.append(el('b', 'num', c.hex)); if (c.name) t.append(el('small', '', c.name)); b.append(t); }
      b.setAttribute('aria-label', (c.name ? c.name + ' ' : '') + c.hex);
      b.onclick = function () { show(c); };
      box.append(b);
    });
  }

  Hub.on('config', function () { o = Hub.opts(OPT); paint(); });
  window.addEventListener('resize', paint);
  function init() {
    var cfg = L.settings(DEF);
    Hub.local(cfg); Object.assign(OPT, { hex: cfg.showCodes !== false });
    Hub.start({ kind: 'palette', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    o = cfg.demoMode ? OPT : Hub.opts(OPT); paint();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
