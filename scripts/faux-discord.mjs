// Faux Discord pour essayer le Hub sans compte : répond comme le RPC local de l'appli Discord, sur un tube à part.
// 1. node scripts/faux-discord.mjs
// 2. dans hub/src-tauri, avec APPDATA sur un dossier vide qui contient EdgeHub/discord.json
//    ({ "client_id": "1", "client_secret": "x", "access_token": "essai" }) : cargo test serveur_essai -- --ignored
import net from 'node:net';

const id = n => String(900000000000000000n + BigInt(n));
const U = ['Toi', 'Alex', 'Mira', 'Kaito', 'Nova', 'Sel'].map((n, i) => ({ id: id(i + 1), username: n.toLowerCase(), global_name: n, avatar: null }));
const now = Date.now();
let seq = 1000;
const msg = (u, min, content, more = {}) => ({ id: id(seq++), author: U[u], nick: U[u].global_name, content, timestamp: new Date(now - min * 60000).toISOString(), edited_timestamp: null, mentions: [], attachments: [], embeds: [], ...more });
const vs = (u, more = {}) => ({ user: U[u], nick: U[u].global_name, mute: false, volume: 100, voice_state: { self_mute: u === 4, self_deaf: false, mute: false, deaf: false }, ...more });
const G = [{ id: id(50), name: 'L’Atelier', icon_url: null }, { id: id(51), name: 'Soirée jeux', icon_url: null }];
const C = {
  [id(60)]: { name: 'général', type: 0, guild_id: G[0].id, messages: [msg(4, 30, 'Quelqu’un a essayé le nouveau pinceau ?'), msg(3, 28, '**Oui**, il bave juste comme il faut. ||60 % de pression||')] },
  [id(61)]: { name: 'créations', type: 0, guild_id: G[0].id, messages: Array.from({ length: 30 }, (_, i) => msg(1 + i % 5, 40 - i, `Message ${i + 1}, avec <:coeur:123> et <b>du texte brut</b>`)).concat(msg(2, 1, `<@${U[0].id}> tu regardes ?`, { mentions: [U[0]], attachments: [{ id: id(80), filename: 'croquis.zip', url: 'https://cdn.discordapp.com/x' }] })).reverse() },
  [id(62)]: { name: 'annonces', type: 5, guild_id: G[0].id, messages: [] },
  [id(63)]: { name: 'Rangement', type: 4, guild_id: G[0].id },
  [id(70)]: { name: 'Atelier', type: 2, guild_id: G[0].id, voice_states: [vs(0), vs(1), vs(2), vs(3), vs(4)] },
  [id(71)]: { name: 'Pause café', type: 2, guild_id: G[0].id, voice_states: [vs(5)] },
  [id(64)]: { name: 'organisation', type: 0, guild_id: G[1].id, messages: [msg(5, 5, 'On est trois ce soir.')] },
  [id(90)]: { name: '', type: 1, guild_id: null, messages: [msg(5, 3, 'Tu as deux minutes ?')] }
};
for (const k in C) C[k].id = k;
let voice = id(70);
const S = { mute: false, deaf: false, noise_suppression: true, echo_cancellation: true,
  input: { device_id: 'default', volume: 90, available_devices: [{ id: 'default', name: 'Micro principal' }, { id: 'casque', name: 'Micro du casque' }] },
  output: { device_id: 'default', volume: 100, available_devices: [{ id: 'default', name: 'Casque' }, { id: 'hp', name: 'Haut-parleurs' }] } };

net.createServer(sock => {
  let buf = Buffer.alloc(0); const subs = new Set(); const seen = [];
  const send = (op, v) => { const b = Buffer.from(JSON.stringify(v)), h = Buffer.alloc(8); h.writeUInt32LE(op, 0); h.writeUInt32LE(b.length, 4); sock.write(Buffer.concat([h, b])); };
  const push = (evt, data, ch) => { if (subs.has(evt + (ch || ''))) send(1, { cmd: 'DISPATCH', evt, data }); };
  const run = m => {
    const a = m.args || {}; seen.push(m.cmd);
    if (m.cmd !== 'SUBSCRIBE' && m.cmd !== 'UNSUBSCRIBE') console.log(m.cmd, JSON.stringify(a).slice(0, 160));
    switch (m.cmd) {
      case 'AUTHENTICATE': return { user: U[0], scopes: process.env.VOCAL ? ['rpc'] : ['rpc', 'messages.read', 'rpc.notifications.read'] };
      case 'SUBSCRIBE': subs.add(m.evt + (a.channel_id || '')); return { evt: m.evt };
      case 'UNSUBSCRIBE': subs.delete(m.evt + (a.channel_id || '')); return { evt: m.evt };
      case 'GET_GUILDS': return { guilds: G };
      case 'GET_GUILD': return G.find(g => g.id === a.guild_id);
      case 'GET_CHANNELS': return { channels: Object.values(C).filter(c => c.guild_id === a.guild_id).map(({ id, name, type }) => ({ id, name, type })) };
      case 'GET_CHANNEL': return C[a.channel_id];
      case 'GET_VOICE_SETTINGS': return S;
      case 'SET_VOICE_SETTINGS': for (const k in a) S[k] = typeof a[k] === 'object' ? { ...S[k], ...a[k] } : a[k]; return S;
      case 'SET_USER_VOICE_SETTINGS': return a;
      case 'GET_SELECTED_VOICE_CHANNEL': return voice ? C[voice] : null;
      case 'SELECT_VOICE_CHANNEL': voice = a.channel_id; setTimeout(() => push('VOICE_CHANNEL_SELECT', { channel_id: voice }), 50); return voice ? C[voice] : null;
      case 'SELECT_TEXT_CHANNEL': return C[a.channel_id];
    }
  };
  sock.on('data', d => {
    buf = Buffer.concat([buf, d]);
    while (buf.length >= 8 && buf.length >= 8 + buf.readUInt32LE(4)) {
      const op = buf.readUInt32LE(0), n = buf.readUInt32LE(4), m = JSON.parse(buf.subarray(8, 8 + n)); buf = buf.subarray(8 + n);
      if (op === 0) { send(1, { cmd: 'DISPATCH', evt: 'READY', data: { v: 1 } }); continue; }
      const r = run(m); send(1, r === undefined ? { cmd: m.cmd, nonce: m.nonce, evt: 'ERROR', data: { code: 4000, message: 'inconnu' } } : { cmd: m.cmd, nonce: m.nonce, data: r });
    }
  });
  let t = 0;
  const live = setInterval(() => {
    t++;
    if (voice) push(t % 2 ? 'SPEAKING_START' : 'SPEAKING_STOP', { user_id: U[1 + (t >> 1) % 4].id }, voice);
    if (t % 6 === 0) { const m = msg(3, 0, 'En direct ' + t); C[id(61)].messages.push(m); push('MESSAGE_CREATE', { channel_id: id(61), message: m }, id(61)); }
    if (t === 8 || t === 40) push('NOTIFICATION_CREATE', { channel_id: id(90), title: 'Sel', body: 'Tu as deux minutes ?', message: C[id(90)].messages[0] });
  }, 1000);
  sock.on('close', () => clearInterval(live)); sock.on('error', () => {});
}).listen('\\\\.\\pipe\\edgehub-test-discord-0', () => console.log('faux Discord prêt'));
