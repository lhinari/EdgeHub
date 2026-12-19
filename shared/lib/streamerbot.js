/* Streamer.bot : serveur WebSocket (127.0.0.1:8080 par défaut). Lecture des événements reprise de Relais (src-tauri/src/events.rs).
   Le mot de passe vient des réglages iCUE, jamais de localStorage.
   Source unique : shared/lib/streamerbot.js, copié dans chaque widget par npm run build. Demande sha256.js. */
L.streamerbot = function (opt) {
  'use strict';
  var S = { ws: null, retry: 0, timer: 0, host: 0, id: 0, pending: {}, port: 8080, password: '', state: 'wait', text: '' };
  var WANTED = { Twitch: ['Follow', 'Sub', 'ReSub', 'GiftSub', 'GiftBomb', 'Cheer', 'Raid', 'RewardRedemption', 'ChatMessage', 'ChatMessageDeleted',
    'UserTimedOut', 'UserBanned', 'ChatCleared', 'StreamOnline', 'StreamOffline'],
    StreamElements: ['Tip'], Streamlabs: ['Donation'], Kofi: ['Donation'], TipeeeStream: ['Donation'], Fourthwall: ['Donation'] };
  function set(s, text) { S.state = s; S.text = text || ''; opt.onChange && opt.onChange(); }

  function start(port, password) { stop(); S.port = parseInt(port, 10) || 8080; S.password = password || ''; S.retry = 0; S.host = 0; connect(); }
  function stop() {
    clearTimeout(S.timer); S.pending = {};
    if (S.ws) { S.ws.onclose = S.ws.onmessage = S.ws.onopen = null; S.ws.close(); S.ws = null; }
    set('wait');
  }
  function request(body) {
    return new Promise(function (ok, ko) {
      if (!S.ws || S.ws.readyState !== 1) return ko(new Error('hors ligne'));
      var id = 'l' + (++S.id); body.id = id;
      S.pending[id] = ok; setTimeout(function () { if (S.pending[id]) { delete S.pending[id]; ko(new Error('délai dépassé')); } }, 6000);
      S.ws.send(JSON.stringify(body));
    });
  }
  function connect() {
    var host = ['127.0.0.1', 'localhost'][S.host % 2], opened = false, s;
    try { s = S.ws = new WebSocket('ws://' + host + ':' + S.port + '/'); } catch (e) { return later(false); }
    s.onopen = function () { opened = true; };
    s.onmessage = function (m) {
      var v; try { v = JSON.parse(m.data); } catch (e) { return; }
      if (v.id && S.pending[v.id]) { var ok = S.pending[v.id]; delete S.pending[v.id]; return ok(v); }
      if (v.request === 'Hello') return hello(v);
      if (v.event && opt.onEvent) opt.onEvent(v.event.source, v.event.type, v.data || {});
    };
    s.onclose = function () { if (s === S.ws) { S.ws = null; if (S.state === 'on') set('alert'); later(opened); } };
  }
  function later(opened) {
    if (S.state === 'auth') { S.timer = setTimeout(connect, 30000); return; }
    if (!opened) S.host++;
    S.retry++; if (S.state !== 'alert' || S.retry > 3) set('off');
    S.timer = setTimeout(connect, L.backoff(S.retry));
  }
  async function hello(h) {
    try {
      if (h.authentication) {
        if (!S.password) return set('auth', 'Mot de passe à saisir dans les réglages du widget');
        var secret = sha256b64(S.password + h.authentication.salt);
        var a = await request({ request: 'Authenticate', authentication: sha256b64(secret + h.authentication.challenge) });
        if (a.status !== 'ok') return set('auth', 'Mot de passe refusé par Streamer.bot');
      }
      var want = WANTED;
      try {
        var avail = (await request({ request: 'GetEvents' })).events || {}; want = {};
        Object.keys(WANTED).forEach(function (src) {
          var l = WANTED[src].filter(function (t) { return (avail[src] || []).indexOf(t) >= 0; }); if (l.length) want[src] = l;
        });
      } catch (e) { /* vieille version : on demande tout */ }
      var sub = await request({ request: 'Subscribe', events: want });
      if (sub.status === 'error') throw new Error('abonnement refusé');
      S.retry = 0; set('on');
      opt.onReady && opt.onReady();
    } catch (e) { if (S.ws) S.ws.close(); }
  }
  return { start: start, stop: stop, request: request, data: S };
};
