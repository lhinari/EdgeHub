/* Edge Météo : temps actuel, prochaines heures et prochains jours, par Open-Meteo (gratuit, sans clé).
   La ville se règle dans le Edge Hub ; ses coordonnées sont cherchées une fois puis gardées. */
(function () {
  'use strict';
  var $ = L.$, el = L.el;
  var DEF = { hubName: 'Meteo', demoMode: false, cityName: 'Paris', hourCount: 8, dayCount: 5, showWind: true, themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  var OPT = { city: 'Paris', hours: 8, days: 5, wind: true };
  var o = OPT, st = L.store('edge-weather'), cfg = {}, timer = 0, last = null;

  var G = {
    sun: 'M12 7.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
    moon: 'M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z',
    partly: 'M8.5 3.5V5M3 8.5h1.5M4.6 4.6l1 1M12.2 6.3A3.6 3.6 0 0 0 5.3 9.6M8 19.5h9a3.5 3.5 0 0 0 0-7a5 5 0 0 0-9.6 1.4A2.8 2.8 0 0 0 8 19.5Z',
    cloud: 'M7 18.5h10a4 4 0 0 0 0-8a5.5 5.5 0 0 0-10.6 1.5A3.3 3.3 0 0 0 7 18.5Z',
    fog: 'M4 8.5h16M3 12.5h18M5 16.5h14',
    rain: 'M7 14.5h10a4 4 0 0 0 0-8a5.5 5.5 0 0 0-10.6 1.5A3.3 3.3 0 0 0 7 14.5ZM8.5 17.5l-1 3M12.5 17.5l-1 3M16.5 17.5l-1 3',
    snow: 'M7 14.5h10a4 4 0 0 0 0-8a5.5 5.5 0 0 0-10.6 1.5A3.3 3.3 0 0 0 7 14.5ZM8 18.5v.01M12 20.5v.01M16 18.5v.01M10 21.5v.01M14 17.5v.01',
    storm: 'M7 14.5h10a4 4 0 0 0 0-8a5.5 5.5 0 0 0-10.6 1.5A3.3 3.3 0 0 0 7 14.5ZM12.5 14.5l-2 3.5h3l-2 3.5'
  };
  /* Codes météo de l'OMM utilisés par Open-Meteo. */
  function kind(code, day) {
    var c = Number(code);
    if (c === 0) return [day ? 'sun' : 'moon', 'Ciel dégagé'];
    if (c === 1) return [day ? 'sun' : 'moon', 'Plutôt dégagé'];
    if (c === 2) return ['partly', 'Partiellement nuageux'];
    if (c === 3) return ['cloud', 'Couvert'];
    if (c === 45 || c === 48) return ['fog', 'Brouillard'];
    if (c >= 51 && c <= 57) return ['rain', 'Bruine'];
    if (c >= 61 && c <= 67) return ['rain', c >= 65 ? 'Forte pluie' : 'Pluie'];
    if (c >= 71 && c <= 77) return ['snow', 'Neige'];
    if (c >= 80 && c <= 82) return ['rain', 'Averses'];
    if (c === 85 || c === 86) return ['snow', 'Averses de neige'];
    if (c >= 95) return ['storm', 'Orage'];
    return ['cloud', '—'];
  }
  function ico(code, day) { return Hub.icon(G[kind(code, day)[0]]); }
  $('badge').append(Hub.icon(G.partly));

  function r(x) { return Math.round(Number(x)); }
  function paint(d, city) {
    last = { d: d, city: city };
    var c = d.current, k = kind(c.weather_code, c.is_day);
    $('city').textContent = city; $('temp').textContent = r(c.temperature_2m) + '°';
    var i = $('ico'); i.textContent = ''; i.append(ico(c.weather_code, c.is_day));
    $('cond').textContent = k[1] + (d.daily ? ' · ' + r(d.daily.temperature_2m_max[0]) + '° / ' + r(d.daily.temperature_2m_min[0]) + '°' : '');
    $('more').textContent = 'Ressenti ' + r(c.apparent_temperature) + '°' + (o.wind !== false ? ' · vent ' + r(c.wind_speed_10m) + ' km/h' : '') + ' · humidité ' + r(c.relative_humidity_2m) + ' %';
    $('upd').textContent = cfg.demoMode ? 'Démo' : 'à ' + new Date().toLocaleTimeString(I18N.loc(), { hour: '2-digit', minute: '2-digit' });
    var hb = $('hours'); hb.textContent = '';
    /* Les heures reçues sont celles de la ville, pas celles du PC. */
    var here = new Date(Date.now() + (d.utc_offset_seconds || 0) * 1000).toISOString().slice(0, 13), start = d.hourly.time.findIndex(function (t) { return t.slice(0, 13) >= here; });
    for (var n = 0; n < Math.max(1, Number(o.hours) || 8) && start >= 0 && start + n < d.hourly.time.length; n++) {
      var j = start + n, t = new Date(d.hourly.time[j]), h = el('div', 'h'), hr = t.getHours(), day = d.hourly.is_day ? !!d.hourly.is_day[j] : hr >= 7 && hr < 19;
      var p = d.hourly.precipitation_probability ? d.hourly.precipitation_probability[j] : null;
      h.append(el('small', '', n === 0 ? 'Maint.' : (I18N.lang === 'en' ? t.toLocaleTimeString(I18N.loc(), { hour: 'numeric' }) : hr + ' h')), ico(d.hourly.weather_code[j], day), el('b', 'num', r(d.hourly.temperature_2m[j]) + '°'), el('span', 'p' + (p >= 30 ? ' wet' : ''), p != null && p >= 10 ? p + ' %' : ''));
      hb.append(h);
    }
    var db = $('days'); db.textContent = '';
    var lo = Math.min.apply(null, d.daily.temperature_2m_min), hi = Math.max.apply(null, d.daily.temperature_2m_max);
    for (var m = 0; m < Math.min(d.daily.time.length, Number(o.days) || 5); m++) {
      var row = el('div', 'd'), dt = new Date(d.daily.time[m] + 'T12:00'), bar = el('div', 'range'), fill = el('i');
      fill.style.left = ((d.daily.temperature_2m_min[m] - lo) / Math.max(1, hi - lo) * 100) + '%';
      fill.style.right = ((hi - d.daily.temperature_2m_max[m]) / Math.max(1, hi - lo) * 100) + '%'; bar.append(fill);
      row.append(el('span', 'dn', m === 0 ? 'Aujourd\u2019hui' : dt.toLocaleDateString(I18N.loc(), { weekday: 'short' }).replace('.', '')), ico(d.daily.weather_code[m], true), el('span', 'num lo', r(d.daily.temperature_2m_min[m]) + '°'), bar, el('span', 'num hi', r(d.daily.temperature_2m_max[m]) + '°'));
      db.append(row);
    }
    $('screen').classList.remove('err');
  }
  function fail(msg) {
    $('screen').classList.add('err');
    if (!last) { $('city').textContent = o.city || 'Météo'; $('temp').textContent = '–'; $('cond').textContent = msg; $('more').textContent = ''; }
    $('upd').textContent = msg;
  }

  async function place(city) {
    var key = 'geo-' + I18N.lang + '-' + city.toLowerCase(), c = st.get(key);
    if (c) try { return JSON.parse(c); } catch (e) { /* refaire */ }
    var res = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=' + I18N.lang + '&name=' + encodeURIComponent(city));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    var j = await res.json(), g = j.results && j.results[0];
    if (!g) throw new Error('Ville introuvable : ' + city);
    var p = { lat: g.latitude, lon: g.longitude, name: g.name };
    st.set(key, JSON.stringify(p)); return p;
  }
  var turn = 0;
  async function load() {
    clearTimeout(timer); timer = setTimeout(load, 15 * 60000);
    if (cfg.demoMode) return paint(demo(), 'Paris');
    var mine = ++turn;
    try {
      var p = await place(String(o.city || 'Paris').trim() || 'Paris');
      var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + p.lat + '&longitude=' + p.lon + '&timezone=auto&forecast_days=7' +
        '&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m,relative_humidity_2m' +
        '&hourly=temperature_2m,weather_code,precipitation_probability,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min';
      var d = await (await fetch(url)).json();
      if (mine !== turn) return;
      if (!d.current) throw new Error('Réponse inattendue');
      paint(d, p.name);
    } catch (e) { if (mine === turn) fail(/introuvable/.test(e.message) ? e.message : 'Hors ligne, nouvel essai bientôt'); clearTimeout(timer); timer = setTimeout(load, last ? 5 * 60000 : 60000); }
  }
  function demo() {
    var now = new Date(), off = -now.getTimezoneOffset() * 60; now.setMinutes(0, 0, 0);
    function wall(t) { return new Date(t.getTime() + off * 1000).toISOString(); }
    var hours = [], codes = [], temps = [], prob = [];
    for (var i = 0; i < 48; i++) { var t = new Date(now.getTime() + i * 36e5); hours.push(wall(t).slice(0, 16)); codes.push([2, 2, 3, 61, 61, 3, 2, 1, 0, 0][i % 10]); temps.push(9 + Math.round(4 * Math.sin(i / 4))); prob.push([0, 10, 30, 70, 80, 40, 10, 0, 0, 0][i % 10]); }
    var days = []; for (var k = 0; k < 7; k++) { var dd = new Date(); dd.setDate(dd.getDate() + k); days.push(wall(dd).slice(0, 10)); }
    return { utc_offset_seconds: off, current: { temperature_2m: 11.4, apparent_temperature: 9.2, weather_code: 2, is_day: 1, wind_speed_10m: 14, relative_humidity_2m: 72 },
      hourly: { time: hours, weather_code: codes, temperature_2m: temps, precipitation_probability: prob },
      daily: { time: days, weather_code: [2, 61, 3, 0, 1, 80, 2], temperature_2m_max: [13, 11, 10, 12, 14, 9, 11], temperature_2m_min: [6, 7, 5, 3, 4, 5, 6] } };
  }

  var lastCity = null;
  function init() {
    cfg = L.settings(DEF);
    Hub.local(cfg); Object.assign(OPT, { city: String(cfg.cityName).trim() || 'Paris', hours: Number(cfg.hourCount) || 8, days: Number(cfg.dayCount) || 5, wind: cfg.showWind !== false });
    Hub.start({ kind: 'weather', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    o = Hub.opts(OPT);
    /* Ville changée : on attend la fin de la frappe. Autre réglage : on redessine sans rien redemander. */
    var k = [o.city, cfg.demoMode].join('|');
    if (k !== lastCity) { var first = lastCity === null; lastCity = k; last = null; clearTimeout(timer); timer = setTimeout(load, first ? 0 : 600); }
    else if (last) paint(last.d, last.city);
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
