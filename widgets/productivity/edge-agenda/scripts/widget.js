/* Edge Agenda : les prochains rendez-vous, lus dans des calendriers iCal par le Edge Hub
   (lien « adresse secrète au format iCal » de Google Agenda, lien ICS d'Outlook…) et écrits à la main dans le Hub. */
(function () {
  'use strict';
  var $ = L.$, el = L.el;
  var DEF = { hubName: 'Agenda', demoMode: false, dayRange: 7, keepPast: false, themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  var OPT = { calendars: [], events: [], days: 7, past: false };
  var COLORS = ['#0A84FF', '#FFA6CB', '#A99BFF', '#30D158', '#FF9F0A', '#64D2FF'];
  var o = OPT, demo = false, feeds = {}, fetchT = 0;

  $('badge').append(Hub.icon('M4 6h16v14H4ZM4 10h16M8 3.5v4M16 3.5v4'));

  /* ---------- Lecture iCal (ICS) ---------- */
  function unfold(t) { return String(t).replace(/\r\n/g, '\n').replace(/\n[ \t]/g, ''); }
  function unesc(v) { return v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim(); }
  /* Heures d'un calendrier : { d, all, tz }, où d porte l'heure écrite dans le fichier et tz son fuseau (vide = celui du PC).
     Les répétitions se calculent sur l'heure écrite, puis real() donne le vrai moment : un cours à 18 h reste à 18 h après le changement d'heure. */
  var WINTZ = { 'Romance Standard Time': 'Europe/Paris', 'W. Europe Standard Time': 'Europe/Berlin', 'Central Europe Standard Time': 'Europe/Budapest', 'Central European Standard Time': 'Europe/Warsaw', 'GMT Standard Time': 'Europe/London', 'Greenwich Standard Time': 'Atlantic/Reykjavik',
    'E. Europe Standard Time': 'Europe/Chisinau', 'FLE Standard Time': 'Europe/Kiev', 'GTB Standard Time': 'Europe/Athens', 'Russian Standard Time': 'Europe/Moscow', 'Turkey Standard Time': 'Europe/Istanbul', 'Eastern Standard Time': 'America/New_York', 'Central Standard Time': 'America/Chicago',
    'Mountain Standard Time': 'America/Denver', 'Pacific Standard Time': 'America/Los_Angeles', 'Atlantic Standard Time': 'America/Halifax', 'E. South America Standard Time': 'America/Sao_Paulo', 'Tokyo Standard Time': 'Asia/Tokyo', 'Korea Standard Time': 'Asia/Seoul', 'China Standard Time': 'Asia/Shanghai',
    'Singapore Standard Time': 'Asia/Singapore', 'India Standard Time': 'Asia/Kolkata', 'Arabian Standard Time': 'Asia/Dubai', 'AUS Eastern Standard Time': 'Australia/Sydney' };
  var FMT = {};
  function clockOf(tz) {
    if (FMT[tz] === undefined) try { FMT[tz] = new Intl.DateTimeFormat('en-US', { timeZone: WINTZ[tz] || tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); } catch (e) { FMT[tz] = null; }
    return FMT[tz];
  }
  function shift(ms, f) { var p = {}; f.formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = +x.value; }); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ms; }
  function real(d, tz) {
    if (!tz) return d;
    var u = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()); if (tz === 'UTC') return new Date(u);
    var f = clockOf(tz); if (!f) return d;
    var g = u - shift(u, f); return new Date(u - shift(g, f));
  }
  function icsDate(v, params, tz) {
    var m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/); if (!m) return null;
    if (!m[4] || /VALUE=DATE(?!-)/.test(params)) return { d: new Date(+m[1], +m[2] - 1, +m[3]), all: true, tz: '' };
    var z = /TZID="?([^";]+)"?/.exec(params);
    return { d: new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)), all: false, tz: m[7] ? 'UTC' : z ? z[1].replace(/^\/[^/]+\/[^/]+\/(?=\w+\/)/, '') : tz || '' };
  }
  function when0(x) { return real(x.d, x.tz).getTime(); }
  function parseIcs(text) {
    var out = [], cur = null, sub = 0, tz = '', moved = {};
    unfold(text).split('\n').forEach(function (line) {
      if (line === 'BEGIN:VEVENT') { cur = { ex: [] }; sub = 0; return; }
      if (line === 'END:VEVENT') { if (cur && cur.start) out.push(cur); cur = null; return; }
      var i = line.indexOf(':'); if (i < 0) return;
      if (/^X-WR-TIMEZONE/i.test(line) && !cur) { tz = line.slice(i + 1).trim(); return; }
      if (!cur) return;
      /* Rappels rangés dans le rendez-vous (VALARM) : leurs lignes ne sont pas les siennes. */
      if (/^BEGIN:/.test(line)) { sub++; return; } if (/^END:/.test(line)) { sub--; return; } if (sub > 0) return;
      /* Un « : » entre guillemets fait partie des options, pas de la valeur. */
      if (line.indexOf('"') >= 0 && line.indexOf('"') < i) { var q = /^(?:[^":]|"[^"]*")*:/.exec(line); if (q) i = q[0].length - 1; }
      var head = line.slice(0, i), val = line.slice(i + 1), name = head.split(';')[0].toUpperCase(), params = head.slice(name.length);
      if (name === 'SUMMARY') cur.title = unesc(val);
      else if (name === 'LOCATION') cur.where = unesc(val);
      else if (name === 'UID') cur.uid = val;
      else if (name === 'DTSTART') { var s = icsDate(val, params, tz); if (s) { cur.start = s.d; cur.all = s.all; cur.tz = s.tz; } }
      else if (name === 'DTEND') { var e = icsDate(val, params, tz); if (e) cur.end = when0(e); }
      else if (name === 'DURATION') { var u = /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/.exec(val); if (u) cur.dur = ((+u[1] || 0) * 7 + (+u[2] || 0)) * 864e5 + (+u[3] || 0) * 36e5 + (+u[4] || 0) * 6e4; }
      else if (name === 'RRULE') cur.rrule = val;
      else if (name === 'EXDATE') val.split(',').forEach(function (x) { var d = icsDate(x, params, tz); if (d) cur.ex.push(when0(d)); });
      else if (name === 'STATUS' && /CANCELLED/i.test(val)) cur.cancel = true;
      else if (name === 'RECURRENCE-ID') { var c = icsDate(val, params, tz); if (c) cur.recur = when0(c); }
    });
    out.forEach(function (ev) {
      if (ev.end) ev.dur = ev.end - real(ev.start, ev.tz); ev.has = ev.dur > 0; if (!ev.has) ev.dur = ev.all ? 864e5 : 36e5;
      if (ev.recur) (moved[ev.uid] = moved[ev.uid] || []).push(ev.recur);
    });
    /* Une fois déplacée ou annulée, une répétition ne se montre plus à son ancienne heure. */
    out.forEach(function (ev) { if (!ev.recur && moved[ev.uid]) ev.ex = ev.ex.concat(moved[ev.uid]); });
    return out.filter(function (ev) { return !ev.cancel; });
  }
  /* Répétitions (jour, semaine, mois, an ; INTERVAL, COUNT, UNTIL, BYDAY avec rang, BYMONTHDAY, BYSETPOS) dans la fenêtre [a, b]. */
  var BYDAY = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
  function expand(ev, a, b) {
    var res = [];
    function keep(d) { var r = real(d, ev.tz); if (r <= b && r.getTime() + ev.dur > a && ev.ex.indexOf(r.getTime()) < 0) res.push(r); }
    if (!ev.rrule) { keep(ev.start); return res; }
    var r = {}; ev.rrule.split(';').forEach(function (p) { var kv = p.split('='); r[kv[0].toUpperCase()] = kv[1]; });
    var step = Math.max(1, +r.INTERVAL || 1), count = +r.COUNT || 0, u = r.UNTIL ? icsDate(r.UNTIL, '', ev.tz) : null, until = u ? when0(u) + (u.all ? 864e5 - 1 : 0) : Infinity;
    var days = r.BYDAY ? r.BYDAY.split(',').map(function (x) { return { n: parseInt(x, 10) || 0, d: BYDAY[x.slice(-2)] }; }).filter(function (x) { return x.d !== undefined; }) : null;
    var mdays = r.BYMONTHDAY ? r.BYMONTHDAY.split(',').map(Number) : null, months = r.BYMONTH ? r.BYMONTH.split(',').map(Number) : null, pos = r.BYSETPOS ? r.BYSETPOS.split(',').map(Number) : null;
    var s = ev.start, w1 = r.WKST === 'SU' ? 0 : 1, n = 0;
    function at(y, m, d) { return new Date(y, m, d, s.getHours(), s.getMinutes(), s.getSeconds()); }
    function month(y, m) {
      var last = new Date(y, m + 1, 0).getDate(), l = [];
      for (var d = 1; d <= last; d++) {
        var wd = new Date(y, m, d).getDay(), okD = !days || days.some(function (x) { return x.d === wd && (!x.n || (x.n > 0 ? Math.ceil(d / 7) === x.n : Math.ceil((last - d + 1) / 7) === -x.n)); });
        if (okD && (mdays ? mdays.indexOf(d) >= 0 || mdays.indexOf(d - last - 1) >= 0 : days || d === s.getDate())) l.push(at(y, m, d));
      }
      return pos ? l.filter(function (_, i) { return pos.indexOf(i + 1) >= 0 || pos.indexOf(i - l.length) >= 0; }) : l;
    }
    for (var k = 0; k < 20000; k++) {
      var c = [], y = s.getFullYear(), m = s.getMonth(), base;
      if (r.FREQ === 'DAILY') { base = at(y, m, s.getDate() + k * step); if (!days || days.some(function (x) { return x.d === base.getDay(); })) c = [base]; }
      else if (r.FREQ === 'WEEKLY') {
        base = at(y, m, s.getDate() - (s.getDay() - w1 + 7) % 7 + k * step * 7);
        c = (days ? days.map(function (x) { return (x.d - w1 + 7) % 7; }) : [(s.getDay() - w1 + 7) % 7]).sort().map(function (o) { return at(base.getFullYear(), base.getMonth(), base.getDate() + o); });
      } else if (r.FREQ === 'MONTHLY') { base = at(y, m + k * step, 1); c = month(base.getFullYear(), base.getMonth()); }
      else if (r.FREQ === 'YEARLY') { base = at(y + k * step, 0, 1); (months || [m + 1]).slice().sort(function (p, q) { return p - q; }).forEach(function (x) { c = c.concat(month(y + k * step, x - 1)); }); }
      else { keep(s); return res; }
      if (months && r.FREQ !== 'YEARLY') c = c.filter(function (x) { return months.indexOf(x.getMonth() + 1) >= 0; });
      for (var i = 0; i < c.length; i++) {
        if (c[i] < s) continue;
        var t = real(c[i], ev.tz).getTime(); if (t > until || (count && n >= count)) return res;
        n++; if (t > b) return res;
        keep(c[i]);
      }
      if (base > b.getTime() + 2 * 864e5) return res;
    }
    return res;
  }

  /* ---------- Rendez-vous écrits dans le Hub : « JJ/MM HH:MM = Titre » ou « Lundi 18:00 = Titre » ---------- */
  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], DAYS_EN = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  function manual(a, b) {
    var res = [];
    (o.events || []).forEach(function (line) {
      var p = String(line).split('='), when = (p[0] || '').trim().toLowerCase(), title = p.slice(1).join('=').trim() || 'Rendez-vous';
      var tm = when.match(/(\d{1,2})[:h](\d{2})\s*(am|pm)?/), hh = tm ? (+tm[1] % (tm[3] ? 12 : 24)) + (tm[3] === 'pm' ? 12 : 0) : 0, mm = tm ? +tm[2] : 0, all = !tm;
      var dm = when.match(/(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{2,4}))?/), jour = JOURS.filter(function (j) { return when.indexOf(j) === 0; })[0]; if (!jour) { var en = DAYS_EN.filter(function (j) { return when.indexOf(j) === 0; })[0]; if (en) jour = JOURS[DAYS_EN.indexOf(en)]; }
      if (dm) {
        var y = dm[3] ? (dm[3].length === 2 ? 2000 + +dm[3] : +dm[3]) : a.getFullYear(), d = new Date(y, +dm[2] - 1, +dm[1], hh, mm);
        if (!dm[3] && d < a - 864e5) d.setFullYear(y + 1);
        if (d >= a - 864e5 && d <= b) res.push({ title: title, start: d, all: all, cal: 'Hub', color: COLORS[1] });
      } else if (jour) {
        for (var k = 0; k < 15; k++) { var x = new Date(a); x.setDate(a.getDate() + k); x.setHours(hh, mm, 0, 0); if (x.getDay() === JOURS.indexOf(jour) && x <= b) res.push({ title: title, start: x, all: all, cal: 'Hub', color: COLORS[1] }); }
      }
    });
    return res;
  }

  function cals() { return (o.calendars || []).map(function (l, i) { var s = String(l).trim(), k = s.indexOf('='), url = (k >= 0 && !/^https?:|^webcal:/i.test(s) ? s.slice(k + 1) : s).trim(); return { name: k >= 0 && !/^https?:|^webcal:/i.test(s) ? s.slice(0, k).trim() : 'Calendrier ' + (i + 1), url: url, color: COLORS[(i * 2) % COLORS.length] }; }).filter(function (c) { return c.url; }); }
  function fetchAll() {
    clearTimeout(fetchT); fetchT = setTimeout(fetchAll, 15 * 60000);
    if (demo || !Hub.up()) return;
    cals().forEach(function (c) {
      Hub.call('hub.ics', { url: c.url }).then(function (t) { feeds[c.url] = { ok: true, list: parseIcs(t) }; paint(); }, function (e) { /* injoignable : on garde les derniers rendez-vous lus */ feeds[c.url] = { ok: false, err: e.message, list: (feeds[c.url] || {}).list }; paint(); });
    });
  }

  function demoEvents(a) {
    function at(day, h, m) { var x = new Date(a); x.setDate(a.getDate() + day); x.setHours(h, m || 0, 0, 0); return x; }
    return [{ title: 'Croquis de la commission de Mira', start: at(0, 14), end: at(0, 16), color: COLORS[1], cal: 'Atelier' },
      { title: 'Live jeu', start: at(0, 20), end: at(0, 23), color: COLORS[2], cal: 'Stream' },
      { title: 'Rendez-vous médecin', start: at(1, 10, 30), color: COLORS[0], cal: 'Perso' },
      { title: 'Envoi du WIP à Kaelis', start: at(2, 0), all: true, color: COLORS[1], cal: 'Atelier' },
      { title: 'Live discussion', start: at(3, 20), color: COLORS[2], cal: 'Stream' },
      { title: 'Courses', start: at(4, 11), color: COLORS[3], cal: 'Perso' }];
  }
  function all() {
    var a = new Date(); a.setHours(0, 0, 0, 0); var b = new Date(a); b.setDate(a.getDate() + Math.max(1, Number(o.days) || 7));
    if (demo) return demoEvents(a);
    var res = manual(a, b);
    cals().forEach(function (c) {
      var f = feeds[c.url]; if (!f || !f.list) return;
      f.list.forEach(function (ev) {
        expand(ev, a, b).forEach(function (d) { res.push({ title: ev.title || 'Sans titre', start: d, end: ev.has ? new Date(d.getTime() + ev.dur) : null, all: ev.all, cal: c.name, color: c.color, where: ev.where }); });
      });
    });
    return res;
  }

  function hm(d) { return I18N.lang === 'en' ? d.toLocaleTimeString(I18N.loc(), { hour: 'numeric', minute: '2-digit' }) : d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes(); }
  function dayName(d) {
    var t = new Date(); t.setHours(0, 0, 0, 0); var n = Math.round((new Date(d).setHours(0, 0, 0, 0) - t) / 864e5);
    if (n === 0) return 'Aujourd\u2019hui'; if (n === 1) return 'Demain';
    var s = d.toLocaleDateString(I18N.loc(), { weekday: 'long', day: 'numeric', month: 'long' }); return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function paint() {
    var now = Date.now(), list = all().filter(function (e) { var end = e.end ? e.end.getTime() : e.start.getTime() + (e.all ? 864e5 : 36e5); return o.past || end > now; });
    list.sort(function (x, y) { return x.start - y.start || (y.all ? 1 : 0) - (x.all ? 1 : 0); });
    /* Commencé avant aujourd'hui et pas fini (vacances, nuit) : rangé sous aujourd'hui. */
    var day0 = new Date(); day0.setHours(0, 0, 0, 0); function dayOf(e) { return e.start < day0 ? day0 : e.start; }
    var groups = []; list.forEach(function (e) { var k = dayOf(e).toDateString(), g = groups[groups.length - 1]; if (!g || g.k !== k) groups.push(g = { k: k, d: dayOf(e), items: [] }); g.items.push(e); });
    var box = $('days'); box.textContent = '';
    var errs = cals().filter(function (c) { return feeds[c.url] && !feeds[c.url].ok; });
    var today = list.filter(function (e) { return dayOf(e).toDateString() === new Date().toDateString(); }).length;
    $('sub').textContent = errs.length ? errs.length + ' calendrier' + (errs.length > 1 ? 's' : '') + ' injoignable' + (errs.length > 1 ? 's' : '') : today ? today + ' aujourd\u2019hui' : '';
    $('sub').classList.toggle('err', !!errs.length);
    if (!groups.length) {
      var e = el('div', 'empty'); e.append(el('b', '', 'Rien de prévu'), document.createTextNode(cals().length || (o.events || []).length ? 'Aucun rendez-vous dans les ' + (Number(o.days) || 7) + ' prochains jours.' : 'Ajoute le lien iCal de ton agenda ou tes rendez-vous dans le Edge Hub.'));
      box.append(e); return;
    }
    groups.forEach(function (g) {
      var sec = el('section', 'day'); sec.append(el('h3', '', dayName(g.d)));
      g.items.forEach(function (e) {
        var row = el('div', 'ev' + (e.start <= now && (e.end ? e.end > now : false) ? ' now' : '')); row.style.setProperty('--c', e.color);
        var t = el('span', 'when num', e.all ? 'Journée' : hm(e.start)), body = el('div', 'what');
        body.append(el('b', '', e.title)); var sub = [e.end && !e.all ? 'jusqu\u2019à ' + hm(e.end) : '', e.where || '', e.cal].filter(Boolean).join(' · '); if (sub) body.append(el('span', '', sub));
        row.append(el('i', 'bar'), t, body); sec.append(row);
      });
      box.append(sec);
    });
  }

  Hub.on('config', function () { var before = JSON.stringify(o.calendars || []); o = Hub.opts(OPT); if (JSON.stringify(o.calendars || []) !== before || !Object.keys(feeds).length) fetchAll(); paint(); });
  setInterval(paint, 60000);
  function init() {
    var cfg = L.settings(DEF);
    demo = !!cfg.demoMode;
    Hub.local(cfg); Object.assign(OPT, { days: Number(cfg.dayRange) || 7, past: !!cfg.keepPast });
    Hub.start({ kind: 'agenda', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    o = Hub.opts(OPT); if (!Object.keys(feeds).length) fetchAll(); paint();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
