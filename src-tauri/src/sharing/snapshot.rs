// What a shared page shows: the record's own files, raw, parsed on the page
// by the same TS parsers the app uses (src/lib/sharing/snapshot.ts). Not
// published: ai_analysis.md, chats, agents, paths, storage state, and the
// Space settings beyond the scorecard criteria names.

use std::path::Path;

use serde_json::{Value, json};
use sha2::{Digest, Sha256};

// Bump when the shape changes; the page reads older versions too.
pub const VERSION: u32 = 1;

const FILES: [(&str, &str); 7] = [
    ("meta", "meta.json"),
    ("notes", "user_notes.md"),
    ("transcript", "transcript.md"),
    ("scorecard", "scorecard.json"),
    ("questionAnalysis", "question_analysis.json"),
    ("clientCard", "client_card.json"),
    ("victoryWall", "victory_wall.json"),
];

pub struct Snapshot {
    // Everything but `publishedAt`, so the hash only changes with content.
    pub hash: String,
    content: Value,
}

impl Snapshot {
    // `publishedAt` (Unix ms) is what the page compares to know it changed.
    pub fn with_published_at_ms(&self, published_at: u64) -> Value {
        let mut value = self.content.clone();
        value["publishedAt"] = json!(published_at);
        value
    }
}

pub fn build(record_dir: &Path, space_dir: &Path, file_name: &str, size: u64) -> Snapshot {
    let mut files = serde_json::Map::new();
    for (key, name) in FILES {
        files.insert(key.into(), std::fs::read_to_string(record_dir.join(name)).map_or(Value::Null, Value::String));
    }
    let content = json!({
        "version": VERSION,
        "files": files,
        "criteria": criteria_names(space_dir),
        "video": { "fileName": file_name, "size": size },
    });
    let hash = format!("{:x}", Sha256::digest(content.to_string().as_bytes()));
    Snapshot { hash, content }
}

// [{id, name}] from the Space's settings.json; null when it has none (the
// page then uses the app's default criteria). Prompts stay private.
fn criteria_names(space_dir: &Path) -> Value {
    let Ok(text) = std::fs::read_to_string(space_dir.join("settings.json")) else { return Value::Null };
    let Ok(settings) = serde_json::from_str::<Value>(&text) else { return Value::Null };
    let Some(list) = settings.get("scorecardCriteria").and_then(Value::as_array) else { return Value::Null };
    let names: Vec<Value> = list
        .iter()
        .filter_map(|c| Some(json!({ "id": c.get("id")?.as_str()?, "name": c.get("name").and_then(Value::as_str).unwrap_or("") })))
        .collect();
    Value::Array(names)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::storage::testdir::TestDir;

    fn record(dir: &TestDir) {
        dir.write("Acme/records/r1/meta.json", r#"{"title":"Call","date":"2026-12-10"}"#);
        dir.write("Acme/records/r1/user_notes.md", "Good opener");
        dir.write("Acme/records/r1/ai_analysis.md", "PRIVATE");
        dir.write(
            "Acme/settings.json",
            r#"{"businessDescription":"PRIVATE","scorecardCriteria":[{"id":"a","name":"Opening","prompt":"PRIVATE"}]}"#,
        );
    }

    fn snap(dir: &TestDir) -> Snapshot {
        build(&dir.path().join("Acme/records/r1"), &dir.path().join("Acme"), "hero.mov", 42)
    }

    #[test]
    fn the_snapshot_holds_the_record_files_raw_and_nothing_private() {
        let dir = TestDir::new("snapshot-files");
        record(&dir);
        let value = snap(&dir).with_published_at_ms(1_796_000_000_000);
        assert_eq!(value["files"]["notes"], "Good opener");
        assert_eq!(value["files"]["transcript"], Value::Null);
        assert_eq!(value["criteria"], json!([{ "id": "a", "name": "Opening" }]));
        assert_eq!(value["video"], json!({ "fileName": "hero.mov", "size": 42 }));
        assert_eq!(value["publishedAt"], 1_796_000_000_000u64);
        assert!(!value.to_string().contains("PRIVATE"));
    }

    #[test]
    fn the_hash_changes_with_content_only() {
        let dir = TestDir::new("snapshot-hash");
        record(&dir);
        let first = snap(&dir).hash;
        assert_eq!(snap(&dir).hash, first, "nothing changed");
        dir.write("Acme/records/r1/user_notes.md", "Good opener, weak close");
        assert_ne!(snap(&dir).hash, first);
    }

    #[test]
    fn missing_settings_send_no_criteria() {
        let dir = TestDir::new("snapshot-no-settings");
        dir.write("Acme/records/r1/meta.json", "{}");
        assert_eq!(snap(&dir).with_published_at_ms(1)["criteria"], Value::Null);
    }
}
