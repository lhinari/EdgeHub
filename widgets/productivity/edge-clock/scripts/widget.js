/* Edge Horloge : heure, date et jusqu'à trois fuseaux horaires. Réglages dans iCUE, ou dans le Edge Hub s'il tourne. */
(function () {
  'use strict';
  var $ = L.$, el = L.el;
  var DEF = { hubName: 'Horloge', demoMode: false, clockFormat: 'auto', showSeconds: false, showDate: true, zone1: 'Asia/Tokyo', zone2: 'America/Toronto', zone3: 'America/Los_Angeles', themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  /* Villes proposées dans iCUE. */
  var CITIES = { 'Pacific/Honolulu': 'Honolulu', 'America/Los_Angeles': 'Los Angeles', 'America/Denver': 'Denver', 'America/Chicago': 'Chicago', 'America/New_York': 'New York', 'America/Toronto': 'Montréal', 'America/Mexico_City': 'Mexico', 'America/Bogota': 'Bogotá', 'America/Sao_Paulo': 'São Paulo', 'America/Argentina/Buenos_Aires': 'Buenos Aires', 'UTC': 'UTC', 'Europe/Lisbon': 'Lisbonne', 'Europe/London': 'Londres', 'Europe/Paris': 'Paris', 'Europe/Madrid': 'Madrid', 'Europe/Berlin': 'Berlin', 'Europe/Rome': 'Rome', 'Europe/Stockholm': 'Stockholm', 'Europe/Athens': 'Athènes', 'Europe/Istanbul': 'Istanbul', 'Africa/Lagos': 'Lagos', 'Africa/Cairo': 'Le Caire', 'Africa/Johannesburg': 'Johannesburg', 'Asia/Dubai': 'Dubaï', 'Asia/Kolkata': 'Mumbai', 'Asia/Bangkok': 'Bangkok', 'Asia/Singapore': 'Singapour', 'Asia/Hong_Kong': 'Hong Kong', 'Asia/Shanghai': 'Shanghai', 'Asia/Taipei': 'Taipei', 'Asia/Seoul': 'Séoul', 'Asia/Tokyo': 'Tokyo', 'Australia/Perth': 'Perth', 'Australia/Sydney': 'Sydney', 'Pacific/Auckland': 'Auckland' };
  /* zones : « Nom = Fuseau » (fuseaux IANA, par exemple Asia/Tokyo). */
  var OPT = {}, o = OPT, zones = [];
  function fromIcue(c) {
    var auto = new Intl.DateTimeFormat(navigator.language, { hour: 'numeric' }).resolvedOptions().hour12;
    return { sec: !!c.showSeconds, h12: c.clockFormat === '12' || (c.clockFormat !== '24' && !!auto), date: c.showDate !== false,
      zones: [c.zone1, c.zone2, c.zone3].filter(function (z) { return CITIES[z]; }).map(function (z) { return CITIES[z] + ' = ' + z; }) };
  }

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
    var f = { hour: o.h12 ? 'numeric' : '2-digit', minute: '2-digit', hour12: !!o.h12 }; if (sec) f.second = '2-digit'; if (tz) f.timeZone = tz;
    return d.toLocaleTimeString(I18N.loc(), f);
  }
  /* Décalage par rapport à l'heure d'ici, et « demain » ou « hier ». */
  function offset(d, tz) {
    var here = new Date(d.toLocaleString('en-US')), there = new Date(d.toLocaleString('en-US', { timeZone: tz }));
    var min = Math.round((there - here) / 6e4), h = Math.floor(Math.abs(min) / 60), m = Math.abs(min) % 60, day = there.getDate() !== here.getDate() ? (there > here ? ', demain' : ', hier') : '';
    return (min === 0 ? 'Même heure' : (min > 0 ? '+' : '−') + h + ' h' + (m ? ' ' + m : '')) + day;
  }
  /* L'heure (secondes, AM/PM) rapetisse si elle dépasse la largeur donnée. */
  function fit() {
    var time = $('time'), max = time.parentNode.clientWidth; time.dataset.n = time.textContent.length; time.style.fontSize = '';
    if (time.scrollWidth > max) time.style.fontSize = Math.floor(parseFloat(getComputedStyle(time).fontSize) * max / time.scrollWidth * .98) + 'px';
  }
  function tick() {
    var d = new Date(), t = fmt(d, null, o.sec), m = /^(.*?)\s?(AM|PM)$/i.exec(t), time = $('time');
    time.textContent = m ? m[1] : t; if (m) time.append(el('small', '', m[2])); if (time.dataset.n !== String(time.textContent.length)) fit();
    $('date').textContent = o.date ? d.toLocaleDateString(I18N.loc(), { weekday: 'long', day: 'numeric', month: 'long' }) : '';
    zones.forEach(function (z) { z.b.textContent = fmt(d, z.tz, false); z.off.textContent = offset(d, z.tz); });
    clearTimeout(tick.t); tick.t = setTimeout(tick, 1000 - d.getMilliseconds() + 5);
  }
  Hub.on('config', function () { o = Hub.opts(OPT); parse(); tick(); fit(); });
  addEventListener('resize', fit);
  function init() {
    var cfg = L.settings(DEF);
    OPT = fromIcue(cfg); Hub.local(cfg);
    Hub.start({ kind: 'clock', name: Hub.nameOf(cfg.hubName, DEF.hubName), preview: L.preview });
    o = Hub.opts(OPT); parse(); tick(); fit();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
