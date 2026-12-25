// Edge Hub : le logiciel central des widgets pour Corsair XENEON EDGE.
// Une icône près de l'horloge de Windows ; la fenêtre de réglages ; le serveur local que les widgets utilisent
// (réglages en direct et pont vers Wave Link). Voir server.rs pour le protocole.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod discord;
mod discord_chat;
mod server;
mod update;

use std::path::PathBuf;
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};
use tauri::{
    image::Image,
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

const HOME: &str = "http://127.0.0.1:18950/";
const MIN: (f64, f64) = (1040.0, 640.0);

fn data_dir() -> PathBuf {
    std::env::var_os("APPDATA").map(PathBuf::from).unwrap_or_default().join("EdgeHub")
}

/* Langue du menu de l'icône : celle choisie dans le Hub (look.lang), sinon celle de Windows. */
fn english() -> bool {
    let lang = std::fs::read_to_string(data_dir().join("config.json"))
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

/// Taille de la fenêtre : la dernière choisie, sinon une taille confortable, toujours dans l'écran.
fn window_size(app: &AppHandle) -> (f64, f64) {
    let p = update::prefs(&data_dir());
    let (w, h) = (p["window"][0].as_f64().unwrap_or(1440.0), p["window"][1].as_f64().unwrap_or(900.0));
    let (mw, mh) = app
        .primary_monitor()
        .ok()
        .flatten()
        .map(|m| {
            let a = m.work_area();
            (a.size.width as f64 / m.scale_factor(), a.size.height as f64 / m.scale_factor())
        })
        .unwrap_or((1920.0, 1040.0));
    (w.min(mw - 24.0).max(MIN.0), h.min(mh - 48.0).max(MIN.1))
}

/// Ouvre la fenêtre de réglages (ou la ramène devant si elle existe déjà), sur une page précise si elle est donnée.
/// Barre de titre de la couleur de la fenêtre, sans titre ni petite icône : la fenêtre ne forme qu'une seule pièce.
/// On garde la vraie barre de Windows (accrochage, clavier, lecteurs d'écran). Sans effet sur Windows 10.
fn blend_title(w: &tauri::WebviewWindow) {
    use std::ffi::c_void;
    #[link(name = "dwmapi")]
    extern "system" {
        fn DwmSetWindowAttribute(hwnd: *mut c_void, attr: u32, value: *const c_void, size: u32) -> i32;
    }
    #[link(name = "uxtheme")]
    extern "system" {
        fn SetWindowThemeAttribute(hwnd: *mut c_void, kind: i32, value: *const c_void, size: u32) -> i32;
    }
    #[link(name = "user32")]
    extern "system" {
        fn SetWindowPos(hwnd: *mut c_void, after: *mut c_void, x: i32, y: i32, w: i32, h: i32, flags: u32) -> i32;
        fn SendMessageW(hwnd: *mut c_void, msg: u32, w: usize, l: isize) -> isize;
        fn LoadImageW(module: *mut c_void, name: usize, kind: u32, w: i32, h: i32, flags: u32) -> isize;
        fn GetWindowLongPtrW(hwnd: *mut c_void, index: i32) -> isize;
        fn SetWindowLongPtrW(hwnd: *mut c_void, index: i32, value: isize) -> isize;
    }
    #[link(name = "kernel32")]
    extern "system" {
        fn GetModuleHandleW(name: *const u16) -> *mut c_void;
    }
    const DWMWA_BORDER_COLOR: u32 = 34;
    const DWMWA_CAPTION_COLOR: u32 = 35;
    const WTA_NONCLIENT: i32 = 1;
    let Ok(h) = w.hwnd() else { return };
    let (caption, border): (u32, u32) = (0x000E0C0C, 0x002A2626); // 0x00BBVVRR
    let hide: [u32; 2] = [0x3, 0x3]; // WTNCA_NODRAWCAPTION | WTNCA_NODRAWICON
    unsafe {
        DwmSetWindowAttribute(h.0 as _, DWMWA_CAPTION_COLOR, &caption as *const u32 as _, 4);
        DwmSetWindowAttribute(h.0 as _, DWMWA_BORDER_COLOR, &border as *const u32 as _, 4);
        SetWindowThemeAttribute(h.0 as _, WTA_NONCLIENT, hide.as_ptr() as _, 8);
        // Le logo est déjà dans la page : la petite icône ferait doublon. La grande (icône du programme) sert à la barre des tâches.
        const GWL_EXSTYLE: i32 = -20;
        const WS_EX_DLGMODALFRAME: isize = 1;
        SetWindowLongPtrW(h.0 as _, GWL_EXSTYLE, GetWindowLongPtrW(h.0 as _, GWL_EXSTYLE) | WS_EX_DLGMODALFRAME);
        SendMessageW(h.0 as _, 0x80, 0, 0); // WM_SETICON, ICON_SMALL
        let big = LoadImageW(GetModuleHandleW(std::ptr::null()), 32512, 1, 48, 48, 0);
        if big != 0 {
            SendMessageW(h.0 as _, 0x80, 1, big); // ICON_BIG
        }
        SetWindowPos(h.0 as _, std::ptr::null_mut(), 0, 0, 0, 0, 0x1 | 0x2 | 0x4 | 0x10 | 0x20); // SWP_FRAMECHANGED, sans bouger
    }
}

fn open_ui(app: &AppHandle, page: Option<&str>) {
    if let Some(w) = app.get_webview_window("main") {
        if let Some(p) = page {
            let _ = w.eval(format!("location.hash = '{p}'"));
        }
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
        return;
    }
    let url = WebviewUrl::External(format!("{HOME}#{}", page.unwrap_or("")).parse().expect("adresse du Hub"));
    let (w, h) = window_size(app);
    let built = WebviewWindowBuilder::new(app, "main", url)
        .title("Edge Hub")
        .inner_size(w, h)
        .min_inner_size(MIN.0, MIN.1)
        .center()
        .theme(Some(tauri::Theme::Dark))
        .background_color(tauri::window::Color(12, 12, 14, 255))
        .build();
    match built {
        Ok(w) => blend_title(&w),
        Err(e) => server::log(&format!("fenêtre impossible : {}", e)),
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
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| open_ui(app, None)))
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, Some(vec!["--silent"])))
        .setup(move |app| {
            let handle = app.handle().clone();
            /* Ici et pas plus tôt : une seconde copie, qui se ferme aussitôt, ne doit pas vider le journal de la première. */
            let _ = std::fs::write(server::log_path(), "");

            /* ---------- Icône près de l'horloge ---------- */
            let en = Arc::new(AtomicBool::new(english()));
            let en0 = en.load(Ordering::Relaxed);
            let tx = move |fr: &'static str, e: &'static str| if en0 { e } else { fr };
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
            let upd = MenuItem::with_id(app, "update", tx("Rechercher les mises à jour…", "Check for updates…"), true, None::<&str>)?;
            let sep2 = PredefinedMenuItem::separator(app)?;
            let menu = Menu::with_items(app, &[&open, &wl, &sep, &auto, &upd, &sep2, &quit])?;
            let auto_item = auto.clone();
            TrayIconBuilder::with_id("hub")
                .icon(Image::from_bytes(include_bytes!("../icons/tray.png"))?)
                .tooltip("Edge Hub")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(move |app, e| match e.id().as_ref() {
                    "open" => open_ui(app, None),
                    "update" => open_ui(app, Some("update")),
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
                        open_ui(tray.app_handle(), None);
                    }
                })
                .build(app)?;

            /* ---------- Serveur local ---------- */
            let (ui_dir, widgets_dir) = dirs(&handle);
            /* Textes du menu qui changent : état de Wave Link, version disponible, langue. */
            let wl_on = Arc::new(AtomicBool::new(false));
            let next = Arc::new(Mutex::new(None::<String>));
            let relabel = {
                let (wl, open, auto, upd, quit, en, wl_on, next) = (wl.clone(), open.clone(), auto.clone(), upd.clone(), quit.clone(), en.clone(), wl_on.clone(), next.clone());
                Arc::new(move || {
                    let en = en.load(Ordering::Relaxed);
                    let t = |fr: &'static str, e: &'static str| if en { e } else { fr };
                    let _ = open.set_text(t("Ouvrir le Hub", "Open the Hub"));
                    let _ = auto.set_text(t("Lancer avec Windows", "Start with Windows"));
                    let _ = quit.set_text(t("Quitter le Hub", "Quit the Hub"));
                    let _ = wl.set_text(if wl_on.load(Ordering::Relaxed) { t("Wave Link : connecté", "Wave Link: connected") } else { t("Wave Link : fermé", "Wave Link: closed") });
                    let _ = upd.set_text(match next.lock().unwrap().as_deref() {
                        Some(v) if en => format!("Install version {v}…"),
                        Some(v) => format!("Installer la version {v}…"),
                        None => t("Rechercher les mises à jour…", "Check for updates…").to_string(),
                    });
                })
            };
            let r = relabel.clone();
            let hub = server::Hub::new(
                ui_dir,
                widgets_dir,
                Box::new(move |on| {
                    wl_on.store(on, Ordering::Relaxed);
                    r();
                }),
            );
            let (h_quit, h_vis, h_auto, auto_item, r_upd, r_cfg, en_cfg) = (handle.clone(), handle.clone(), handle.clone(), auto.clone(), relabel.clone(), relabel, en.clone());
            let _ = hub.shell.set(server::Shell {
                quit: Box::new(move || h_quit.exit(0)),
                visible: Box::new(move || h_vis.get_webview_window("main").is_some_and(|w| w.is_visible().unwrap_or(false))),
                autostart: Box::new(move |on| {
                    let al = h_auto.autolaunch();
                    if let Some(on) = on {
                        let _ = if on { al.enable() } else { al.disable() };
                    }
                    let now = al.is_enabled().unwrap_or(false);
                    let _ = auto_item.set_checked(now);
                    now
                }),
                update: Box::new(move |v| {
                    *next.lock().unwrap() = v;
                    r_upd();
                }),
                config: Box::new(move || {
                    let e = english();
                    if en_cfg.swap(e, Ordering::Relaxed) != e {
                        r_cfg();
                    }
                }),
            });
            let h2 = handle.clone();
            tauri::async_runtime::spawn(async move {
                if let Err(e) = server::serve(hub).await {
                    server::log(&format!("port {} déjà pris : {}", server::PORT, e));
                    eprintln!("Edge Hub : le port {} est déjà pris ({}).", server::PORT, e);
                    let text = if en.load(Ordering::Relaxed) {
                        "Edge Hub cannot start: another program is using port 18950.\n\nIt is often an older version still running. Quit it (icon next to the clock), then open Edge Hub again."
                    } else {
                        "Edge Hub ne peut pas démarrer : un autre programme utilise le port 18950.\n\nC\u{2019}est souvent une ancienne version encore ouverte. Quitte-la (icône près de l\u{2019}horloge), puis relance Edge Hub."
                    };
                    let _ = tauri::async_runtime::spawn_blocking(move || message(text)).await;
                    h2.exit(1);
                }
            });

            if !silent {
                open_ui(&handle, None);
            }
            Ok(())
        })
        /* Fermer la fenêtre ne quitte pas : le Hub reste près de l'horloge pour les widgets. */
        .on_window_event(|w, e| {
            if let WindowEvent::CloseRequested { api, .. } = e {
                api.prevent_close();
                if let (Ok(false), Ok(false), Ok(s), Ok(k)) = (w.is_maximized(), w.is_minimized(), w.inner_size(), w.scale_factor()) {
                    update::set_pref(&data_dir(), "window", serde_json::json!([s.width as f64 / k, s.height as f64 / k]));
                }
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
