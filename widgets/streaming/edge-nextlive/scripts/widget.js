/* Edge Prochain live : compte à rebours d'après un planning hebdomadaire écrit dans le Edge Hub.
   Ligne de planning : « Jour HH:MM = Nom » (ex. « Mercredi 19:00 = Jeu »). Pendant la durée d'un live, il affiche « En live ». */
(function () {
  'use strict';
  var $ = L.$, el = L.el;
  var DEF = { hubName: 'Prochain live', demoMode: false, liveHours: 3, showSeconds: true, themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  var OPT = { schedule: ['Mercredi 19:00 = Jeu', 'Dimanche 15:00 = Discussion'], hours: 3, seconds: true };
  var DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], DAYS_EN = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  function hm(d) { return I18N.lang === 'en' ? d.toLocaleTimeString(I18N.loc(), { hour: 'numeric', minute: '2-digit' }) : d.getHours() + ' h' + (d.getMinutes() ? String(d.getMinutes()).padStart(2, '0') : ''); }
  var o = OPT, slots = [];

  $('badge').append(Hub.icon('M4 6.5h16v13H4ZM4 10.5h16M8 3.5v4M16 3.5v4M12 13.5a2 2 0 1 0 0 4a2 2 0 1 0 0-4'));
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function parse() {
    slots = (o.schedule || []).map(function (line) {
      var m = /^\s*(\S+)\s+(\d{1,2})[:hH](\d{2})?\s*(?:=\s*(.+))?$/.exec(String(line)); if (!m) return null;
      var d = DAYS.map(norm).indexOf(norm(m[1])); if (d < 0) d = DAYS_EN.indexOf(norm(m[1])); if (d < 0) d = DAYS_EN.map(function (x) { return x.slice(0, 3); }).indexOf(norm(m[1]).slice(0, 3)); if (d < 0) return null;
      return { day: d, h: Math.min(23, +m[2]), m: Math.min(59, +(m[3] || 0)), name: (m[4] || 'Live').trim() };
    }).filter(Boolean);
  }
  /* Prochaines occurrences (et celle en cours), triées. */
  function upcoming(now) {
    var dur = Math.max(.5, Number(o.hours) || 3) * 36e5, out = [];
    slots.forEach(function (s) {
      for (var w = -1; w <= 1; w++) {
        var t = new Date(now); t.setHours(s.h, s.m, 0, 0); t.setDate(t.getDate() + ((s.day - t.getDay() + 7) % 7) + w * 7);
        if (t.getTime() + dur > now.getTime()) out.push({ at: t, end: new Date(t.getTime() + dur), name: s.name });
      }
    });
    out.sort(function (a, b) { return a.at - b.at; });
    return out.filter(function (x, i) { return !i || x.at - out[i - 1].at > 0; });
  }
  function part(n, u) { var b = el('div', 'part'); b.append(el('b', '', String(n).padStart(2, '0')), el('small', '', u)); return b; }
  function when(d) {
    var today = new Date(), tom = new Date(); tom.setDate(today.getDate() + 1);
    var day = d.toDateString() === today.toDateString() ? (d.getHours() >= 18 ? 'Ce soir' : 'Aujourd\u2019hui') : d.toDateString() === tom.toDateString() ? 'Demain' : d.toLocaleDateString(I18N.loc(), { weekday: 'long', day: 'numeric', month: 'long' });
    return I18N.t(day.charAt(0).toUpperCase() + day.slice(1)) + ', ' + hm(d);
  }
  function tick() {
    var now = new Date(), list = upcoming(now), c = $('count'); c.textContent = '';
    var next = list[0], live = next && next.at <= now;
    $('screen').classList.toggle('live', !!live);
    if (!next) {
      $('label').textContent = 'Prochain live'; $('name').textContent = 'Aucun live prévu'; $('when').textContent = '';
      c.append(el('span', 'hint', 'Écris ton planning dans le Edge Hub.'));
    } else if (live) {
      $('label').textContent = 'En live'; $('name').textContent = next.name; $('when').textContent = I18N.t('depuis') + ' ' + hm(next.at);
      var dot = el('span', 'onair'); dot.append(el('i'), document.createTextNode('EN DIRECT')); c.append(dot);
    } else {
      $('label').textContent = 'Prochain live'; $('name').textContent = next.name; $('when').textContent = when(next.at);
      var t = Math.max(0, Math.floor((next.at - now) / 1000)), d = Math.floor(t / 86400), h = Math.floor(t % 86400 / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
      if (d) c.append(part(d, d > 1 ? 'jours' : 'jour'));
      c.append(part(h, 'h'), part(m, 'min'));
      if (o.seconds !== false && !d) c.append(part(s, 's'));
    }
    var w = $('week'); w.textContent = '';
    list.slice(live ? 1 : 1, 4).forEach(function (x) { var li = el('li'); li.append(el('b', '', x.name), el('span', '', when(x.at))); w.append(li); });
    w.hidden = !w.children.length;
    clearTimeout(tick.t); tick.t = setTimeout(tick, 1000 - now.getMilliseconds() + 5);
  }

  Hub.on('config', function () { o = Hub.opts(OPT); parse(); tick(); });
  function init() {
    var cfg = L.settings(DEF);
    Hub.local(cfg); Object.assign(OPT, { hours: Number(cfg.liveHours) || 3, seconds: cfg.showSeconds !== false });
    Hub.start({ kind: 'nextlive', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    o = Hub.opts(OPT); parse(); tick();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
