/* Événements Twitch reçus de Streamer.bot : lecture des champs, phrases en français, lignes de chat.
   Texte du chat : toujours textContent.
   Source unique : shared/lib/twitch.js, copié dans chaque widget par npm run build. */
L.twitch = (function () {
  'use strict';
  var el = L.el;
  function get(o, p) { return p.split('.').reduce(function (c, k) { return c == null ? undefined : c[k]; }, o); }
  function str(o, ps) { for (var i = 0; i < ps.length; i++) { var v = get(o, ps[i]); if ((typeof v === 'string' && v) || typeof v === 'number') return String(v); } return ''; }
  function num(o, ps) { for (var i = 0; i < ps.length; i++) { var v = get(o, ps[i]); if (v !== undefined && v !== null && typeof v !== 'object' && v !== '' && !isNaN(Number(v))) return Number(v); } return 0; }
  function flag(o, ps) { return ps.some(function (p) { return get(o, p) === true; }); }
  var USER = ['user.name', 'user.display_name', 'displayName', 'display_name', 'user_name', 'userName', 'message.displayName', 'user.login', 'user_login', 'username'];
  function tier(d) {
    if (flag(d, ['isPrime'])) return ' avec Prime';
    var t = str(d, ['subTier', 'tier', 'sub_tier']).toLowerCase().replace('tier', '').trim();
    return t === '2000' || t === '2' ? ', palier 2' : t === '3000' || t === '3' ? ', palier 3' : t === 'prime' ? ' avec Prime' : '';
  }
  /* Un événement d'alerte : { kind, user, text, msg, count:[clé, valeur], test } ou null. */
  function describe(type, d) {
    var user = type === 'Raid' ? str(d, ['raider.name', 'raider.login', 'from_broadcaster_user_name'].concat(USER)) : str(d, USER);
    if (flag(d, ['anonymous', 'isAnonymous'])) user = 'Anonyme';
    var msg = str(d, ['message.message', 'text', 'message', 'userMessage']), n, e = null;
    switch (type) {
      case 'Follow': e = ['follow', 'suit la chaîne', '', ['follow', 1]]; break;
      case 'Sub': e = ['sub', 's’abonne' + tier(d), msg, ['sub', 1]]; break;
      case 'ReSub': n = num(d, ['cumulativeMonths', 'cumulative_months', 'months']); e = ['sub', 'abo depuis ' + n + ' mois' + tier(d), msg, ['sub', 1]]; break;
      case 'GiftSub': if (flag(d, ['fromCommunitySubGift', 'fromGiftBomb', 'isFromGiftBomb'])) return null;
        e = ['sub', 'offre un abo à ' + (str(d, ['recipient.name', 'recipientDisplayName', 'recipientUserName']) || 'quelqu’un'), '', ['sub', 1]]; break;
      case 'GiftBomb': n = num(d, ['gifts', 'total', 'count', 'amount']); e = ['sub', 'offre ' + n + ' abos', '', ['sub', n]]; break;
      case 'Cheer': n = num(d, ['bits', 'message.bits', 'amount']); e = ['bits', n.toLocaleString(I18N.loc()) + ' bits', msg, ['bits', n]]; break;
      case 'Raid': n = num(d, ['viewers', 'viewerCount', 'viewer_count']); e = ['raid', 'raid avec ' + n, '', ['raid', 1]]; break;
      case 'RewardRedemption': e = ['redeem', str(d, ['reward.title', 'rewardTitle', 'title']) || 'Points de chaîne', str(d, ['user_input', 'userInput', 'rawInput', 'input'])]; break;
      case 'Tip': case 'Donation': n = num(d, ['amount', 'data.amount', 'data.amounts.total.value']);
        user = str(d, USER.concat(['from', 'data.username', 'name']));
        e = ['tip', 'donne ' + n + ' ' + (str(d, ['currency', 'data.currency', 'data.amounts.total.currency']) || '€'), msg, ['tip', 1]]; break;
    }
    return e && { kind: e[0], user: user || 'Quelqu’un', text: e[1], msg: e[2] || '', count: e[3] || null, test: flag(d, ['isTest']) };
  }
  var ICON = {
    follow: 'M12 20.5S3.5 15.6 3.5 9.6A4.6 4.6 0 0 1 12 7.1a4.6 4.6 0 0 1 8.5 2.5c0 6-8.5 10.9-8.5 10.9Z',
    sub: 'm12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8Z',
    bits: 'M12 3 19 13l-7 8-7-8ZM5 13h14',
    raid: 'M4 19c0-3.5 2.2-5.5 5-5.5s5 2 5 5.5M9 10.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM15.5 10.5a2.7 2.7 0 1 0 0-5.4M17 14c2 .5 3.2 2.3 3.2 5',
    redeem: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17ZM12 8v8M8 12h8', tip: 'M17 7.5A6 6 0 1 0 17 16.5M4.5 10.5h8M4.5 13.5h8'
  };

  var PAL = ['#ff8fa9', '#f3bd6b', '#f0dc84', '#93dba0', '#7fd2ee', '#9db4ff', '#cda2f7', '#f7a2d6'];
  /* Couleur de pseudo lisible sur fond sombre ; sur fond clair, assombrie. */
  function color(c, name, light) {
    var m = /^#([0-9a-f]{6})$/i.exec(c || ''), rgb;
    if (!m) { var h = 0; for (var i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0; m = /^#([0-9a-f]{6})$/i.exec(PAL[h % PAL.length]); }
    var v = parseInt(m[1], 16); rgb = [v >> 16, (v >> 8) & 255, v & 255];
    var lum = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
    if (!light && lum < 0.62) { var k = (0.62 - lum) / (1 - lum); rgb = rgb.map(function (x) { return Math.round(x + (255 - x) * k); }); }
    if (light && lum > 0.5) { var q = 0.5 / lum; rgb = rgb.map(function (x) { return Math.round(x * q); }); }
    return 'rgb(' + rgb.join(',') + ')';
  }
  function image(url, alt, cls) {
    if (!/^https:\/\//.test(url)) return document.createTextNode(alt || '');
    var i = el('img', cls); i.src = url; i.alt = alt || ''; i.onerror = function () { i.replaceWith(document.createTextNode(cls === 'badge' ? '' : alt || '')); }; return i;
  }
  function parts(d, text) {
    var p = get(d, 'parts');
    if (Array.isArray(p) && p.length) return p.map(function (x) { var u = str(x, ['imageUrl', 'image_url', 'url']); return u && String(x.type).toLowerCase() !== 'text' ? { url: u, alt: str(x, ['text', 'name']) } : { text: str(x, ['text']) }; });
    var em = get(d, 'emotes') || get(d, 'message.emotes') || [], ch = Array.from(text), out = [], pos = 0;
    em.slice().sort(function (a, b) { return num(a, ['startIndex', 'start']) - num(b, ['startIndex', 'start']); }).forEach(function (e) {
      var s = num(e, ['startIndex', 'start']), z = num(e, ['endIndex', 'end']), u = str(e, ['imageUrl', 'image_url', 'url']);
      if (!u || s < pos || z >= ch.length) return;
      if (s > pos) out.push({ text: ch.slice(pos, s).join('') });
      out.push({ url: u, alt: str(e, ['name', 'text']) }); pos = z + 1;
    });
    if (pos < ch.length) out.push({ text: ch.slice(pos).join('') });
    return out;
  }
  /* Message de chat : { user, login, text, id, hl, line(opts) } ; line construit le paragraphe. */
  function message(d) {
    var user = str(d, USER), login = str(d, ['user.login', 'message.username', 'username', 'user_login']).toLowerCase(), text = str(d, ['text', 'message.message', 'message']);
    return {
      user: user, login: login || user.toLowerCase(), text: text, id: str(d, ['messageId', 'message.msgId', 'msgId']),
      hl: flag(d, ['isHighlighted', 'message.isHighlighted', 'firstMessage', 'isFirstMessage']),
      line: function (o) {
        var line = el('p', 'line' + (this.hl ? ' hl' : '')); line.setAttribute('translate', 'no'); /* texte du chat : jamais traduit */
        line.dataset.login = this.login; line.dataset.msg = this.id;
        if (o.badges !== false) (get(d, 'user.badges') || get(d, 'message.badges') || []).slice(0, 3).forEach(function (b) { var u = str(b, ['imageUrl', 'image_url', 'url']); if (u) line.append(image(u, str(b, ['name']), 'badge')); });
        var name = el('b', '', user); name.style.color = color(str(d, ['user.color', 'message.color', 'color']), user, o.light);
        line.append(name);
        parts(d, text).forEach(function (p) { line.append(p.url ? image(p.url, p.alt, 'emote') : p.text); });
        return line;
      }
    };
  }
  return { get: get, str: str, num: num, flag: flag, describe: describe, message: message, ICON: ICON };
})();
