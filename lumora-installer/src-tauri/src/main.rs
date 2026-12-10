#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use std::{collections::HashMap, io::Write, path::PathBuf};
use tauri::{AppHandle, Emitter};

const LATEST_URL: &str =
    "https://github.com/Anarqium/lumora-releases/releases/latest/download/latest.json";

#[derive(Deserialize)]
struct Platform {
    url: String,
}

#[derive(Deserialize)]
struct Latest {
    version: String,
    #[serde(default)]
    notes: String,
    platforms: HashMap<String, Platform>,
}

#[derive(Serialize)]
struct Info {
    version: String,
    notes: String,
}

#[derive(Clone, Serialize)]
struct Progress {
    percent: f64,
    downloaded: u64,
    total: u64,
}

fn es<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

fn client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .user_agent("Lumora-Setup")
        .build()
        .map_err(es)
}

async fn get_latest() -> Result<Latest, String> {
    client()?
        .get(LATEST_URL)
        .send()
        .await
        .map_err(es)?
        .error_for_status()
        .map_err(es)?
        .json::<Latest>()
        .await
        .map_err(es)
}

#[tauri::command]
async fn fetch_latest() -> Result<Info, String> {
    let l = get_latest().await?;
    Ok(Info { version: l.version, notes: l.notes })
}

#[tauri::command]
async fn install(app: AppHandle) -> Result<(), String> {
    let latest = get_latest().await?;
    let url = latest
        .platforms
        .get("windows-x86_64")
        .ok_or("Keine Windows-Version gefunden")?
        .url
        .clone();

    let _ = app.emit("stage", "download");
    let res = client()?
        .get(&url)
        .send()
        .await
        .map_err(es)?
        .error_for_status()
        .map_err(es)?;
    let total = res.content_length().unwrap_or(0);

    let path: PathBuf = std::env::temp_dir().join("Lumora-Installer.exe");
    let mut file = std::fs::File::create(&path).map_err(es)?;
    let mut stream = res.bytes_stream();
    let mut done: u64 = 0;
    let mut last = -1.0_f64;
    while let Some(chunk) = stream.next().await {
        let chunk = chunk.map_err(es)?;
        file.write_all(&chunk).map_err(es)?;
        done += chunk.len() as u64;
        if total > 0 {
            let p = done as f64 / total as f64 * 100.0;
            if p - last >= 0.5 || p >= 100.0 {
                last = p;
                let _ = app.emit("progress", Progress { percent: p, downloaded: done, total });
            }
        }
    }
    file.flush().map_err(es)?;
    drop(file);

    let _ = app.emit("stage", "install");
    let run = path.clone();
    let status = tauri::async_runtime::spawn_blocking(move || {
        let mut cmd = std::process::Command::new(&run);
        cmd.arg("/S"); // stille NSIS-Installation
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
        }
        cmd.status()
    })
    .await
    .map_err(es)?
    .map_err(es)?;

    let _ = std::fs::remove_file(&path);
    if !status.success() {
        return Err(format!("Installation fehlgeschlagen (Code {:?})", status.code()));
    }
    Ok(())
}

#[tauri::command]
fn launch_app() -> Result<(), String> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(local) = std::env::var("LOCALAPPDATA") {
        candidates.push(PathBuf::from(&local).join("Lumora").join("lumora.exe"));
        candidates.push(PathBuf::from(&local).join("Programs").join("Lumora").join("lumora.exe"));
    }
    if let Ok(pf) = std::env::var("ProgramFiles") {
        candidates.push(PathBuf::from(pf).join("Lumora").join("lumora.exe"));
    }
    for exe in candidates {
        if exe.exists() {
            std::process::Command::new(exe).spawn().map_err(es)?;
            return Ok(());
        }
    }
    Err("Lumora wurde nicht gefunden".into())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![fetch_latest, install, launch_app])
        .run(tauri::generate_context!())
        .expect("Fehler beim Starten von Lumora Setup");
}
