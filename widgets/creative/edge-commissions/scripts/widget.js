/* Edge Commissions : suivi des commissions, écrit dans le Edge Hub, une par ligne :
   « Client ; Type ; Étape ; Échéance (JJ/MM) ». Le bouton › passe à l'étape suivante (enregistré dans le Hub). */
(function () {
  'use strict';
  var $ = L.$, el = L.el;
  var DEF = { hubName: 'Commissions', demoMode: false, stageList: '', showDelivered: true, themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  var STAGES = ['Attente', 'Croquis', 'Lineart', 'Couleur', 'Rendu', 'Livrée'];
  var OPT = { items: [], stages: STAGES.join(', '), showDone: true };
  function d(n) { var x = new Date(); x.setDate(x.getDate() + n); return x.getDate() + '/' + (x.getMonth() + 1); }
  var DEMO = ['Mirabelle ; Portrait buste ; Couleur ; ' + d(3), 'Kaelis ; Emotes x3 ; Croquis ; ' + d(9), 'Orion_42 ; Illustration complète ; Lineart ; ' + d(-1), 'Pastelune ; Badge de sub ; Attente ; ' + d(15), 'Artiste Amie ; Chibi ; Livrée ; ' + d(-4)];
  var o = OPT, demo = false, local = DEMO.slice();
  var COLORS = ['#FFA6CB', '#A99BFF', '#A6E4F2', '#E9C46F', '#FF9F0A', '#30D158'];

  $('badge').append(Hub.icon('M12 20.5l-1.4-1.3C5.4 14.5 2 11.4 2 7.6 2 4.5 4.4 2 7.5 2c1.7 0 3.4.8 4.5 2.1C13.1 2.8 14.8 2 16.5 2 19.6 2 22 4.5 22 7.6c0 3.8-3.4 6.9-8.6 11.6Z'));

  function stages() { var s = String(o.stages || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); return s.length > 1 ? s : STAGES.map(function (x) { return I18N.t(x); }); }
  function lines() { return demo ? local : (o.items || []); }
  function due(t) {
    var m = String(t || '').match(/(\d{1,2})\s*[\/.-]\s*(\d{1,2})(?:\s*[\/.-]\s*(\d{2,4}))?/); if (!m) return null;
    var now = new Date(), y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : now.getFullYear();
    var x = new Date(y, Number(m[2]) - 1, Number(m[1]));
    if (!m[3] && x - now < -180 * 864e5) x.setFullYear(y + 1);
    return x;
  }
  function parse(line, n) {
    var p = String(line).split(';').map(function (x) { return x.trim(); });
    if (!p[0]) return null;
    var st = stages(), k = st.map(function (x) { return x.toLowerCase(); }).indexOf((p[2] || '').toLowerCase());
    if (k < 0) k = st.map(function (x) { return x.toLowerCase(); }).indexOf(I18N.t(p[2] || '').toLowerCase()); /* étape écrite en français, widget en anglais */
    return { n: n, client: p[0], type: p[1] || '', stage: k < 0 ? 0 : k, due: due(p[3]), raw: p };
  }
  function days(x) { var a = new Date(); a.setHours(0, 0, 0, 0); var b = new Date(x); b.setHours(0, 0, 0, 0); return Math.round((b - a) / 864e5); }
  function when(c, last) {
    if (last || !c.due) return null;
    var n = days(c.due);
    if (n < 0) return ['late', 'En retard de ' + (-n) + ' j'];
    if (n === 0) return ['soon', 'Aujourd\u2019hui'];
    if (n === 1) return ['soon', 'Demain'];
    return [n <= 3 ? 'soon' : '', 'Dans ' + n + ' j'];
  }
  function advance(c) {
    var st = stages(); if (c.stage >= st.length - 1) return;
    var raw = c.raw.slice(); while (raw.length < 3) raw.push(''); raw[2] = st[c.stage + 1];
    var all = lines().slice(); all[c.n] = raw.join(' ; ').replace(/(\s;\s)+$/, '');
    if (demo || !Hub.up()) { if (demo) local = all; else o = Object.assign({}, o, { items: all }); return paint(); }
    o = Object.assign({}, o, { items: all }); paint();
    Hub.saveOpts({ items: all }).catch(function () { /* hors Hub */ });
  }

  function paint() {
    var st = stages(), last = st.length - 1, box = $('list');
    var cs = lines().map(parse).filter(Boolean);
    var open = cs.filter(function (c) { return c.stage < last; });
    cs.sort(function (a, b) { return (a.stage >= last) - (b.stage >= last) || (a.due ? a.due.getTime() : 9e15) - (b.due ? b.due.getTime() : 9e15); });
    if (o.showDone === false) cs = open.slice().sort(function (a, b) { return (a.due ? a.due.getTime() : 9e15) - (b.due ? b.due.getTime() : 9e15); });
    $('sub').textContent = open.length ? open.length + ' en cours' : '';
    box.textContent = '';
    if (!cs.length) { var e = el('li', 'empty'); e.append(el('b', '', 'Aucune commission'), document.createTextNode('Ajoute tes commissions dans le Edge Hub, une par ligne.')); box.append(e); return; }
    cs.forEach(function (c) {
      var li = el('li', 'com' + (c.stage >= last ? ' done' : '')), av = el('span', 'av', c.client.charAt(0).toUpperCase());
      av.style.background = COLORS[(c.client.charCodeAt(0) + c.client.length) % COLORS.length];
      var mid = el('div', 'mid'), top = el('div', 'top'), steps = el('div', 'steps');
      top.append(el('b', '', c.client)); if (c.type) top.append(el('span', 'type', c.type));
      st.forEach(function (_, k) { steps.append(el('i', k < c.stage ? 'on' : k === c.stage ? 'cur' : '')); });
      var meta = el('div', 'meta'); meta.append(el('span', 'stage', st[c.stage]));
      var w = when(c, c.stage >= last); if (w) meta.append(el('span', 'due ' + w[0], w[1]));
      mid.append(top, steps, meta);
      var b = el('button', 'round small go'); b.setAttribute('aria-label', 'Étape suivante');
      b.append(Hub.icon(c.stage >= last ? 'M5 12.5l4.2 4.2L19 7' : 'M9 5l7 7-7 7'));
      b.disabled = c.stage >= last; b.onclick = function () { advance(c); };
      li.append(av, mid, b); box.append(li);
    });
  }

  Hub.on('config', function () { o = Hub.opts(OPT); paint(); });
  setInterval(paint, 60000);
  function init() {
    var cfg = L.settings(DEF);
    demo = !!cfg.demoMode;
    Hub.local(cfg); Object.assign(OPT, { stages: String(cfg.stageList), showDone: cfg.showDelivered !== false });
    Hub.start({ kind: 'commissions', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    o = Hub.opts(OPT); paint();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
