/* VTube Studio : API publique sur ws://localhost:8001 (README de DenchiSoft/VTubeStudio).
   Le jeton gardé dans localStorage n'est pas un mot de passe : VTube Studio le crée pour ce widget et peut le révoquer.
   Source unique : shared/lib/vts.js, copié dans chaque widget par npm run build. */
L.vts = function (opt) {
  'use strict';
  var V = { ws: null, id: 0, cbs: {}, retry: 0, timer: 0, poll: 0, host: 0, port: 8001, state: 'wait', model: '', loaded: false, hotkeys: [], expr: [] };
  var PLUGIN = { pluginName: opt.name, pluginDeveloper: 'Edge Hub' };
  function set(s) { V.state = s; opt.onChange && opt.onChange(); }

  function start(port) { stop(); V.port = parseInt(port, 10) || 8001; V.retry = 0; V.host = 0; connect(); }
  function stop() {
    clearTimeout(V.timer); clearInterval(V.poll);
    if (V.ws) { V.ws.onclose = V.ws.onmessage = V.ws.onopen = null; V.ws.close(); V.ws = null; }
    V.cbs = {}; V.model = ''; V.loaded = false; V.hotkeys = []; V.expr = []; set('wait');
  }
  function connect() {
    var host = ['localhost', '127.0.0.1'][V.host % 2], opened = false, s;
    try { s = V.ws = new WebSocket('ws://' + host + ':' + V.port); } catch (e) { return later(false); }
    s.onopen = function () { opened = true; auth(); };
    s.onmessage = function (e) {
      var m; try { m = JSON.parse(e.data); } catch (x) { return; }
      var cb = m.requestID && V.cbs[m.requestID];
      if (cb) { delete V.cbs[m.requestID]; return cb(m); }
      if (m.messageType === 'ModelLoadedEvent') refresh();
      else if (m.messageType === 'ExpressionToggledEvent') expressions();
    };
    s.onclose = function () { if (s === V.ws) { V.ws = null; clearInterval(V.poll); if (V.state !== 'denied') set(V.state === 'on' ? 'alert' : 'off'); later(opened); } };
  }
  function later(opened) { if (!opened) V.host++; V.retry++; if (V.state !== 'denied') V.timer = setTimeout(connect, L.backoff(V.retry)); }
  function req(type, data, wait) {
    return new Promise(function (ok, ko) {
      if (!V.ws || V.ws.readyState !== 1) return ko(new Error('hors ligne'));
      var id = 'l' + (++V.id), t = setTimeout(function () { delete V.cbs[id]; ko(new Error('délai dépassé')); }, wait || 6000);
      V.cbs[id] = function (m) { clearTimeout(t); m.messageType === 'APIError' ? ko(m.data || {}) : ok(m.data || {}); };
      V.ws.send(JSON.stringify({ apiName: 'VTubeStudioPublicAPI', apiVersion: '1.0', requestID: id, messageType: type, data: data || {} }));
    });
  }
  async function auth() {
    try {
      var token = opt.store.get('vtsToken');
      if (token) {
        var a = await req('AuthenticationRequest', Object.assign({ authenticationToken: token }, PLUGIN));
        if (a.authenticated) return ready();
        opt.store.set('vtsToken', null);
      }
      set('auth');
      var data = Object.assign({}, PLUGIN), ic = icon(); if (ic) data.pluginIcon = ic;
      var t = await req('AuthenticationTokenRequest', data, 300000);
      opt.store.set('vtsToken', t.authenticationToken);
      var b = await req('AuthenticationRequest', Object.assign({ authenticationToken: t.authenticationToken }, PLUGIN));
      if (b.authenticated) return ready();
      set('denied');
    } catch (e) {
      if (e && e.errorID === 50) { clearTimeout(V.timer); set('denied'); if (V.ws) V.ws.close(); }
      else if (V.ws) V.ws.close();
    }
  }
  /* Icône 128 x 128 montrée par VTube Studio dans sa demande d'accès. */
  function icon() {
    try {
      var img = opt.iconImage && opt.iconImage(), c = document.createElement('canvas'); c.width = c.height = 128;
      if (!img || !img.complete || !img.naturalWidth) return '';
      c.getContext('2d').drawImage(img, 0, 0, 128, 128);
      return c.toDataURL('image/png').split(',')[1] || '';
    } catch (e) { return ''; }
  }
  function ready() {
    V.retry = 0; set('on');
    ['ModelLoadedEvent', 'ExpressionToggledEvent'].forEach(function (n) { req('EventSubscriptionRequest', { eventName: n, subscribe: true, config: {} }).catch(function () {}); });
    refresh(); clearInterval(V.poll); V.poll = setInterval(refresh, 15000);
  }
  function refresh() {
    req('HotkeysInCurrentModelRequest').then(function (d) {
      V.loaded = !!d.modelLoaded; V.model = d.modelName || '';
      V.hotkeys = (d.availableHotkeys || []).filter(function (h) { return h.type !== 'Unset' && h.type !== 'ToggleExpression'; });
      opt.onChange && opt.onChange();
    }).catch(function () {});
    expressions();
  }
  function expressions() {
    req('ExpressionStateRequest', { details: false }).then(function (d) { V.expr = d.expressions || []; opt.onChange && opt.onChange(); }).catch(function () {});
  }
  function setExpression(file, on) { return req('ExpressionActivationRequest', { expressionFile: file, active: on }).then(expressions, function (e) { expressions(); throw e; }); }
  function hotkey(id) { return req('HotkeyTriggerRequest', { hotkeyID: id }); }

  return { start: start, stop: stop, data: V, setExpression: setExpression, hotkey: hotkey };
};
