//! Mises à jour d'Edge Hub par les releases GitHub du projet.
//!
//! `check` lit la liste des versions publiées et garde la plus récente du canal choisi (stable, ou bêta : pré-versions comprises).
//! `install` télécharge `EdgeHubSetup.exe`, compare sa taille et son empreinte SHA-256 à celles que GitHub annonce,
//! puis le lance avec `--update` : il remplace les fichiers et rouvre le Hub. Les réglages (%APPDATA%/EdgeHub) ne bougent pas.
//! Rien n'est envoyé à GitHub, à part la demande elle-même.

use crate::server::{log, Hub};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    cmp::Ordering,
    io::{Read, Write},
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
    time::Duration,
};

const API: &str = "https://api.github.com/repos/lhinari/EdgeHub/releases?per_page=20";
const FILES: &str = "https://github.com/lhinari/EdgeHub/releases/download/";
const SETUP: &str = "EdgeHubSetup.exe";
const MAX_SETUP: u64 = 200 * 1024 * 1024;
pub const CURRENT: &str = env!("CARGO_PKG_VERSION");

#[derive(Clone, Debug, PartialEq)]
struct Found {
    version: String,
    url: String,
    size: u64,
    sha256: String,
}

#[derive(Default)]
pub struct Updates {
    /// Ce que la fenêtre affiche : { state, version, notes, date, pct, detail, checked, history }.
    last: Mutex<Value>,
    found: Mutex<Option<Found>>,
    busy: tokio::sync::Mutex<()>,
    prefs: Mutex<()>,
}

/* ---------------- Préférences du programme (app.json, à part des réglages des widgets) ---------------- */
pub fn prefs(dir: &Path) -> Value {
    std::fs::read_to_string(dir.join("app.json")).ok().and_then(|t| serde_json::from_str::<Value>(&t).ok()).filter(Value::is_object).unwrap_or_else(|| json!({}))
}
pub fn set_pref(dir: &Path, key: &str, v: Value) {
    let mut p = prefs(dir);
    p[key] = v;
    let _ = std::fs::create_dir_all(dir);
    let tmp = dir.join("app.json.tmp");
    if std::fs::write(&tmp, serde_json::to_string_pretty(&p).unwrap_or_default()).is_ok() {
        let _ = std::fs::rename(&tmp, dir.join("app.json"));
    }
}
fn channel(p: &Value) -> &'static str {
    match p["channel"].as_str() {
        Some("beta") => "beta",
        Some("stable") => "stable",
        /* Une pré-version installée à la main suit les suivantes. */
        _ if CURRENT.contains('-') => "beta",
        _ => "stable",
    }
}

/* ---------------- Numéros de version (semver : 1.2.0-beta.2 < 1.2.0) ---------------- */
fn cmp_version(a: &str, b: &str) -> Ordering {
    fn split(v: &str) -> (Vec<u64>, Option<&str>) {
        let v = v.trim_start_matches('v').split('+').next().unwrap_or("");
        let (n, pre) = v.split_once('-').map_or((v, None), |(n, p)| (n, Some(p)));
        let mut n: Vec<u64> = n.split('.').map(|x| x.parse().unwrap_or(0)).collect();
        n.resize(3, 0);
        (n, pre)
    }
    let ((na, pa), (nb, pb)) = (split(a), split(b));
    na.cmp(&nb).then_with(|| match (pa, pb) {
        (None, None) => Ordering::Equal,
        (None, Some(_)) => Ordering::Greater,
        (Some(_), None) => Ordering::Less,
        (Some(x), Some(y)) => {
            let (mut x, mut y) = (x.split('.'), y.split('.'));
            loop {
                match (x.next(), y.next()) {
                    (None, None) => return Ordering::Equal,
                    (None, _) => return Ordering::Less,
                    (_, None) => return Ordering::Greater,
                    (Some(p), Some(q)) => {
                        let o = match (p.parse::<u64>(), q.parse::<u64>()) {
                            (Ok(p), Ok(q)) => p.cmp(&q),
                            (Ok(_), Err(_)) => Ordering::Less,
                            (Err(_), Ok(_)) => Ordering::Greater,
                            _ => p.cmp(q),
                        };
                        if o != Ordering::Equal {
                            return o;
                        }
                    }
                }
            }
        }
    })
}
fn is_version(v: &str) -> bool {
    v.len() <= 40 && v.split('.').next().is_some_and(|n| !n.is_empty() && n.bytes().all(|b| b.is_ascii_digit())) && v.bytes().all(|b| b.is_ascii_alphanumeric() || b".-+".contains(&b))
}

/// Versions du canal, de la plus récente à la plus ancienne, avec leur installateur s'il est complet (adresse du projet et empreinte).
fn releases(list: &Value, beta: bool, files: &str) -> Vec<(Value, Option<Found>)> {
    let mut out: Vec<(Value, Option<Found>)> = list
        .as_array()
        .into_iter()
        .flatten()
        .filter(|r| r["draft"] != json!(true))
        .filter_map(|r| {
            let version = r["tag_name"].as_str()?.trim_start_matches('v').to_string();
            let pre = r["prerelease"] == json!(true) || version.contains('-');
            if !is_version(&version) || (pre && !beta) {
                return None;
            }
            let found = r["assets"].as_array().into_iter().flatten().find(|a| a["name"] == SETUP).and_then(|a| {
                let url = a["browser_download_url"].as_str().filter(|u| u.starts_with(files))?;
                let sha256 = a["digest"].as_str()?.strip_prefix("sha256:").filter(|h| h.len() == 64)?;
                let size = a["size"].as_u64().filter(|s| (1..=MAX_SETUP).contains(s))?;
                Some(Found { version: version.clone(), url: url.into(), size, sha256: sha256.to_lowercase() })
            });
            Some((json!({ "version": version, "beta": pre, "date": r["published_at"], "notes": r["body"].as_str().unwrap_or("") }), found))
        })
        .collect();
    out.sort_by(|a, b| cmp_version(b.0["version"].as_str().unwrap_or(""), a.0["version"].as_str().unwrap_or("")));
    out
}

/* Adresses remplaçables pour les essais, jamais dans le programme publié. */
fn api() -> String {
    if cfg!(debug_assertions) { std::env::var("EDGEHUB_UPDATE_API").unwrap_or_else(|_| API.into()) } else { API.into() }
}
fn files() -> String {
    if cfg!(debug_assertions) { std::env::var("EDGEHUB_UPDATE_FILES").unwrap_or_else(|_| FILES.into()) } else { FILES.into() }
}

fn agent(total: u64) -> ureq::Agent {
    ureq::AgentBuilder::new().timeout_connect(Duration::from_secs(12)).timeout(Duration::from_secs(total)).redirects(5).build()
}
/// Raison courte, traduite par la fenêtre.
fn reason(e: ureq::Error) -> String {
    match e {
        ureq::Error::Status(403 | 429, _) => "limit".into(),
        ureq::Error::Status(c, _) => format!("http {c}"),
        _ => "offline".into(),
    }
}

/// État complet pour la fenêtre, sans demande réseau.
pub fn state(hub: &Hub) -> Value {
    let p = prefs(&hub.data_dir());
    let mut v = hub.upd.last.lock().unwrap().clone();
    if !v.is_object() {
        v = json!({ "state": "unknown" });
    }
    v["current"] = json!(CURRENT);
    v["channel"] = json!(channel(&p));
    v["auto"] = json!(p["autoUpdate"] == json!(true));
    v
}
fn put(hub: &Hub, patch: Value) {
    let mut l = hub.upd.last.lock().unwrap();
    if !l.is_object() {
        *l = json!({});
    }
    for (k, v) in patch.as_object().into_iter().flatten() {
        l[k] = v.clone();
    }
}

pub fn set_prefs(hub: &Hub, params: &Value) {
    let _g = hub.upd.prefs.lock().unwrap();
    if let Some(c) = params["channel"].as_str() {
        set_pref(&hub.data_dir(), "channel", json!(if c == "beta" { "beta" } else { "stable" }));
    }
    if let Some(a) = params["auto"].as_bool() {
        set_pref(&hub.data_dir(), "autoUpdate", json!(a));
    }
}

/// Demande à GitHub la dernière version du canal. Pendant une installation, rend seulement l'état en cours.
pub async fn check(hub: &Arc<Hub>) -> Value {
    let Ok(_guard) = hub.upd.busy.try_lock() else { return state(hub) };
    put(hub, json!({ "state": "checking", "detail": "" }));
    let beta = channel(&prefs(&hub.data_dir())) == "beta";
    let got = tokio::task::spawn_blocking(|| -> Result<Value, String> {
        let r = agent(20).get(&api()).set("User-Agent", "EdgeHub").set("Accept", "application/vnd.github+json").call().map_err(reason)?;
        let mut buf = Vec::new();
        r.into_reader().take(4 * 1024 * 1024).read_to_end(&mut buf).map_err(|_| "offline".to_string())?;
        serde_json::from_slice(&buf).map_err(|_| "answer".to_string())
    })
    .await
    .unwrap_or_else(|_| Err("answer".into()));
    match got {
        Err(e) => {
            log(&format!("mise à jour : recherche impossible ({e})"));
            put(hub, json!({ "state": "error", "detail": e }));
        }
        Ok(list) => {
            let all = releases(&list, beta, &files());
            let history: Vec<Value> = all.iter().take(8).map(|(v, _)| v.clone()).collect();
            let newer = all.into_iter().find(|(v, f)| f.is_some() && cmp_version(v["version"].as_str().unwrap_or(""), CURRENT) == Ordering::Greater);
            let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0);
            let (state, version, found) = match newer {
                Some((v, f)) => ("available", v["version"].clone(), f),
                None => ("uptodate", Value::Null, None),
            };
            put(hub, json!({ "state": state, "version": version, "size": found.as_ref().map(|f| f.size), "checked": now, "history": history, "detail": "" }));
            if let Some(s) = hub.shell.get() {
                (s.update)(found.as_ref().map(|f| f.version.clone()));
            }
            *hub.upd.found.lock().unwrap() = found;
        }
    }
    state(hub)
}

/// Télécharge et vérifie l'installateur. `step` reçoit le pourcentage.
fn download(f: &Found, dir: &Path, step: impl Fn(u64)) -> Result<PathBuf, String> {
    let _ = std::fs::remove_dir_all(dir);
    std::fs::create_dir_all(dir).map_err(|_| "disk".to_string())?;
    let r = agent(900).get(&f.url).set("User-Agent", "EdgeHub").call().map_err(reason)?;
    let path = dir.join(SETUP);
    let mut out = std::fs::File::create(&path).map_err(|_| "disk".to_string())?;
    let (mut hash, mut got, mut last, mut buf) = (Sha256::new(), 0u64, u64::MAX, vec![0u8; 64 * 1024]);
    let mut src = r.into_reader().take(f.size + 1);
    loop {
        let n = src.read(&mut buf).map_err(|_| "offline".to_string())?;
        if n == 0 {
            break;
        }
        hash.update(&buf[..n]);
        out.write_all(&buf[..n]).map_err(|_| "disk".to_string())?;
        got += n as u64;
        let pct = (got * 100 / f.size).min(100);
        if pct != last {
            last = pct;
            step(pct);
        }
    }
    out.sync_all().map_err(|_| "disk".to_string())?;
    drop(out);
    let sum: String = hash.finalize().iter().map(|b| format!("{b:02x}")).collect();
    if got != f.size || sum != f.sha256 {
        let _ = std::fs::remove_dir_all(dir);
        log("mise à jour : fichier téléchargé différent de celui publié, supprimé");
        return Err("checksum".into());
    }
    Ok(path)
}

/// Installe la version trouvée : le Hub se ferme, puis l'installateur le rouvre.
pub async fn install(hub: Arc<Hub>) {
    let Ok(_guard) = hub.upd.busy.try_lock() else { return };
    let Some(f) = hub.upd.found.lock().unwrap().clone() else { return };
    put(&hub, json!({ "state": "downloading", "pct": 0, "detail": "" }));
    log(&format!("mise à jour : téléchargement de la version {}", f.version));
    let h = hub.clone();
    let dir = std::env::temp_dir().join("EdgeHub-update");
    let res = tokio::task::spawn_blocking(move || download(&f, &dir, |p| put(&h, json!({ "pct": p })))).await.unwrap_or_else(|_| Err("disk".into()));
    let res = res.and_then(|exe| {
        put(&hub, json!({ "state": "installing" }));
        let Some(s) = hub.shell.get() else { return Err("shell".into()) };
        let mut c = std::process::Command::new(exe);
        c.arg("--update");
        if (s.visible)() {
            c.arg("--show");
        }
        c.spawn().map_err(|_| "blocked".to_string())?;
        log("mise à jour : installateur lancé, le Hub se ferme");
        Ok(())
    });
    match res {
        Ok(()) => {
            /* Le temps que la fenêtre affiche « Installation… ». */
            tokio::time::sleep(Duration::from_millis(900)).await;
            if let Some(s) = hub.shell.get() {
                (s.quit)();
            }
        }
        /* La version reste proposée : on peut réessayer. */
        Err(e) => {
            log(&format!("mise à jour : échec ({e})"));
            put(&hub, json!({ "state": "available", "detail": e }));
        }
    }
}

/// Recherche au lancement, puis toutes les six heures. L'installation automatique n'a lieu qu'au lancement, une seule fois par version.
pub async fn keep(hub: Arc<Hub>) {
    tokio::time::sleep(Duration::from_secs(12)).await;
    let v = check(&hub).await;
    let p = prefs(&hub.data_dir());
    if v["state"] == "available" && v["auto"] == json!(true) && p["autoTried"] != v["version"] && !hub.shell.get().is_some_and(|s| (s.visible)()) {
        set_pref(&hub.data_dir(), "autoTried", v["version"].clone());
        install(hub.clone()).await;
    }
    loop {
        tokio::time::sleep(Duration::from_secs(6 * 3600)).await;
        check(&hub).await;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn versions() {
        for (a, b) in [("0.9.1", "0.10.0"), ("1.0.0-beta.1", "1.0.0"), ("1.0.0-beta.2", "1.0.0-beta.10"), ("1.0.0-alpha", "1.0.0-beta"), ("0.9.9", "1.0.0-beta.1"), ("1.0.0-beta", "1.0.0-beta.1")] {
            assert_eq!(cmp_version(a, b), Ordering::Less, "{a} < {b}");
            assert_eq!(cmp_version(b, a), Ordering::Greater, "{b} > {a}");
        }
        assert_eq!(cmp_version("v1.2.0", "1.2.0"), Ordering::Equal);
        assert!(is_version("1.0.0-beta.1") && !is_version("beta-channel") && !is_version("1.0/..") && !is_version(""));
    }
    fn rel(tag: &str, pre: bool, url: &str, digest: Value) -> Value {
        json!({ "tag_name": tag, "prerelease": pre, "draft": false, "body": "x", "published_at": "2026-12-25T00:00:00Z",
            "assets": [{ "name": SETUP, "browser_download_url": url, "size": 10, "digest": digest }] })
    }
    #[test]
    fn canaux() {
        let sha = json!(format!("sha256:{}", "a".repeat(64)));
        let u = |t: &str| format!("{FILES}{t}/{SETUP}");
        let list = json!([
            rel("v1.0.0", false, &u("v1.0.0"), sha.clone()),
            rel("v1.1.0-beta.1", true, &u("v1.1.0-beta.1"), sha.clone()),
            rel("v0.9.0", false, &u("v0.9.0"), sha.clone()),
            rel("v3.0.0", false, "https://exemple.com/EdgeHubSetup.exe", sha),
            rel("v2.0.0", false, &u("v2.0.0"), Value::Null)
        ]);
        let first = |b| releases(&list, b, FILES).into_iter().find_map(|(_, f)| f).unwrap().version;
        /* Autre site ou sans empreinte : jamais installés. */
        assert_eq!(first(false), "1.0.0");
        assert_eq!(first(true), "1.1.0-beta.1");
        assert!(releases(&json!({ "message": "limite" }), true, FILES).is_empty());
    }
    #[test]
    fn fichier_verifie() {
        use std::net::TcpListener;
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}/x", l.local_addr().unwrap());
        std::thread::spawn(move || {
            for s in l.incoming().take(3) {
                let mut s = s.unwrap();
                let _ = s.read(&mut [0u8; 2048]);
                let _ = s.write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 5\r\nConnection: close\r\n\r\nhello");
            }
        });
        let dir = std::env::temp_dir().join(format!("edgehub-update-test-{}", std::process::id()));
        let ok = Found { version: "1.0.0".into(), url, size: 5, sha256: "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824".into() };
        assert!(download(&ok, &dir, |_| {}).unwrap().is_file());
        assert_eq!(download(&Found { sha256: "b".repeat(64), ..ok.clone() }, &dir, |_| {}).unwrap_err(), "checksum");
        assert_eq!(download(&Found { size: 4, ..ok }, &dir, |_| {}).unwrap_err(), "checksum");
        assert!(!dir.exists());
    }
}
