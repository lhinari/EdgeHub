/* Meld Studio : API Qt WebChannel sur ws://127.0.0.1:13376 (doc : WebChannelAPI.md du repo MeldStudio/streamdeck).
   Client minimal, même protocole que qwebchannel.js qu'on ne peut pas charger à distance.
   Types : 1 signal, 2 mise à jour de propriétés, 3 init, 4 client prêt, 6 appel de méthode, 7 abonnement à un signal, 10 réponse.
   Source unique : shared/lib/meld.js, copié dans chaque widget par npm run build. */
L.meld = function (opt) {
  'use strict';
  var M = { ws: null, id: 0, cbs: {}, names: {}, props: {}, ready: false, retry: 0, timer: 0, host: 0, port: 13376, gainSig: -1, watched: {}, gains: {} };
  var CTX = 'edge-' + Math.random().toString(36).slice(2, 8);
  function changed() { opt.onChange && opt.onChange(); }

  function start(port) {
    stop(); M.port = parseInt(port, 10) || 13376; M.retry = 0; M.host = 0; connect();
  }
  function stop() {
    clearTimeout(M.timer);
    if (M.ws) { M.ws.onclose = M.ws.onmessage = M.ws.onopen = null; M.ws.close(); M.ws = null; }
    M.props = {}; M.ready = false; M.cbs = {}; M.watched = {}; changed();
  }
  function send(o) { if (M.ws && M.ws.readyState === 1) M.ws.send(JSON.stringify(o)); }
  function connect() {
    var host = ['127.0.0.1', 'localhost'][M.host % 2], opened = false, s;
    try { s = M.ws = new WebSocket('ws://' + host + ':' + M.port); } catch (e) { return later(false); }
    s.onopen = function () { opened = true; var id = ++M.id; M.cbs[id] = init; send({ type: 3, id: id }); };
    s.onmessage = function (e) {
      var m; try { m = JSON.parse(e.data); if (typeof m === 'string') m = JSON.parse(m); } catch (x) { return; }
      if (m.type === 10) { var cb = M.cbs[m.id]; delete M.cbs[m.id]; if (cb) cb(m.data); }
      else if (m.type === 2) {
        (m.data || []).forEach(function (u) {
          if (u.object !== 'meld') return;
          Object.keys(u.properties || {}).forEach(function (k) { if (M.names[k]) M.props[M.names[k]] = u.properties[k]; });
        });
        send({ type: 4 });
        /* Meld oublie les observateurs quand il recrée les pistes : on les redemande si la liste change. */
        rewatch(); changed();
      } else if (m.type === 1 && m.object === 'meld' && m.signal === M.gainSig && m.args) {
        M.gains[m.args[0]] = { gain: Number(m.args[1]), muted: !!m.args[2] };
        opt.onGain && opt.onGain(m.args[0], Number(m.args[1]), !!m.args[2]);
      }
    };
    s.onclose = function () { if (s === M.ws) { M.ws = null; M.ready = false; M.watched = {}; changed(); later(opened); } };
  }
  function init(data) {
    var o = data && data.meld;
    if (!o) { if (M.ws) M.ws.close(); return; }
    (o.properties || []).forEach(function (p) { M.names[p[0]] = p[1]; M.props[p[1]] = p[3]; });
    M.gainSig = -1;
    (o.signals || []).forEach(function (s) { if (s[0] === 'gainUpdated') M.gainSig = s[1]; });
    if (M.gainSig >= 0) send({ type: 7, object: 'meld', signal: M.gainSig });
    send({ type: 4 }); M.ready = true; M.retry = 0;
    rewatch(); changed();
  }
  function later(opened) { if (!opened) M.host++; M.retry++; M.timer = setTimeout(connect, L.backoff(M.retry)); }

  /* Méthodes appelées par leur nom, comme le fait qwebchannel.js de Qt 6. */
  function call(method, args) {
    return new Promise(function (ok, ko) {
      if (!M.ready) return ko(new Error('hors ligne'));
      var id = ++M.id, t = setTimeout(function () { delete M.cbs[id]; ko(new Error('délai dépassé')); }, 5000);
      M.cbs[id] = function (v) { clearTimeout(t); ok(v); };
      send({ type: 6, object: 'meld', method: method, args: args || [], id: id });
    });
  }

  /* Le volume d'une piste n'est pas dans la session : Meld l'envoie (gainUpdated) aux pistes qu'on observe. */
  var want = [];
  function watch(ids) { want = ids.slice(); rewatch(); }
  function rewatch() {
    if (!M.ready) return;
    var items = (M.props.session && M.props.session.items) || {}, keep = {};
    want.forEach(function (id) {
      if (!items[id]) return; keep[id] = 1;
      if (!M.watched[id]) { M.watched[id] = 1; call('registerTrackObserver', [CTX, id]).catch(function () { delete M.watched[id]; }); }
    });
    Object.keys(M.watched).forEach(function (id) { if (!keep[id]) { delete M.watched[id]; if (items[id]) call('unregisterTrackObserver', [CTX, id]).catch(function () {}); } });
  }

  function state() {
    var items = (M.props.session && M.props.session.items) || {}, scenes = [], tracks = [];
    Object.keys(items).forEach(function (id) {
      var it = items[id]; if (!it || typeof it !== 'object') return;
      it = Object.assign({ id: id }, it);
      if (it.type === 'scene') scenes.push(it); else if (it.type === 'track') tracks.push(it);
    });
    scenes.sort(function (a, b) { return (a.index || 0) - (b.index || 0) || (a.vertical ? 1 : 0) - (b.vertical ? 1 : 0); });
    return { ok: M.ready, retry: M.retry, scenes: scenes, tracks: tracks, streaming: !!M.props.isStreaming, recording: !!M.props.isRecording, gains: M.gains };
  }

  return { start: start, stop: stop, call: call, state: state, watch: watch };
};
