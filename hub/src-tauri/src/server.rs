//! Serveur local du Edge Hub, sur 127.0.0.1:18950 (ce PC seulement).
//!
//! - HTTP : la fenêtre de réglages (/ et /ui/…) et les widgets (/w/edge-…/) pour l'aperçu. Lecture seule.
//! - WebSocket (même adresse) : les widgets et la fenêtre s'y connectent.
//!     Demandes :   { "id": …, "method": "hub.getConfig" | "getChannels" | …, "params": {…} }
//!     Réponses :   { "id": …, "result": … }  ou  { "id": …, "error": "…" }
//!     Diffusions : { "event": "config", "config": {…} }   { "event": "widgets", "list": […] }
//!                  { "event": "wavelink", "state": "on" | "off" }   { "event": "channelChanged", "params": {…} }…
//! - Pont vers Elgato Wave Link 3 : Wave Link n'accepte que l'origine « streamdeck:// », qu'un widget iCUE ne peut pas donner.
//!
//! Même protocole que l'ancien Hub de test en C# : les widgets n'ont rien à changer.

use axum::{
    body::Body,
    extract::ws::{rejection::WebSocketUpgradeRejection, Message, WebSocket, WebSocketUpgrade},
    extract::Request,
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Router,
};
use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Map, Value};
use std::{
    collections::HashMap,
    io::Write,
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicI64, AtomicU64, Ordering},
        Arc, Mutex, OnceLock,
    },
    time::Duration,
};
use tokio::sync::mpsc::{unbounded_channel, UnboundedSender};
use tokio_tungstenite::tungstenite::{self, client::IntoClientRequest};

/// Les tests tournent à côté d'un Hub déjà ouvert.
pub const PORT: u16 = if cfg!(test) { 18951 } else { 18950 };
const WL_METHODS: [&str; 5] = ["getApplicationInfo", "getChannels", "getMixes", "setChannel", "setMix"];
const FORWARDED: [&str; 4] = ["channelChanged", "channelsChanged", "mixChanged", "mixesChanged"];
const MAX_CONFIG: usize = 512 * 1024;

struct Client {
    tx: UnboundedSender<String>,
    info: Option<Value>,
}

/// Ce que le serveur demande au programme (icône, fenêtre, démarrage) ; absent pendant les tests.
pub struct Shell {
    pub quit: Box<dyn Fn() + Send + Sync>,
    pub visible: Box<dyn Fn() -> bool + Send + Sync>,
    /// Lit, ou change si une valeur est donnée, le lancement avec Windows.
    pub autostart: Box<dyn Fn(Option<bool>) -> bool + Send + Sync>,
    /// Version disponible (ou aucune), pour le menu de l'icône.
    pub update: Box<dyn Fn(Option<String>) + Send + Sync>,
    /// Les réglages ont changé (langue du menu).
    pub config: Box<dyn Fn() + Send + Sync>,
}

pub struct Hub {
    config: Mutex<Value>,
    cfg_path: PathBuf,
    ui_dir: PathBuf,
    widgets_dir: PathBuf,
    clients: Mutex<HashMap<u64, Client>>,
    pending: Mutex<HashMap<i64, (u64, Value)>>,
    wl: Mutex<Option<UnboundedSender<String>>>,
    wl_gate: tokio::sync::Mutex<()>,
    next_client: AtomicU64,
    next_id: AtomicI64,
    on_wavelink: Box<dyn Fn(bool) + Send + Sync>,
    pub(crate) dc: crate::discord::Dc,
    pub(crate) upd: crate::update::Updates,
    pub shell: OnceLock<Shell>,
}

/* ---------------- Journal (%TEMP%, jamais dans le projet) ---------------- */
pub fn log_path() -> PathBuf {
    std::env::temp_dir().join("EdgeHub.log")
}
pub fn log(s: &str) {
    if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(log_path()) {
        let _ = writeln!(f, "[{}] {}", now(), s);
    }
}
fn now() -> String {
    let t = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
    format!("{:02}:{:02}:{:02} UTC", (t / 3600) % 24, (t / 60) % 60, t % 60)
}

impl Hub {
    pub fn new(ui_dir: PathBuf, widgets_dir: PathBuf, on_wavelink: Box<dyn Fn(bool) + Send + Sync>) -> Arc<Hub> {
        let base = std::env::var_os("APPDATA").map(PathBuf::from).unwrap_or_else(std::env::temp_dir);
        let dir = base.join("EdgeHub");
        let cfg_path = dir.join("config.json");
        let config = load_config(&cfg_path);
        log(&format!("démarrage, port {}, réglages {}", PORT, cfg_path.display()));
        Arc::new(Hub {
            config: Mutex::new(config),
            cfg_path,
            ui_dir,
            widgets_dir,
            clients: Mutex::new(HashMap::new()),
            pending: Mutex::new(HashMap::new()),
            wl: Mutex::new(None),
            wl_gate: tokio::sync::Mutex::new(()),
            next_client: AtomicU64::new(1),
            next_id: AtomicI64::new(1),
            on_wavelink,
            dc: Default::default(),
            upd: Default::default(),
            shell: OnceLock::new(),
        })
    }

    /* ---------------- Réglages ---------------- */
    /// Dossier des réglages (%APPDATA%/EdgeHub).
    pub(crate) fn data_dir(&self) -> PathBuf {
        self.cfg_path.parent().map(Path::to_path_buf).unwrap_or_default()
    }
    /// Images de référence montrées par le widget Référence.
    fn refs_dir(&self) -> PathBuf {
        self.cfg_path.with_file_name("references")
    }
    fn backups_dir(&self) -> PathBuf {
        self.cfg_path.with_file_name("sauvegardes")
    }
    /// Copie les réglages actuels dans « sauvegardes » (au plus une toutes les 10 minutes, sauf `force`),
    /// et ne garde que les 30 plus récentes.
    fn backup(&self, force: bool) {
        if !self.cfg_path.is_file() {
            return;
        }
        let dir = self.backups_dir();
        let _ = std::fs::create_dir_all(&dir);
        let now = unix();
        let mut list = backup_files(&dir);
        if !force && list.first().map(|(t, _)| now.saturating_sub(*t) < 600).unwrap_or(false) {
            return;
        }
        let _ = std::fs::copy(&self.cfg_path, dir.join(format!("reglages-{}.json", now)));
        list = backup_files(&dir);
        for (_, p) in list.iter().skip(30) {
            let _ = std::fs::remove_file(p);
        }
    }

    fn save_config(&self, c: Value) -> std::io::Result<()> {
        self.change_config(|_| c)
    }
    /// Change les réglages d'un seul tenant : deux widgets qui enregistrent en même temps ne s'effacent pas l'un l'autre.
    fn change_config(&self, f: impl FnOnce(Value) -> Value) -> std::io::Result<()> {
        let mut cur = self.config.lock().unwrap();
        let c = f(cur.clone());
        let text = serde_json::to_string_pretty(&c).unwrap_or_else(|_| "{}".into());
        if let Some(dir) = self.cfg_path.parent() {
            std::fs::create_dir_all(dir)?;
        }
        self.backup(false);
        let tmp = self.cfg_path.with_extension("json.tmp");
        std::fs::write(&tmp, text)?;
        std::fs::rename(&tmp, &self.cfg_path)?;
        *cur = c;
        drop(cur);
        if let Some(s) = self.shell.get() {
            (s.config)();
        }
        Ok(())
    }
    fn config_event(&self) -> String {
        json!({ "event": "config", "config": self.config.lock().unwrap().clone() }).to_string()
    }

    /* ---------------- Clients ---------------- */
    pub(crate) fn broadcast(&self, text: &str) {
        for c in self.clients.lock().unwrap().values() {
            let _ = c.tx.send(text.to_string());
        }
    }
    fn send_to(&self, id: u64, text: String) {
        if let Some(c) = self.clients.lock().unwrap().get(&id) {
            let _ = c.tx.send(text);
        }
    }
    fn widget_list(&self) -> Value {
        Value::Array(self.clients.lock().unwrap().values().filter_map(|c| c.info.clone()).collect())
    }
    fn broadcast_widgets(&self) {
        self.broadcast(&json!({ "event": "widgets", "list": self.widget_list() }).to_string());
    }
    fn wl_on(&self) -> bool {
        self.wl.lock().unwrap().as_ref().map(|t| !t.is_closed()).unwrap_or(false)
    }
    fn state_event(&self) -> String {
        json!({ "event": "wavelink", "state": if self.wl_on() { "on" } else { "off" } }).to_string()
    }
    fn wl_changed(&self) {
        self.broadcast(&self.state_event());
        (self.on_wavelink)(self.wl_on());
    }
}


/// Réglages au démarrage. Fichier illisible (coupure de courant…) : il est mis de côté et la dernière sauvegarde lisible reprend sa place.
fn load_config(path: &Path) -> Value {
    let read = |p: &Path| std::fs::read_to_string(p).ok().and_then(|t| serde_json::from_str::<Value>(t.trim_start_matches('\u{feff}')).ok()).filter(Value::is_object);
    if !path.is_file() {
        return json!({});
    }
    if let Some(v) = read(path) {
        return v;
    }
    let _ = std::fs::copy(path, path.with_file_name("config-illisible.json"));
    let found = backup_files(&path.with_file_name("sauvegardes")).into_iter().find_map(|(_, p)| read(&p));
    log(if found.is_some() { "réglages illisibles : dernière sauvegarde reprise" } else { "réglages illisibles, aucune sauvegarde lisible" });
    found.unwrap_or_else(|| json!({}))
}

/// Ajoute `opts` aux réglages du widget `name`, sans toucher au reste.
fn merge_opts(mut c: Value, name: &str, kind: &str, opts: &Map<String, Value>) -> Value {
    if !c["widgets"].is_object() {
        c["widgets"] = json!({});
    }
    let w = &mut c["widgets"][name];
    if !w.is_object() {
        *w = json!({});
    }
    if !w["kind"].is_string() {
        w["kind"] = json!(kind);
    }
    if !w["opts"].is_object() {
        w["opts"] = json!({});
    }
    for (k, v) in opts {
        w["opts"][k] = v.clone();
    }
    c
}

fn unix() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

/// Sauvegardes (date, chemin), de la plus récente à la plus ancienne.
fn backup_files(dir: &Path) -> Vec<(u64, PathBuf)> {
    let mut v: Vec<(u64, PathBuf)> = std::fs::read_dir(dir)
        .map(|r| {
            r.filter_map(|e| e.ok())
                .filter_map(|e| {
                    let n = e.file_name().to_string_lossy().to_string();
                    let t = n.strip_prefix("reglages-")?.strip_suffix(".json")?.parse::<u64>().ok()?;
                    Some((t, e.path()))
                })
                .collect()
        })
        .unwrap_or_default();
    v.sort_by(|a, b| b.0.cmp(&a.0));
    v
}

/// Ouvre un dossier dans l'explorateur de fichiers de Windows.
fn open_folder(p: &Path) {
    let _ = std::fs::create_dir_all(p);
    let _ = std::process::Command::new("explorer.exe").arg(p).spawn();
}

fn reply(id: &Value, result: Option<Value>, error: Option<String>) -> String {
    match error {
        Some(e) => json!({ "id": id, "error": e }).to_string(),
        None => json!({ "id": id, "result": result.unwrap_or(Value::Null) }).to_string(),
    }
}

/* ================= Demandes des widgets et de la fenêtre ================= */
async fn request(hub: &Arc<Hub>, cid: u64, text: &str) {
    let msg: Value = match serde_json::from_str(text) {
        Ok(v) => v,
        Err(e) => return hub.send_to(cid, reply(&Value::Null, None, Some(e.to_string()))),
    };
    let id = msg.get("id").cloned().unwrap_or(Value::Null);
    let method = msg.get("method").and_then(Value::as_str).unwrap_or("");
    let params = msg.get("params").cloned().unwrap_or(Value::Null);
    match method {
        "hub.getConfig" => {
            let c = hub.config.lock().unwrap().clone();
            hub.send_to(cid, reply(&id, Some(c), None));
        }
        "hub.setConfig" => {
            if !params.is_object() || params.to_string().len() > MAX_CONFIG {
                return hub.send_to(cid, reply(&id, None, Some("réglages refusés".into())));
            }
            match hub.save_config(params) {
                Ok(()) => {
                    hub.send_to(cid, reply(&id, Some(json!(true)), None));
                    hub.broadcast(&hub.config_event());
                }
                Err(e) => hub.send_to(cid, reply(&id, None, Some(format!("enregistrement impossible : {}", e)))),
            }
        }
        /* Réglages d'un seul widget, changés depuis l'Edge (tâche cochée, étape de commission, favori). */
        "hub.saveOpts" => {
            let (name, kind) = (params["name"].as_str().unwrap_or(""), params["kind"].as_str().unwrap_or(""));
            let opts = params["opts"].as_object().filter(|_| !name.is_empty() && name.len() <= 200 && params.to_string().len() <= MAX_CONFIG);
            let Some(opts) = opts else {
                return hub.send_to(cid, reply(&id, None, Some("réglages refusés".into())));
            };
            match hub.change_config(|c| merge_opts(c, name, kind, opts)) {
                Ok(()) => {
                    hub.send_to(cid, reply(&id, Some(json!(true)), None));
                    hub.broadcast(&hub.config_event());
                }
                Err(e) => hub.send_to(cid, reply(&id, None, Some(format!("enregistrement impossible : {}", e)))),
            }
        }
        "hub.hello" => {
            let Some(o) = params.as_object() else {
                return hub.send_to(cid, reply(&id, None, Some("présentation vide".into())));
            };
            let mut info = Map::new();
            for k in ["kind", "name", "w", "h", "preview"] {
                if let Some(v) = o.get(k) {
                    info.insert(k.into(), v.clone());
                }
            }
            if let Some(c) = hub.clients.lock().unwrap().get_mut(&cid) {
                c.info = Some(Value::Object(info));
            }
            hub.send_to(cid, reply(&id, Some(json!(true)), None));
            hub.broadcast_widgets();
        }
        "hub.widgets" => hub.send_to(cid, reply(&id, Some(hub.widget_list()), None)),
        "hub.info" => {
            let info = json!({
                "version": env!("CARGO_PKG_VERSION"),
                "config": hub.cfg_path.display().to_string(),
                "backups": hub.backups_dir().display().to_string(),
                "log": log_path().display().to_string(),
                "wavelink": hub.wl_on(),
                "autostart": hub.shell.get().map(|s| (s.autostart)(None)),
                "port": PORT
            });
            hub.send_to(cid, reply(&id, Some(info), None));
        }
        "hub.backups" => {
            let list: Vec<Value> = backup_files(&hub.backups_dir())
                .into_iter()
                .map(|(t, p)| json!({ "file": p.file_name().map(|n| n.to_string_lossy().to_string()), "time": t, "size": std::fs::metadata(&p).map(|m| m.len()).unwrap_or(0) }))
                .collect();
            hub.send_to(cid, reply(&id, Some(Value::Array(list)), None));
        }
        /* Sauvegarde tout de suite (avant un import, une restauration ou une remise à zéro). */
        "hub.backupNow" => {
            hub.backup(true);
            hub.send_to(cid, reply(&id, Some(json!(true)), None));
        }
        "hub.restore" => {
            let name = params.get("file").and_then(Value::as_str).unwrap_or("");
            let ok_name = name.starts_with("reglages-") && name.ends_with(".json") && !name.contains(['/', '\\']) && !name.contains("..");
            let restored = ok_name
                .then(|| std::fs::read_to_string(hub.backups_dir().join(name)).ok())
                .flatten()
                .and_then(|t| serde_json::from_str::<Value>(&t).ok())
                .filter(|v| v.is_object());
            let Some(c) = restored else {
                return hub.send_to(cid, reply(&id, None, Some("sauvegarde introuvable".into())));
            };
            hub.backup(true);
            match hub.save_config(c) {
                Ok(()) => {
                    hub.send_to(cid, reply(&id, Some(json!(true)), None));
                    hub.broadcast(&hub.config_event());
                }
                Err(e) => hub.send_to(cid, reply(&id, None, Some(e.to_string()))),
            }
        }
        "hub.refs" => {
            let dir = hub.refs_dir();
            let _ = std::fs::create_dir_all(&dir);
            let mut list: Vec<(u64, String)> = std::fs::read_dir(&dir)
                .map(|r| {
                    r.filter_map(|e| e.ok())
                        .filter(|e| e.path().is_file() && is_image(&e.path()))
                        .map(|e| (e.metadata().and_then(|m| m.modified()).ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d| d.as_secs()).unwrap_or(0), e.file_name().to_string_lossy().to_string()))
                        .collect()
                })
                .unwrap_or_default();
            list.sort_by(|a, b| b.0.cmp(&a.0).then(a.1.cmp(&b.1)));
            let v: Vec<Value> = list.into_iter().take(300).map(|(t, n)| json!({ "name": n, "time": t })).collect();
            hub.send_to(cid, reply(&id, Some(Value::Array(v)), None));
        }
        /* Calendrier iCal (lien « adresse secrète » de Google Agenda, Outlook…) : https seulement, 4 Mo au plus. */
        "hub.ics" => {
            let url = params.get("url").and_then(Value::as_str).unwrap_or("").trim().to_string();
            let url = if let Some(r) = url.strip_prefix("webcal://") { format!("https://{}", r) } else { url };
            if !url.starts_with("https://") || url.len() > 2000 {
                return hub.send_to(cid, reply(&id, None, Some("lien refusé (https seulement)".into())));
            }
            /* Un calendrier lent ne retient pas les autres demandes du widget. */
            let h = hub.clone();
            tokio::spawn(async move {
                let got = tokio::task::spawn_blocking(move || fetch_text(&url, 4 * 1024 * 1024)).await.unwrap_or_else(|e| Err(e.to_string()));
                h.send_to(cid, match got {
                    Ok(t) => reply(&id, Some(Value::String(t)), None),
                    Err(e) => reply(&id, None, Some(e)),
                });
            });
        }
        "hub.steamGames" => {
            let games = tokio::task::spawn_blocking(steam_games).await.unwrap_or_default();
            hub.send_to(cid, reply(&id, Some(Value::Array(games)), None));
        }
        /* Lance un jeu Steam par son numéro (chiffres seulement), par le lien steam:// que Steam gère. */
        "hub.launch" => {
            let app = params.get("appid").map(|v| v.as_str().map(String::from).unwrap_or_else(|| v.to_string())).unwrap_or_default();
            if app.is_empty() || app.len() > 12 || !app.bytes().all(|b| b.is_ascii_digit()) {
                return hub.send_to(cid, reply(&id, None, Some("jeu inconnu".into())));
            }
            log(&format!("lancement du jeu Steam {}", app));
            match std::process::Command::new("explorer.exe").arg(format!("steam://rungameid/{}", app)).spawn() {
                Ok(_) => hub.send_to(cid, reply(&id, Some(json!(true)), None)),
                Err(e) => hub.send_to(cid, reply(&id, None, Some(e.to_string()))),
            }
        }
        /* Pages web connues seulement (jamais une adresse envoyée par un widget). */
        "hub.openUrl" => {
            let url = match params.get("what").and_then(Value::as_str) {
                Some("discordPortal") => "https://discord.com/developers/applications",
                Some("repo") => "https://github.com/lhinari/EdgeHub",
                Some("releases") => "https://github.com/lhinari/EdgeHub/releases",
                Some("widgets") => "https://github.com/lhinari/EdgeHub/releases/latest",
                Some("issues") => "https://github.com/lhinari/EdgeHub/issues",
                _ => return hub.send_to(cid, reply(&id, None, Some("page inconnue".into()))),
            };
            let _ = std::process::Command::new("explorer.exe").arg(url).spawn();
            hub.send_to(cid, reply(&id, Some(json!(true)), None));
        }
        "hub.autostart" => {
            let v = hub.shell.get().map(|s| (s.autostart)(params["on"].as_bool()));
            hub.send_to(cid, reply(&id, Some(json!(v)), None));
        }
        /* Mises à jour : la fenêtre relit l'état pendant une recherche ou un téléchargement. */
        "hub.updateState" => hub.send_to(cid, reply(&id, Some(crate::update::state(hub)), None)),
        "hub.updateCheck" | "hub.updatePrefs" => {
            let (h, prefs) = (hub.clone(), method == "hub.updatePrefs");
            tokio::spawn(async move {
                if prefs {
                    crate::update::set_prefs(&h, &params);
                }
                /* Changer de canal relance la recherche ; l'installation automatique seule, non. */
                let v = if prefs && params["channel"].is_null() { crate::update::state(&h) } else { crate::update::check(&h).await };
                h.send_to(cid, reply(&id, Some(v), None));
            });
        }
        "hub.updateInstall" => {
            tokio::spawn(crate::update::install(hub.clone()));
            hub.send_to(cid, reply(&id, Some(json!(true)), None));
        }
        "hub.openFolder" => {
            let p = match params.get("what").and_then(Value::as_str) {
                Some("backups") => hub.backups_dir(),
                Some("refs") => hub.refs_dir(),
                Some("log") => log_path().parent().map(Path::to_path_buf).unwrap_or_else(std::env::temp_dir),
                _ => hub.cfg_path.parent().map(Path::to_path_buf).unwrap_or_default(),
            };
            open_folder(&p);
            hub.send_to(cid, reply(&id, Some(json!(true)), None));
        }
        /* Discord : certaines demandes attendent (autorisation dans Discord), on ne bloque pas les autres. */
        m if m.starts_with("discord.") => {
            let (h, m) = (hub.clone(), m.to_string());
            tokio::spawn(async move {
                let r = crate::discord::request(&h, &m, &params).await;
                h.send_to(cid, match r {
                    Ok(v) => reply(&id, Some(v), None),
                    Err(e) => reply(&id, None, Some(e)),
                });
            });
        }
        m if WL_METHODS.contains(&m) => {
            if !connect_wl(hub).await {
                return hub.send_to(cid, reply(&id, None, Some("Wave Link est fermé".into())));
            }
            /* Wave Link ne répond qu'aux numéros : on garde la correspondance avec la demande d'origine. */
            let num = hub.next_id.fetch_add(1, Ordering::Relaxed);
            hub.pending.lock().unwrap().insert(num, (cid, id));
            let mut req = json!({ "jsonrpc": "2.0", "method": m, "id": num });
            if !params.is_null() {
                req["params"] = params;
            }
            let sent = hub.wl.lock().unwrap().as_ref().map(|t| t.send(req.to_string()).is_ok()).unwrap_or(false);
            if !sent {
                if let Some((c, i)) = hub.pending.lock().unwrap().remove(&num) {
                    hub.send_to(c, reply(&i, None, Some("Wave Link est fermé".into())));
                }
                return;
            }
            let h = hub.clone();
            tokio::spawn(async move {
                tokio::time::sleep(Duration::from_secs(5)).await;
                if let Some((c, i)) = h.pending.lock().unwrap().remove(&num) {
                    h.send_to(c, reply(&i, None, Some("Wave Link ne répond pas".into())));
                }
            });
        }
        _ => hub.send_to(cid, reply(&id, None, Some(format!("méthode refusée : {}", method)))),
    }
}

fn fetch_text(url: &str, max: u64) -> Result<String, String> {
    use std::io::Read;
    let agent = ureq::AgentBuilder::new().timeout(Duration::from_secs(12)).redirects(4).build();
    let r = agent.get(url).set("User-Agent", "EdgeHub").call().map_err(|e| match e {
        ureq::Error::Status(c, _) => format!("le calendrier répond {}", c),
        _ => "calendrier injoignable".to_string(),
    })?;
    let mut buf = Vec::new();
    r.into_reader().take(max + 1).read_to_end(&mut buf).map_err(|e| e.to_string())?;
    if buf.len() as u64 > max {
        return Err("calendrier trop gros".into());
    }
    Ok(String::from_utf8_lossy(&buf).to_string())
}

/* ================= Steam (lecture seule de la bibliothèque) ================= */
fn steam_root() -> PathBuf {
    use std::os::windows::process::CommandExt;
    let out = std::process::Command::new("reg")
        .args(["query", r"HKCU\Software\Valve\Steam", "/v", "SteamPath"])
        .creation_flags(0x0800_0000)
        .output();
    out.ok()
        .and_then(|o| String::from_utf8_lossy(&o.stdout).lines().find(|l| l.contains("REG_SZ")).and_then(|l| l.split("REG_SZ").nth(1)).map(|p| PathBuf::from(p.trim().replace('/', "\\"))))
        .filter(|p| p.is_dir())
        .unwrap_or_else(|| PathBuf::from(r"C:\Program Files (x86)\Steam"))
}
/// Les chaînes entre guillemets d'un fichier VDF de Steam, dans l'ordre.
fn vdf_tokens(t: &str) -> Vec<String> {
    let (mut v, mut cur, mut inq, mut esc) = (Vec::new(), String::new(), false, false);
    for c in t.chars() {
        if inq {
            if esc { cur.push(c); esc = false; } else if c == '\\' { esc = true; } else if c == '"' { v.push(std::mem::take(&mut cur)); inq = false; } else { cur.push(c); }
        } else if c == '"' {
            inq = true;
        }
    }
    v
}
fn vdf_val(t: &[String], key: &str) -> Option<String> {
    t.windows(2).find(|w| w[0].eq_ignore_ascii_case(key)).map(|w| w[1].clone())
}
/// Outils de Steam qui ne sont pas des jeux.
fn steam_tool(name: &str) -> bool {
    let n = name.to_ascii_lowercase();
    ["redistributable", "steamworks", "steamvr", "steam linux runtime", "proton", "dedicated server", "sdk"].iter().any(|k| n.contains(k))
}
fn steam_games() -> Vec<Value> {
    let root = steam_root();
    let mut libs = vec![root.clone()];
    if let Ok(t) = std::fs::read_to_string(root.join("steamapps").join("libraryfolders.vdf")) {
        let tk = vdf_tokens(&t);
        for w in tk.windows(2) {
            if w[0].eq_ignore_ascii_case("path") {
                let p = PathBuf::from(&w[1]);
                if !libs.iter().any(|l| l.to_string_lossy().eq_ignore_ascii_case(&p.to_string_lossy())) { libs.push(p); }
            }
        }
    }
    let mut out: Vec<(u64, Value)> = Vec::new();
    for lib in libs {
        let Ok(rd) = std::fs::read_dir(lib.join("steamapps")) else { continue };
        for e in rd.filter_map(|e| e.ok()) {
            let n = e.file_name().to_string_lossy().to_string();
            if !(n.starts_with("appmanifest_") && n.ends_with(".acf")) { continue; }
            let Ok(t) = std::fs::read_to_string(e.path()) else { continue };
            let tk = vdf_tokens(&t);
            let (Some(app), Some(name)) = (vdf_val(&tk, "appid"), vdf_val(&tk, "name")) else { continue };
            if !app.bytes().all(|b| b.is_ascii_digit()) || steam_tool(&name) { continue; }
            let last = vdf_val(&tk, "LastPlayed").and_then(|x| x.parse::<u64>().ok()).unwrap_or(0);
            let art: Vec<&str> = ["capsule", "header", "hero"].into_iter().filter(|k| steam_art(&root, &app, k).is_some()).collect();
            out.push((last, json!({ "appid": app, "name": name, "last": last, "art": art })));
        }
    }
    out.sort_by(|a, b| b.0.cmp(&a.0));
    out.into_iter().map(|x| x.1).collect()
}
/// Jaquette d'un jeu dans le cache de Steam : capsule (portrait), header (bandeau) ou hero (grand fond).
fn steam_art(root: &Path, app: &str, kind: &str) -> Option<PathBuf> {
    if !app.bytes().all(|b| b.is_ascii_digit()) || app.is_empty() { return None; }
    let names: &[&str] = match kind {
        "capsule" => &["library_capsule.jpg", "library_600x900.jpg"],
        "header" => &["library_header.jpg", "header.jpg"],
        "hero" => &["library_hero.jpg"],
        _ => return None,
    };
    let cache = root.join("appcache").join("librarycache");
    let dir = cache.join(app);
    let mut cands = vec![dir.clone()];
    if let Ok(rd) = std::fs::read_dir(&dir) { cands.extend(rd.filter_map(|e| e.ok()).map(|e| e.path()).filter(|p| p.is_dir())); }
    for d in cands { for n in names { let p = d.join(n); if p.is_file() { return Some(p); } } }
    let flat = match kind { "capsule" => "library_600x900", "header" => "header", _ => "library_hero" };
    let p = cache.join(format!("{}_{}.jpg", app, flat));
    p.is_file().then_some(p)
}

/* ================= Wave Link ================= */
fn wl_port() -> Option<u16> {
    let base = PathBuf::from(std::env::var_os("LOCALAPPDATA")?);
    let f = base.join("Packages").join("Elgato.WaveLink_g54w8ztgkx496").join("LocalState").join("ws-info.json");
    let v: Value = serde_json::from_str(&std::fs::read_to_string(f).ok()?).ok()?;
    v.get("port")?.as_u64().map(|p| p as u16)
}

/// Se connecte à Wave Link s'il ne l'est pas déjà. Vrai si la connexion est ouverte.
pub async fn connect_wl(hub: &Arc<Hub>) -> bool {
    if hub.wl_on() {
        return true;
    }
    let _gate = hub.wl_gate.lock().await;
    if hub.wl_on() {
        return true;
    }
    let Some(port) = wl_port() else { return false };
    let Ok(mut req) = format!("ws://127.0.0.1:{}", port).into_client_request() else { return false };
    req.headers_mut().insert("Origin", header::HeaderValue::from_static("streamdeck://"));
    let ws = match tokio::time::timeout(Duration::from_secs(4), tokio_tungstenite::connect_async(req)).await {
        Ok(Ok((ws, _))) => ws,
        _ => return false,
    };
    log(&format!("Wave Link connecté (port {})", port));
    let (mut sink, mut stream) = ws.split();
    let (tx, mut rx) = unbounded_channel::<String>();
    *hub.wl.lock().unwrap() = Some(tx);
    hub.wl_changed();

    tokio::spawn(async move {
        while let Some(t) = rx.recv().await {
            if sink.send(tungstenite::Message::text(t)).await.is_err() {
                break;
            }
        }
    });
    let h = hub.clone();
    tokio::spawn(async move {
        while let Some(Ok(m)) = stream.next().await {
            let text = match m {
                tungstenite::Message::Text(t) => t.to_string(),
                tungstenite::Message::Close(_) => break,
                _ => continue,
            };
            let Ok(msg) = serde_json::from_str::<Value>(&text) else { continue };
            if let Some(num) = msg.get("id").and_then(Value::as_i64) {
                let who = h.pending.lock().unwrap().remove(&num);
                if let Some((c, i)) = who {
                    let err = msg.get("error").map(|e| e.get("message").and_then(Value::as_str).map(String::from).unwrap_or_else(|| e.to_string()));
                    h.send_to(c, reply(&i, msg.get("result").cloned(), err));
                    continue;
                }
            }
            if let Some(m) = msg.get("method").and_then(Value::as_str) {
                if FORWARDED.contains(&m) {
                    h.broadcast(&json!({ "event": m, "params": msg.get("params").cloned().unwrap_or(Value::Null) }).to_string());
                }
            }
        }
        *h.wl.lock().unwrap() = None;
        log("Wave Link déconnecté");
        h.wl_changed();
    });
    true
}

/// Garde Wave Link connecté : nouvel essai toutes les 5 secondes s'il est fermé.
pub async fn keep_wavelink(hub: Arc<Hub>) {
    loop {
        if !connect_wl(&hub).await {
            (hub.on_wavelink)(false);
        }
        tokio::time::sleep(Duration::from_secs(5)).await;
    }
}

/* ================= Serveur ================= */
/// Une page d'internet ouverte dans un navigateur ne doit pas pouvoir régler le son :
/// seules les origines locales ou non web (iCUE, file://) passent.
/// « null » est l'origine d'un cadre isolé, que n'importe quel site peut créer : acceptée seulement du moteur web d'iCUE.
fn origin_ok(o: Option<&str>, agent: &str) -> bool {
    let Some(o) = o.map(str::trim).filter(|o| !o.is_empty()) else { return true };
    if o == "null" {
        return agent.contains("QtWebEngine");
    }
    let lower = o.to_ascii_lowercase();
    let rest = if let Some(r) = lower.strip_prefix("http://") {
        r
    } else if let Some(r) = lower.strip_prefix("https://") {
        r
    } else {
        /* Autre schéma (file://, schéma propre à iCUE…) : accepté s'il a bien la forme d'un schéma. */
        return lower.split_once(':').map(|(s, _)| !s.is_empty() && s.chars().all(|c| c.is_ascii_alphanumeric() || "+.-".contains(c))).unwrap_or(false);
    };
    let host = rest.split('/').next().unwrap_or("");
    let host = if host.starts_with('[') { host.split(']').next().map(|h| format!("{}]", h)).unwrap_or_default() } else { host.split(':').next().unwrap_or("").to_string() };
    host == "127.0.0.1" || host == "localhost" || host == "[::1]"
}

fn host_ok(h: &HeaderMap) -> bool {
    let host = h.get(header::HOST).and_then(|v| v.to_str().ok()).unwrap_or("");
    host == format!("127.0.0.1:{}", PORT) || host == format!("localhost:{}", PORT)
}

fn plain(status: StatusCode, text: &'static str) -> Response {
    (status, [(header::CONTENT_TYPE, "text/plain; charset=utf-8"), (header::CACHE_CONTROL, "no-store")], text).into_response()
}

fn content_type(p: &Path) -> Option<&'static str> {
    Some(match p.extension()?.to_str()?.to_ascii_lowercase().as_str() {
        "html" => "text/html; charset=utf-8",
        "js" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "json" => "application/json; charset=utf-8",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "avif" => "image/avif",
        "webp" => "image/webp",
        "woff2" => "font/woff2",
        "ico" => "image/x-icon",
        "txt" => "text/plain; charset=utf-8",
        _ => return None,
    })
}

fn is_image(p: &Path) -> bool {
    matches!(p.extension().and_then(|e| e.to_str()).map(|e| e.to_ascii_lowercase()).as_deref(), Some("png" | "jpg" | "jpeg" | "webp" | "gif" | "avif"))
}

/// Le fichier demandé, seulement s'il est bien à l'intérieur de `root` (pas de « ../ »).
fn inside(root: &Path, rel: &str) -> Option<PathBuf> {
    let root = std::fs::canonicalize(root).ok()?;
    let full = std::fs::canonicalize(root.join(rel.replace('/', "\\"))).ok()?;
    (full.starts_with(&root) && full.is_file()).then_some(full)
}

fn file_for(hub: &Hub, path: &str) -> Option<PathBuf> {
    if path == "/" || path == "/index.html" {
        return inside(&hub.ui_dir, "index.html");
    }
    if let Some(r) = path.strip_prefix("/ui/") {
        return inside(&hub.ui_dir, r);
    }
    if let Some(r) = path.strip_prefix("/ref/") {
        return inside(&hub.refs_dir(), r).filter(|p| is_image(p));
    }
    if let Some(r) = path.strip_prefix("/steam/") {
        let (app, kind) = r.split_once('/')?;
        return steam_art(&steam_root(), app, kind.trim_end_matches(".jpg"));
    }
    let rest = path.strip_prefix("/w/")?;
    let (w, file) = rest.split_once('/').unwrap_or((rest, ""));
    let valid = w.starts_with("edge-") && w.len() > 5 && w.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-');
    if !valid {
        return None;
    }
    inside(&widget_dir(&hub.widgets_dir, w)?, if file.is_empty() { "index.html" } else { file })
}

/// Dossier d'un widget : <widgets>/edge-x une fois installé, <widgets>/<catégorie>/edge-x dans le dépôt.
fn widget_dir(root: &Path, w: &str) -> Option<PathBuf> {
    let flat = root.join(w);
    if flat.join("manifest.json").is_file() {
        return Some(flat);
    }
    std::fs::read_dir(root).ok()?.flatten().map(|e| e.path().join(w)).find(|p| p.join("manifest.json").is_file())
}

async fn handle(hub: Arc<Hub>, ws: Result<WebSocketUpgrade, WebSocketUpgradeRejection>, req: Request) -> Response {
    let headers = req.headers().clone();
    if let Ok(ws) = ws {
        let origin = headers.get(header::ORIGIN).and_then(|v| v.to_str().ok());
        let agent = headers.get(header::USER_AGENT).and_then(|v| v.to_str().ok()).unwrap_or("");
        if !host_ok(&headers) || !origin_ok(origin, agent) {
            log(&format!("connexion refusée (origine {})", origin.unwrap_or("aucune")));
            return plain(StatusCode::FORBIDDEN, "");
        }
        return ws.max_message_size(MAX_CONFIG + 4096).on_upgrade(move |s| client(hub, s));
    }
    if !host_ok(&headers) {
        return plain(StatusCode::FORBIDDEN, "");
    }
    if req.method() != axum::http::Method::GET {
        return plain(StatusCode::METHOD_NOT_ALLOWED, "");
    }
    let path = percent_encoding::percent_decode_str(req.uri().path()).decode_utf8_lossy().to_string();
    /* Discord : /discord/av/<personne>/<avatar>.png, /discord/ic/<serveur>/<image>.png et /discord/img/<image d'un message lu>,
       demandés par le Hub (les widgets n'ont pas accès à internet). */
    if let Some(r) = path.strip_prefix("/discord/") {
        let (h, r) = (hub.clone(), r.to_string());
        let got = tokio::task::spawn_blocking(move || {
            if let Some(id) = r.strip_prefix("img/") {
                return crate::discord_chat::image(&h, id);
            }
            let (kind, rest) = if let Some(x) = r.strip_prefix("av/") { ("avatars", x) } else { ("icons", r.strip_prefix("ic/")?) };
            let (id, hash) = rest.split_once('/')?;
            crate::discord::avatar(&h, kind, id, hash.trim_end_matches(".png")).map(|b| ("image/png".to_string(), b))
        });
        return match got.await.ok().flatten() {
            Some((ty, b)) => (StatusCode::OK, [(header::CONTENT_TYPE, ty), (header::CACHE_CONTROL, "max-age=86400".into()), (header::X_CONTENT_TYPE_OPTIONS, "nosniff".into())], Body::from(b)).into_response(),
            None => plain(StatusCode::NOT_FOUND, "introuvable"),
        };
    }
    let Some(file) = file_for(&hub, &path) else { return plain(StatusCode::NOT_FOUND, "introuvable") };
    let Some(ty) = content_type(&file) else { return plain(StatusCode::NOT_FOUND, "introuvable") };
    match tokio::fs::read(&file).await {
        Ok(bytes) => (
            StatusCode::OK,
            [(header::CONTENT_TYPE, ty), (header::CACHE_CONTROL, "no-store"), (header::X_CONTENT_TYPE_OPTIONS, "nosniff")],
            Body::from(bytes),
        )
            .into_response(),
        Err(_) => plain(StatusCode::NOT_FOUND, "introuvable"),
    }
}

async fn client(hub: Arc<Hub>, socket: WebSocket) {
    let cid = hub.next_client.fetch_add(1, Ordering::Relaxed);
    let (tx, mut rx) = unbounded_channel::<String>();
    let (mut sink, mut stream) = socket.split();
    hub.clients.lock().unwrap().insert(cid, Client { tx: tx.clone(), info: None });
    let _ = tx.send(hub.state_event());
    let _ = tx.send(hub.config_event());
    let _ = tx.send(crate::discord::event(&hub));
    let writer = tokio::spawn(async move {
        while let Some(t) = rx.recv().await {
            if sink.send(Message::text(t)).await.is_err() {
                break;
            }
        }
    });
    while let Some(Ok(m)) = stream.next().await {
        match m {
            Message::Text(t) => request(&hub, cid, t.as_str()).await,
            Message::Close(_) => break,
            _ => {}
        }
    }
    let had_info = hub.clients.lock().unwrap().remove(&cid).and_then(|c| c.info).is_some();
    writer.abort();
    if had_info {
        hub.broadcast_widgets();
    }
}

/// Lance le serveur. Erreur si le port est déjà pris (autre copie du Hub, ancien Hub de test…).
pub async fn serve(hub: Arc<Hub>) -> std::io::Result<()> {
    let listener = tokio::net::TcpListener::bind(("127.0.0.1", PORT)).await?;
    let h = hub.clone();
    let app = Router::new().fallback(move |ws: Result<WebSocketUpgrade, WebSocketUpgradeRejection>, req: Request| handle(h.clone(), ws, req));
    tokio::spawn(crate::discord::keep(hub.clone()));
    if !cfg!(test) {
        tokio::spawn(crate::update::keep(hub.clone()));
        tokio::spawn(keep_wavelink(hub));
    }
    axum::serve(listener, app).await
}

#[cfg(test)]
mod tests {
    use super::*;
    /// Serveur d'essai sur le port 18951, relié au faux Discord de scripts/faux-discord.mjs :
    ///   APPDATA=<dossier vide> cargo test serveur_essai -- --ignored
    #[test]
    #[ignore]
    fn serveur_essai() {
        let root = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../..");
        tokio::runtime::Runtime::new().unwrap().block_on(async move {
            let hub = Hub::new(root.join("hub/ui"), root.join("widgets"), Box::new(|_| {}));
            let auto = Mutex::new(true);
            let _ = hub.shell.set(Shell {
                quit: Box::new(|| log("essai : le Hub se fermerait ici")),
                visible: Box::new(|| true),
                autostart: Box::new(move |on| {
                    let mut a = auto.lock().unwrap();
                    *a = on.unwrap_or(*a);
                    *a
                }),
                update: Box::new(|v| log(&format!("essai : version du menu {v:?}"))),
                config: Box::new(|| {}),
            });
            let _ = tokio::time::timeout(Duration::from_secs(3600), serve(hub)).await;
        });
    }
    #[test]
    fn origines() {
        let origin_ok = |o| super::origin_ok(o, "Mozilla/5.0 Chrome/140");
        assert!(origin_ok(None));
        assert!(!origin_ok(Some("null")));
        assert!(super::origin_ok(Some("null"), "Mozilla/5.0 QtWebEngine/6.8 Chrome/122"));
        assert!(origin_ok(Some("http://127.0.0.1:5500")));
        assert!(origin_ok(Some("http://localhost:18950")));
        assert!(origin_ok(Some("http://[::1]:80")));
        assert!(origin_ok(Some("file://")));
        assert!(!origin_ok(Some("https://evil.com")));
        assert!(!origin_ok(Some("http://127.0.0.1.evil.com")));
        assert!(!origin_ok(Some("http://localhost.evil.com:18950")));
        assert!(!origin_ok(Some("pas une origine")));
    }
}

#[cfg(test)]
mod tests_reglages {
    use super::*;
    #[test]
    fn un_seul_widget_change() {
        let c = json!({ "look": { "gap": 4 }, "widgets": { "A": { "kind": "tasks", "opts": { "items": ["x"], "done": [] } }, "B": { "opts": { "k": 1 } } } });
        let r = merge_opts(c, "A", "autre", json!({ "done": ["x"] }).as_object().unwrap());
        assert_eq!(r["widgets"]["A"], json!({ "kind": "tasks", "opts": { "items": ["x"], "done": ["x"] } }));
        assert_eq!(r["widgets"]["B"]["opts"]["k"], 1);
        assert_eq!(r["look"]["gap"], 4);
        assert_eq!(merge_opts(json!({}), "N", "steam", &Map::new())["widgets"]["N"]["kind"], "steam");
    }
    #[test]
    fn fichier_abime() {
        let d = std::env::temp_dir().join(format!("edgehub-test-{}", std::process::id()));
        let (cfg, sv) = (d.join("config.json"), d.join("sauvegardes"));
        std::fs::create_dir_all(&sv).unwrap();
        assert_eq!(load_config(&cfg), json!({}));
        std::fs::write(&cfg, "{\"look\":").unwrap();
        std::fs::write(sv.join("reglages-10.json"), "{\"n\":1}").unwrap();
        std::fs::write(sv.join("reglages-20.json"), "abîmé").unwrap();
        assert_eq!(load_config(&cfg), json!({ "n": 1 }));
        assert!(d.join("config-illisible.json").is_file());
        std::fs::write(&cfg, "\u{feff}{\"n\":2}").unwrap();
        assert_eq!(load_config(&cfg), json!({ "n": 2 }));
        std::fs::remove_dir_all(&d).unwrap();
    }
}

#[cfg(test)]
mod tests_steam {
    use super::{vdf_tokens, vdf_val};
    #[test]
    fn vdf() {
        let t = vdf_tokens("\"AppState\"\n{\n\t\"appid\"\t\t\"230410\"\n\t\"name\"\t\t\"Warframe\"\n\t\"path\"\t\t\"C:\\\\Steam\"\n}");
        assert_eq!(vdf_val(&t, "appid").as_deref(), Some("230410"));
        assert_eq!(vdf_val(&t, "name").as_deref(), Some("Warframe"));
        assert_eq!(vdf_val(&t, "path").as_deref(), Some("C:\\Steam"));
    }
}
