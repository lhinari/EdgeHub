/* Edge Horloge : heure, date et jusqu'à trois fuseaux horaires. Réglages dans le Edge Hub. */
(function () {
  'use strict';
  var $ = L.$, el = L.el;
  var DEF = { hubName: 'Horloge', demoMode: false };
  /* zones : « Nom = Fuseau » (fuseaux IANA, par exemple Asia/Tokyo). */
  var OPT = { sec: false, h12: false, date: true, zones: ['Tokyo = Asia/Tokyo', 'Montréal = America/Toronto', 'Los Angeles = America/Los_Angeles'] };
  var o = OPT, zones = [];

  function parse() {
    zones = (o.zones || []).slice(0, 3).map(function (z) {
      var m = /^\s*(.+?)\s*=\s*(\S+)\s*$/.exec(String(z)); if (!m) return null;
      try { new Intl.DateTimeFormat(I18N.loc(), { timeZone: m[2] }); } catch (e) { return null; }
      return { name: m[1], tz: m[2] };
    }).filter(Boolean);
    var box = $('zones'); box.textContent = '';
    zones.forEach(function (z) { var d = el('div', 'zone'), b = el('b', 'num'), s = el('span', '', z.name), off = el('small'); d.append(b, s, off); z.b = b; z.off = off; box.append(d); });
    box.hidden = !zones.length; $('screen').classList.toggle('nozones', !zones.length);
  }
  function fmt(d, tz, sec) {
    var f = { hour: '2-digit', minute: '2-digit', hour12: !!o.h12 }; if (sec) f.second = '2-digit'; if (tz) f.timeZone = tz;
    return d.toLocaleTimeString(I18N.loc(), f);
  }
  /* Décalage par rapport à l'heure d'ici, et « demain » ou « hier ». */
  function offset(d, tz) {
    var here = new Date(d.toLocaleString('en-US')), there = new Date(d.toLocaleString('en-US', { timeZone: tz }));
    var h = Math.round((there - here) / 36e5), day = there.getDate() !== here.getDate() ? (there > here ? ', demain' : ', hier') : '';
    return (h === 0 ? 'Même heure' : (h > 0 ? '+' : '−') + Math.abs(h) + ' h') + day;
  }
  function tick() {
    var d = new Date(), t = fmt(d, null, o.sec), m = /^(.*?)\s?(AM|PM)$/i.exec(t), time = $('time');
    time.textContent = m ? m[1] : t; if (m) time.append(el('small', '', m[2]));
    $('date').textContent = o.date ? d.toLocaleDateString(I18N.loc(), { weekday: 'long', day: 'numeric', month: 'long' }) : '';
    zones.forEach(function (z) { z.b.textContent = fmt(d, z.tz, false); z.off.textContent = offset(d, z.tz); });
    clearTimeout(tick.t); tick.t = setTimeout(tick, 1000 - d.getMilliseconds() + 5);
  }
  Hub.on('config', function () { o = Hub.opts(OPT); parse(); tick(); });
  function init() {
    var cfg = L.settings(DEF);
    Hub.start({ kind: 'clock', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    o = Hub.opts(OPT); parse(); tick();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
