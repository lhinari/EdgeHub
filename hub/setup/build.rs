// Embarque l'installateur NSIS du Hub (compilé avant par `npx tauri build` dans hub/src-tauri)
// et passe sa version au programme.
use std::path::PathBuf;

fn main() {
    let conf_path = PathBuf::from("../src-tauri/tauri.conf.json");
    let conf: serde_json::Value = serde_json::from_str(&std::fs::read_to_string(&conf_path).expect("tauri.conf.json du Hub illisible")).expect("tauri.conf.json du Hub invalide");
    let version = conf["version"].as_str().expect("version absente").to_string();
    let payload = PathBuf::from(format!("../src-tauri/target/release/bundle/nsis/Edge Hub_{version}_x64-setup.exe"));
    let payload = std::fs::canonicalize(&payload).unwrap_or_else(|_| panic!("{} introuvable : compiler d'abord le Hub (npx tauri build dans hub/src-tauri)", payload.display()));
    let shown = payload.display().to_string();
    let shown = shown.strip_prefix(r"\\?\").unwrap_or(&shown).to_string();
    println!("cargo:rustc-env=EDGEHUB_PAYLOAD={shown}");
    println!("cargo:rustc-env=EDGEHUB_VERSION={version}");
    println!("cargo:rerun-if-changed={shown}");
    println!("cargo:rerun-if-changed={}", conf_path.display());
    tauri_build::build()
}
