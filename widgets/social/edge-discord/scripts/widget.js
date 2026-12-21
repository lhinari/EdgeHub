/* Edge Discord : serveurs, salons, messages, notifications et salon vocal de Discord sur l'Edge.
   Tout passe par le Edge Hub (RPC local de l'appli Discord). Discord ne laisse pas un programme écrire un message :
   « Répondre » ouvre le salon dans l'appli.
   Une seule page, rangée selon la taille (classe de <body>) :
     xl  2536 x 696   tout est visible            tt  696 x 2536   tout est empilé
     l   1688 x 696   salons + chat, appel en bas  t   696 x 1688   chat + appel
     m   onglets                                   s   petits formats, onglets en icônes */
(function () {
  'use strict';
  var $ = L.$, el = L.el;
  var DEF = { hubName: 'Discord', demoMode: false, startView: 'call', showNotes: true, showNames: true, showVolumes: false, showMe: true, showLeave: true, themeMode: 'auto', wallStyle: 'crepuscule', tintColor: '#0A84FF', textSize: 100 };
  var OPT = { names: true, leave: true, volumes: false, self: true, notes: true, start: 'call', favs: [] };
  var G = {
    star: 'M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900L3.500 9.700l5.900-.8Z', dm: 'M4 5.500h16v11H10l-4.500 3.500v-3.500H4Z',
    hash: 'M9.500 4L7.500 20M16.500 4l-2 16M4.500 9h16M3.500 15h16', news: 'M4 10v4h3l8 4.500v-13L7 10ZM18 9.500a4 4 0 0 1 0 5', list: 'M5 7h14M5 12h14M5 17h14',
    mic: 'M9 6.500a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0Z|M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21', head: 'M4.500 15v-3a7.500 7.500 0 0 1 15 0v3|M4.500 14h3v6h-3ZM16.500 14h3v6h-3Z',
    bye: 'M3.500 13.500c5-4.700 12-4.700 17 0l-2.300 2.500-3.300-1.400v-2.400a9 9 0 0 0-5.800 0v2.400L5.800 16Z', set: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5',
    x: 'M6 6l12 12M18 6L6 18', out: 'M14 4h6v6M20 4l-9 9M18 14v5H5V6h5', vol: 'M4 9h4l5-4v14l-5-4H4Z|M16.500 8.500a5 5 0 0 1 0 7', volOff: 'M4 9h4l5-4v14l-5-4H4Z|M16 9.500l5 5M21 9.500l-5 5', cut: 'M4 4l16 16', file: 'M7 3.500h7l4 4v13H7Z|M14 3.500v4h4'
  };
  var TINTS = [['#ff8fb8', '#9c7bff'], ['#4cc3e0', '#4f62e8'], ['#e9b84f', '#e8743b'], ['#3fcf7a', '#1684c9'], ['#b36bf0', '#ec4b7b'], ['#7f9cf5', '#38b2ac']];
  var o = OPT, demo = false, st = null, mem = null;
  var guilds = null, chans = {}, lists = {}, errs = {};
  var V = { view: 'call', guild: null, cur: null };
  var pick = null, armT = 0, sendT = 0, noteT = 0, chanT = 0, demoT = 0, warnT = 0;

  function ic(k, off) { return Hub.icon(G[k] + (off ? '|' + G.cut : '')); }
  function own(n) { n.setAttribute('translate', 'no'); return n; }
  function label(b, t) { b.setAttribute('aria-label', t); return b; }
  function is(c) { return document.body.classList.contains(c); }
  function live() { return !!st && st.phase === 'on' && (demo || Hub.up()); }
  function tint(id) { var h = 0, s = String(id || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return TINTS[h % TINTS.length]; }
  function paintTint(n, id) { var c = tint(id); n.style.setProperty('--c1', c[0]); n.style.setProperty('--c2', c[1]); return n; }
  function initials(n) { return String(n || '?').replace(/^(l|d)['\u2019]/i, '').trim().split(/\s+/).slice(0, 2).map(function (w) { return Array.from(w)[0] || ''; }).join('').toUpperCase() || '?'; }
  function picture(box, path) {
    if (demo || !path) return;
    var im = el('img'); im.alt = ''; im.draggable = false; im.onload = function () { box.textContent = ''; box.append(im); }; im.src = 'http://127.0.0.1:18950/discord/' + path;
  }
  function avatar(u, size) {
    var a = own(paintTint(el('span', 'av', initials(u.name).charAt(0)), u.id)); if (size) a.style.setProperty('--av', size + 'px');
    if (u.avatar) picture(a, 'av/' + u.id + '/' + u.avatar + '.png'); return a;
  }
  function badge(n) { return own(el('i', 'nb num', n > 99 ? '99+' : n)); }
  function unread(id) { var u = st && st.unread && st.unread[id]; return u ? u.n : 0; }
  function unreadIn(guild) { var n = 0, u = (st && st.unread) || {}; Object.keys(u).forEach(function (k) { if ((u[k].guild || 'dm') === guild) n += u[k].n; }); return n; }
  function unreadAll() { var n = 0, u = (st && st.unread) || {}; Object.keys(u).forEach(function (k) { n += u[k].n; }); return n; }
  function guildName(id) { var g = (guilds || []).filter(function (x) { return x.id === id; })[0]; return g ? g.name : ''; }
  /* Petit message d'erreur : Discord fermé, salon interdit… */
  function warn(e) { var n = $('warn'); n.textContent = (e && e.message) || 'Discord ne répond pas'; n.hidden = false; clearTimeout(warnT); warnT = setTimeout(function () { n.hidden = true; }, 4000); }

  /* ================= Demandes au Hub (ou à la démo) ================= */
  function ask(m, p, wait) { return demo ? Promise.resolve(DEMO.call(m, p || {})) : Hub.call(m, p, wait || 12000); }
  function send(m, p) { return ask(m, p).catch(function (e) { warn(e); throw e; }); }
  function quiet() {}

  function loadGuilds() {
    if (!live()) return;
    ask('discord.guilds').then(function (l) {
      guilds = l || [];
      if (!V.guild || (V.guild !== 'fav' && V.guild !== 'dm' && !guildName(V.guild))) V.guild = guilds.length ? guilds[0].id : 'dm';
      errs.guilds = ''; rail(); loadChans();
    }, function (e) { errs.guilds = e.message; side(); });
  }
  function loadChans() {
    var g = V.guild; side();
    if (!live() || !g || g === 'fav' || g === 'dm') return;
    ask('discord.channels', { guild: g }, 20000).then(function (r) { chans[g] = r; errs[g] = ''; if (g === V.guild) side(); firstChannel(); }, function (e) { errs[g] = e.message; if (g === V.guild) side(); });
  }
  /* Au premier affichage, le premier salon du serveur s'ouvre (grandes tailles), sans marquer d'autre salon comme lu. */
  function firstChannel() {
    if (V.cur || !st.chat || !(is('xl') || is('l') || is('t') || is('tt'))) return;
    var c = chans[V.guild]; if (c && c.text.length) open({ id: c.text[0].id, name: c.text[0].name, guild: V.guild }, true);
  }
  function open(c, stay) {
    V.cur = c; save();
    if (!stay && !is('xl') && !is('tt') && !(is('l') && V.view !== 'call')) V.view = 'chat';
    layout(); loadMessages(true); side(); rail(); tabs();
  }
  function loadMessages(jump) {
    var c = V.cur; chat(jump); if (!c || !live() || !st.chat) return;
    ask('discord.messages', { channel: c.id }).then(function (r) {
      lists[c.id] = r.messages || []; errs['m' + c.id] = '';
      if (V.cur && V.cur.id === c.id) { if (!c.name && r.name) c.name = r.name; chat(jump); }
    }, function (e) { errs['m' + c.id] = e.message; if (V.cur && V.cur.id === c.id) chat(); });
  }
  function chatShown() { return is('xl') || is('tt') || is('l') || (is('t') ? V.view !== 'chans' : V.view === 'chat'); }

  /* ================= Rail : favoris, messages privés, serveurs ================= */
  function rail() {
    var r = $('rail'), top = r.scrollTop; r.textContent = '';
    var list = [{ id: 'fav', name: 'Favoris', g: 'star' }, { id: 'dm', name: 'Messages privés', g: 'dm' }].concat(guilds || []);
    list.forEach(function (s) {
      var b = el('button', 'sv' + (s.g ? ' plain' : '') + (s.id === V.guild ? ' on' : '')); label(b, s.name);
      if (s.g) b.append(ic(s.g)); else { own(b); paintTint(b, s.id); var t = el('span', 'pic', initials(s.name)); b.append(t); if (s.icon) picture(t, 'ic/' + s.id + '/' + s.icon + '.png'); }
      var n = s.id === 'fav' ? favs().reduce(function (a, f) { return a + unread(f.id); }, 0) : unreadIn(s.id); if (n) b.append(badge(n));
      b.onclick = function () { V.guild = s.id; if (!is('xl') && !is('tt')) V.view = 'chans'; save(); layout(); rail(); loadChans(); $('scroll-chans').scrollTop = 0; };
      r.append(b);
    });
    r.scrollTop = top;
  }

  /* ================= Salons ================= */
  function favs() { return Array.isArray(o.favs) ? o.favs : []; }
  function isFav(id) { return favs().some(function (f) { return f.id === id; }); }
  function toggleFav(c) {
    var l = isFav(c.id) ? favs().filter(function (f) { return f.id !== c.id; }) : favs().concat({ id: c.id, name: c.name, guild: c.dm ? '' : c.guild, dm: !!c.dm, who: c.who || '', avatar: c.avatar || '' });
    o = Object.assign({}, o, { favs: l }); chat(); side(); rail();
    if (!demo) Hub.saveOpts({ favs: l }).catch(warn);
  }
  function row(c) {
    var n = unread(c.id), b = el('button', 'cn' + (n ? ' new' : '') + (V.cur && V.cur.id === c.id ? ' on' : ''));
    var t = el('span', 'nm cut'); t.append(own(el('span', '', c.name)));
    if (V.guild === 'fav' && !c.dm && guildName(c.guild)) t.append(own(el('small', '', guildName(c.guild))));
    b.append(c.dm ? avatar({ id: c.who || c.id, name: c.name, avatar: c.avatar }, 48) : ic(c.news ? 'news' : 'hash'), t); if (n) b.append(badge(n));
    b.onclick = function () { open(c); }; return b;
  }
  function voiceCard(v) {
    var mine = st.channel && st.channel.id === v.id, d = el('div'), t = el('b'), c = el('div', 'vc' + (mine ? ' in' : ''));
    t.append(ic('vol'), own(el('span', 'cut', v.name))); d.append(t);
    var us = mine ? st.users : v.users;
    if (us.length) { var k = el('div', 'stack'); us.slice(0, 5).forEach(function (u) { k.append(avatar(u, 44)); }); if (us.length > 5) k.append(own(el('span', 'more', '+' + (us.length - 5)))); label(k, us.map(function (u) { return u.name; }).join(', ')); d.append(k); }
    else d.append(el('small', '', 'Personne pour l\u2019instant'));
    c.append(d);
    var j = el('button', 'pill' + (mine ? ' soft' : ''), mine ? 'Voir' : 'Rejoindre');
    if (mine && (is('xl') || is('tt') || is('t'))) return c;
    j.onclick = function () { if (!mine) { j.disabled = true; send('discord.join', { channel: v.id }).then(loadChans, quiet).then(function () { j.disabled = false; }); } if (is('l') || is('m') || is('s')) go('call'); };
    c.append(j); return c;
  }
  function side() {
    if (!live()) return;
    var h = $('chans-title'), box = $('scroll-chans'), top = box.scrollTop, g = V.guild, c = chans[g], l = [];
    box.textContent = ''; h.textContent = g === 'fav' ? 'Favoris' : g === 'dm' ? 'Messages privés' : guildName(g) || 'Discord'; if (g === 'fav' || g === 'dm') h.removeAttribute('translate'); else own(h);
    if (g === 'fav') l = favs().map(row);
    else if (g === 'dm') l = (st.dms || []).map(function (d) { return row({ id: d.id, name: d.name, who: d.who, avatar: d.avatar, dm: true }); });
    else if (c) l = c.voice.map(voiceCard).concat(c.text.map(function (x) { return row({ id: x.id, name: x.name, news: x.news, guild: g }); }));
    if (l.length) box.append.apply(box, l);
    else {
      var m = g === 'fav' ? ['Pas encore de favori', 'Ouvre un salon, puis touche l\u2019étoile en haut.'] : g === 'dm' ? ['Aucun message privé reçu', 'Discord ne donne pas la liste : une conversation apparaît ici dès que quelqu\u2019un t\u2019écrit.']
        : errs[g] || errs.guilds ? ['Salons indisponibles', errs[g] || errs.guilds] : c ? ['Aucun salon visible', ''] : ['Chargement…', ''];
      box.append(empty(m));
    }
    box.scrollTop = top; dock();
  }
  function empty(m) { var e = el('div', 'empty'); e.append(el('b', '', m[0]), document.createTextNode(m[1])); return e; }
  function dock() {
    var d = $('dock'), on = live() && !!st.channel; d.hidden = !on; if (!on) return;
    var k = [st.channel.id, st.channel.name, st.mute, st.deaf].join(); if (d.dataset.k === k) return; d.dataset.k = k; d.textContent = '';
    var g = el('button', 'go'); g.append(el('span', 'live num', dur()), own(el('span', 'cut', st.channel.name))); label(g, 'Voir l\u2019appel'); g.onclick = function () { go('call'); };
    d.append(g, voiceBtn('round small', 'mic', st.mute, 'Micro', 'mute'), voiceBtn('round small', 'head', st.deaf, 'Son', 'deaf'));
  }

  /* ================= Messages ================= */
  function when(iso) {
    var d = new Date(iso); if (isNaN(d)) return '';
    var n = new Date(), h = d.toLocaleTimeString(I18N.loc(), { hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === n.toDateString()) return h;
    return (n - d < 6 * 864e5 ? d.toLocaleDateString(I18N.loc(), { weekday: 'short' }) : d.toLocaleDateString(I18N.loc(), { day: 'numeric', month: 'short' })) + ' ' + h;
  }
  /* Texte de Discord : mentions, emojis du serveur, gras, texte caché. Toujours écrit par textContent, jamais en HTML. */
  var TOK = /<@!?(\d+)>|<@&\d+>|<#(\d+)>|<a?:(\w+):\d+>|<t:(\d+)(?::\w)?>|\|\|([\s\S]+?)\|\||\*\*([\s\S]+?)\*\*/g;
  function rich(p, text, names) {
    var last = 0, m; TOK.lastIndex = 0;
    while ((m = TOK.exec(text))) {
      if (m.index > last) p.append(text.slice(last, m.index)); last = TOK.lastIndex;
      if (m[1]) p.append(el('mark', m[1] === st.me || demo ? 'me' : '', '@' + (names[m[1]] || '?')));
      else if (m[2]) p.append(el('mark', '', '#' + chanName(m[2])));
      else if (m[3]) p.append(el('span', 'emo', ':' + m[3] + ':'));
      else if (m[4]) p.append(new Date(m[4] * 1000).toLocaleString(I18N.loc(), { dateStyle: 'medium', timeStyle: 'short' }));
      else if (m[5]) { var s = el('button', 'spoil', m[5]); s.onclick = function () { this.classList.add('seen'); }; p.append(s); }
      else if (m[6]) p.append(el('strong', '', m[6]));
      else p.append(el('mark', '', '@rôle'));
    }
    if (last < text.length) p.append(text.slice(last));
  }
  function chanName(id) { var r = '…'; Object.keys(chans).forEach(function (g) { chans[g].text.concat(chans[g].voice).forEach(function (c) { if (c.id === id) r = c.name; }); }); return r; }
  function shot(im) {
    var w = Number(im.w) || 400, h = Number(im.h) || 300, k = Math.min(1, 420 / w, 260 / h), b = el('button', 'shot' + (im.spoiler ? ' hid' : ''));
    b.style.width = Math.max(120, Math.round(w * k)) + 'px'; b.style.aspectRatio = w + ' / ' + h; label(b, 'Image');
    if (demo) b.classList.add('demo'); else { var i = el('img'); i.alt = ''; i.draggable = false; i.loading = 'lazy'; i.onerror = function () { b.remove(); }; i.src = 'http://127.0.0.1:18950/discord/img/' + im.id; b.append(i); }
    b.onclick = function () { if (b.classList.contains('hid')) return b.classList.remove('hid'); zoom(b); }; return b;
  }
  function zoom(b) { var z = el('button', 'zoom'); label(z, 'Fermer'); z.append(b.firstChild ? b.firstChild.cloneNode() : el('span', 'shot demo')); z.onclick = function () { z.remove(); }; $('card').append(z); }
  function bubble(m, prev) {
    /* Messages qui se suivent de la même personne : sans répéter l'avatar ni le nom. */
    var same = prev && prev.who.id === m.who.id && new Date(m.time) - new Date(prev.time) < 5 * 6e4 && !m.ping && !prev.ping;
    var r = el('article', 'ms' + (m.ping ? ' ping' : '') + (same ? ' same' : '')), d = own(el('div')); r.dataset.id = m.id;
    if (!same) { var h = paintTint(el('h4', '', m.who.name), m.who.id); h.append(el('time', 'num', when(m.time))); d.append(h); }
    if (m.text) { var p = el('p'); rich(p, m.text, m.names || {}); d.append(p); }
    (m.images || []).forEach(function (i) { d.append(shot(i)); });
    (m.files || []).forEach(function (f) { var s = el('span', 'file'); s.append(ic('file'), el('span', 'cut', f)); d.append(s); });
    r.append(same ? el('span', 'gap') : avatar(m.who, 56), d); return r;
  }
  function chat(jump) {
    var c = V.cur, box = $('msgs'), head = $('chat-head'), l = c && lists[c.id];
    if (!live()) return;
    var hk = c ? [c.id, c.name, isFav(c.id), document.body.className].join() : 'x' + document.body.className;
    if (head.dataset.k !== hk) {
      head.dataset.k = hk; head.textContent = '';
      if (is('t')) { var bk = el('button', 'round small'); bk.append(ic('list')); label(bk, 'Salons'); bk.onclick = function () { go('chans'); }; head.append(bk); }
      if (c) {
        var f = el('button', 'round small star' + (isFav(c.id) ? ' yes' : '')), a = el('button', 'pill soft'); f.append(ic('star')); label(f, isFav(c.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'); f.setAttribute('aria-pressed', isFav(c.id)); f.onclick = function () { toggleFav(c); };
        a.append(ic('out'), el('span', '', is('xl') || is('l') ? 'Répondre dans Discord' : 'Répondre')); label(a, 'Répondre dans Discord'); a.onclick = function () { send('discord.open', { channel: c.id }).then(function () { L.flash(a, true); }, quiet); };
        head.append(c.dm ? avatar({ id: c.who || c.id, name: c.name, avatar: c.avatar }, 48) : ic(c.news ? 'news' : 'hash'), own(el('h3', 'cut', c.name || '…')), f, a);
      } else head.append(el('h3', 'cut', 'Chat'));
    }
    var low = jump || box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    var k = !st.chat ? 'auth' : !c ? 'none' : !l ? 'load' + (errs['m' + c.id] || '') : c.id + l.map(function (m) { return m.id + (m.edited ? m.text.length : ''); }).join();
    if (box.dataset.k !== k) {
      box.dataset.k = k; box.textContent = '';
      if (!st.chat) box.append(empty(['Messages pas encore autorisés', 'Dans le Edge Hub, page Connexions, touche « Autoriser dans Discord » une nouvelle fois.']));
      else if (!c) box.append(empty(['Aucun salon ouvert', 'Choisis un salon ou une conversation dans Salons.']));
      else if (!l) box.append(empty(errs['m' + c.id] ? ['Messages indisponibles', errs['m' + c.id]] : ['Chargement…', '']));
      else if (!l.length) box.append(empty(['Rien à lire ici', 'Les nouveaux messages arriveront en direct.']));
      else l.forEach(function (m, i) { box.append(bubble(m, l[i - 1])); });
      if (low) box.scrollTop = box.scrollHeight;
    } else if (jump) box.scrollTop = box.scrollHeight;
  }
  function onMessage(d) {
    var l = lists[d.channel], m = d.message; if (!l) return;
    var i = l.findIndex(function (x) { return x.id === m.id; });
    if (d.kind === 'delete') { if (i >= 0) l.splice(i, 1); }
    /* Une modification peut arriver sans auteur ni heure (aperçu d'un lien) : on garde ce qu'on a. */
    else if (i >= 0) l[i] = m.who.id ? m : Object.assign({}, l[i], m.text ? { text: m.text, edited: true } : {}, m.images.length ? { images: m.images } : {});
    else if (d.kind === 'create') { l.push(m); if (l.length > 80) l.shift(); }
    if (V.cur && V.cur.id === d.channel) { chat(); if (d.kind === 'create' && chatShown() && unread(d.channel)) read(d.channel); }
  }
  function read(id) { ask('discord.read', { channel: id }).catch(quiet); }

  /* ================= Appel ================= */
  function voiceBtn(cls, icon, off, name, k) { var b = el('button', cls + (off ? ' off' : '')); b.append(ic(icon, off)); label(b, name); b.setAttribute('aria-pressed', !!off); b.onclick = function () { voice(k); }; return b; }
  function voice(k) {
    var v = {}; v[k] = !st[k]; st[k] = v[k]; if (k === 'deaf' && v.deaf) st.mute = true; if (demo && k === 'deaf' && !v.deaf) st.mute = false;
    call(); dock(); send('discord.voice', v).catch(function () { st[k] = !v[k]; call(); dock(); });
  }
  function dur() { var s = st && st.channel && st.channel.since ? Math.max(0, Math.floor((Date.now() - st.channel.since) / 1000)) : 0, p = function (x) { return (x < 10 ? '0' : '') + x; }, h = Math.floor(s / 3600); return (h ? h + ':' : '') + p(Math.floor(s % 3600 / 60)) + ':' + p(s % 60); }
  function people() { return ((st && st.users) || []).filter(function (u) { return o.self !== false || u.id !== st.me; }); }
  function call() {
    if (!live()) return;
    var head = $('call-head'), box = $('people'), bar = $('bar'), ch = st.channel, us = ch ? people() : [];
    var hk = (ch ? ch.id + ch.name + ch.guild : 'x') + document.body.className;
    if (head.dataset.k !== hk) {
      head.dataset.k = hk; head.textContent = '';
      if (is('l')) { var bk = el('button', 'round small'); bk.append(ic('list')); label(bk, 'Salons'); bk.onclick = function () { go('chans'); }; head.append(bk); }
      var t = el('div', 'ttl'); t.append(ch ? own(el('h3', 'cut', ch.name)) : el('h3', 'cut', 'Appel')); if (ch && ch.guild) t.append(own(el('small', 'cut', ch.guild))); head.append(t); if (ch) head.append(el('span', 'live num', dur()));
    }
    /* La grille ne se refait que si la liste change ; parler ou couper son micro ne change que des classes. */
    var key = us.map(function (u) { return u.id + u.name + u.avatar; }).join('|') + [o.names, o.volumes, box.clientWidth, box.clientHeight, !!ch].join();
    if (box.dataset.k !== key) {
      box.dataset.k = key; box.textContent = '';
      if (!us.length) box.append(empty(ch ? ['Personne d\u2019autre ici', ''] : ['Pas en vocal', 'Touche Rejoindre sur un salon vocal.']));
      else {
        var w = box.clientWidth || 600, h = box.clientHeight || 300, cols = Hub.cols(us.length, w, h, 1.15), rows = Math.ceil(us.length / cols);
        box.style.setProperty('--cols', cols); var av = Math.max(44, Math.min(132, Math.round(Math.min(w / cols * .5, (h / rows - (o.names ? 40 : 0)) * .62))));
        us.forEach(function (u) {
          var b = paintTint(el('button', 'who'), u.id); b.dataset.id = u.id; b.append(avatar(u, av)); if (o.names) b.append(own(el('b', 'cut', u.name)));
          b.append(el('span', 'tags')); if (o.volumes) b.append(el('span', 'vol num')); b.onclick = function () { if (u.id !== st.me) person(u.id); }; box.append(b);
        });
      }
    }
    us.forEach(function (u) {
      var b = box.querySelector('[data-id="' + u.id + '"]'); if (!b) return;
      b.classList.toggle('talk', !!u.speaking); label(b, u.name + (u.mute ? ', micro coupé' : '') + (u.deaf ? ', sourdine' : '') + (u.speaking ? ', parle' : ''));
      var t = b.querySelector('.tags'), k = [u.deaf, u.mute, u.localMute].join();
      if (t.dataset.k !== k) { t.dataset.k = k; t.textContent = ''; [[u.deaf, 'head', 1], [u.mute && !u.deaf, 'mic', 1], [u.localMute, 'volOff', 0]].forEach(function (z) { if (z[0]) { var s = el('span', z[2] ? '' : 'mine'); s.append(ic(z[1], z[2])); t.append(s); } }); }
      var v = b.querySelector('.vol'); if (v) v.textContent = u.id === st.me ? '' : Math.round(u.volume) + ' %';
    });
    var bk2 = [st.mute, st.deaf, !!ch, o.leave, document.body.className].join();
    if (bar.dataset.k !== bk2) {
      bar.dataset.k = bk2; bar.textContent = '';
      var act = function (b, n) { b.append(el('span', '', n)); bar.append(b); return b; };
      act(voiceBtn('act', 'mic', st.mute, 'Micro', 'mute'), st.mute ? 'Coupé' : 'Micro'); act(voiceBtn('act', 'head', st.deaf, 'Son', 'deaf'), st.deaf ? 'Sourdine' : 'Son');
      var a = el('button', 'act'); a.append(ic('set')); label(a, 'Audio'); a.onclick = audio; act(a, 'Audio');
      if (ch && o.leave !== false) { var q = el('button', 'act bye'); q.append(ic('bye')); label(q, 'Quitter'); q.onclick = function () { leave(q); }; act(q, 'Quitter'); }
    }
    if (pick) sheetPerson(true);
  }
  function leave(b) {
    clearTimeout(armT);
    if (!b.classList.contains('arm')) { b.classList.add('arm'); b.lastChild.textContent = 'Confirmer'; label(b, 'Confirmer'); armT = setTimeout(function () { $('bar').dataset.k = ''; call(); }, 3500); return; }
    $('bar').dataset.k = ''; send('discord.leave').catch(quiet); call();
  }

  /* ---------- Fiches : une personne, l'audio ---------- */
  function sheet(title) {
    var s = $('sheet'), x = el('button', 'round small'), h = el('div', 'ph'), p = $('call').getBoundingClientRect(), c = $('card').getBoundingClientRect();
    s.textContent = ''; s.hidden = false; x.append(ic('x')); label(x, 'Fermer'); x.onclick = shut; h.append(title, x); s.append(h);
    s.style.left = p.left - c.left + 14 + 'px'; s.style.width = p.width - 28 + 'px'; s.style.bottom = c.bottom - p.bottom + 14 + 'px'; s.style.maxHeight = p.height - 28 + 'px'; return s;
  }
  function shut() { pick = null; $('sheet').hidden = true; $('sheet').dataset.k = ''; }
  function slider(name, v, max, icon, onSet, onTap) {
    var c = el('div', 'cap flat'), i = el('span', 'cap-ico'), t = el('span', 'val num'); i.append(ic(icon)); c.append(el('i', 'fill'), i, t); label(c, name);
    function show(x) { t.textContent = Math.round(x) + ' %'; }
    var ctl = Hub.capsule(c, function (p, end) { var x = Math.round(p * max); show(x); clearTimeout(sendT); sendT = setTimeout(function () { onSet(x); }, end ? 0 : 120); }, onTap || function () {});
    c.set = function (x) { if (!ctl.held()) { ctl.value(x / max); show(x); } }; c.set(v); return c;
  }
  function person(id) { pick = id; sheetPerson(); }
  function sheetPerson(refresh) {
    var u = (st.users || []).filter(function (x) { return x.id === pick; })[0], s = $('sheet'); if (!u) return shut();
    if (refresh && s.dataset.k === 'p' + u.id) { s._cap.set(u.volume); s._cap.classList.toggle('muted', !!u.localMute); s._mute.classList.toggle('off', !!u.localMute); return; }
    var t = el('div', 'ph who-t'), n = el('div', 'ttl'); n.append(own(el('h3', 'cut', u.name)), el('small', 'cut', 'Volume pour toi seulement')); t.append(avatar(u, 60), n); sheet(t); s.dataset.k = 'p' + u.id;
    function set(p) { return send('discord.user', Object.assign({ id: u.id }, p)).catch(quiet); }
    function mute() { var w = (st.users || []).filter(function (x) { return x.id === u.id; })[0] || u; w.localMute = !w.localMute; set({ mute: w.localMute }); call(); }
    s._cap = slider('Volume de ' + u.name, u.volume, 200, 'vol', function (v) { set({ volume: v }); }, mute); s._cap.classList.toggle('muted', !!u.localMute);
    var r = el('div', 'row'); s._mute = el('button', 'chip' + (u.localMute ? ' off' : ''), 'Couper pour moi'); s._mute.onclick = mute; r.append(s._mute);
    var b = el('button', 'chip', '100 %'); b.onclick = function () { s._cap.set(100); set({ volume: 100 }); }; r.append(b);
    var d = (st.dms || []).filter(function (x) { return x.who === u.id; })[0]; if (d) { var w = el('button', 'chip', 'Messages'); w.onclick = function () { shut(); V.guild = 'dm'; open({ id: d.id, name: d.name, who: d.who, avatar: d.avatar, dm: true }); }; r.append(w); }
    s.append(s._cap, r);
  }
  function audio() {
    pick = null; var a = st.audio || {}, s = sheet(el('h3', 'cut', 'Audio')); s.dataset.k = 'audio';
    [['Micro', 'input', 'mic', 100], ['Casque', 'output', 'head', 200]].forEach(function (z) {
      var d = a[z[1]]; if (!d) return; s.append(el('h4', '', z[0]));
      if (d.volume !== undefined) s.append(slider(z[0], d.volume, z[3], z[2], function (v) { var p = {}; p[z[1] + 'Volume'] = v; d.volume = v; send('discord.voice', p).catch(quiet); }));
      (d.list || []).forEach(function (x) { var b = own(el('button', 'opt' + (x.id === d.id ? ' on' : ''), x.name)); b.setAttribute('aria-pressed', x.id === d.id); b.onclick = function () { var p = {}; p[z[1]] = x.id; send('discord.voice', p).then(function () { d.id = x.id; keep(); }, quiet); }; s.append(b); });
    });
    [['noise', 'Réduction du bruit'], ['echo', 'Suppression de l\u2019écho']].forEach(function (z) { if (a[z[0]] === undefined) return; var b = el('button', 'opt sw' + (a[z[0]] ? ' on' : '')); b.append(el('span', '', z[1]), el('small', '', a[z[0]] ? 'Activée' : 'Coupée')); b.setAttribute('aria-pressed', !!a[z[0]]); b.onclick = function () { var p = {}; p[z[0]] = !a[z[0]]; send('discord.voice', p).then(function () { if (st.audio) st.audio[z[0]] = p[z[0]]; keep(); }, quiet); }; s.append(b); });
    function keep() { var y = $('sheet').scrollTop; if ($('sheet').dataset.k === 'audio') { audio(); $('sheet').scrollTop = y; } }
  }

  /* ================= Notification ================= */
  function note(n) {
    if (o.notes === false) return;
    if (V.cur && V.cur.id === n.channel && chatShown()) return read(n.channel);
    var b = $('note'), g = el('button', 'go'), x = el('button', 'round small'), where = n.dm ? null : own(el('span', '', ' · #' + (n.name || '…')));
    b.textContent = ''; b.hidden = false; var t = el('b', 'cut'); t.append(own(el('span', '', n.who.name !== '?' ? n.who.name : n.title))); if (where) t.append(where);
    g.append(t, own(el('span', 'cut', n.body))); g.onclick = function () { b.hidden = true; var d = (st.dms || []).filter(function (z) { return z.id === n.channel; })[0]; V.guild = n.dm ? 'dm' : n.guild; open({ id: n.channel, name: d ? d.name : n.name || n.who.name, guild: n.guild, dm: n.dm, who: n.who.id, avatar: n.who.avatar }); loadChans(); };
    x.append(ic('x')); label(x, 'Ignorer'); x.onclick = function () { b.hidden = true; }; b.append(avatar(n.who, 56), g, x); clearTimeout(noteT); noteT = setTimeout(function () { b.hidden = true; }, 8000);
  }

  /* ================= Mise en page ================= */
  function layout() {
    var w = innerWidth, h = innerHeight, k = w >= 2200 ? 'xl' : w >= 1300 ? 'l' : h >= 2200 ? 'tt' : h >= 1300 ? 't' : h < 430 ? 's' : 'm';
    if (k === 't' && V.view === 'call') V.view = 'chat'; if (k === 'l' && V.view === 'chat') V.view = 'chans';
    document.body.className = k + ' v-' + V.view + (live() ? '' : ' nolink');
  }
  function go(v) { V.view = v; save(); shut(); draw(); if (v === 'chans') loadChans(); if (v === 'chat') chat(true); if (v === 'chat' && V.cur && unread(V.cur.id)) read(V.cur.id); }
  function tabs() {
    var t = $('tabs'), n = unreadAll(); t.textContent = '';
    [['call', 'head', 'Appel'], ['chat', 'dm', 'Chat'], ['chans', 'list', 'Salons']].forEach(function (z) { var b = el('button', V.view === z[0] ? 'on' : ''); b.append(ic(z[1]), el('span', '', z[2])); label(b, z[2]); b.setAttribute('aria-pressed', V.view === z[0]); if (z[0] === 'chans' && n) b.append(badge(n)); b.onclick = function () { go(z[0]); }; t.append(b); });
  }
  function downMsg() {
    if (!demo && !Hub.up()) return ['Edge Hub fermé', 'Ouvre le Edge Hub : c\u2019est lui qui parle à Discord.'];
    var p = st ? st.phase : 'setup';
    if (p === 'closed') return ['Discord est fermé', 'Ouvre l\u2019appli Discord sur ce PC.'];
    if (p === 'auth') return ['Autorisation à donner', 'Dans le Edge Hub, page Connexions, touche « Autoriser dans Discord ».'];
    if (p === 'error') return ['Discord refuse la connexion', st.text || 'Vérifie l\u2019identifiant de l\u2019appli dans le Edge Hub.'];
    return ['Discord pas encore relié', 'Dans le Edge Hub, page Connexions, carte Discord : suis le guide (5 minutes, une seule fois).'];
  }
  function draw() {
    layout(); var d = $('down'); d.textContent = '';
    if (!live()) { shut(); $('note').hidden = true; d.append(empty(downMsg())); return; }
    tabs(); rail(); side(); chat(); call();
  }
  function save() { if (mem && !demo) { mem.set('view', V.view); mem.set('guild', V.guild); mem.set('cur', V.cur ? JSON.stringify(V.cur) : null); } }

  /* L'état du Hub arrive souvent (qui parle) : on ne refait que ce qui a changé. */
  var was = {};
  function onState(d) {
    var on0 = live(); st = d; var on = live();
    var k = { un: JSON.stringify(d && d.unread), ch: d && d.channel && d.channel.id, dms: JSON.stringify(d && d.dms), chat: d && d.chat, ph: d && d.phase + d.text, us: d && d.channel ? d.users.map(function (u) { return u.id; }).join() : '' };
    if (on !== on0 || k.ph !== was.ph || k.chat !== was.chat) { was = k; draw(); if (on) { loadGuilds(); if (V.cur) loadMessages(true); } return; }
    if (!on) { was = k; return; }
    if (k.un !== was.un) { rail(); tabs(); }
    if (k.un !== was.un || k.ch !== was.ch || k.dms !== was.dms || k.us !== was.us) side(); else dock();
    was = k; call();
  }

  /* ================= Démo ================= */
  var DEMO = (function () {
    var P = ['Toi', 'Alex', 'Mira', 'Kaito', 'Nova', 'Sel'].map(function (n, i) { return { id: 'd' + i, name: I18N.t(n), avatar: '' }; }), seq = 0;
    function m(u, min, text, x) { return Object.assign({ id: 'm' + seq++, who: P[u], text: I18N.t(text), time: new Date(Date.now() - min * 6e4).toISOString(), images: [], files: [], names: { 0: I18N.t('Toi') }, ping: false }, x || {}); }
    function p(u) { return Object.assign({ mute: u === 4, deaf: false, localMute: false, volume: 100, speaking: false }, P[u]); }
    var M, C;
    function reset() {
      M = { gen: [m(4, 22, 'Quelqu\u2019un a essayé le nouveau pinceau aquarelle ?'), m(3, 19, 'Oui, il bave juste comme il faut. Mets la pression à 60 %.'), m(4, 16, 'Parfait, je teste ce soir.')],
        crea: [m(3, 27, 'La lumière est super sur le dernier rendu, on sent bien le soir qui tombe.'), m(2, 14, 'J\u2019ai refait le décor avec des tons plus chauds, vous en pensez quoi ?', { images: [{ id: 'x', w: 420, h: 200 }] }), m(1, 12, 'Les montagnes du fond, j\u2019adore.'), m(2, 11, '<@0> tu veux que je t\u2019envoie le fichier avec les calques ?', { ping: true })],
        ref: [m(5, 1500, 'Dossier de mains à jour, 40 poses en plus.')], ann: [m(1, 2900, 'Défi dessin samedi à 20 h, thème : la forêt la nuit.')], orga: [m(5, 46, 'On est trois pour ce soir, il manque une personne.'), m(4, 38, 'Je peux à partir de 22 h !')], clips: [], deco: [m(2, 200, 'Album parfait pour dessiner, tout en piano.')],
        dm2: [m(2, 18, 'Tu restes en vocal ce soir ?'), m(0, 17, 'Oui, encore une heure.'), m(2, 13, 'Super, je finis mon café et j\u2019arrive.')], dm3: [m(3, 108, 'Merci pour la palette !')], dm5: [m(5, 1400, 'On se cale ça ce week-end ?')] };
      C = { at: { text: [['gen', 'général'], ['crea', 'créations'], ['ref', 'références'], ['ann', 'annonces', 1]], voice: [['v1', 'Atelier', [0, 1, 2, 3, 4]], ['v2', 'Pause café', [5]]] }, jv: { text: [['orga', 'organisation'], ['clips', 'clips']], voice: [['v3', 'Escouade', [4, 5]], ['v4', 'Salon 2', []]] }, mu: { text: [['deco', 'découvertes']], voice: [['v5', 'Écoute', []]] } };
    }
    var GN = { at: 'L\u2019Atelier', jv: 'Soirée jeux', mu: 'Musique' };
    function join(id) { Object.keys(C).forEach(function (g) { C[g].voice.forEach(function (v) { v[2] = v[2].filter(function (u) { return u; }); if (v[0] === id) { v[2].unshift(0); st.channel = { id: id, name: I18N.t(v[1]), guild: I18N.t(GN[g]), since: Date.now() }; st.users = v[2].map(p); } }); }); if (!id) { st.channel = null; st.users = []; } }
    return {
      state: function () { reset(); return { phase: 'on', mute: false, deaf: false, me: 'd0', chat: true, notes: true, channel: { id: 'v1', name: I18N.t('Atelier'), guild: I18N.t(GN.at), since: Date.now() - 1452e3 }, users: [0, 1, 2, 3, 4].map(p), unread: { gen: { n: 3, guild: 'at' }, orga: { n: 1, guild: 'jv' }, dm2: { n: 1, guild: '' } },
        dms: [2, 3, 5].map(function (i) { return { id: 'dm' + i, name: P[i].name, who: P[i].id, avatar: '' }; }),
        audio: { input: { id: 'a', volume: 90, list: [{ id: 'a', name: 'Micro principal' }, { id: 'b', name: 'Micro du casque' }] }, output: { id: 'a', volume: 100, list: [{ id: 'a', name: 'Casque' }, { id: 'b', name: 'Haut-parleurs' }] }, noise: true, echo: true } }; },
      favs: [{ id: 'crea', name: I18N.t('créations'), guild: 'at' }, { id: 'orga', name: I18N.t('organisation'), guild: 'jv' }, { id: 'dm2', name: 'Mira', dm: true, who: 'd2' }],
      call: function (k, a) {
        if (k === 'discord.guilds') return Object.keys(GN).map(function (g) { return { id: g, name: I18N.t(GN[g]), icon: '' }; });
        if (k === 'discord.channels') return { text: C[a.guild].text.map(function (c) { return { id: c[0], name: I18N.t(c[1]), news: !!c[2] }; }), voice: C[a.guild].voice.map(function (v) { return { id: v[0], name: I18N.t(v[1]), users: v[2].map(p) }; }) };
        if (k === 'discord.messages' || k === 'discord.read') { if (st.unread[a.channel]) { var u = Object.assign({}, st.unread); delete u[a.channel]; setTimeout(function () { onState(Object.assign({}, st, { unread: u })); }); } return { messages: (M[a.channel] || []).slice() }; }
        if (k === 'discord.join') join(a.channel); if (k === 'discord.leave') join(null); if (k === 'discord.join' || k === 'discord.leave') setTimeout(function () { onState(Object.assign({}, st)); loadChans(); });
        if (k === 'discord.user') { var w = st.users.filter(function (x) { return x.id === a.id; })[0]; if (w && a.volume !== undefined) w.volume = a.volume; }
        return true;
      },
      tick: function (t) {
        if (!st) return; st.users.forEach(function (u) { u.speaking = !u.mute && !(u.id === st.me && st.mute) && Math.random() < .3; }); call();
        if (t === 5) { var x = m(5, 0, 'Tu as deux minutes pour regarder mon croquis ?'); M.dm5.push(x); onMessage({ kind: 'create', channel: 'dm5', message: x }); st.unread = Object.assign({}, st.unread, { dm5: { n: 1, guild: '' } }); onState(Object.assign({}, st)); note({ channel: 'dm5', name: '', guild: '', dm: true, title: 'Sel', body: x.text, who: P[5] }); }
      }
    };
  })();

  /* ================= Démarrage ================= */
  Hub.on('discord', function (d) { if (!demo) onState(d); });
  Hub.on('discordMsg', function (d) { if (!demo) onMessage(d); });
  Hub.on('discordNote', function (d) { if (!demo) note(d.note); });
  Hub.on('hub', function () { if (!demo) onState(Hub.discord()); });
  function options() { o = Hub.opts(OPT); if (demo) o.favs = DEMO.favs; }
  Hub.on('config', function () { options(); ['people', 'bar', 'chat-head'].forEach(function (i) { $(i).dataset.k = ''; }); draw(); });
  addEventListener('resize', function () { shut(); draw(); if (live()) firstChannel(); });
  /* Durée de l'appel chaque seconde ; personnes des vocaux relues toutes les 15 secondes quand la liste est visible. */
  setInterval(function () { if (live() && st.channel) document.querySelectorAll('.live').forEach(function (n) { n.textContent = dur(); }); }, 1000);
  chanT = setInterval(function () { if (!demo && live() && $('chans').offsetWidth && document.visibilityState !== 'hidden') loadChans(); }, 15000);

  function init() {
    var cfg = L.settings(DEF), n = 0; demo = !!cfg.demoMode; clearInterval(demoT); mem = L.store('discord');
    guilds = null; chans = {}; lists = {}; errs = {}; was = {}; shut(); $('note').hidden = true;
    Hub.local(cfg); Object.assign(OPT, { start: String(cfg.startView), notes: cfg.showNotes !== false, names: cfg.showNames !== false, volumes: !!cfg.showVolumes, self: cfg.showMe !== false, leave: cfg.showLeave !== false });
    Hub.start({ kind: 'discord', name: String(cfg.hubName || DEF.hubName), preview: L.preview }); options();
    if (demo) { V = { view: o.start, guild: 'at', cur: { id: 'crea', name: I18N.t('créations'), guild: 'at' } }; st = DEMO.state(); demoT = setInterval(function () { DEMO.tick(++n); }, 1100); }
    else { V = { view: mem.get('view') || o.start, guild: mem.get('guild') || null, cur: null }; try { V.cur = JSON.parse(mem.get('cur')); } catch (e) { /* rien de gardé */ } st = Hub.discord(); }
    if (['call', 'chat', 'chans'].indexOf(V.view) < 0) V.view = 'call';
    /* En L, l'appel tient déjà dans la barre du bas : on commence par les salons. */
    layout(); if (is('l') && (demo || !mem.get('view'))) V.view = 'chans';
    draw(); if (live()) { loadGuilds(); if (V.cur) loadMessages(true); }
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
