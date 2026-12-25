/* Edge Hub Setup : écrans d'installation et de désinstallation.
   Sans Tauri (ouvert dans un navigateur), une démo remplace le programme : ?mode=uninstall&installed=0.6.0&fail=1 */
(function () {
  'use strict';
  var T = window.__TAURI__;
  var api = T ? {
    info: function () { return T.core.invoke('info'); },
    install: function (o) { return T.core.invoke('install', o); },
    uninstall: function (o) { return T.core.invoke('uninstall', o); },
    openHub: function () { return T.core.invoke('open_hub'); },
    releases: function () { return T.core.invoke('open_releases'); },
    win: T.window.getCurrentWindow()
  } : demo();

  var TX = {
    fr: {
      title: 'Installation de Edge Hub', utitle: 'Désinstallation de Edge Hub', mtitle: 'Mise à jour d’Edge Hub', sUpdate: 'Mise à jour', mTitle: 'Passage à la version {0}…', mLead: 'Quelques secondes. Edge Hub se rouvre tout seul, avec tes réglages.', min: 'Réduire', close: 'Fermer',
      sWelcome: 'Bienvenue', sOptions: 'Options', sInstall: 'Installation', sDone: 'Terminé', sUninstall: 'Désinstallation', sRemove: 'Retrait',
      wTitle: 'Bienvenue dans <em>Edge Hub</em>', wLead: 'Le centre de réglages de tes widgets pour le Corsair XENEON EDGE.',
      f1: 'Réglages en direct', f1d: 'Couleurs, verre, tailles : l’écran change sous tes yeux.',
      f2: 'Son et vocal', f2d: 'Wave Link et Discord, au doigt.',
      f3: 'Ta journée', f3d: 'Agenda, météo, Steam, tâches.',
      f4: 'Discret', f4d: 'Près de l’horloge, démarre avec Windows.',
      already: 'Edge Hub {0} est déjà installé. Tu peux le réinstaller ou le désinstaller.',
      older: 'Edge Hub {0} est installé : cette version le met à jour. Tes réglages sont gardés.',
      newer: 'Une version plus récente d’Edge Hub ({0}) est déjà installée.',
      oTitle: 'Options', oLead: 'Tu pourras tout changer plus tard depuis l’icône près de l’horloge.',
      oAuto: 'Lancer Edge Hub avec Windows', oAutoD: 'Tes widgets reçoivent leurs réglages dès le démarrage.',
      oDesk: 'Raccourci sur le Bureau', oDeskD: 'Edge Hub est aussi dans le menu Démarrer.',
      oOpen: 'Ouvrir Edge Hub à la fin', oOpenD: 'Pour régler tes widgets tout de suite.',
      oDir: 'Dossier d’installation',
      pTitle: 'Installation…', pLead: 'Quelques secondes. Ne ferme pas cette fenêtre.',
      p1: 'Préparation', p2: 'Copie des fichiers', p3: 'Raccourcis et démarrage', p4: 'Finalisation',
      dTitle: 'Edge Hub est <em>prêt</em>', dLead: 'Son icône t’attend près de l’horloge.',
      d1: 'Télécharge les widgets', d1b: '(fichiers .icuewidget)', d2: 'Importe-les dans iCUE et place-les sur ton XENEON EDGE.', d3: 'Règle-les depuis Edge Hub : la page Guides explique chacun.',
      eTitle: 'L’installation n’a pas abouti', eLead: 'Rien n’a été cassé. Tu peux réessayer ; si ça recommence, ce message aidera à trouver la cause :',
      uTitle: 'Désinstaller <em>Edge Hub</em>', uLead: 'Edge Hub va être retiré de ce PC. Tes widgets restent dans iCUE, mais ils ne recevront plus leurs réglages.',
      uData: 'Supprimer aussi mes réglages', uDataD: 'Apparence, widgets, sauvegardes et connexion Discord. Garde-les si tu comptes réinstaller.',
      uNone: 'Edge Hub n’est pas installé sur ce PC.',
      upTitle: 'Désinstallation…', upLead: 'Edge Hub se ferme et ses fichiers sont retirés.',
      u1: 'Fermeture d’Edge Hub', u2: 'Retrait des fichiers', u3: 'Nettoyage',
      udTitle: 'Edge Hub a été retiré', udKeep: 'Tes réglages sont gardés : tu les retrouveras si tu réinstalles Edge Hub.', udGone: 'Tes réglages ont aussi été supprimés.',
      ueTitle: 'La désinstallation n’a pas abouti',
      next: 'Continuer', back: 'Retour', install: 'Installer', reinstall: 'Réinstaller', update: 'Mettre à jour', finish: 'Terminer',
      retry: 'Réessayer', uninstall: 'Désinstaller', cancel: 'Annuler', version: 'Version {0}'
    },
    en: {
      title: 'Edge Hub Setup', utitle: 'Uninstall Edge Hub', mtitle: 'Edge Hub Update', sUpdate: 'Update', mTitle: 'Updating to version {0}…', mLead: 'A few seconds. Edge Hub reopens on its own, with your settings.', min: 'Minimize', close: 'Close',
      sWelcome: 'Welcome', sOptions: 'Options', sInstall: 'Install', sDone: 'Done', sUninstall: 'Uninstall', sRemove: 'Removal',
      wTitle: 'Welcome to <em>Edge Hub</em>', wLead: 'The settings hub for your Corsair XENEON EDGE widgets.',
      f1: 'Live settings', f1d: 'Colors, glass, sizes: the screen changes as you go.',
      f2: 'Sound and voice', f2d: 'Wave Link and Discord at your fingertips.',
      f3: 'Your day', f3d: 'Calendar, weather, Steam, to-dos.',
      f4: 'Out of the way', f4d: 'Next to the clock, starts with Windows.',
      already: 'Edge Hub {0} is already installed. You can reinstall or uninstall it.',
      older: 'Edge Hub {0} is installed: this version updates it. Your settings are kept.',
      newer: 'A newer version of Edge Hub ({0}) is already installed.',
      oTitle: 'Options', oLead: 'You can change all of this later from the icon next to the clock.',
      oAuto: 'Start Edge Hub with Windows', oAutoD: 'Your widgets get their settings right away.',
      oDesk: 'Desktop shortcut', oDeskD: 'Edge Hub is also in the Start menu.',
      oOpen: 'Open Edge Hub when done', oOpenD: 'To set up your widgets right away.',
      oDir: 'Install folder',
      pTitle: 'Installing…', pLead: 'A few seconds. Please keep this window open.',
      p1: 'Getting ready', p2: 'Copying files', p3: 'Shortcuts and startup', p4: 'Finishing',
      dTitle: 'Edge Hub is <em>ready</em>', dLead: 'Its icon is waiting next to the clock.',
      d1: 'Download the widgets', d1b: '(.icuewidget files)', d2: 'Import them in iCUE and place them on your XENEON EDGE.', d3: 'Set them up in Edge Hub: the Guides page explains each one.',
      eTitle: 'Setup did not finish', eLead: 'Nothing was broken. You can try again; if it happens again, this message will help find the cause:',
      uTitle: 'Uninstall <em>Edge Hub</em>', uLead: 'Edge Hub will be removed from this PC. Your widgets stay in iCUE, but they will no longer get their settings.',
      uData: 'Also delete my settings', uDataD: 'Look, widgets, backups and Discord connection. Keep them if you plan to reinstall.',
      uNone: 'Edge Hub is not installed on this PC.',
      upTitle: 'Uninstalling…', upLead: 'Edge Hub is closing and its files are being removed.',
      u1: 'Closing Edge Hub', u2: 'Removing files', u3: 'Cleaning up',
      udTitle: 'Edge Hub was removed', udKeep: 'Your settings are kept: you will get them back if you reinstall Edge Hub.', udGone: 'Your settings were deleted too.',
      ueTitle: 'Uninstall did not finish',
      next: 'Continue', back: 'Back', install: 'Install', reinstall: 'Reinstall', update: 'Update', finish: 'Finish',
      retry: 'Try again', uninstall: 'Uninstall', cancel: 'Cancel', version: 'Version {0}'
    }
  };

  var S = { lang: (navigator.language || 'en').toLowerCase().indexOf('fr') === 0 ? 'fr' : 'en', mode: 'install', page: 0, info: null, busy: false,
    opts: { autostart: true, desktop: false, open: true, removeData: false }, error: null };
  function t(k, a) { var s = TX[S.lang][k] || k; return a === undefined ? s : s.replace('{0}', a); }
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }

  var ICONS = {
    sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    wave: '<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2"/>',
    cal: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    moon: '<path d="M19 14.5A8 8 0 0 1 9.5 5a8 8 0 1 0 9.5 9.5Z"/>',
    check: '<path d="M6 12.5l4 4 8-9"/>',
    x: '<path d="M7 7l10 10M17 7L7 17"/>'
  };
  function svg(k) { return '<svg viewBox="0 0 24 24">' + ICONS[k] + '</svg>'; }

  /* Numéros de version, bêtas comprises : 1.0.0-beta.2 < 1.0.0-beta.10 < 1.0.0. */
  function cmp(a, b) {
    var p = String(a).split('-'), q = String(b).split('-'), x = p[0].split('.'), y = q[0].split('.'), i;
    for (i = 0; i < 3; i++) { if ((+x[i] || 0) !== (+y[i] || 0)) return (+x[i] || 0) - (+y[i] || 0); }
    if (!p[1] || !q[1]) return (p[1] ? 0 : 1) - (q[1] ? 0 : 1);
    return p[1].localeCompare(q[1], 'en', { numeric: true });
  }
  function pages() { return S.mode === 'update' ? ['progress', 'done'] : S.mode === 'install' ? ['welcome', 'options', 'progress', 'done'] : ['confirm', 'progress', 'done']; }
  function stepNames() { return S.mode === 'update' ? [t('sUpdate'), t('sDone')] : S.mode === 'install' ? [t('sWelcome'), t('sOptions'), t('sInstall'), t('sDone')] : [t('sUninstall'), t('sRemove'), t('sDone')]; }

  function render() {
    document.documentElement.lang = S.lang;
    var title = t(S.mode === 'uninstall' ? 'utitle' : S.mode === 'update' ? 'mtitle' : 'title');
    document.title = title;
    if (api.win && api.win.setTitle) api.win.setTitle(title);
    $('min').setAttribute('aria-label', t('min')); $('x').setAttribute('aria-label', t('close'));
    $('ver').textContent = t('version', S.info.version);
    document.querySelectorAll('.lang button').forEach(function (b) { b.classList.toggle('on', b.dataset.lang === S.lang); });
    var st = $('steps'); st.textContent = '';
    stepNames().forEach(function (n, i) {
      var li = el('li', i < S.page ? 'done' : i === S.page ? 'on' : '');
      li.append(el('i'), document.createTextNode(n)); st.append(li);
    });
    var p = $('page'), np = p.cloneNode(false); p.replaceWith(np);
    $('note').textContent = '';
    var back = $('back'), next = $('next');
    back.hidden = false; next.hidden = false; next.disabled = false; next.className = 'btn'; back.className = 'btn ghost';
    VIEWS[pages()[S.page]](np, back, next);
  }

  var VIEWS = {
    welcome: function (p, back, next) {
      p.append(el('h1', '', t('wTitle')));
      var ins = S.info.installed, lead = t('wLead');
      next.textContent = t('next'); next.onclick = function () { go(1); };
      back.hidden = true;
      if (ins && ins.version) {
        var c = cmp(ins.version, S.info.version);
        lead = c > 0 ? t('newer', ins.version) : c === 0 ? t('already', ins.version) : t('older', ins.version);
        back.hidden = false; back.textContent = t('uninstall'); back.onclick = function () { S.mode = 'uninstall'; S.page = 0; render(); };
        if (c > 0) next.disabled = true;
      }
      p.append(el('p', 'lead', lead));
      var f = el('div', 'feats');
      [['sliders', 'f1', '#ff7eb6,#a99bff'], ['wave', 'f2', '#5e8bff,#a6e4f2'], ['cal', 'f3', '#e9c46f,#ff9f6b'], ['moon', 'f4', '#7c6cff,#3a2f8f']].forEach(function (x) {
        var d = el('div', 'feat'), ic = el('span', 'ic', svg(x[0])); ic.style.background = 'linear-gradient(135deg,' + x[2] + ')';
        var tx = el('div'); tx.append(el('b', '', t(x[1])), el('span', '', t(x[1] + 'd')));
        d.append(ic, tx); f.append(d);
      });
      p.append(f);
    },
    options: function (p, back, next) {
      p.append(el('h1', '', t('oTitle')), el('p', 'lead', t('oLead')));
      var card = el('div', 'card');
      [['autostart', 'oAuto'], ['desktop', 'oDesk'], ['open', 'oOpen']].forEach(function (x) { card.append(toggleRow(x[0], x[1], '')); });
      p.append(card);
      var dir = el('div', 'card'), r = el('div', 'row'), tx = el('div', 'tx');
      tx.append(el('b', '', t('oDir'))); var path = el('div', 'path'); path.textContent = S.info.dir; path.title = S.info.dir; tx.append(path);
      r.append(tx); dir.append(r); dir.style.marginTop = '12px'; p.append(dir);
      back.textContent = t('back'); back.onclick = function () { go(-1); };
      var ins = S.info.installed;
      next.textContent = !ins ? t('install') : cmp(ins.version, S.info.version) < 0 ? t('update') : t('reinstall');
      next.onclick = function () { go(1); run(); };
    },
    confirm: function (p, back, next) {
      p.append(el('h1', '', t('uTitle')));
      if (!S.info.installed) {
        p.append(el('p', 'lead', t('uNone')));
        back.hidden = true; next.textContent = t('close'); next.onclick = close;
        return;
      }
      p.append(el('p', 'lead', t('uLead')));
      var card = el('div', 'card'); card.append(toggleRow('removeData', 'uData', 'danger')); p.append(card);
      back.textContent = t('cancel'); back.onclick = close;
      next.textContent = t('uninstall'); next.className = 'btn danger'; next.onclick = function () { go(1); run(); };
    },
    progress: function (p, back, next) {
      var un = S.mode === 'uninstall';
      p.append(el('h1', '', S.mode === 'update' ? t('mTitle', S.info.version) : t(un ? 'upTitle' : 'pTitle')), el('p', 'lead', t(un ? 'upLead' : S.mode === 'update' ? 'mLead' : 'pLead')));
      var pr = el('div', 'prog'), tr = el('div', 'track'), fill = el('div', 'fill' + (un ? ' red' : ''));
      fill.id = 'fill'; tr.append(fill);
      var tx = el('div', 'prog-tx'); var a = el('b'); a.id = 'ptext'; var b = el('span'); b.id = 'ppct';
      tx.append(a, b); pr.append(tr, tx); p.append(pr);
      back.hidden = true; next.hidden = true;
      setProgress(S.pct || 0);
    },
    done: function (p, back, next) {
      var un = S.mode === 'uninstall';
      back.hidden = true;
      if (S.error) {
        p.append(el('div', 'badge err', svg('x')), el('h1', '', t(un ? 'ueTitle' : 'eTitle')), el('p', 'lead', t('eLead')));
        var e = el('div', 'err-box'); e.textContent = String(S.error); p.append(e);
        back.hidden = false; back.textContent = t('close'); back.onclick = close;
        next.textContent = t('retry'); next.onclick = function () { S.error = null; S.page = pages().indexOf('progress'); render(); run(); };
        return;
      }
      if (un) {
        p.append(el('div', 'badge gray', svg('check')), el('h1', '', t('udTitle')), el('p', 'lead', t(S.opts.removeData ? 'udGone' : 'udKeep')));
        next.textContent = t('close'); next.onclick = close;
        return;
      }
      p.append(el('div', 'badge', svg('check')), el('h1', '', t('dTitle')), el('p', 'lead', t('dLead')));
      var ns = el('div', 'next-steps');
      var d1 = el('div'), a = el('span'); var link = el('button', 'link'); link.textContent = t('d1'); link.onclick = function () { api.releases(); };
      a.append(link, document.createTextNode(' ' + t('d1b'))); d1.append(a);
      var d2 = el('div'); d2.textContent = t('d2'); var d3 = el('div'); d3.textContent = t('d3');
      ns.append(d1, d2, d3); p.append(ns);
      next.textContent = t('finish');
      next.onclick = function () { (S.opts.open ? Promise.resolve(api.openHub()).catch(function () {}) : Promise.resolve()).then(close); };
    }
  };

  function toggleRow(key, label, cls) {
    var r = el('div', 'row'), tx = el('div', 'tx');
    tx.append(el('b', '', t(label)), el('span', '', t(label + 'D')));
    var tg = el('label', 'toggle ' + cls), inp = el('input'); inp.type = 'checkbox'; inp.checked = !!S.opts[key];
    inp.setAttribute('aria-label', t(label));
    inp.onchange = function () { S.opts[key] = inp.checked; };
    tg.append(inp, el('i')); r.append(tx, tg);
    r.onclick = function (e) { if (e.target !== inp) { inp.checked = !inp.checked; inp.onchange(); } };
    return r;
  }

  function go(d) { S.page = Math.max(0, Math.min(pages().length - 1, S.page + d)); render(); }

  function setProgress(v) {
    S.pct = v;
    var f = $('fill'); if (!f) return;
    f.style.width = v + '%';
    var un = S.mode === 'uninstall';
    var steps = un ? ['u1', 'u2', 'u3'] : ['p1', 'p2', 'p3', 'p4'];
    var i = Math.min(steps.length - 1, Math.floor(v / (100 / steps.length)));
    $('ptext').textContent = t(steps[i]) + '…'; $('ppct').textContent = Math.round(v) + ' %';
  }

  function run() {
    S.busy = true; S.error = null; S.pct = 0; setProgress(0);
    var v = 0, timer = setInterval(function () { v += (92 - v) * 0.06; setProgress(v); }, 120);
    var job = S.mode === 'uninstall'
      ? api.uninstall({ removeData: S.opts.removeData })
      : api.install({ autostart: S.opts.autostart, desktop: S.opts.desktop });
    var started = Date.now();
    Promise.resolve(job).then(function () { return null; }, function (e) { return e || 'error'; }).then(function (e) {
      /* Au moins 1,6 s à l'écran, pour qu'on voie ce qui s'est passé. */
      setTimeout(function () {
        clearInterval(timer); S.busy = false;
        if (e) { S.error = e; S.page = pages().indexOf('done'); render(); return; }
        setProgress(100);
        setTimeout(function () { if (S.mode === 'update') return close(); S.page = pages().indexOf('done'); render(); }, 450);
      }, Math.max(0, 1600 - (Date.now() - started)));
    });
  }

  function close() {
    if (S.busy) return;
    function bye() { if (api.win) api.win.close(); else window.close(); }
    /* Après une mise à jour, réussie ou non, le Hub se rouvre. */
    if (S.mode === 'update') Promise.resolve(api.openHub()).catch(function () {}).then(bye); else bye();
  }

  document.querySelectorAll('.lang button').forEach(function (b) { b.onclick = function () { S.lang = b.dataset.lang; render(); }; });
  $('x').onclick = close;
  $('min').onclick = function () { if (api.win) api.win.minimize(); };
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !S.busy && e.target.tagName !== 'BUTTON') { var n = $('next'); if (!n.hidden && !n.disabled) n.click(); }
  });
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  Promise.resolve(api.info()).then(function (info) {
    S.info = info; S.mode = info.mode;
    /* Une réinstallation garde les choix déjà faits. */
    if (info.installed) { S.opts.autostart = info.installed.autostart !== false; S.opts.desktop = !!info.installed.desktop; }
    var q = new URLSearchParams(location.search);
    if (q.get('page')) S.page = +q.get('page');
    if (q.get('lang')) S.lang = q.get('lang');
    if (q.get('error')) { S.error = q.get('error'); S.page = pages().length - 1; }
    render();
    if (api.win && api.win.show) api.win.show();
    if (S.mode === 'update' && !S.error) run();
  });

  function demo() {
    var q = new URLSearchParams(location.search);
    var wait = function (ok) { return new Promise(function (res, rej) { setTimeout(function () { ok ? res({}) : rej('installer exit code 2'); }, 2500); }); };
    return {
      info: function () {
        return { version: '0.10.0', mode: q.get('mode') || 'install', dir: 'C:\\Users\\Vous\\AppData\\Local\\Edge Hub', data: true,
          installed: q.get('installed') ? { dir: 'C:\\Users\\Vous\\AppData\\Local\\Edge Hub', version: q.get('installed') } : null };
      },
      install: function () { return wait(!q.get('fail')); },
      uninstall: function () { return wait(!q.get('fail')); },
      openHub: function () {}, releases: function () {}, win: null
    };
  }
})();
