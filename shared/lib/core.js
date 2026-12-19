/* Socle commun des widgets Edge : réglages, petits outils, bande qu'on fait glisser, constellation, faders.
   Source unique : shared/lib/core.js. npm run build le copie dans <widget>/lib/ (ne pas modifier la copie). */
window.L = (function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- Réglages iCUE (ou page d'aperçu, jamais présente dans iCUE) ---------- */
  var PV = window.__preview || null;
  /* Aperçu dans la fenêtre du Hub : réglages passés dans l'adresse (?pv={...}). */
  try { var q = new URLSearchParams(location.search).get('pv'); if (q) PV = JSON.parse(q); } catch (e) { /* adresse sans réglages */ }
  /* Simulateur (index.html à la racine) : il modifie ces réglages en direct puis appelle onDataUpdated, comme iCUE.
     Il donne aussi l'identifiant de l'emplacement et l'objet iCUE, absents hors d'iCUE. */
  if (PV) {
    window.__icuePV = PV;
    if (PV.__uid && typeof uniqueId === 'undefined') window.uniqueId = PV.__uid;
    if (typeof iCUE === 'undefined') window.iCUE = { iCUELanguage: PV.__lang || 'fr', fpsLimit: 30, isPreview: true, defaultTemperatureUnit: function () { return '\u00b0C'; } };
  }
  function settings(DEF) {
    var cfg = {};
    Object.keys(DEF).forEach(function (name) {
      var v;
      if (PV && name in PV) v = PV[name];
      else try { v = Function('return typeof ' + name + ' !== "undefined" ? ' + name + ' : undefined')(); } catch (e) { /* absent */ }
      cfg[name] = v === undefined || v === null ? DEF[name] : v;
    });
    document.documentElement.style.setProperty('--scale', (Number(cfg.textScale) || 100) / 100);
    return cfg;
  }

  /* ---------- Stockage (par widget posé dans iCUE) ---------- */
  function store(name) {
    var base = name + '-' + (typeof uniqueId !== 'undefined' ? uniqueId : 'preview') + '-';
    return {
      get: function (k) { try { return localStorage.getItem(base + k); } catch (e) { return null; } },
      set: function (k, v) { try { if (v === null) localStorage.removeItem(base + k); else localStorage.setItem(base + k, v); } catch (e) { /* indisponible */ } }
    };
  }

  /* ---------- Petits outils ---------- */
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function flash(b, ok) { var c = ok ? 'ok' : 'ko'; b.classList.add(c); setTimeout(function () { b.classList.remove(c); }, 900); }
  /* Un emoji en tête du nom devient l'icône du bouton : « 🎮 Jeu ». */
  function tile(name, cls) {
    var m = /^(\p{Extended_Pictographic}️?)\s*(.*)$/u.exec(name), b = el('button', cls || '');
    if (m) b.append(el('i', '', m[1])); b.append(el('span', '', m ? m[2] || m[1] : name)); return b;
  }
  /* Ne reconstruit une liste que si elle change, pour ne pas avaler un appui en cours. */
  function same(box, ids) { var k = ids.join('\n'); if (box.dataset.k === k) return true; box.dataset.k = k; box.textContent = ''; return false; }
  function clock(sec) { var p = function (x) { return String(x).padStart(2, '0'); }; return (sec / 3600 | 0) + ':' + p((sec / 60 | 0) % 60) + ':' + p(sec % 60); }
  function backoff(n) { return Math.min(15000, 1500 * n); }
  var SVG = 'http://www.w3.org/2000/svg';
  function icon(d, cls) {
    var s = document.createElementNS(SVG, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ico' + (cls ? ' ' + cls : '')); s.setAttribute('aria-hidden', 'true');
    String(d).split('|').forEach(function (p, i) { var e = document.createElementNS(SVG, 'path'); e.setAttribute('d', p); if (i) e.setAttribute('class', 'p' + i); s.append(e); });
    return s;
  }

  /* ---------- Bande de panneaux : glisser au doigt, étoiles en bas, souris dans l'aperçu ---------- */
  function strip(box, pager, st) {
    var panels = function () { return Array.from(box.children).filter(function (p) { return !p.hidden; }); };
    function vertical() { return getComputedStyle(box).flexDirection === 'column'; }
    function build() {
      pager.textContent = '';
      panels().forEach(function (p) {
        var b = el('button'); b.append(el('i')); b.setAttribute('aria-label', p.getAttribute('aria-label') || p.dataset.name);
        b.onclick = function () { box.scrollTo({ left: p.offsetLeft, top: 0, behavior: 'smooth' }); }; pager.append(b);
      });
      paint();
    }
    function paint() {
      var x = box.scrollLeft, w = box.clientWidth;
      Array.from(pager.children).forEach(function (b, i) { var p = panels()[i]; if (p) b.classList.toggle('on', p.offsetLeft < x + w - 40 && p.offsetLeft + p.offsetWidth > x + 40); });
      /* Une seule page : pas besoin d'étoiles. */
      pager.hidden = vertical() || box.scrollWidth <= box.clientWidth + 2;
    }
    var saveT = 0;
    box.addEventListener('scroll', function () { paint(); clearTimeout(saveT); saveT = setTimeout(function () { st.set('page', String(box.scrollLeft | 0)); }, 400); }, { passive: true });
    addEventListener('resize', function () { setTimeout(paint, 60); });
    /* Souris (aperçu, ou souris branchée) : glisser comme au doigt. */
    var drag = null;
    box.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.target.closest('.fader')) return;
      drag = { x: e.clientX, y: e.clientY, s: box.scrollLeft, t: box.scrollTop, moved: false, k: box.getBoundingClientRect().width / box.offsetWidth || 1 };
    });
    addEventListener('pointermove', function (e) {
      if (!drag) return; var dx = (e.clientX - drag.x) / drag.k, dy = (e.clientY - drag.y) / drag.k;
      if (!drag.moved && Math.abs(vertical() ? dy : dx) > 8) { drag.moved = true; box.style.scrollSnapType = 'none'; }
      if (drag.moved) { if (vertical()) box.scrollTop = drag.t - dy; else box.scrollLeft = drag.s - dx; }
    });
    addEventListener('pointerup', function () {
      if (!drag) return; var d = drag; setTimeout(function () { drag = null; }, 0);
      if (d.moved) { var l = box.scrollLeft, t = box.scrollTop; box.style.scrollSnapType = ''; box.scrollLeft = l; box.scrollTop = t; }
    });
    box.addEventListener('click', function (e) { if (drag && drag.moved) { e.stopPropagation(); e.preventDefault(); } }, true);
    setTimeout(function () { build(); var p = Number(st.get('page')); if (p) box.scrollLeft = p; }, 30);
    return { build: build, paint: paint };
  }

  /* ---------- Constellation : une étoile par logiciel, un appui déroule le détail ---------- */
  var SAY = { on: 'Connecté', off: 'Introuvable : est-il ouvert ?', alert: 'Connexion perdue', wait: 'Connexion…', auth: 'Accepte la demande dans le logiciel', demo: 'Mode démo' };
  function constellation(stars, box, screen, apps) {
    var closeT = 0, txt = el('span');
    function show(on) { box.hidden = !on; stars.setAttribute('aria-expanded', on); clearTimeout(closeT); if (on) { paint(); keep(); } }
    function keep() { clearTimeout(closeT); closeT = setTimeout(function () { show(false); }, 6000); }
    stars.addEventListener('click', function () { show(box.hidden); });
    stars.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    box.addEventListener('pointerdown', function (e) { e.stopPropagation(); keep(); });
    screen.addEventListener('pointerdown', function () { if (!box.hidden) show(false); });
    var drawn = '';
    function paint() {
      /* On ne redessine les étoiles que si un état change, sinon leur clignotement repartirait à zéro. */
      var ks = apps.map(function (a) { return a.state().k; }), n = ks.filter(function (k) { return k === 'on' || k === 'demo'; }).length;
      if (ks.join() !== drawn) {
        drawn = ks.join(); stars.textContent = '';
        ks.forEach(function (k) { stars.append(el('i', { on: 'on', demo: 'on', alert: 'alert', wait: 'wait', auth: 'auth' }[k] || '')); });
        txt.textContent = n + ' sur ' + apps.length; stars.append(txt);
      }
      stars.setAttribute('aria-label', 'Connexions : ' + n + ' sur ' + apps.length + ' logiciels connectés. Toucher pour le détail.');
      if (box.hidden) return;
      var ids = apps.map(function (a) { var s = a.state(); return a.name + s.k + (s.text || ''); });
      if (same(box, ids)) return;
      apps.forEach(function (a) {
        var s = a.state(), row = el('div', 'link ' + s.k), d = el('div'), b = el('button', '', 'Reconnecter');
        d.append(el('b', '', a.name), el('small', '', s.text || SAY[s.k] || '')); row.append(el('i'), d);
        if (s.k !== 'demo') { row.append(b); b.onclick = function () { a.retry(); keep(); setTimeout(paint, 50); }; }
        box.append(row);
      });
    }
    return { paint: paint };
  }

  /* ---------- Fader tactile : chaque doigt a sa capture, on peut en bouger plusieurs à la fois ---------- */
  function fader(f, onInput) {
    var v = 0;
    function set(e) {
      var r = f.getBoundingClientRect(), k = r.width > r.height ? (e.clientX - r.left) / r.width : (r.bottom - e.clientY) / r.height;
      value(Math.max(0, Math.min(1, k))); onInput(v, false);
    }
    function value(x) { v = x; f.style.setProperty('--v', Math.round(x * 1000) / 10); f.setAttribute('aria-valuenow', Math.round(x * 100)); }
    f.setAttribute('role', 'slider'); f.setAttribute('aria-valuemin', 0); f.setAttribute('aria-valuemax', 100); f.tabIndex = 0;
    var fill = el('i', 'fill'); fill.append(el('i', 'cap')); f.append(fill);
    f.addEventListener('pointerdown', function (e) { f.setPointerCapture(e.pointerId); f.classList.add('held'); set(e); e.stopPropagation(); });
    f.addEventListener('pointermove', function (e) { if (f.hasPointerCapture(e.pointerId)) set(e); });
    f.addEventListener('pointerup', function () { f.classList.remove('held'); onInput(v, true); });
    f.addEventListener('pointercancel', function () { f.classList.remove('held'); onInput(v, true); });
    f.addEventListener('keydown', function (e) { var d = { ArrowUp: .05, ArrowRight: .05, ArrowDown: -.05, ArrowLeft: -.05 }[e.key]; if (d) { value(Math.max(0, Math.min(1, v + d))); onInput(v, true); e.preventDefault(); } });
    return { value: value, held: function () { return f.classList.contains('held'); } };
  }

  return { $: $, settings: settings, store: store, el: el, flash: flash, tile: tile, same: same, clock: clock, backoff: backoff, icon: icon,
    strip: strip, constellation: constellation, fader: fader, preview: !!PV };
})();
