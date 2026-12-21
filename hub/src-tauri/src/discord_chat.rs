//! Discord, côté lecture : serveurs, salons, messages, messages privés et notifications.
//!
//! Tout passe par le RPC local de l'appli Discord (voir discord.rs). Discord ne donne ni liste de messages privés
//! ni compteur de non lus par ce chemin : le Hub les construit à partir des notifications reçues.
//! Le RPC n'envoie aucun message : « Répondre » ouvre le salon dans l'appli Discord.
//!
//! Diffusions en plus de « discord » :
//!   { "event": "discordMsg", "kind": "create|update|delete", "channel", "message" }  salons ouverts dans un widget
//!   { "event": "discordNote", "note": { channel, name, guild, dm, title, body, who } }  notification

use crate::discord::{changed, cmd, creds, digits, s, save_creds};
use crate::server::Hub;
use serde_json::{json, Map, Value};
use std::{
    collections::{HashMap, VecDeque},
    io::Read,
    sync::Arc,
    time::Duration,
};

const MSG_EVTS: [&str; 3] = ["MESSAGE_CREATE", "MESSAGE_UPDATE", "MESSAGE_DELETE"];
const MAX_WATCHED: usize = 6;
const MAX_MESSAGES: usize = 50;
const MAX_DMS: usize = 24;
/// Seules ces adresses de Discord peuvent être lues pour une image de message.
const IMG_HOSTS: [&str; 4] = [
    "https://cdn.discordapp.com/",
    "https://media.discordapp.net/",
    "https://images-ext-1.discordapp.net/",
    "https://images-ext-2.discordapp.net/",
];

#[derive(Default)]
pub struct Chat {
    /// Salons dont on suit les messages, du plus ancien au plus récent.
    watched: Vec<String>,
    /// Salons déjà vus : { id, name, guild, type }.
    meta: HashMap<String, Value>,
    /// Images des messages lus : identifiant local vers adresse chez Discord.
    images: HashMap<String, String>,
    image_order: VecDeque<String>,
    files: HashMap<String, (String, Vec<u8>)>,
}

/* ---------------- Mise en forme ---------------- */
fn user_name(u: &Value, nick: Option<&Value>) -> String {
    [nick, u.get("global_name"), u.get("username")].iter().filter_map(|x| x.and_then(Value::as_str)).find(|x| !x.is_empty()).unwrap_or("?").to_string()
}

fn is_image_file(a: &Value) -> bool {
    if let Some(t) = a.get("content_type").and_then(Value::as_str) {
        return t.starts_with("image/") && !t.contains("svg");
    }
    let n = s(a, "filename").to_ascii_lowercase();
    [".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif"].iter().any(|e| n.ends_with(e))
}

fn keep_image(c: &mut Chat, id: String, url: &str) -> bool {
    if !IMG_HOSTS.iter().any(|h| url.starts_with(h)) {
        return false;
    }
    if c.images.insert(id.clone(), url.to_string()).is_none() {
        c.image_order.push_back(id);
        if c.image_order.len() > 600 {
            if let Some(old) = c.image_order.pop_front() {
                c.images.remove(&old);
                c.files.remove(&old);
            }
        }
    }
    true
}

/// Un message de Discord, réduit à ce que le widget affiche.
fn message(c: &mut Chat, m: &Value, me: &str) -> Value {
    let u = &m["author"];
    let id = s(m, "id");
    let mut names = Map::new();
    let mut ping = m["mention_everyone"].as_bool().unwrap_or(false);
    for x in m["mentions"].as_array().into_iter().flatten() {
        let uid = x.as_str().map(String::from).unwrap_or_else(|| s(x, "id"));
        ping |= !me.is_empty() && uid == me;
        if x.is_object() {
            names.insert(uid, json!(user_name(x, x.get("nick"))));
        }
    }
    let (mut images, mut files) = (vec![], vec![]);
    for a in m["attachments"].as_array().into_iter().flatten() {
        let key = s(a, "id");
        if is_image_file(a) && digits(&key) {
            let url = if s(a, "proxy_url").is_empty() { s(a, "url") } else { s(a, "proxy_url") };
            if keep_image(c, key.clone(), &url) {
                images.push(json!({ "id": key, "w": a["width"], "h": a["height"], "spoiler": s(a, "filename").starts_with("SPOILER_") }));
                continue;
            }
        }
        files.push(json!(s(a, "filename")));
    }
    for (i, e) in m["embeds"].as_array().into_iter().flatten().enumerate() {
        let im = if e["image"].is_object() { &e["image"] } else { &e["thumbnail"] };
        let url = ["proxy_url", "proxyURL", "url"].iter().map(|k| s(im, k)).find(|x| !x.is_empty()).unwrap_or_default();
        let key = format!("{}e{}", id, i);
        if !url.is_empty() && digits(&id) && keep_image(c, key.clone(), &url) {
            images.push(json!({ "id": key, "w": im["width"], "h": im["height"], "spoiler": false }));
        }
    }
    json!({
        "id": id,
        "who": { "id": s(u, "id"), "name": user_name(u, m.get("nick")), "avatar": s(u, "avatar") },
        "text": s(m, "content"), "time": s(m, "timestamp"), "edited": !m["edited_timestamp"].is_null(),
        "images": images, "files": files, "names": names, "ping": ping
    })
}

fn me(hub: &Hub) -> String {
    s(&hub.dc.state.lock().unwrap(), "me")
}

/// Le salon demandé à Discord, avec ses informations gardées en mémoire.
async fn channel_of(hub: &Arc<Hub>, id: &str) -> Result<Value, String> {
    let v = cmd(hub, "GET_CHANNEL", json!({ "channel_id": id }), None, 8).await?;
    let meta = json!({ "id": id, "name": s(&v, "name"), "guild": s(&v, "guild_id"), "type": v["type"] });
    hub.dc.chat.lock().unwrap().meta.insert(id.to_string(), meta);
    Ok(v)
}

/* ---------------- Non lus et messages privés ---------------- */
fn clear_unread(hub: &Hub, id: &str) {
    let had = {
        let mut st = hub.dc.state.lock().unwrap();
        st["unread"].as_object_mut().map(|o| o.remove(id).is_some()).unwrap_or(false)
    };
    if had {
        changed(hub);
    }
}

/// Garde les personnes à qui on parle en privé (nom et avatar seulement, jamais les messages) pour le prochain démarrage.
fn remember_dm(hub: &Hub, dm: Value) {
    let list = {
        let mut st = hub.dc.state.lock().unwrap();
        let mut a = st["dms"].as_array().cloned().unwrap_or_default();
        a.retain(|x| x["id"] != dm["id"]);
        a.insert(0, dm);
        a.truncate(MAX_DMS);
        st["dms"] = json!(a);
        st["dms"].clone()
    };
    let mut c = creds(hub);
    if c["dms"] != list {
        c["dms"] = list;
        save_creds(hub, &c);
    }
}

async fn notified(hub: Arc<Hub>, d: Value) {
    let id = s(&d, "channel_id");
    if !digits(&id) {
        return;
    }
    let known = hub.dc.chat.lock().unwrap().meta.get(&id).cloned();
    let meta = match known {
        Some(m) => m,
        None => {
            let _ = channel_of(&hub, &id).await;
            hub.dc.chat.lock().unwrap().meta.get(&id).cloned().unwrap_or_else(|| json!({ "id": id, "name": "", "guild": "", "type": null }))
        }
    };
    let dm = matches!(meta["type"].as_i64(), Some(1) | Some(3));
    let m = &d["message"];
    let who = json!({ "id": s(&m["author"], "id"), "name": user_name(&m["author"], m.get("nick")), "avatar": s(&m["author"], "avatar") });
    if dm {
        let group = s(&meta, "name");
        let name = if meta["type"] == 3 && !group.is_empty() { json!(group) } else { who["name"].clone() };
        remember_dm(&hub, json!({ "id": id, "name": name, "who": who["id"], "avatar": who["avatar"] }));
    }
    {
        let mut st = hub.dc.state.lock().unwrap();
        let n = st["unread"][&id]["n"].as_u64().unwrap_or(0) + 1;
        if !st["unread"].is_object() {
            st["unread"] = json!({});
        }
        st["unread"][&id] = json!({ "n": n, "guild": meta["guild"] });
    }
    changed(&hub);
    let note = json!({ "channel": id, "name": meta["name"], "guild": meta["guild"], "dm": dm, "title": s(&d, "title"), "body": s(&d, "body"), "who": who });
    hub.broadcast(&json!({ "event": "discordNote", "note": note }).to_string());
}

/// Événements de messages. Vrai si l'événement a été traité ici.
pub fn dispatch(hub: &Arc<Hub>, evt: &str, d: &Value) -> bool {
    let kind = match evt {
        "MESSAGE_CREATE" => "create",
        "MESSAGE_UPDATE" => "update",
        "MESSAGE_DELETE" => "delete",
        "NOTIFICATION_CREATE" => {
            tokio::spawn(notified(hub.clone(), d.clone()));
            return true;
        }
        _ => return false,
    };
    if d["message"]["blocked"] != true {
        let me = me(hub);
        let m = message(&mut hub.dc.chat.lock().unwrap(), &d["message"], &me);
        hub.broadcast(&json!({ "event": "discordMsg", "kind": kind, "channel": s(d, "channel_id"), "message": m }).to_string());
    }
    true
}

/// Après chaque connexion : Discord a oublié nos abonnements, on repart de zéro.
pub async fn ready(hub: &Arc<Hub>, notes: bool) {
    hub.dc.chat.lock().unwrap().watched.clear();
    {
        let dms = creds(hub)["dms"].clone();
        let mut st = hub.dc.state.lock().unwrap();
        st["dms"] = if dms.is_array() { dms } else { json!([]) };
    }
    if notes {
        let _ = cmd(hub, "SUBSCRIBE", json!({}), Some("NOTIFICATION_CREATE"), 5).await;
    }
}

/* ---------------- Demandes des widgets ---------------- */
fn id_of(p: &Value, k: &str) -> Result<String, String> {
    let id = s(p, k);
    if digits(&id) {
        Ok(id)
    } else {
        Err("salon inconnu".into())
    }
}

/// Serveurs : [{ id, name, icon }] (icon : empreinte de l'image, servie sur /discord/ic/<id>/<icon>.png).
async fn guilds(hub: &Arc<Hub>) -> Result<Value, String> {
    let r = cmd(hub, "GET_GUILDS", json!({}), None, 10).await?;
    let list: Vec<Value> = r["guilds"]
        .as_array()
        .into_iter()
        .flatten()
        .map(|g| {
            let url = s(g, "icon_url");
            let icon = url.split('?').next().and_then(|u| u.rsplit('/').next()).and_then(|f| f.split('.').next()).unwrap_or("").to_string();
            json!({ "id": s(g, "id"), "name": s(g, "name"), "icon": icon })
        })
        .collect();
    Ok(json!(list))
}

/// Salons d'un serveur : textes et annonces, puis vocaux avec les personnes dedans.
async fn channels(hub: &Arc<Hub>, guild: &str) -> Result<Value, String> {
    let r = cmd(hub, "GET_CHANNELS", json!({ "guild_id": guild }), None, 10).await?;
    let all = r["channels"].as_array().cloned().unwrap_or_default();
    let (mut text, mut jobs) = (vec![], vec![]);
    for c in all {
        let (id, name) = (s(&c, "id"), s(&c, "name"));
        match c["type"].as_i64() {
            Some(0) | Some(5) => text.push(json!({ "id": id, "name": name, "news": c["type"] == 5 })),
            Some(2) | Some(13) => {
                let h = hub.clone();
                let ask = jobs.len() < 40;
                jobs.push(tokio::spawn(async move {
                    let v = if ask { channel_of(&h, &id).await.unwrap_or(Value::Null) } else { Value::Null };
                    let users: Vec<Value> = v["voice_states"].as_array().into_iter().flatten().map(|x| crate::discord::person(x, false)).collect();
                    json!({ "id": id, "name": name, "users": users })
                }));
            }
            _ => {}
        }
    }
    let mut voice = vec![];
    for j in jobs {
        if let Ok(v) = j.await {
            voice.push(v);
        }
    }
    Ok(json!({ "text": text, "voice": voice }))
}

/// Derniers messages d'un salon, puis suivi en direct (6 salons à la fois au plus).
async fn messages(hub: &Arc<Hub>, id: &str) -> Result<Value, String> {
    let (fresh, old) = {
        let mut c = hub.dc.chat.lock().unwrap();
        let fresh = !c.watched.iter().any(|w| w == id);
        c.watched.retain(|w| w != id);
        c.watched.push(id.to_string());
        let old = (c.watched.len() > MAX_WATCHED).then(|| c.watched.remove(0));
        (fresh, old)
    };
    if let Some(o) = old {
        for e in MSG_EVTS {
            let _ = cmd(hub, "UNSUBSCRIBE", json!({ "channel_id": o }), Some(e), 5).await;
        }
    }
    if fresh {
        for e in MSG_EVTS {
            if let Err(x) = cmd(hub, "SUBSCRIBE", json!({ "channel_id": id }), Some(e), 5).await {
                hub.dc.chat.lock().unwrap().watched.retain(|w| w != id);
                return Err(x);
            }
        }
    }
    let v = channel_of(hub, id).await?;
    let mut raw: Vec<Value> = v["messages"].as_array().into_iter().flatten().filter(|m| m["blocked"] != true).cloned().collect();
    /* Les identifiants de Discord grandissent avec le temps : les trier remet les messages dans l'ordre. */
    raw.sort_by_key(|m| s(m, "id").parse::<u64>().unwrap_or(0));
    let cut = raw.len().saturating_sub(MAX_MESSAGES);
    let me = me(hub);
    let list: Vec<Value> = {
        let mut c = hub.dc.chat.lock().unwrap();
        raw[cut..].iter().map(|m| message(&mut c, m, &me)).collect()
    };
    clear_unread(hub, id);
    Ok(json!({ "id": id, "name": s(&v, "name"), "guild": s(&v, "guild_id"), "messages": list }))
}

/// Ouvre un salon dans l'appli Discord, au premier plan (lien discord:// géré par Discord).
async fn open(hub: &Arc<Hub>, id: &str) -> Result<Value, String> {
    let known = hub.dc.chat.lock().unwrap().meta.get(id).cloned();
    let guild = match known {
        Some(m) => s(&m, "guild"),
        None => s(&channel_of(hub, id).await?, "guild_id"),
    };
    let _ = cmd(hub, "SELECT_TEXT_CHANNEL", json!({ "channel_id": id }), None, 8).await?;
    let link = format!("discord://-/channels/{}/{}", if digits(&guild) { guild.as_str() } else { "@me" }, id);
    if !cfg!(test) {
        std::process::Command::new("explorer.exe").arg(link).spawn().map_err(|e| e.to_string())?;
    }
    Ok(json!(true))
}

pub async fn request(hub: &Arc<Hub>, method: &str, p: &Value) -> Result<Value, String> {
    match method {
        "discord.guilds" => guilds(hub).await,
        "discord.channels" => channels(hub, &id_of(p, "guild")?).await,
        "discord.messages" => messages(hub, &id_of(p, "channel")?).await,
        "discord.read" => {
            clear_unread(hub, &id_of(p, "channel")?);
            Ok(json!(true))
        }
        "discord.open" => open(hub, &id_of(p, "channel")?).await,
        "discord.join" => {
            let id = id_of(p, "channel")?;
            cmd(hub, "SELECT_VOICE_CHANNEL", json!({ "channel_id": id, "force": true }), None, 15).await?;
            Ok(json!(true))
        }
        _ => Err(format!("méthode refusée : {}", method)),
    }
}

/// Image d'un message déjà lu, demandée à Discord (640 points de large au plus) puis gardée en mémoire.
pub fn image(hub: &Hub, id: &str) -> Option<(String, Vec<u8>)> {
    let url = {
        let c = hub.dc.chat.lock().unwrap();
        if let Some(f) = c.files.get(id) {
            return Some(f.clone());
        }
        c.images.get(id)?.clone()
    };
    let url = if url.starts_with("https://media.discordapp.net/") {
        format!("{}{}width=640&height=640", url, if url.contains('?') { "&" } else { "?" })
    } else {
        url
    };
    let r = ureq::AgentBuilder::new().timeout(Duration::from_secs(12)).redirects(0).build().get(&url).set("User-Agent", "EdgeHub").call().ok()?;
    let ty = r.content_type().to_string();
    if r.status() != 200 || !["image/png", "image/jpeg", "image/gif", "image/webp", "image/avif"].contains(&ty.as_str()) {
        return None;
    }
    let mut buf = Vec::new();
    r.into_reader().take(12 << 20).read_to_end(&mut buf).ok()?;
    let mut c = hub.dc.chat.lock().unwrap();
    if c.files.len() > 40 {
        c.files.clear();
    }
    c.files.insert(id.to_string(), (ty.clone(), buf.clone()));
    Some((ty, buf))
}

pub fn forget(hub: &Hub) {
    *hub.dc.chat.lock().unwrap() = Chat::default();
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn message_reduit() {
        let mut c = Chat::default();
        let m = json!({ "id": "10", "content": "salut <@7>", "timestamp": "2026-12-21T10:00:00Z", "edited_timestamp": null, "nick": "Mimi",
            "author": { "id": "5", "username": "mira", "avatar": "abc" }, "mentions": [{ "id": "7", "username": "moi" }],
            "attachments": [
                { "id": "20", "filename": "a.png", "url": "https://cdn.discordapp.com/attachments/1/20/a.png", "width": 10, "height": 5 },
                { "id": "21", "filename": "b.png", "url": "https://exemple.test/b.png" },
                { "id": "22", "filename": "c.zip", "url": "https://cdn.discordapp.com/attachments/1/22/c.zip" }] });
        let r = message(&mut c, &m, "7");
        assert_eq!(r["who"]["name"], "Mimi");
        assert_eq!(r["ping"], true);
        assert_eq!(r["names"]["7"], "moi");
        assert_eq!(r["images"].as_array().unwrap().len(), 1);
        assert_eq!(r["files"], json!(["b.png", "c.zip"]));
        assert!(!c.images.values().any(|u| u.contains("exemple")));
        assert_eq!(message(&mut c, &m, "8")["ping"], false);
    }
}
