/* Edge Discord : le salon vocal de Discord sur l'Edge, par le Edge Hub (RPC local de l'appli Discord).
   Muet, sourdine, quitter (en deux appuis), qui parle, et le volume de chacun (0 à 200 %) en touchant sa pastille. */
(function () {
  'use strict';
  var $ = L.$, el = L.el;
  var DEF = { hubName: 'Discord', demoMode: false };
  var OPT = { names: true, leave: true, volumes: false, self: true };
  var G = {
    logo: 'M7 7c2.3-1.2 4-1.5 4.8-1.5l.5 1c1-.2 2.4-.2 3.4 0l.5-1c.8 0 2.5.3 4.8 1.5 1.7 2.6 2.5 5.5 2.3 8.6-1.7 1.3-3.4 2-4.9 2.5l-1-1.6c.6-.2 1.1-.5 1.6-.8l-.4-.3c-3.1 1.5-6.8 1.5-9.8 0l-.4.3c.5.3 1 .6 1.6.8l-1 1.6c-1.5-.5-3.2-1.2-4.9-2.5C4.5 12.5 5.3 9.6 7 7Z',
    mic: 'M9 4.5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0Z|M5.5 10.5a6.5 6.5 0 0 0 13 0M12 17v3.5',
    micOff: 'M9 4.5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0Z|M5.5 10.5a6.5 6.5 0 0 0 13 0M12 17v3.5|M4 4l16 16',
    head: 'M4.5 15v-3a7.5 7.5 0 0 1 15 0v3|M4.5 14h3v6h-3ZM16.5 14h3v6h-3Z',
    headOff: 'M4.5 15v-3a7.5 7.5 0 0 1 15 0v3|M4.5 14h3v6h-3ZM16.5 14h3v6h-3Z|M4 4l16 16',
    leave: 'M3.5 13.5c5-4.7 12-4.7 17 0l-2.3 2.5-3.3-1.4v-2.4a9 9 0 0 0-5.8 0v2.4L5.8 16Z',
    vol: 'M4 9h4l5-4v14l-5-4H4Z|M16.5 8.5a5 5 0 0 1 0 7'
  };
  var DEMO_USERS = [['Alex', '#FFA6CB', '#A99BFF'], ['Mira', '#64D2FF', '#5865F2'], ['Kaito', '#E9C46F', '#FF9F0A'], ['Nova', '#30D158', '#0A84FF'], ['Sel', '#BF5AF2', '#FF375F']];
  var o = OPT, demo = false, st = null, pick = null, armT = 0, sendT = 0, demoT = 0;

  $('badge').append(Hub.icon(G.logo));
  function ic(k) { return Hub.icon(G[k]); }

  /* ---------- Démo ---------- */
  function demoState() {
    return { phase: 'on', mute: false, deaf: false, me: 'd0', channel: { id: 'c', name: 'Atelier', guild: 'Studio' },
      users: DEMO_USERS.map(function (u, i) { return { id: 'd' + i, name: u[0], c: [u[1], u[2]], mute: i === 3, deaf: false, localMute: false, volume: 100, speaking: i === 1 }; }) };
  }
  function demoTick() {
    if (!demo || !st) return;
    st.users.forEach(function (u) { if (!u.mute && u.id !== st.me) u.speaking = Math.random() < .3; });
    if (!st.mute) st.users[0].speaking = Math.random() < .25; else st.users[0].speaking = false;
    paint();
  }

  /* ---------- Envois ---------- */
  function send(method, params) {
    if (demo) return Promise.resolve();
    return Hub.call(method, params).catch(function (e) { L.flash($('bar'), false); throw e; });
  }
  function voice(k) {
    var v = {}; v[k] = !st[k];
    if (k === 'deaf' && !v.deaf && st.mute && demo) st.mute = false;
    st[k] = v[k]; if (k === 'deaf' && v.deaf) st.mute = true;
    paint(); send('discord.voice', v);
  }
  function leave(b) {
    if (!b.classList.contains('arm')) { b.classList.add('arm'); b.querySelector('b').textContent = 'Confirmer'; clearTimeout(armT); armT = setTimeout(paint, 3500); return; }
    clearTimeout(armT);
    if (demo) { st.channel = null; st.users = []; paint(); setTimeout(function () { st = demoState(); paint(); }, 2500); return; }
    send('discord.leave');
  }

  /* ---------- Dessin ---------- */
  function avatar(u, size) {
    var a = el('span', 'av'); if (size) a.style.setProperty('--av', size + 'px');
    var c = u.c || ['#5865F2', '#A99BFF']; a.style.setProperty('--c1', c[0]); a.style.setProperty('--c2', c[1]);
    a.textContent = (u.name || '?').trim().charAt(0).toUpperCase();
    if (u.avatar && !demo) {
      var im = el('img'); im.alt = ''; im.draggable = false; im.src = 'http://127.0.0.1:18950/discord/av/' + u.id + '/' + u.avatar + '.png';
      im.onload = function () { a.textContent = ''; a.append(im); };
    }
    return a;
  }
  function list() {
    var us = (st && st.users) || [];
    return us.filter(function (u) { return o.self !== false || u.id !== st.me; });
  }
  function emptyMsg() {
    if (!demo && !Hub.up()) return ['Edge Hub fermé', 'Ouvre le Edge Hub : c\u2019est lui qui parle à Discord.'];
    var p = st ? st.phase : 'setup';
    if (p === 'setup') return ['Discord pas encore relié', 'Dans le Edge Hub, page Connexions, carte Discord : suis le guide (5 minutes, une seule fois).'];
    if (p === 'closed') return ['Discord est fermé', 'Ouvre l\u2019appli Discord sur ce PC.'];
    if (p === 'auth') return ['Autorisation à donner', 'Dans le Edge Hub, page Connexions, touche « Autoriser dans Discord ».'];
    if (p === 'error') return ['Discord refuse la connexion', st.text || 'Vérifie l\u2019identifiant de l\u2019appli dans le Edge Hub.'];
    return ['Pas en vocal', 'Rejoins un salon vocal dans Discord : les personnes s\u2019affichent ici.'];
  }

  function paint() {
    var box = $('people'), bar = $('bar'), on = st && st.phase === 'on' && (demo || Hub.up());
    var ch = on && st.channel, us = ch ? list() : [];
    $('sub').textContent = ch ? ch.name + (ch.guild ? ' · ' + ch.guild : '') : '';
    $('sub').setAttribute('translate', 'no');

    /* Les pastilles : on ne refait la grille que si la liste change, sinon on met à jour les classes (pas de clignotement). */
    var key = ch ? us.map(function (u) { return u.id + u.name + u.avatar; }).join('|') + (box.clientWidth > box.clientHeight) : 'x' + emptyMsg().join();
    if (box.dataset.k !== key) {
      box.dataset.k = key; box.textContent = '';
      if (!us.length) { var m = emptyMsg(), e = el('div', 'empty'); e.append(el('b', '', m[0]), document.createTextNode(m[1])); box.append(e); }
      else {
        var w = box.clientWidth || 800, h = box.clientHeight || 300, cols = Hub.cols(us.length, w, h, 1.1);
        box.style.setProperty('--cols', cols);
        var rows = Math.ceil(us.length / cols), cell = Math.min(w / cols, h / rows);
        var av = Math.max(48, Math.min(132, Math.round(cell * (o.names ? .5 : .66))));
        us.forEach(function (u) {
          var b = el('button', 'who'); b.dataset.id = u.id;
          var nm = el('span', 'nm', u.name); nm.setAttribute('translate', 'no');
          b.append(el('span', 'tags'), avatar(u, av)); if (o.names) b.append(nm);
          if (o.volumes) b.append(el('span', 'vol num'));
          b.onclick = function () { if (u.id === st.me) return; pick = pick === u.id ? null : u.id; sheet(); };
          box.append(b);
        });
      }
    }
    us.forEach(function (u) {
      var b = box.querySelector('[data-id="' + u.id + '"]'); if (!b) return;
      b.classList.toggle('talk', !!u.speaking); b.classList.toggle('self', u.id === st.me);
      b.setAttribute('aria-label', u.name + (u.mute ? ', micro coupé' : '') + (u.deaf ? ', sourdine' : '') + (u.speaking ? ', parle' : ''));
      var t = b.querySelector('.tags'), k = [u.deaf, u.mute, u.localMute].join();
      if (t.dataset.k !== k) {
        t.dataset.k = k; t.textContent = '';
        if (u.deaf) { var d = el('span'); d.append(ic('headOff')); t.append(d); } else if (u.mute) { var mm = el('span'); mm.append(ic('micOff')); t.append(mm); }
        if (u.localMute) { var lm = el('span', 'me'); lm.append(ic('volOffS')); t.append(lm); }
      }
      var v = b.querySelector('.vol'); if (v) v.textContent = u.id === st.me ? '' : Math.round(u.volume || 100) + ' %';
    });

    /* La barre : muet, sourdine, quitter. */
    var bk = [on, on && st.mute, on && st.deaf, !!ch, o.leave].join();
    if (bar.dataset.k !== bk) {
      bar.dataset.k = bk; bar.textContent = ''; bar.hidden = !on;
      if (on) {
        var bm = el('button', 'act' + (st.mute ? ' on' : '')); bm.append(ic(st.mute ? 'micOff' : 'mic'), el('b', '', st.mute ? 'Micro coupé' : 'Micro'));
        bm.setAttribute('aria-pressed', !!st.mute); bm.onclick = function () { voice('mute'); };
        var bd = el('button', 'act' + (st.deaf ? ' on' : '')); bd.append(ic(st.deaf ? 'headOff' : 'head'), el('b', '', st.deaf ? 'Sourdine' : 'Son'));
        bd.setAttribute('aria-pressed', !!st.deaf); bd.onclick = function () { voice('deaf'); };
        bar.append(bm, bd);
        if (ch && o.leave !== false) { var bl = el('button', 'act leave'); bl.append(ic('leave'), el('b', '', 'Quitter')); bl.onclick = function () { leave(bl); }; bar.append(bl); }
      }
    }
    if (pick && !us.some(function (u) { return u.id === pick; })) { pick = null; }
    sheet(true);
  }

  /* Fiche d'une personne : volume pour moi (0 à 200 %), couper pour moi, revenir à 100 %. */
  function sheet(refresh) {
    var s = $('sheet'), u = pick && st && (st.users || []).filter(function (x) { return x.id === pick; })[0];
    if (!u) { s.hidden = true; s.dataset.id = ''; return; }
    if (refresh && s.dataset.id === u.id) {
      var c = s.querySelector('.cap'); if (c && !c.classList.contains('held')) { c._ctl.value((u.volume || 100) / 200); c.querySelector('.v').textContent = Math.round(u.volume || 100) + ' %'; }
      c.classList.toggle('muted', !!u.localMute); s.querySelector('.mute').classList.toggle('on', !!u.localMute); return;
    }
    s.dataset.id = u.id; s.textContent = ''; s.hidden = false;
    var t = el('div', 't'), nm = el('b', '', u.name); nm.setAttribute('translate', 'no'); t.append(nm, el('small', '', 'Volume pour toi seulement'));
    var x = el('button', 'round small'); x.append(Hub.icon('M6 6l12 12M18 6L6 18')); x.setAttribute('aria-label', 'Fermer'); x.onclick = function () { pick = null; sheet(); };
    var cap = el('div', 'cap flat'), ico = el('span', 'cap-ico'), val = el('span', 'v num'); ico.append(ic('vol'));
    val.style.cssText = 'position:absolute;right:18px;top:50%;transform:translateY(-50%);font-size:var(--t1);font-weight:650';
    cap.append(el('i', 'fill'), ico, val); cap.setAttribute('aria-label', 'Volume de ' + u.name);
    cap._ctl = Hub.capsule(cap, function (p, end) {
      var vol = Math.round(p * 200); val.textContent = vol + ' %'; u.volume = vol;
      clearTimeout(sendT); sendT = setTimeout(function () { send('discord.user', { id: u.id, volume: vol }); }, end ? 0 : 120);
    }, function () { mute(); });
    cap._ctl.value((u.volume || 100) / 200); val.textContent = Math.round(u.volume || 100) + ' %';
    var row = el('div', 'row'), bm = el('button', 'chip mute' + (u.localMute ? ' on' : ''), 'Couper pour moi'), br = el('button', 'chip', '100 %');
    function mute() { u.localMute = !u.localMute; bm.classList.toggle('on', u.localMute); cap.classList.toggle('muted', u.localMute); send('discord.user', { id: u.id, mute: u.localMute }); paint(); }
    bm.onclick = mute;
    br.onclick = function () { u.volume = 100; cap._ctl.value(.5); val.textContent = '100 %'; send('discord.user', { id: u.id, volume: 100 }); };
    cap.classList.toggle('muted', !!u.localMute);
    row.append(bm, br);
    s.append(avatar(u, 60), t, x, cap, row);
  }

  G.volOffS = 'M4 9h4l5-4v14l-5-4H4Z|M16 9.5l5 5M21 9.5l-5 5';
  Hub.on('discord', function (d) { if (demo) return; st = d; paint(); });
  Hub.on('hub', function () { if (!demo) { st = Hub.discord(); paint(); } });
  Hub.on('config', function () { o = Hub.opts(OPT); $('people').dataset.k = ''; $('bar').dataset.k = ''; paint(); });
  window.addEventListener('resize', function () { $('people').dataset.k = ''; paint(); });
  function init() {
    var cfg = L.settings(DEF);
    demo = !!cfg.demoMode;
    clearInterval(demoT);
    if (demo) { st = demoState(); demoT = setInterval(demoTick, 1100); } else st = Hub.discord();
    Hub.start({ kind: 'discord', name: String(cfg.hubName || DEF.hubName), preview: L.preview });
    o = Hub.opts(OPT); paint();
  }
  window.icueEvents = { onICUEInitialized: init, onDataUpdated: init };
  if (typeof iCUE_initialized !== 'undefined' ? iCUE_initialized : true) init();
})();
