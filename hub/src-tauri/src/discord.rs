//! Pont vers Discord : RPC local par le tube nommé \\.\pipe\discord-ipc-N de l'appli Discord.
//!
//! Discord n'ouvre ce RPC qu'aux applis qu'il a approuvées, ou à leurs testeurs : chaque personne crée
//! donc sa propre appli sur le portail développeur de Discord (identifiant et secret), puis autorise une fois.
//! Le secret et les jetons restent dans %APPDATA%/EdgeHub/discord.json : jamais envoyés aux widgets.
//!
//! Diffusion aux widgets : { "event": "discord", "state": { phase, text, mute, deaf, me, channel, users } }
//!   phase : setup (pas d'appli), closed (Discord fermé), auth (à autoriser), on, error.

use crate::server::{log, Hub};
use serde_json::{json, Value};
use std::{
    collections::HashMap,
    path::PathBuf,
    sync::{
        atomic::{AtomicU64, Ordering},
        Arc, Mutex,
    },
    time::Duration,
};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::windows::named_pipe::ClientOptions;
use tokio::sync::{
    mpsc::{unbounded_channel, UnboundedSender},
    oneshot,
};

const SCOPES: [&str; 4] = ["rpc", "identify", "rpc.voice.read", "rpc.voice.write"];
const CH_EVTS: [&str; 5] = ["VOICE_STATE_CREATE", "VOICE_STATE_UPDATE", "VOICE_STATE_DELETE", "SPEAKING_START", "SPEAKING_STOP"];
const REDIRECT: &str = "http://127.0.0.1:18950/discord";

pub struct Dc {
    tx: Mutex<Option<UnboundedSender<Vec<u8>>>>,
    kill: Mutex<Option<oneshot::Sender<()>>>,
    pending: Mutex<HashMap<String, oneshot::Sender<Value>>>,
    next: AtomicU64,
    state: Mutex<Value>,
    gate: tokio::sync::Mutex<()>,
    avatars: Mutex<HashMap<String, Vec<u8>>>,
}

impl Default for Dc {
    fn default() -> Self {
        Dc {
            tx: Mutex::new(None),
            kill: Mutex::new(None),
            pending: Mutex::new(HashMap::new()),
            next: AtomicU64::new(1),
            state: Mutex::new(json!({ "phase": "setup", "text": "", "mute": false, "deaf": false, "me": "", "channel": null, "users": [] })),
            gate: tokio::sync::Mutex::new(()),
            avatars: Mutex::new(HashMap::new()),
        }
    }
}

/* ---------------- Identifiants (fichier à part, jamais diffusé) ---------------- */
fn creds_path(hub: &Hub) -> PathBuf {
    hub.data_dir().join("discord.json")
}
fn creds(hub: &Hub) -> Value {
    std::fs::read_to_string(creds_path(hub)).ok().and_then(|t| serde_json::from_str(&t).ok()).filter(Value::is_object).unwrap_or_else(|| json!({}))
}
fn save_creds(hub: &Hub, c: &Value) {
    let p = creds_path(hub);
    if let Some(d) = p.parent() {
        let _ = std::fs::create_dir_all(d);
    }
    let _ = std::fs::write(p, serde_json::to_string_pretty(c).unwrap_or_default());
}
fn s(v: &Value, k: &str) -> String {
    v.get(k).and_then(Value::as_str).unwrap_or("").to_string()
}

/* ---------------- État diffusé ---------------- */
pub fn event(hub: &Hub) -> String {
    json!({ "event": "discord", "state": hub.dc.state.lock().unwrap().clone() }).to_string()
}
fn changed(hub: &Hub) {
    hub.broadcast(&event(hub));
}
fn phase(hub: &Hub, p: &str, text: &str) {
    {
        let mut st = hub.dc.state.lock().unwrap();
        if st["phase"] == p && st["text"] == text {
            return;
        }
        st["phase"] = json!(p);
        st["text"] = json!(text);
        if p != "on" {
            st["channel"] = Value::Null;
            st["users"] = json!([]);
        }
    }
    changed(hub);
}
pub fn info(hub: &Hub) -> Value {
    let c = creds(hub);
    json!({ "clientId": s(&c, "client_id"), "secret": !s(&c, "client_secret").is_empty(), "redirect": REDIRECT })
}

/// Une personne du salon vocal, d'après un « voice state » de Discord.
fn person(vs: &Value, speaking: bool) -> Value {
    let u = &vs["user"];
    let name = [vs.get("nick"), u.get("global_name"), u.get("username")]
        .iter()
        .filter_map(|x| x.and_then(Value::as_str))
        .find(|x| !x.is_empty())
        .unwrap_or("?")
        .to_string();
    let v = &vs["voice_state"];
    let b = |x: &Value| x.as_bool().unwrap_or(false);
    json!({
        "id": s(u, "id"),
        "name": name,
        "avatar": s(u, "avatar"),
        "mute": b(&v["self_mute"]) || b(&v["mute"]),
        "deaf": b(&v["self_deaf"]) || b(&v["deaf"]),
        "localMute": b(&vs["mute"]),
        "volume": vs.get("volume").and_then(Value::as_f64).unwrap_or(100.0),
        "speaking": speaking
    })
}

/* ---------------- Tube et trames ---------------- */
fn frame(op: u32, v: &Value) -> Vec<u8> {
    let b = v.to_string().into_bytes();
    let mut out = Vec::with_capacity(8 + b.len());
    out.extend_from_slice(&op.to_le_bytes());
    out.extend_from_slice(&(b.len() as u32).to_le_bytes());
    out.extend_from_slice(&b);
    out
}
async fn read_frame<R: AsyncReadExt + Unpin>(r: &mut R) -> Option<(u32, Value)> {
    let mut h = [0u8; 8];
    r.read_exact(&mut h).await.ok()?;
    let op = u32::from_le_bytes([h[0], h[1], h[2], h[3]]);
    let len = u32::from_le_bytes([h[4], h[5], h[6], h[7]]) as usize;
    if len > 4 << 20 {
        return None;
    }
    let mut b = vec![0u8; len];
    r.read_exact(&mut b).await.ok()?;
    Some((op, serde_json::from_slice(&b).unwrap_or(Value::Null)))
}

pub fn connected(hub: &Hub) -> bool {
    hub.dc.tx.lock().unwrap().is_some()
}

/// Envoie une commande RPC et attend sa réponse.
async fn cmd(hub: &Arc<Hub>, name: &str, args: Value, evt: Option<&str>, secs: u64) -> Result<Value, String> {
    let nonce = hub.dc.next.fetch_add(1, Ordering::Relaxed).to_string();
    let (otx, orx) = oneshot::channel();
    hub.dc.pending.lock().unwrap().insert(nonce.clone(), otx);
    let mut m = json!({ "cmd": name, "args": args, "nonce": nonce });
    if let Some(e) = evt {
        m["evt"] = json!(e);
    }
    let sent = hub.dc.tx.lock().unwrap().as_ref().map(|t| t.send(frame(1, &m)).is_ok()).unwrap_or(false);
    if !sent {
        hub.dc.pending.lock().unwrap().remove(&nonce);
        return Err("Discord est fermé".into());
    }
    match tokio::time::timeout(Duration::from_secs(secs), orx).await {
        Ok(Ok(v)) => {
            if v["evt"] == "ERROR" {
                Err(v["data"]["message"].as_str().unwrap_or("erreur de Discord").to_string())
            } else {
                Ok(v["data"].clone())
            }
        }
        _ => {
            hub.dc.pending.lock().unwrap().remove(&nonce);
            Err("Discord ne répond pas".into())
        }
    }
}

/// Coupe la connexion (nouveaux identifiants, oubli) ; la boucle se reconnecte ensuite.
fn drop_link(hub: &Hub) {
    *hub.dc.tx.lock().unwrap() = None;
    if let Some(k) = hub.dc.kill.lock().unwrap().take() {
        let _ = k.send(());
    }
}

async fn connect(hub: &Arc<Hub>) -> bool {
    let _g = hub.dc.gate.lock().await;
    if connected(hub) {
        return true;
    }
    let c = creds(hub);
    let cid = s(&c, "client_id");
    if cid.is_empty() {
        phase(hub, "setup", "");
        return false;
    }
    let mut pipe = None;
    for i in 0..10 {
        if let Ok(p) = ClientOptions::new().open(format!(r"\\.\pipe\discord-ipc-{}", i)) {
            pipe = Some(p);
            break;
        }
    }
    let Some(pipe) = pipe else {
        phase(hub, "closed", "");
        return false;
    };
    let (mut rd, mut wr) = tokio::io::split(pipe);
    if wr.write_all(&frame(0, &json!({ "v": 1, "client_id": cid }))).await.is_err() {
        phase(hub, "closed", "");
        return false;
    }
    match tokio::time::timeout(Duration::from_secs(5), read_frame(&mut rd)).await {
        Ok(Some((1, v))) if v["evt"] == "READY" => {}
        Ok(Some((_, v))) => {
            let msg = v["message"].as_str().unwrap_or("Discord refuse la connexion").to_string();
            log(&format!("Discord : {}", msg));
            phase(hub, "error", &msg);
            return false;
        }
        _ => {
            phase(hub, "closed", "");
            return false;
        }
    }
    log("Discord connecté");
    let (tx, mut rx) = unbounded_channel::<Vec<u8>>();
    let (ktx, mut krx) = oneshot::channel::<()>();
    *hub.dc.tx.lock().unwrap() = Some(tx.clone());
    *hub.dc.kill.lock().unwrap() = Some(ktx);
    tokio::spawn(async move {
        while let Some(b) = rx.recv().await {
            if wr.write_all(&b).await.is_err() {
                break;
            }
        }
    });
    let h = hub.clone();
    tokio::spawn(async move {
        loop {
            let got = tokio::select! {
                f = read_frame(&mut rd) => f,
                _ = &mut krx => None,
            };
            let Some((op, msg)) = got else { break };
            match op {
                3 => {
                    let _ = tx.send(frame(4, &msg));
                }
                2 => break,
                _ => dispatch(&h, msg),
            }
        }
        *h.dc.tx.lock().unwrap() = None;
        h.dc.pending.lock().unwrap().clear();
        log("Discord déconnecté");
        phase(&h, "closed", "");
    });
    let h = hub.clone();
    tokio::spawn(async move { login(&h).await });
    true
}

fn dispatch(hub: &Arc<Hub>, msg: Value) {
    if let Some(n) = msg.get("nonce").and_then(Value::as_str) {
        if let Some(w) = hub.dc.pending.lock().unwrap().remove(n) {
            let _ = w.send(msg);
            return;
        }
    }
    if msg["cmd"] != "DISPATCH" {
        return;
    }
    let d = &msg["data"];
    let evt = msg["evt"].as_str().unwrap_or("");
    {
        let mut st = hub.dc.state.lock().unwrap();
        match evt {
            "VOICE_SETTINGS_UPDATE" => {
                if let Some(m) = d.get("mute").and_then(Value::as_bool) {
                    st["mute"] = json!(m);
                }
                if let Some(m) = d.get("deaf").and_then(Value::as_bool) {
                    st["deaf"] = json!(m);
                }
            }
            "VOICE_STATE_CREATE" | "VOICE_STATE_UPDATE" => {
                let id = s(&d["user"], "id");
                let users = st["users"].as_array_mut().map(std::mem::take).unwrap_or_default();
                let speaking = users.iter().any(|u| u["id"] == id.as_str() && u["speaking"] == true);
                let mut users: Vec<Value> = users;
                let p = person(d, speaking);
                match users.iter_mut().find(|u| u["id"] == id.as_str()) {
                    Some(u) => *u = p,
                    None => users.push(p),
                }
                st["users"] = Value::Array(users);
            }
            "VOICE_STATE_DELETE" => {
                let id = s(&d["user"], "id");
                if let Some(a) = st["users"].as_array_mut() {
                    a.retain(|u| u["id"] != id.as_str());
                }
            }
            "SPEAKING_START" | "SPEAKING_STOP" => {
                let id = s(d, "user_id");
                if let Some(u) = st["users"].as_array_mut().and_then(|a| a.iter_mut().find(|u| u["id"] == id.as_str())) {
                    u["speaking"] = json!(evt == "SPEAKING_START");
                }
            }
            "VOICE_CHANNEL_SELECT" => {
                let h = hub.clone();
                tokio::spawn(async move { channel(&h).await });
                return;
            }
            _ => return,
        }
    }
    changed(hub);
}

/* ---------------- Autorisation ---------------- */
/// Échange un code ou un jeton de renouvellement contre un jeton d'accès (https://discord.com/api/oauth2/token).
async fn token(hub: &Arc<Hub>, grant: Vec<(&'static str, String)>) -> Result<(), String> {
    let mut c = creds(hub);
    let (cid, secret) = (s(&c, "client_id"), s(&c, "client_secret"));
    if secret.is_empty() {
        return Err("secret de l\u{2019}appli Discord manquant".into());
    }
    let r = tokio::task::spawn_blocking(move || {
        let post = |with_redirect: bool| {
            let mut form: Vec<(&str, String)> = vec![("client_id", cid.clone()), ("client_secret", secret.clone())];
            form.extend(grant.iter().cloned());
            if with_redirect {
                form.push(("redirect_uri", REDIRECT.to_string()));
            }
            let pairs: Vec<(&str, &str)> = form.iter().map(|(k, v)| (*k, v.as_str())).collect();
            ureq::AgentBuilder::new()
                .timeout(Duration::from_secs(15))
                .build()
                .post("https://discord.com/api/oauth2/token")
                .set("User-Agent", "EdgeHub")
                .send_form(&pairs)
        };
        let read = |r: Result<ureq::Response, ureq::Error>| -> Result<Value, String> {
            match r {
                Ok(x) => x.into_string().map_err(|e| e.to_string()).and_then(|t| serde_json::from_str::<Value>(&t).map_err(|e| e.to_string())),
                Err(ureq::Error::Status(code, x)) => Err(format!("{} {}", code, x.into_string().unwrap_or_default())),
                Err(_) => Err("discord.com injoignable".into()),
            }
        };
        match read(post(false)) {
            Err(e) if e.contains("redirect") => read(post(true)),
            other => other,
        }
    })
    .await
    .map_err(|e| e.to_string())??;
    let at = s(&r, "access_token");
    if at.is_empty() {
        return Err("Discord n\u{2019}a pas donné de jeton".into());
    }
    c["access_token"] = json!(at);
    if !s(&r, "refresh_token").is_empty() {
        c["refresh_token"] = r["refresh_token"].clone();
    }
    save_creds(hub, &c);
    Ok(())
}

async fn authenticate(hub: &Arc<Hub>) -> Result<Value, String> {
    let at = s(&creds(hub), "access_token");
    if at.is_empty() {
        return Err("pas encore autorisé".into());
    }
    cmd(hub, "AUTHENTICATE", json!({ "access_token": at }), None, 10).await
}

async fn login(hub: &Arc<Hub>) -> bool {
    let mut auth = authenticate(hub).await;
    if auth.is_err() {
        let rt = s(&creds(hub), "refresh_token");
        if !rt.is_empty() && token(hub, vec![("grant_type", "refresh_token".into()), ("refresh_token", rt)]).await.is_ok() {
            auth = authenticate(hub).await;
        }
    }
    match auth {
        Ok(d) => {
            ready(hub, d).await;
            true
        }
        Err(_) => {
            phase(hub, "auth", "");
            false
        }
    }
}

/// Demande l'autorisation dans Discord (fenêtre de Discord), puis se connecte.
pub async fn authorize(hub: &Arc<Hub>) -> Result<(), String> {
    if !connect(hub).await {
        return Err("Discord est fermé : ouvre l\u{2019}appli Discord sur ce PC".into());
    }
    let cid = s(&creds(hub), "client_id");
    let d = cmd(hub, "AUTHORIZE", json!({ "client_id": cid, "scopes": SCOPES }), None, 180).await?;
    let code = s(&d, "code");
    if code.is_empty() {
        return Err("autorisation refusée".into());
    }
    token(hub, vec![("grant_type", "authorization_code".into()), ("code", code)]).await?;
    let a = authenticate(hub).await?;
    ready(hub, a).await;
    log("Discord autorisé");
    Ok(())
}

async fn ready(hub: &Arc<Hub>, auth: Value) {
    hub.dc.state.lock().unwrap()["me"] = json!(s(&auth["user"], "id"));
    phase(hub, "on", "");
    for e in ["VOICE_SETTINGS_UPDATE", "VOICE_CHANNEL_SELECT"] {
        let _ = cmd(hub, "SUBSCRIBE", json!({}), Some(e), 5).await;
    }
    if let Ok(v) = cmd(hub, "GET_VOICE_SETTINGS", json!({}), None, 5).await {
        let mut st = hub.dc.state.lock().unwrap();
        st["mute"] = json!(v["mute"].as_bool().unwrap_or(false));
        st["deaf"] = json!(v["deaf"].as_bool().unwrap_or(false));
    }
    channel(hub).await;
}

/// Relit le salon vocal où l'on est, et suit ses événements.
async fn channel(hub: &Arc<Hub>) {
    let old = hub.dc.state.lock().unwrap()["channel"]["id"].as_str().map(String::from);
    if let Some(o) = old {
        for e in CH_EVTS {
            let _ = cmd(hub, "UNSUBSCRIBE", json!({ "channel_id": o }), Some(e), 5).await;
        }
    }
    let ch = cmd(hub, "GET_SELECTED_VOICE_CHANNEL", json!({}), None, 8).await.unwrap_or(Value::Null);
    if !ch.is_object() {
        {
            let mut st = hub.dc.state.lock().unwrap();
            st["channel"] = Value::Null;
            st["users"] = json!([]);
        }
        return changed(hub);
    }
    let id = s(&ch, "id");
    let gid = s(&ch, "guild_id");
    let guild = if gid.is_empty() {
        String::new()
    } else {
        cmd(hub, "GET_GUILD", json!({ "guild_id": gid, "timeout": 5 }), None, 8).await.map(|g| s(&g, "name")).unwrap_or_default()
    };
    let users: Vec<Value> = ch["voice_states"].as_array().map(|a| a.iter().map(|v| person(v, false)).collect()).unwrap_or_default();
    {
        let mut st = hub.dc.state.lock().unwrap();
        st["channel"] = json!({ "id": id, "name": s(&ch, "name"), "guild": guild });
        st["users"] = Value::Array(users);
    }
    changed(hub);
    for e in CH_EVTS {
        let _ = cmd(hub, "SUBSCRIBE", json!({ "channel_id": id }), Some(e), 5).await;
    }
}

/// Garde Discord connecté : nouvel essai toutes les 5 secondes.
pub async fn keep(hub: Arc<Hub>) {
    loop {
        if !connected(&hub) {
            connect(&hub).await;
        }
        tokio::time::sleep(Duration::from_secs(5)).await;
    }
}

/* ---------------- Demandes des widgets et de la fenêtre ---------------- */
pub async fn request(hub: &Arc<Hub>, method: &str, p: &Value) -> Result<Value, String> {
    let st = || hub.dc.state.lock().unwrap().clone();
    match method {
        "discord.state" => Ok(st()),
        "discord.info" => Ok(info(hub)),
        "discord.voice" => {
            let mut a = json!({});
            for k in ["mute", "deaf"] {
                if let Some(b) = p.get(k).and_then(Value::as_bool) {
                    a[k] = json!(b);
                }
            }
            let v = cmd(hub, "SET_VOICE_SETTINGS", a, None, 5).await?;
            {
                let mut s2 = hub.dc.state.lock().unwrap();
                s2["mute"] = json!(v["mute"].as_bool().unwrap_or(false));
                s2["deaf"] = json!(v["deaf"].as_bool().unwrap_or(false));
            }
            changed(hub);
            Ok(st())
        }
        "discord.user" => {
            let id = s(p, "id");
            if id.is_empty() || !id.bytes().all(|b| b.is_ascii_digit()) {
                return Err("personne inconnue".into());
            }
            let mut a = json!({ "user_id": id });
            if let Some(v) = p.get("volume").and_then(Value::as_f64) {
                a["volume"] = json!(v.clamp(0.0, 200.0).round());
            }
            if let Some(m) = p.get("mute").and_then(Value::as_bool) {
                a["mute"] = json!(m);
            }
            let r = cmd(hub, "SET_USER_VOICE_SETTINGS", a, None, 5).await?;
            {
                let mut s2 = hub.dc.state.lock().unwrap();
                if let Some(u) = s2["users"].as_array_mut().and_then(|x| x.iter_mut().find(|u| u["id"] == id.as_str())) {
                    if let Some(v) = r.get("volume").and_then(Value::as_f64) {
                        u["volume"] = json!(v);
                    }
                    if let Some(m) = r.get("mute").and_then(Value::as_bool) {
                        u["localMute"] = json!(m);
                    }
                }
            }
            changed(hub);
            Ok(st())
        }
        "discord.leave" => {
            cmd(hub, "SELECT_VOICE_CHANNEL", json!({ "channel_id": null, "force": true }), None, 8).await?;
            Ok(st())
        }
        "discord.setup" => {
            let id = s(p, "clientId").trim().to_string();
            let secret = s(p, "clientSecret").trim().to_string();
            if id.is_empty() || id.len() > 24 || !id.bytes().all(|b| b.is_ascii_digit()) {
                return Err("identifiant d\u{2019}appli invalide (chiffres seulement)".into());
            }
            let mut c = creds(hub);
            if s(&c, "client_id") != id {
                c = json!({});
            }
            c["client_id"] = json!(id);
            if !secret.is_empty() {
                c["client_secret"] = json!(secret);
            }
            save_creds(hub, &c);
            drop_link(hub);
            connect(hub).await;
            Ok(info(hub))
        }
        "discord.authorize" => authorize(hub).await.map(|_| st()),
        "discord.forget" => {
            let _ = std::fs::remove_file(creds_path(hub));
            drop_link(hub);
            phase(hub, "setup", "");
            Ok(info(hub))
        }
        _ => Err(format!("méthode refusée : {}", method)),
    }
}

/// Avatar d'une personne, demandé à cdn.discordapp.com puis gardé en mémoire.
pub fn avatar(hub: &Hub, uid: &str, hash: &str) -> Option<Vec<u8>> {
    let ok = |x: &str, f: fn(u8) -> bool| !x.is_empty() && x.len() <= 64 && x.bytes().all(f);
    if !ok(uid, |b| b.is_ascii_digit()) || !ok(hash, |b| b.is_ascii_alphanumeric() || b == b'_') {
        return None;
    }
    let key = format!("{}/{}", uid, hash);
    if let Some(b) = hub.dc.avatars.lock().unwrap().get(&key) {
        return Some(b.clone());
    }
    use std::io::Read;
    let r = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(8))
        .build()
        .get(&format!("https://cdn.discordapp.com/avatars/{}/{}.png?size=128", uid, hash))
        .set("User-Agent", "EdgeHub")
        .call()
        .ok()?;
    let mut buf = Vec::new();
    r.into_reader().take(1 << 20).read_to_end(&mut buf).ok()?;
    let mut a = hub.dc.avatars.lock().unwrap();
    if a.len() > 200 {
        a.clear();
    }
    a.insert(key, buf.clone());
    Some(buf)
}
