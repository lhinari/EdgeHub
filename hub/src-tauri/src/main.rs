// Edge Hub : le logiciel central des widgets pour Corsair XENEON EDGE.
// Une icône près de l'horloge de Windows ; la fenêtre de réglages ; le serveur local que les widgets utilisent
// (réglages en direct et pont vers Wave Link). Voir server.rs pour le protocole.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod discord;
mod discord_chat;
mod server;

use std::path::PathBuf;
use tauri::{
    image::Image,
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

const HOME: &str = "http://127.0.0.1:18950/";

/* Langue du menu de l'icône : celle choisie dans le Hub (look.lang), sinon celle de Windows. Lue au démarrage. */
fn english() -> bool {
    let base = std::env::var_os("APPDATA").map(PathBuf::from).unwrap_or_default();
    let lang = std::fs::read_to_string(base.join("EdgeHub").join("config.json"))
        .ok()
        .and_then(|t| serde_json::from_str::<serde_json::Value>(&t).ok())
        .and_then(|v| v.pointer("/look/lang").and_then(|l| l.as_str()).map(String::from))
        .unwrap_or_default();
    match lang.as_str() {
        "en" => true,
        "fr" => false,
        _ => {
            use std::os::windows::process::CommandExt;
            let out = std::process::Command::new("reg")
                .args(["query", r"HKCU\Control Panel\International", "/v", "LocaleName"])
                .creation_flags(0x0800_0000)
                .output();
            !out.map(|o| String::from_utf8_lossy(&o.stdout).to_lowercase().contains(" fr-")).unwrap_or(false)
        }
    }
}

/// Message de Windows, sans fenêtre du Hub (elle ne peut pas s'afficher si le serveur ne démarre pas).
fn message(text: &str) {
    #[link(name = "user32")]
    extern "system" {
        fn MessageBoxW(owner: isize, text: *const u16, title: *const u16, flags: u32) -> i32;
    }
    let wide = |s: &str| s.encode_utf16().chain([0]).collect::<Vec<u16>>();
    let (t, c) = (wide(text), wide("Edge Hub"));
    /* 0x10030 : icône d'avertissement, au premier plan. */
    unsafe { MessageBoxW(0, t.as_ptr(), c.as_ptr(), 0x10030) };
}

/// Ouvre la fenêtre de réglages (ou la ramène devant si elle existe déjà).
fn open_ui(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
        return;
    }
    let url = WebviewUrl::External(HOME.parse().expect("adresse du Hub"));
    let built = WebviewWindowBuilder::new(app, "main", url)
        .title("Edge Hub")
        .inner_size(1560.0, 940.0)
        .min_inner_size(1180.0, 720.0)
        .center()
        .theme(Some(tauri::Theme::Dark))
        .background_color(tauri::window::Color(13, 13, 16, 255))
        .build();
    if let Err(e) = built {
        server::log(&format!("fenêtre impossible : {}", e));
    }
}

/// Dossiers servis : ceux du projet en développement (pour voir les changements sans recompiler),
/// ceux installés avec l'application sinon.
#[cfg_attr(debug_assertions, allow(unused_variables))]
fn dirs(app: &AppHandle) -> (PathBuf, PathBuf) {
    #[cfg(debug_assertions)]
    {
        let here = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
        return (here.join("..").join("ui"), here.join("..").join("..").join("widgets"));
    }
    #[cfg(not(debug_assertions))]
    installed(app)
}

/// Ressources installées ; à défaut (programme lancé depuis target/release), celles du projet.
#[cfg_attr(debug_assertions, allow(dead_code))]
fn installed(app: &AppHandle) -> (PathBuf, PathBuf) {
    if let Ok(res) = app.path().resource_dir() {
        if res.join("ui").join("index.html").is_file() {
            return (res.join("ui"), res.join("widgets"));
        }
    }
    let here = std::env::current_exe().ok().and_then(|e| e.ancestors().nth(3).map(PathBuf::from)).unwrap_or_default();
    (here.join("..").join("ui"), here.join("..").join("..").join("widgets"))
}

fn main() {
    let silent = std::env::args().any(|a| a == "--silent");

    tauri::Builder::default()
        /* Une seule copie : relancer le Hub ouvre simplement sa fenêtre. */
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| open_ui(app)))
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, Some(vec!["--silent"])))
        .setup(move |app| {
            let handle = app.handle().clone();
            /* Ici et pas plus tôt : une seconde copie, qui se ferme aussitôt, ne doit pas vider le journal de la première. */
            let _ = std::fs::write(server::log_path(), "");

            /* ---------- Icône près de l'horloge ---------- */
            let en = english();
            let tx = move |fr: &'static str, e: &'static str| if en { e } else { fr };
            let open = MenuItem::with_id(app, "open", tx("Ouvrir le Hub", "Open the Hub"), true, None::<&str>)?;
            let wl = MenuItem::with_id(app, "wl", tx("Wave Link : recherche…", "Wave Link: searching…"), false, None::<&str>)?;
            /* Version installée : lancement avec Windows activé au premier démarrage (décochable dans le menu). */
            if !cfg!(debug_assertions) {
                if let Some(base) = std::env::var_os("APPDATA").map(PathBuf::from) {
                    let mark = base.join("EdgeHub").join("autostart-set");
                    if !mark.exists() {
                        let _ = app.autolaunch().enable();
                        let _ = std::fs::create_dir_all(base.join("EdgeHub"));
                        let _ = std::fs::write(&mark, "");
                    }
                }
            }
            let auto_on = app.autolaunch().is_enabled().unwrap_or(false);
            let auto = CheckMenuItem::with_id(app, "auto", tx("Lancer avec Windows", "Start with Windows"), true, auto_on, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", tx("Quitter le Hub", "Quit the Hub"), true, None::<&str>)?;
            let sep = PredefinedMenuItem::separator(app)?;
            let menu = Menu::with_items(app, &[&open, &wl, &sep, &auto, &quit])?;
            let auto_item = auto.clone();
            TrayIconBuilder::with_id("hub")
                .icon(Image::from_bytes(include_bytes!("../icons/tray.png"))?)
                .tooltip("Edge Hub")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(move |app, e| match e.id().as_ref() {
                    "open" => open_ui(app),
                    "auto" => {
                        let al = app.autolaunch();
                        let on = al.is_enabled().unwrap_or(false);
                        let _ = if on { al.disable() } else { al.enable() };
                        let _ = auto_item.set_checked(al.is_enabled().unwrap_or(!on));
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, e| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                        open_ui(tray.app_handle());
                    }
                })
                .build(app)?;

            /* ---------- Serveur local ---------- */
            let (ui_dir, widgets_dir) = dirs(&handle);
            let wl_item = wl.clone();
            let hub = server::Hub::new(
                ui_dir,
                widgets_dir,
                Box::new(move |on| {
                    let _ = wl_item.set_text(match (on, en) { (true, true) => "Wave Link: connected", (false, true) => "Wave Link: closed", (true, false) => "Wave Link : connecté", (false, false) => "Wave Link : fermé" });
                }),
            );
            let h2 = handle.clone();
            tauri::async_runtime::spawn(async move {
                if let Err(e) = server::serve(hub).await {
                    server::log(&format!("port {} déjà pris : {}", server::PORT, e));
                    eprintln!("Edge Hub : le port {} est déjà pris ({}).", server::PORT, e);
                    let text = if en {
                        "Edge Hub cannot start: another program is using port 18950.\n\nIt is often an older version still running. Quit it (icon next to the clock), then open Edge Hub again."
                    } else {
                        "Edge Hub ne peut pas démarrer : un autre programme utilise le port 18950.\n\nC\u{2019}est souvent une ancienne version encore ouverte. Quitte-la (icône près de l\u{2019}horloge), puis relance Edge Hub."
                    };
                    let _ = tauri::async_runtime::spawn_blocking(move || message(text)).await;
                    h2.exit(1);
                }
            });

            if !silent {
                open_ui(&handle);
            }
            Ok(())
        })
        /* Fermer la fenêtre ne quitte pas : le Hub reste près de l'horloge pour les widgets. */
        .on_window_event(|w, e| {
            if let WindowEvent::CloseRequested { api, .. } = e {
                api.prevent_close();
                let _ = w.hide();
            }
        })
        .build(tauri::generate_context!())
        .expect("démarrage du Edge Hub")
        .run(|_app, e| {
            /* Pas de fenêtre ouverte n'est pas une raison de quitter. */
            if let tauri::RunEvent::ExitRequested { api, code, .. } = e {
                if code.is_none() {
                    api.prevent_exit();
                }
            }
        });
}
