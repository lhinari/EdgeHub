/* Edge Événements : follows, abos, bits, raids, récompenses et dons reçus par Streamer.bot (port 8080),
   avec les compteurs de la session (gardés 6 h après le dernier événement). Les tests de Streamer.bot ne comptent pas. */
(function () {
  'use strict';
  var $ = L.$, el = L.el, T = L.twitch;
  var DEF = { hubName: 'Evenements', sbPassword: '', demoMode: false, showFollows: true, showSubs: true, showBits: true, showRaids: true, showRewards: true, showTips: true, showCounters: true, themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  var OPT = { kinds: ['follow', 'sub', 'bits', 'raid', 'redeem', 'tip'], counters: true, max: 40 };
  var NAMES = { follow: 'Follows', sub: 'Abos', bits: 'Bits', raid: 'Raids', tip: 'Dons' };
  var o = OPT, cfg = {}, key = '', st = L.store('edge-alerts'), session = zero(), demoTimer = 0;
  var sb = L.streamerbot({ onChange: paintLink, onEvent: incoming });

  $('badge').append(Hub.icon('M12 3.5a6 6 0 0 0-6 6v4l-2 3h16l-2-3v-4a6 6 0 0 0-6-6ZM10 19.5a2 2 0 0 0 4 0'));
  $('reset').append(Hub.icon('M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v4h4'));
  function zero() { return { follow: 0, sub: 0, bits: 0, raid: 0, tip: 0, seen: 0 }; }
  function load() { session = zero(); try { var s = JSON.parse(st.get('session')); if (s && Date.now() - s.seen < 216e5) session = Object.assign(session, s); } catch (e) { /* rien */ } }
  function save() { session.seen = Date.now(); if (!cfg.demoMode) st.set('session', JSON.stringify(session)); }
  function counts() {
    var box = $('counts'); box.textContent = ''; box.hidden = o.counters === false;
    Object.keys(NAMES).filter(function (k) { return (o.kinds || []).indexOf(k) >= 0; }).forEach(function (k) {
      var c = el('div', 'count ' + k); c.append(Hub.icon(T.ICON[k]), el('b', 'num', session[k].toLocaleString(I18N.loc())), el('small', '', NAMES[k])); box.append(c);
    });
  }
  $('reset').onclick = function () { session = zero(); save(); counts(); L.flash(this, true); };
  function paintLink() {
    var k = cfg.demoMode ? 'demo' : sb.data.state;
    $('dot').className = 'dot ' + k;
    $('sub').textContent = { demo: 'Démo', on: 'Streamer.bot', alert: 'Connexion perdue', off: 'Streamer.bot fermé', wait: 'Connexion…', auth: sb.data.text || 'Mot de passe refusé' }[k] || '';
    var box = $('events');
    if (!box.querySelector('.ev')) {
      box.textContent = ''; var e = el('p', 'empty');
      if (k === 'off' || k === 'alert') e.append(el('b', '', 'Streamer.bot introuvable'), document.createTextNode('Ouvre Streamer.bot et lance son serveur WebSocket (port 8080).'));
      else if (k === 'auth') e.append(el('b', '', 'Mot de passe'), document.createTextNode('Saisis le mot de passe WebSocket dans les réglages iCUE du widget.'));
      else e.append(el('b', '', 'Rien pour l’instant'), document.createTextNode('Follows, abos, bits et raids s’afficheront ici.'));
      box.append(e);
    }
  }
  function incoming(src, type, d) {
    var e = T.describe(type, d); if (!e) return;
    if (e.count && !e.test && session[e.count[0]] !== undefined) { if (session.seen && Date.now() - session.seen > 216e5) session = zero(); /* nouveau live, widget resté allumé */ session[e.count[0]] += e.count[1]; save(); counts(); }
    add(e);
  }
  function add(e) {
    if ((o.kinds || []).indexOf(e.kind) < 0) return;
    var row = el('div', 'ev ' + e.kind), body = el('div', 'txt'), ic = el('span', 'ic');
    ic.append(Hub.icon(T.ICON[e.kind]));
    body.append(el('b', '', e.user), el('span', '', ' ' + e.text)); if (e.msg) body.append(el('q', '', e.msg));
    row.append(ic, body, el('time', 'num', new Date().toLocaleTimeString(I18N.loc(), { hour: '2-digit', minute: '2-digit' })));
    var box = $('events'), empty = box.querySelector('.empty'); if (empty) empty.remove();
    box.prepend(row); while (box.children.length > (Number(o.max) || 40)) box.lastChild.remove();
  }
  var DEMO = [['Follow', { user: { name: 'Pastelune' } }], ['Sub', { user: { name: 'Kaelis' }, subTier: '1000', text: 'Trop hâte de voir la suite !' }],
    ['Cheer', { user: { name: 'Mirabelle' }, bits: 500, message: { message: 'Pour les ombres du dessin' } }], ['Raid', { from_broadcaster_user_name: 'ArtisteAmie', viewers: 37 }],
    ['RewardRedemption', { user: { name: 'Orion_42' }, reward: { title: I18N.t('Dessine mon familier') }, user_input: I18N.t('un petit renard') }], ['GiftBomb', { user: { name: 'Saphira' }, gifts: 5 }], ['Follow', { user: { name: 'Nox' } }]];

  Hub.on('config', function () { o = Hub.opts(OPT); counts(); });
  function init() {
    cfg = L.settings(DEF);
    Hub.local(cfg); Object.assign(OPT, { kinds: [['follow', cfg.showFollows], ['sub', cfg.showSubs], ['bits', cfg.showBits], ['raid', cfg.showRaids], ['redeem', cfg.showRewards], ['tip', cfg.showTips]].filter(function (x) { return x[1] !== false; }).map(function (x) { return x[0]; }), counters: cfg.showCounters !== false });
    Hub.start({ kind: 'alerts', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    o = Hub.opts(OPT);
    var k = [cfg.sbPassword, cfg.demoMode].join('|');
    if (k !== key) {
      key = k; clearInterval(demoTimer); $('events').textContent = '';
      if (cfg.demoMode) {
        sb.stop(); session = { follow: 12, sub: 4, bits: 1500, raid: 1, tip: 0, seen: 0 };
        DEMO.slice(0, 5).forEach(function (x) { var e = T.describe(x[0], x[1]); if (e) add(e); });
        var n = 5; demoTimer = setInterval(function () { var x = DEMO[n++ % DEMO.length]; incoming('Twitch', x[0], x[1]); }, 6000);
      } else { load(); sb.start(8080, cfg.sbPassword); }
    }
    counts(); paintLink();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
