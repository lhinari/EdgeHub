//! Edge Hub Setup : installe, met à jour et désinstalle Edge Hub dans une fenêtre aux couleurs de l'appli.
//! L'installateur NSIS du Hub est embarqué et lancé sans fenêtre (/S) : il pose les fichiers, les raccourcis,
//! WebView2 et l'entrée « Applications installées ». Ce programme se copie ensuite dans le dossier d'installation
//! et devient la commande de désinstallation de Windows (`--uninstall`).
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::process::Command;

use serde::Deserialize;
use serde_json::{json, Value};
use winreg::enums::{HKEY_CURRENT_USER, KEY_ALL_ACCESS};
use winreg::RegKey;

static PAYLOAD: &[u8] = include_bytes!(env!("EDGEHUB_PAYLOAD"));
const VERSION: &str = env!("EDGEHUB_VERSION");
const NAME: &str = "Edge Hub";
const EXE: &str = "EdgeHub.exe";
const SETUP_EXE: &str = "Edge Hub Setup.exe";
const UNINST: &str = r"Software\Microsoft\Windows\CurrentVersion\Uninstall\Edge Hub";
const DIR_KEY: &str = r"Software\Edge Hub\Edge Hub";
const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
const APPROVED: &str = r"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run";
const RELEASES: &str = "https://github.com/lhinari/EdgeHub/releases/latest";
const NO_WINDOW: u32 = 0x0800_0000;
const DETACHED: u32 = 0x0000_0008;

fn hkcu() -> RegKey {
    RegKey::predef(HKEY_CURRENT_USER)
}

fn err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

fn uninstall_mode() -> bool {
    std::env::args().any(|a| a == "--uninstall")
}

/// Lancé par le Hub après le téléchargement d'une nouvelle version : tout se fait sans question, puis le Hub se rouvre.
fn update_mode() -> bool {
    std::env::args().any(|a| a == "--update") && installed_dir().is_some()
}

fn autostart_on() -> bool {
    hkcu().open_subkey(RUN).and_then(|k| k.get_value::<String, _>(NAME)).is_ok()
}

fn shortcut() -> Option<PathBuf> {
    dirs::desktop_dir().map(|d| d.join(format!("{NAME}.lnk")))
}

/// Laisse au Hub le temps de se fermer : tant qu'il tourne, Windows refuse d'écrire dans son fichier.
fn wait_closed(exe: &Path) {
    for _ in 0..60 {
        if !exe.is_file() || std::fs::OpenOptions::new().write(true).open(exe).is_ok() {
            return;
        }
        std::thread::sleep(std::time::Duration::from_millis(250));
    }
}

/// Dossier où Edge Hub est installé (écrit par l'installateur NSIS), s'il y est vraiment.
fn installed_dir() -> Option<PathBuf> {
    let d: String = hkcu().open_subkey(DIR_KEY).ok()?.get_value("").ok()?;
    let p = PathBuf::from(d);
    p.join(EXE).is_file().then_some(p)
}

fn installed_version() -> Option<String> {
    hkcu().open_subkey(UNINST).ok()?.get_value("DisplayVersion").ok()
}

fn default_dir() -> PathBuf {
    dirs::data_local_dir().unwrap_or_default().join(NAME)
}

fn data_dir() -> Option<PathBuf> {
    dirs::config_dir().map(|d| d.join("EdgeHub"))
}

#[tauri::command]
fn info() -> Value {
    json!({
        "version": VERSION,
        "mode": if uninstall_mode() { "uninstall" } else if update_mode() { "update" } else { "install" },
        "dir": installed_dir().unwrap_or_else(default_dir),
        "installed": installed_dir().map(|d| json!({ "dir": d, "version": installed_version(), "autostart": autostart_on(), "desktop": shortcut().is_some_and(|l| l.is_file()) })),
        "data": data_dir().map(|d| d.is_dir()).unwrap_or(false),
    })
}

#[derive(Deserialize)]
struct InstallOpts {
    autostart: bool,
    desktop: bool,
}

fn set_autostart(dir: &Path, on: bool) -> Result<(), String> {
    let (run, _) = hkcu().create_subkey(RUN).map_err(err)?;
    if on {
        run.set_value(NAME, &format!("\"{}\" --silent", dir.join(EXE).display())).map_err(err)?;
    } else {
        let _ = run.delete_value(NAME);
        if let Ok(k) = hkcu().open_subkey_with_flags(APPROVED, KEY_ALL_ACCESS) {
            let _ = k.delete_value(NAME);
        }
    }
    /* Le Hub n'active plus le lancement avec Windows de lui-même : le choix fait ici reste. */
    if let Some(d) = data_dir() {
        let _ = std::fs::create_dir_all(&d);
        let _ = std::fs::write(d.join("autostart-set"), "");
    }
    Ok(())
}

fn do_install(o: InstallOpts) -> Result<Value, String> {
    if let (true, Some(d)) = (update_mode(), installed_dir()) {
        wait_closed(&d.join(EXE));
    }
    let tmp = std::env::temp_dir().join(format!("EdgeHub-{VERSION}-files.exe"));
    std::fs::write(&tmp, PAYLOAD).map_err(err)?;
    let status = Command::new(&tmp).arg("/S").creation_flags(NO_WINDOW).status().map_err(err);
    let _ = std::fs::remove_file(&tmp);
    let status = status?;
    if !status.success() {
        return Err(format!("installer exit code {}", status.code().unwrap_or(-1)));
    }
    let dir = installed_dir().ok_or("Edge Hub not found after install")?;

    /* Ce programme devient la désinstallation de Windows. */
    let me = std::env::current_exe().map_err(err)?;
    let dst = dir.join(SETUP_EXE);
    if me != dst {
        std::fs::copy(&me, &dst).map_err(err)?;
    }
    let (k, _) = hkcu().create_subkey(UNINST).map_err(err)?;
    k.set_value("UninstallString", &format!("\"{}\" --uninstall", dst.display())).map_err(err)?;
    k.set_value("QuietUninstallString", &format!("\"{}\" /S", dir.join("uninstall.exe").display())).map_err(err)?;

    if !o.desktop {
        if let Some(l) = shortcut() {
            let _ = std::fs::remove_file(l);
        }
    }
    set_autostart(&dir, o.autostart)?;
    Ok(json!({ "dir": dir }))
}

/// Retire seulement ce que l'installateur a posé, puis le dossier s'il est vide : des fichiers personnels rangés à côté restent.
fn clean_dir(dir: &Path) {
    for f in [EXE, SETUP_EXE, "uninstall.exe"] {
        let _ = std::fs::remove_file(dir.join(f));
    }
    for d in ["ui", "widgets"] {
        let _ = std::fs::remove_dir_all(dir.join(d));
    }
    let _ = std::fs::remove_dir(dir);
}

fn do_uninstall(remove_data: bool) -> Result<Value, String> {
    let dir = installed_dir().or_else(|| Some(default_dir()).filter(|d| d.is_dir())).ok_or("Edge Hub is not installed")?;
    let un = dir.join("uninstall.exe");
    if un.is_file() {
        /* `_?=` fait attendre la fin ; le chemin suit tel quel, sans guillemets. */
        let status = Command::new(&un).arg("/S").raw_arg(format!("_?={}", dir.display())).creation_flags(NO_WINDOW).status().map_err(err)?;
        if !status.success() {
            return Err(format!("uninstaller exit code {}", status.code().unwrap_or(-1)));
        }
    }
    clean_dir(&dir);
    let _ = set_autostart(&dir, false);
    let _ = hkcu().delete_subkey_all(UNINST);
    let _ = hkcu().delete_subkey_all(r"Software\Edge Hub");
    if let Some(d) = data_dir() {
        if remove_data {
            let _ = std::fs::remove_dir_all(&d);
        } else {
            /* Une prochaine installation choisira de nouveau le lancement avec Windows. */
            let _ = std::fs::remove_file(d.join("autostart-set"));
        }
    }
    Ok(json!({}))
}

#[tauri::command]
async fn install(autostart: bool, desktop: bool) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || do_install(InstallOpts { autostart, desktop })).await.map_err(err)?
}

#[tauri::command]
async fn uninstall(remove_data: bool) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || do_uninstall(remove_data)).await.map_err(err)?
}

#[tauri::command]
fn open_hub() -> Result<(), String> {
    let dir = installed_dir().ok_or("Edge Hub is not installed")?;
    let mut c = Command::new(dir.join(EXE));
    /* Mise à jour lancée fenêtre fermée : le Hub revient sans fenêtre. */
    if update_mode() && !std::env::args().any(|a| a == "--show") {
        c.arg("--silent");
    }
    c.current_dir(&dir).creation_flags(DETACHED).spawn().map_err(err)?;
    Ok(())
}

#[tauri::command]
fn open_releases() {
    let _ = Command::new("explorer.exe").arg(RELEASES).spawn();
}

/// La désinstallation ne peut pas effacer le dossier d'où elle tourne : elle se relance depuis %TEMP%.
fn relaunch_from_temp() -> bool {
    if !uninstall_mode() || std::env::args().any(|a| a == "--from-temp") {
        return false;
    }
    let (Ok(me), Some(dir)) = (std::env::current_exe(), installed_dir()) else { return false };
    if !me.starts_with(&dir) {
        return false;
    }
    let tmp = std::env::temp_dir().join("EdgeHub-uninstall.exe");
    if std::fs::copy(&me, &tmp).is_err() {
        return false;
    }
    Command::new(&tmp).args(["--uninstall", "--from-temp"]).creation_flags(DETACHED).spawn().is_ok()
}

fn main() {
    if relaunch_from_temp() {
        return;
    }
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![info, install, uninstall, open_hub, open_releases])
        .run(tauri::generate_context!())
        .expect("Edge Hub Setup");
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn garde_les_fichiers_personnels() {
        let d = std::env::temp_dir().join(format!("edgehub-setup-test-{}", std::process::id()));
        std::fs::create_dir_all(d.join("ui/x")).unwrap();
        std::fs::write(d.join(EXE), "").unwrap();
        std::fs::write(d.join("photo.png"), "").unwrap();
        clean_dir(&d);
        assert!(d.join("photo.png").is_file() && !d.join("ui").exists() && !d.join(EXE).exists());
        std::fs::remove_file(d.join("photo.png")).unwrap();
        clean_dir(&d);
        assert!(!d.exists());
    }
}
