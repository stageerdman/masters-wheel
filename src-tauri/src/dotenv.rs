// Loads the project's `.env` secrets (ELEVENLABS_API_KEY, ONEDRIVE_CLIENT_ID)
// into the process environment at startup.
//
// Why two places: the checkout's `.env` path is baked in at *compile* time
// (`CARGO_MANIFEST_DIR`), so an app built from a studio worktree points at
// that worktree — which is deleted once its work lands, taking the secrets
// with it ("Cloud transcription isn't set up" on an app that worked
// yesterday). So whenever the build checkout's `.env` is readable we keep a
// private copy in the app data folder, and fall back to that copy when the
// checkout is gone. An existing environment variable always wins.

use std::path::{Path, PathBuf};

const BUILD_CHECKOUT_ENV: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../.env");
// Must match `identifier` in tauri.conf.json; resolved without an AppHandle
// because this runs before Tauri starts any thread.
const APP_DATA_ENV: &str = "Library/Application Support/com.erdman.masterswheel/.env";

/// What startup found, for the log once the logger exists.
pub struct LoadReport {
    pub sources: Vec<PathBuf>,
    pub mirror_error: Option<String>,
}

pub fn load() -> LoadReport {
    let saved_env = std::env::var_os("HOME").map(|home| Path::new(&home).join(APP_DATA_ENV));
    load_from(Path::new(BUILD_CHECKOUT_ENV), saved_env.as_deref())
}

fn load_from(checkout_env: &Path, saved_env: Option<&Path>) -> LoadReport {
    let mut report = LoadReport { sources: Vec::new(), mirror_error: None };
    if let (Ok(contents), Some(saved)) = (std::fs::read_to_string(checkout_env), saved_env) {
        report.mirror_error = save_copy(&contents, saved).err();
    }
    for path in std::iter::once(checkout_env).chain(saved_env) {
        let Ok(contents) = std::fs::read_to_string(path) else { continue };
        for (key, value) in parse(&contents) {
            if std::env::var_os(&key).is_none() {
                // Safe: called once at startup before any other thread exists.
                unsafe { std::env::set_var(&key, value) };
            }
        }
        report.sources.push(path.to_path_buf());
    }
    report
}

// Owner-only (0600): it holds API keys.
fn save_copy(contents: &str, saved: &Path) -> Result<(), String> {
    use std::io::Write;
    use std::os::unix::fs::OpenOptionsExt;
    if std::fs::read_to_string(saved).is_ok_and(|existing| existing == contents) {
        return Ok(());
    }
    let context = |e: std::io::Error| format!("couldn't save .env copy to {}: {e}", saved.display());
    if let Some(dir) = saved.parent() {
        std::fs::create_dir_all(dir).map_err(context)?;
    }
    let mut file = std::fs::OpenOptions::new()
        .write(true)
        .create(true)
        .truncate(true)
        .mode(0o600)
        .open(saved)
        .map_err(context)?;
    file.write_all(contents.as_bytes()).map_err(context)
}

/// Flat `KEY=VALUE` lines; blank lines and `#` comments skipped.
fn parse(contents: &str) -> Vec<(String, String)> {
    contents
        .lines()
        .map(str::trim)
        .filter(|line| !line.is_empty() && !line.starts_with('#'))
        .filter_map(|line| line.split_once('='))
        .map(|(key, value)| (key.trim().to_string(), value.trim().to_string()))
        .filter(|(key, _)| !key.is_empty())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scratch_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("mw-dotenv-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn parse_skips_comments_and_blanks_and_trims() {
        let pairs = parse("# note\n\n  A = 1 \nB=x=y\n=nokey\nnoequals\n");
        assert_eq!(pairs, vec![("A".into(), "1".into()), ("B".into(), "x=y".into())]);
    }

    // Regression: an app built from a since-deleted worktree lost its key.
    #[test]
    fn key_survives_the_build_checkout_being_deleted() {
        let dir = scratch_dir("survives");
        let checkout_env = dir.join("checkout/.env");
        let saved_env = dir.join("appdata/.env");
        std::fs::create_dir_all(checkout_env.parent().unwrap()).unwrap();
        std::fs::write(&checkout_env, "MW_TEST_SURVIVES_KEY=secret\n").unwrap();

        let first = load_from(&checkout_env, Some(&saved_env));
        assert!(first.mirror_error.is_none());
        assert_eq!(std::fs::read_to_string(&saved_env).unwrap(), "MW_TEST_SURVIVES_KEY=secret\n");
        let mode = std::os::unix::fs::PermissionsExt::mode(&std::fs::metadata(&saved_env).unwrap().permissions());
        assert_eq!(mode & 0o777, 0o600);

        std::fs::remove_dir_all(checkout_env.parent().unwrap()).unwrap();
        unsafe { std::env::remove_var("MW_TEST_SURVIVES_KEY") };
        let second = load_from(&checkout_env, Some(&saved_env));
        assert_eq!(second.sources, vec![saved_env.clone()]);
        assert_eq!(std::env::var("MW_TEST_SURVIVES_KEY").unwrap(), "secret");
    }

    #[test]
    fn checkout_env_wins_over_an_older_saved_copy() {
        let dir = scratch_dir("wins");
        let checkout_env = dir.join(".env");
        let saved_env = dir.join("appdata/.env");
        std::fs::create_dir_all(saved_env.parent().unwrap()).unwrap();
        std::fs::write(&saved_env, "MW_TEST_WINS_KEY=old\n").unwrap();
        std::fs::write(&checkout_env, "MW_TEST_WINS_KEY=new\n").unwrap();

        load_from(&checkout_env, Some(&saved_env));
        assert_eq!(std::env::var("MW_TEST_WINS_KEY").unwrap(), "new");
        assert_eq!(std::fs::read_to_string(&saved_env).unwrap(), "MW_TEST_WINS_KEY=new\n");
    }
}
