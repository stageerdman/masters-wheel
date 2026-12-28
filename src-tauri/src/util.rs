use std::path::Path;

// A GUI app launched from Finder/Spotlight (as the installed .app is)
// doesn't inherit the shell's PATH — Homebrew's /opt/homebrew/bin (Apple
// Silicon) or /usr/local/bin (Intel) is on PATH in a terminal but not here,
// so `Command::new(name)` alone fails with "No such file or directory" even
// though the binary is installed. Check the known Homebrew locations first;
// fall back to the bare name so this still works wherever PATH does carry it
// (e.g. `cargo check`/`tauri dev` run from a terminal). Shared by
// transcribe.rs (ffmpeg/ffprobe) and assistant.rs (claude).
pub fn resolve_binary(name: &str) -> String {
    for prefix in ["/opt/homebrew/bin", "/usr/local/bin"] {
        let candidate = format!("{prefix}/{name}");
        if Path::new(&candidate).exists() {
            return candidate;
        }
    }
    name.to_string()
}

// A media file's length in seconds, via ffprobe. Shared by transcribe.rs
// (request timeout) and storage/encode.rs (encode progress).
pub fn media_duration_seconds(path: &Path) -> Option<f64> {
    let output = std::process::Command::new(resolve_binary("ffprobe"))
        .args(["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1"])
        .arg(path)
        .output()
        .ok()?;
    String::from_utf8_lossy(&output.stdout).trim().parse::<f64>().ok()
}

// Write-then-rename, so a crash never leaves half a file. Shared by the
// storage and sharing ledgers.
pub fn save_json_atomic<T: serde::Serialize>(value: &T, path: &Path) -> Result<(), String> {
    let text = serde_json::to_string_pretty(value).map_err(|e| format!("serializing {}: {e}", path.display()))?;
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir).map_err(|e| format!("creating {}: {e}", dir.display()))?;
    }
    let tmp = path.with_extension("json.tmp");
    std::fs::write(&tmp, text).map_err(|e| format!("writing {}: {e}", tmp.display()))?;
    std::fs::rename(&tmp, path).map_err(|e| format!("saving {}: {e}", path.display()))
}
