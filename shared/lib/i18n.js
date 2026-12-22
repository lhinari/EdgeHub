/* Edge Hub : traduction de l'interface (français d'origine, anglais en plus).
   Les textes restent écrits en français dans le code. En anglais, chaque texte affiché
   (nœuds de texte, aria-label, title, placeholder) est remplacé à l'affichage d'après le
   dictionnaire I18N_EN, y compris ceux ajoutés plus tard (MutationObserver).
   - Clé exacte : « Rien de prévu » → « Nothing planned ».
   - Clé à nombres : les nombres deviennent {0}, {1}… (« Dans {0} j » → « In {0} d »).
   - Clé à motif : {s} remplace un texte libre (« Groupe « {s} » vide »).
   Un élément marqué translate="no" (texte du chat, noms écrits par l'utilisateur) n'est jamais traduit.
   La langue vient du Edge Hub (look.lang : auto, fr, en), gardée dans localStorage ;
   si elle change, la page se recharge. */
(function () {
  'use strict';
  var KEY = 'edgehub.lang';
  /* Langue d'iCUE si elle est connue, sinon celle du système. Lue une seule fois, au chargement. */
  var SYS = (function () { var l = (typeof iCUE !== 'undefined' && iCUE && iCUE.iCUELanguage) || (navigator.languages && navigator.languages[0]) || navigator.language || 'en'; return /^fr\b/i.test(l) ? 'fr' : 'en'; })();
  function pick(v) { return v === 'fr' || v === 'en' ? v : SYS; }
  var stored = null; try { stored = localStorage.getItem(KEY); } catch (e) {}
  var lang = pick(stored || 'auto');

  var D = window.I18N_EN || {}, exact = {}, tpl = {}, pats = [];
  var NUM = /[-\u2212+]?\d+(?:[.,:\u202f\u00a0 ]\d+)*/g;
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  /* Boutons dont l'emoji est à part : la clé sans emoji vaut aussi. */
  Object.keys(D).forEach(function (k) { var m = /^[^\sA-Za-zÀ-ÿ0-9«“(]+\s+(.+)$/.exec(k); if (m && !D.hasOwnProperty(m[1])) D[m[1]] = D[k].replace(/^[^\sA-Za-z0-9“(]+\s+/, ''); });
  Object.keys(D).forEach(function (k) {
    if (k.indexOf('{s}') >= 0) {
      var order = [], re = esc(k).replace(/\\\{(s|\d)\\\}/g, function (_, t) { order.push(t); return t === 's' ? '(.+?)' : '(\\d+(?:[.,:\\u202f\\u00a0 ]\\d+)*)'; });
      pats.push({ re: new RegExp('^' + re + '$'), order: order, v: D[k] });
    } else if (/\{\d\}/.test(k)) tpl[k] = D[k];
    else exact[k] = D[k];
  });
  /* Les motifs les plus longs d'abord : « {s} : coupé, toucher pour réactiver » avant « {s}, toucher pour réactiver ». */
  pats.sort(function (a, b) { return b.re.source.length - a.re.source.length; });
  var cache = {}, cached = 0;
  function tr(s) {
    if (lang !== 'en' || !s) return s;
    var lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0], k = s.trim();
    if (!k) return s;
    if (cache.hasOwnProperty(k)) return lead + cache[k] + tail;
    var out = k;
    if (exact.hasOwnProperty(k)) out = exact[k];
    else {
      var nums = [], t = k.replace(NUM, function (n) { nums.push(n); return '{' + (nums.length - 1) + '}'; });
      if (nums.length && tpl.hasOwnProperty(t)) out = tpl[t].replace(/\{(\d)\}/g, function (_, i) { return nums[i] != null ? nums[i] : ''; });
      else for (var i = 0; i < pats.length; i++) {
        var m = pats[i].re.exec(k); if (!m) continue;
        var got = { s: [], n: [] }; pats[i].order.forEach(function (o, j) { (o === 's' ? got.s : got.n).push(m[j + 1]); });
        var si = 0; out = pats[i].v.replace(/\{(s|\d)\}/g, function (_, o) { return o === 's' ? tr(got.s[si++] || '') : (got.n[+o] || ''); });
        break;
      }
    }
    /* Heures, minuteurs, messages : des textes toujours nouveaux. On repart de zéro au lieu de tout garder en mémoire. */
    if (++cached > 1000) { cache = {}; cached = 1; }
    cache[k] = out;
    return lead + out + tail;
  }

  var ATTRS = ['aria-label', 'title', 'placeholder'];
  function skip(n) { var e = n.nodeType === 1 ? n : n.parentElement; return !e || !!e.closest('[translate="no"],script,style,textarea'); }
  function text(n) { if (skip(n)) return; var v = n.nodeValue, t = tr(v); if (t !== v) n.nodeValue = t; }
  function attrs(e) { if (skip(e)) return; ATTRS.forEach(function (a) { var v = e.getAttribute(a); if (v) { var t = tr(v); if (t !== v) e.setAttribute(a, t); } }); }
  function walk(root) {
    if (root.nodeType === 3) return text(root);
    if (root.nodeType !== 1) return;
    attrs(root);
    var w = document.createTreeWalker(root, 5, null), n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) text(n); else attrs(n); }
  }
  function start() {
    if (lang !== 'en' || !document.body) return;
    document.documentElement.lang = 'en';
    walk(document.body);
    new MutationObserver(function (list) {
      list.forEach(function (m) {
        if (m.type === 'characterData') text(m.target);
        else if (m.type === 'attributes') attrs(m.target);
        else m.addedNodes.forEach(walk);
      });
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  window.I18N = {
    get lang() { return lang; },
    t: tr,
    /* Langue pour les dates et les nombres. */
    loc: function () { return lang === 'en' ? (navigator.language && /^en/i.test(navigator.language) ? navigator.language : 'en-GB') : 'fr-FR'; },
    /* Réglage du Hub (auto, fr, en) : recharge la page si la langue change. */
    use: function (v) {
      v = v === 'fr' || v === 'en' ? v : 'auto';
      try { if ((localStorage.getItem(KEY) || 'auto') !== v) localStorage.setItem(KEY, v); } catch (e) {}
      if (pick(v) !== lang) location.reload();
    }
  };
  /* Boîtes de dialogue du Hub (confirmer, prévenir). */
  ['alert', 'confirm'].forEach(function (f) { var o = window[f]; if (o) window[f] = function (m) { return o.call(window, tr(String(m))); }; });
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
