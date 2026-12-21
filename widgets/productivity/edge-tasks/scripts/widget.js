/* Edge Liste : tâches écrites dans le Edge Hub, cochées au doigt sur l'Edge.
   Les cases cochées sont enregistrées dans le Hub (réglage « done » de ce widget). */
(function () {
  'use strict';
  var $ = L.$, el = L.el;
  var DEF = { hubName: 'Liste', demoMode: false, listTitle: '', doneAtBottom: true, themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  var OPT = { title: 'À faire', items: ['Esquisse de la commission', 'Encrage', 'Préparer le live de samedi', 'Répondre aux messages VGen'], done: [], doneLast: true };
  var DEMO = { title: 'Commission de Mira', items: ['Esquisse validée', 'Lineart', 'Aplats de couleur', 'Ombres et lumières', 'Fond', 'Envoi du WIP au client'], done: ['Esquisse validée', 'Lineart'] };
  var o = OPT, demo = false, local = [];

  $('badge').append(Hub.icon('M10 6.5h10M10 12h10M10 17.5h10M3.5 6.5l1.4 1.4 2.6-2.8M3.5 12l1.4 1.4 2.6-2.8M3.5 17.5l1.4 1.4 2.6-2.8'));
  var CHECK = 'M5 12.5l4.2 4.2L19 7';

  function data() { return demo ? { title: DEMO.title, items: DEMO.items, done: local } : { title: o.title, items: (o.items || []).filter(function (x) { return String(x).trim(); }), done: o.done || [] }; }
  function toggle(t) {
    var d = data(), done = d.done.slice(), i = done.indexOf(t);
    if (i >= 0) done.splice(i, 1); else done.push(t);
    if (demo || !Hub.up()) { local = done; if (!demo) o = Object.assign({}, o, { done: done }); return paint(); }
    o = Object.assign({}, o, { done: done }); paint();
    Hub.saveOpts({ done: done }).catch(function () { /* hors Hub : coché pour cette session */ });
  }
  function paint() {
    var d = data(), box = $('tasks'); box.textContent = '';
    $('title').textContent = d.title || 'Liste';
    var items = d.items.slice();
    if (o.doneLast !== false) items.sort(function (a, b) { return (d.done.indexOf(a) >= 0) - (d.done.indexOf(b) >= 0); });
    var n = d.items.filter(function (t) { return d.done.indexOf(t) >= 0; }).length;
    $('sub').textContent = d.items.length ? n + ' sur ' + d.items.length : '';
    $('prog').style.width = (d.items.length ? n / d.items.length * 100 : 0) + '%';
    $('screen').classList.toggle('alldone', d.items.length > 0 && n === d.items.length);
    if (!items.length) { var e = el('li', 'empty'); e.append(el('b', '', 'Rien à faire'), document.createTextNode('Écris tes tâches dans le Edge Hub, une par ligne.')); box.append(e); return; }
    items.forEach(function (t) {
      var li = el('li', 'task'), on = d.done.indexOf(t) >= 0, box2 = el('span', 'box'), txt = el('span', 'txt', t);
      li.classList.toggle('done', on); li.setAttribute('role', 'checkbox'); li.setAttribute('aria-checked', on ? 'true' : 'false'); li.tabIndex = 0;
      if (on) box2.append(Hub.icon(CHECK));
      li.append(box2, txt); li.onclick = function () { toggle(t); };
      box.append(li);
    });
  }

  Hub.on('config', function () { o = Hub.opts(OPT); paint(); });
  function init() {
    var cfg = L.settings(DEF);
    demo = !!cfg.demoMode; if (demo && !local.length) local = DEMO.done.slice();
    Hub.local(cfg); Object.assign(OPT, { title: String(cfg.listTitle).trim() || 'À faire', doneLast: cfg.doneAtBottom !== false });
    Hub.start({ kind: 'tasks', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    o = Hub.opts(OPT); paint();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
