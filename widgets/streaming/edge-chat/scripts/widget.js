/* Edge Chat : le chat Twitch reçu par Streamer.bot (port 8080). Texte du chat : toujours textContent (twitch.js).
   Le mot de passe WebSocket vient des réglages iCUE, jamais de localStorage. */
(function () {
  'use strict';
  var $ = L.$, el = L.el, T = L.twitch;
  var DEF = { hubName: 'Chat', sbPassword: '', demoMode: false, messageSize: 100, hideCommands: true, showBadges: true, ignoredAccounts: 'streamelements, nightbot, streamlabs', themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  var OPT = { hideCommands: true, ignored: 'streamelements, nightbot, streamlabs', badges: true, max: 120, size: 100 };
  var o = OPT, cfg = {}, key = '', follow = true, demoTimer = 0;
  var sb = L.streamerbot({ onChange: paintLink, onEvent: incoming, onReady: function () {} });

  $('badge').append(Hub.icon('M4 5.5h16v10H9l-5 4Z'));
  function ignored() { return String(o.ignored || '').toLowerCase().split(',').map(function (s) { return s.trim(); }).filter(Boolean); }
  function paintLink() {
    var k = cfg.demoMode ? 'demo' : sb.data.state;
    $('dot').className = 'dot ' + k;
    $('sub').textContent = { demo: 'Démo', on: 'Streamer.bot', alert: 'Connexion perdue', off: 'Streamer.bot fermé', wait: 'Connexion…', auth: 'Mot de passe refusé' }[k] || '';
    var list = $('list');
    if (!list.querySelector('.line')) {
      list.textContent = '';
      var e = el('p', 'empty');
      if (k === 'auth') e.append(el('b', '', 'Mot de passe refusé'), document.createTextNode('Vérifie le mot de passe WebSocket dans les réglages iCUE du widget.'));
      else if (k === 'off' || k === 'alert') e.append(el('b', '', 'Streamer.bot introuvable'), document.createTextNode('Ouvre Streamer.bot et lance son serveur WebSocket (port 8080).'));
      else e.append(el('b', '', 'Le chat est calme'), document.createTextNode('Les messages s’afficheront ici.'));
      list.append(e);
    }
  }
  function incoming(src, type, d) {
    if (type === 'ChatMessage') return add(d);
    if (type === 'ChatMessageDeleted') return purge('msg', T.str(d, ['targetMessageId', 'messageId', 'msgId', 'message_id']));
    if (type === 'UserTimedOut' || type === 'UserBanned') return purge('login', T.str(d, ['user_login', 'target_user_login', 'user.login', 'userName', 'user_name']).toLowerCase());
    if (type === 'ChatCleared') { $('list').textContent = ''; paintLink(); }
  }
  function add(d) {
    var m = T.message(d);
    if (ignored().indexOf(m.login) >= 0 || (o.hideCommands !== false && m.text.trim()[0] === '!')) return;
    var list = $('list'), empty = list.querySelector('.empty'); if (empty) empty.remove();
    list.append(m.line({ badges: o.badges !== false, light: document.documentElement.classList.contains('light') }));
    while (list.children.length > (Number(o.max) || 120)) list.firstChild.remove();
    if (follow) list.scrollTop = list.scrollHeight; else $('down').hidden = false;
  }
  function purge(kind, v) { if (v) Array.from($('list').children).forEach(function (n) { if (n.dataset[kind] === v) n.remove(); }); }
  $('list').addEventListener('scroll', function () { var l = $('list'); follow = l.scrollHeight - l.scrollTop - l.clientHeight < 60; if (follow) $('down').hidden = true; }, { passive: true });
  $('down').onclick = function () { follow = true; this.hidden = true; $('list').scrollTop = $('list').scrollHeight; };

  var DEMO = [['Mirabelle', '#FF7EB6', 'Coucou ! Le lineart est trop propre aujourd’hui'], ['Kaelis', '#9AA7FF', 'tu utilises quelle brosse pour les cheveux ?'], ['Nox', '', '!lurk'],
    ['Pastelune', '#7FE3D0', 'ces couleurs 😍'], ['Orion_42', '#F5C26B', 'premier message ici, bonsoir tout le monde !', true], ['Mirabelle', '#FF7EB6', 'hâte de voir les ombres'],
    ['Saphira', '#C49BFF', 'le fond va être en dégradé ?'], ['Kaelis', '#9AA7FF', 'merci pour l’astuce du calque de lumière']];
  function demoLine(i) { var x = DEMO[i % DEMO.length]; add({ user: { name: x[0], login: x[0].toLowerCase(), color: x[1] }, text: I18N.t(x[2]), isFirstMessage: !!x[3], messageId: 'd' + i }); }

  Hub.on('config', function () { o = Hub.opts(OPT); document.documentElement.style.setProperty('--chat', (Number(o.size) || 100) / 100); });
  function init() {
    cfg = L.settings(DEF);
    Hub.local(cfg); Object.assign(OPT, { size: Number(cfg.messageSize) || 100, hideCommands: cfg.hideCommands !== false, badges: cfg.showBadges !== false, ignored: String(cfg.ignoredAccounts) });
    Hub.start({ kind: 'chat', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    o = Hub.opts(OPT); document.documentElement.style.setProperty('--chat', (Number(o.size) || 100) / 100);
    var k = [cfg.sbPassword, cfg.demoMode].join('|');
    if (k !== key) {
      key = k; clearInterval(demoTimer); $('list').textContent = '';
      if (cfg.demoMode) { sb.stop(); for (var i = 0; i < 6; i++) demoLine(i); var n = 6; demoTimer = setInterval(function () { demoLine(n++); }, 3500); }
      else sb.start(8080, cfg.sbPassword);
    }
    paintLink();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
