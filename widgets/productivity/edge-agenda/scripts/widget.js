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
  function icsDate(v, params) {
    var m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/); if (!m) return null;
    var allDay = !m[4] || /VALUE=DATE(?!-)/.test(params);
    if (allDay) return { d: new Date(+m[1], +m[2] - 1, +m[3]), all: true };
    var d = m[7] ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0))) : new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
    return { d: d, all: false };
  }
  function parseIcs(text) {
    var out = [], cur = null;
    unfold(text).split('\n').forEach(function (line) {
      if (line === 'BEGIN:VEVENT') { cur = { ex: [] }; return; }
      if (line === 'END:VEVENT') { if (cur && cur.start && !cur.cancel) out.push(cur); cur = null; return; }
      if (!cur) return;
      var i = line.indexOf(':'); if (i < 0) return;
      var head = line.slice(0, i), val = line.slice(i + 1), name = head.split(';')[0].toUpperCase(), params = head.slice(name.length);
      if (name === 'SUMMARY') cur.title = unesc(val);
      else if (name === 'LOCATION') cur.where = unesc(val);
      else if (name === 'DTSTART') { var s = icsDate(val, params); if (s) { cur.start = s.d; cur.all = s.all; } }
      else if (name === 'DTEND') { var e = icsDate(val, params); if (e) cur.end = e.d; }
      else if (name === 'RRULE') cur.rrule = val;
      else if (name === 'EXDATE') val.split(',').forEach(function (x) { var d = icsDate(x, params); if (d) cur.ex.push(d.d.getTime()); });
      else if (name === 'STATUS' && /CANCELLED/i.test(val)) cur.cancel = true;
      else if (name === 'RECURRENCE-ID') cur.recur = true;
    });
    return out;
  }
  /* Répétitions simples (jour, semaine, mois, an ; INTERVAL, COUNT, UNTIL, BYDAY) dans la fenêtre [a, b]. */
  var BYDAY = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
  function expand(ev, a, b) {
    var dur = (ev.end ? ev.end - ev.start : (ev.all ? 864e5 : 36e5));
    if (!ev.rrule) return ev.start <= b && ev.start.getTime() + dur >= a ? [ev.start] : [];
    var r = {}; ev.rrule.split(';').forEach(function (p) { var kv = p.split('='); r[kv[0].toUpperCase()] = kv[1]; });
    var freq = r.FREQ, step = Math.max(1, +r.INTERVAL || 1), count = +r.COUNT || 0, until = r.UNTIL ? (icsDate(r.UNTIL, '') || {}).d : null;
    var days = r.BYDAY ? r.BYDAY.split(',').map(function (x) { return BYDAY[x.slice(-2)]; }).filter(function (x) { return x !== undefined; }) : null;
    var res = [], n = 0, d = new Date(ev.start), guard = 0;
    while (guard++ < 3000) {
      var cands = [d];
      if (freq === 'WEEKLY' && days) { var w0 = new Date(d); w0.setDate(d.getDate() - d.getDay()); cands = days.slice().sort().map(function (k) { var x = new Date(w0); x.setDate(w0.getDate() + k); return x; }).filter(function (x) { return x >= ev.start; }); }
      for (var i = 0; i < cands.length; i++) {
        var c = cands[i];
        if (until && c > until) return res;
        if (count && n >= count) return res;
        n++;
        if (c > b) return res;
        if (c.getTime() + dur >= a && ev.ex.indexOf(c.getTime()) < 0) res.push(new Date(c));
      }
      if (freq === 'DAILY') d.setDate(d.getDate() + step);
      else if (freq === 'WEEKLY') d.setDate(d.getDate() + 7 * step);
      else if (freq === 'MONTHLY') d.setMonth(d.getMonth() + step);
      else if (freq === 'YEARLY') d.setFullYear(d.getFullYear() + step);
      else return res;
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
      Hub.call('hub.ics', { url: c.url }).then(function (t) { feeds[c.url] = { ok: true, list: parseIcs(t) }; paint(); }, function (e) { feeds[c.url] = { ok: false, err: e.message }; paint(); });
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
      var f = feeds[c.url]; if (!f || !f.ok) return;
      f.list.forEach(function (ev) { if (ev.recur) { if (ev.start >= a && ev.start <= b) res.push({ title: ev.title, start: ev.start, end: ev.end, all: ev.all, cal: c.name, color: c.color }); return; }
        expand(ev, a, b).forEach(function (d) { res.push({ title: ev.title || 'Sans titre', start: d, end: ev.end ? new Date(d.getTime() + (ev.end - ev.start)) : null, all: ev.all, cal: c.name, color: c.color, where: ev.where }); }); });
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
    var groups = []; list.forEach(function (e) { var k = new Date(e.start).toDateString(), g = groups[groups.length - 1]; if (!g || g.k !== k) groups.push(g = { k: k, d: e.start, items: [] }); g.items.push(e); });
    var box = $('days'); box.textContent = '';
    var errs = cals().filter(function (c) { return feeds[c.url] && !feeds[c.url].ok; });
    var today = list.filter(function (e) { return new Date(e.start).toDateString() === new Date().toDateString(); }).length;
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
