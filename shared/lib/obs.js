/* OBS Studio 28 et plus : serveur obs-websocket 5 sur ws://127.0.0.1:4455 (Outils > Paramètres du serveur WebSocket).
   Le mot de passe vient des réglages iCUE, jamais de localStorage. Demande sha256.js.
   Messages : 0 bonjour, 1 identification, 2 accepté, 5 événement, 6 demande, 7 réponse. */
L.obs = function (opt) {
  'use strict';
  var O = { ws: null, id: 0, cbs: {}, ready: false, retry: 0, timer: 0, host: 0, port: 4455, password: '', auth: '' };
  var D = blank();
  function blank() { return { scenes: [], current: '', streaming: false, since: 0, recording: false, replay: false }; }
  function changed() { opt.onChange && opt.onChange(); }

  function start(port, password) { stop(); O.port = parseInt(port, 10) || 4455; O.password = password || ''; O.retry = 0; O.host = 0; O.auth = ''; connect(); }
  function stop() {
    clearTimeout(O.timer);
    if (O.ws) { O.ws.onclose = O.ws.onmessage = O.ws.onopen = null; O.ws.close(); O.ws = null; }
    lost(); changed();
  }
  function lost() { O.ready = false; O.cbs = {}; D = blank(); }
  function send(op, d) { if (O.ws && O.ws.readyState === 1) O.ws.send(JSON.stringify({ op: op, d: d })); }
  function connect() {
    var host = ['127.0.0.1', 'localhost'][O.host % 2], opened = false, s;
    try { s = O.ws = new WebSocket('ws://' + host + ':' + O.port); } catch (e) { return later(false); }
    s.onopen = function () { opened = true; };
    s.onmessage = function (e) {
      var m, d; try { m = JSON.parse(e.data); } catch (x) { return; } d = m.d || {};
      if (m.op === 0) hello(d);
      else if (m.op === 2) ready();
      else if (m.op === 5) event(d.eventType, d.eventData || {});
      else if (m.op === 7) { var cb = O.cbs[d.requestId]; delete O.cbs[d.requestId]; if (cb) cb(d); }
    };
    s.onclose = function (e) {
      if (s !== O.ws) return;
      O.ws = null; lost();
      if (e.code === 4009) O.auth = O.password ? 'bad' : 'need';
      changed(); later(opened);
    };
  }
  /* Mot de passe manquant ou refusé : inutile d'insister, on réessaie toutes les 30 s. */
  function later(opened) { if (!opened) { O.host++; O.auth = ''; } O.retry++; O.timer = setTimeout(connect, O.auth ? 30000 : L.backoff(O.retry)); }
  function hello(d) {
    var id = { rpcVersion: 1, eventSubscriptions: 1 | 2 | 4 | 64 }, a = d.authentication;   // général, collections, scènes, sorties
    if (a) {
      if (!O.password) { O.auth = 'need'; O.ws.close(); return; }
      id.authentication = sha256b64(sha256b64(O.password + a.salt) + a.challenge);
    }
    send(1, id);
  }
  function call(type, data) {
    return new Promise(function (ok, ko) {
      if (!O.ready) return ko(new Error('hors ligne'));
      var id = 'e' + (++O.id), t = setTimeout(function () { delete O.cbs[id]; ko(new Error('délai dépassé')); }, 5000);
      O.cbs[id] = function (r) { clearTimeout(t); if (r.requestStatus && r.requestStatus.result) ok(r.responseData || {}); else ko(new Error((r.requestStatus || {}).comment || 'refusé')); };
      send(6, { requestType: type, requestId: id, requestData: data || {} });
    });
  }
  function ready() {
    O.ready = true; O.retry = 0; O.auth = ''; changed();
    scenes(); stream();
    call('GetRecordStatus').then(function (r) { D.recording = !!r.outputActive; changed(); }, no);
    call('GetReplayBufferStatus').then(function (r) { D.replay = !!r.outputActive; changed(); }, no);   // refusé si la relecture n'est pas activée
  }
  function no() {}
  /* OBS numérote les scènes de bas en haut. */
  function scenes() {
    call('GetSceneList').then(function (r) {
      D.current = r.currentProgramSceneName || '';
      D.scenes = (r.scenes || []).slice().sort(function (a, b) { return b.sceneIndex - a.sceneIndex; }).map(function (x) { return x.sceneName; });
      changed();
    }, no);
  }
  function stream() { call('GetStreamStatus').then(function (r) { D.streaming = !!r.outputActive; D.since = r.outputActive ? Date.now() - (Number(r.outputDuration) || 0) : 0; changed(); }, no); }
  function event(type, d) {
    if (type === 'CurrentProgramSceneChanged') { D.current = d.sceneName; changed(); }
    else if (/^(SceneListChanged|SceneNameChanged|SceneCreated|SceneRemoved|CurrentSceneCollectionChanged)$/.test(type)) scenes();
    else if (type === 'StreamStateChanged') { if (!!d.outputActive !== D.streaming) stream(); }
    else if (type === 'RecordStateChanged') { D.recording = !!d.outputActive; changed(); }
    else if (type === 'ReplayBufferStateChanged') { D.replay = !!d.outputActive; changed(); }
  }
  function state() {
    return { ok: O.ready, retry: O.retry, auth: O.auth, streaming: D.streaming, since: D.since, recording: D.recording, replay: D.replay,
      scenes: D.scenes.map(function (n) { return { id: n, name: n, current: n === D.current, vertical: false }; }) };
  }
  return { start: start, stop: stop, call: call, state: state };
};
