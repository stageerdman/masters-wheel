// The gated tool: real notes/transcript/question-analysis/client-card
// content for one record.
// Permission is checked by mcp/permission.rs before any content is read
// at all — see that module for the tag/always-allow/ask-the-user logic.
//
// Text documents are paginated by *us*, in plain characters — not left to
// the Claude CLI's own "large tool output" fallback. That fallback writes
// oversized results to a file and tells the model to re-read it via the
// Read tool, but (a) this app disables built-in tools including Read, on
// purpose, to avoid ~20k tokens/reply of schema bloat (see assistant.rs),
// and (b) even with Read enabled, our JSON-encoded output puts the whole
// document on one giant line (real newlines become escaped `\n`), and
// Read truncates long lines — confirmed by hand: it silently capped a
// real transcript at its first ~2KB regardless. Paginating here sidesteps
// both problems: the model always gets exact, predictable chunks
// straight from this tool.

use std::path::Path;

use serde::{Deserialize, Serialize};

use crate::mcp::tools::record_lookup;

// Comfortably under the size where the CLI's own fallback persistence
// kicks in (observed to trigger around ~50KB combined output) — leaves
// headroom for meta/notes/analysis alongside one transcript chunk.
const DEFAULT_LIMIT: usize = 16_000;

#[derive(Debug, Deserialize, schemars::JsonSchema)]
pub struct GetPerformanceReviewInput {
    /// The record_id field from one of list_performance_reviews's results.
    pub record_id: String,
    /// Which parts to read — any of "meta", "notes", "transcript",
    /// "questions", "client_card". Omit to get all five.
    #[serde(default = "default_documents")]
    pub documents: Vec<String>,
    /// Character offset into each requested text document (notes/
    /// transcript/analysis — meta is never chunked) to start reading
    /// from. A long document comes back in bounded chunks: if a
    /// returned document's `has_more` is true, call again with
    /// offset = that document's own `offset + content.length` to
    /// continue reading from where it left off, and repeat until
    /// `has_more` is false.
    #[serde(default)]
    pub offset: usize,
    /// Max characters to return per text document this call.
    #[serde(default = "default_limit")]
    pub limit: usize,
}

fn default_documents() -> Vec<String> {
    vec!["meta".into(), "notes".into(), "transcript".into(), "questions".into(), "client_card".into()]
}

fn default_limit() -> usize {
    DEFAULT_LIMIT
}

#[derive(Debug, Serialize)]
pub struct DocumentSlice {
    pub content: String,
    pub offset: usize,
    pub total_length: usize,
    pub has_more: bool,
}

impl DocumentSlice {
    // Char-indexed, not byte-indexed, so a chunk boundary never lands
    // inside a multi-byte UTF-8 character — these transcripts are often
    // non-English (e.g. Czech diacritics).
    fn new(text: &str, offset: usize, limit: usize) -> Self {
        let total_length = text.chars().count();
        let start = offset.min(total_length);
        let end = start.saturating_add(limit).min(total_length);
        let content = text.chars().skip(start).take(end - start).collect();
        Self { content, offset: start, total_length, has_more: end < total_length }
    }
}

// One extracted question-the-salesperson-asked + the clean outcome of its
// answer — mirrors the shape TS writes to question_analysis.json (see
// src/lib/questionAnalysis/index.ts). Naturally bounded (a call has at
// most a few dozen questions), so unlike notes/transcript this is never
// char-paginated — same free pass `meta` already gets.
#[derive(Debug, Deserialize, Serialize)]
pub struct QuestionAnswerPair {
    pub question: String,
    pub answer: String,
    // The file on disk is written by TS (camelCase, see
    // src/lib/questionAnalysis/index.ts's QuestionAnswerPair) — read that
    // key on the way in, but keep this tool's own JSON output snake_case
    // like every other field here (has_more, total_length, etc.).
    #[serde(rename(deserialize = "timestampSeconds"))]
    pub timestamp_seconds: Option<f64>,
}

#[derive(Debug, Deserialize)]
struct QuestionAnalysisFile {
    pairs: Vec<QuestionAnswerPair>,
}

#[derive(Debug, Default, Serialize)]
pub struct PerformanceReviewContent {
    // The real folder name, which may differ from what the model sent
    // (see record_lookup.rs) — echoed back so follow-up chunk calls use it.
    pub record_id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub meta: Option<serde_json::Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notes: Option<DocumentSlice>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub transcript: Option<DocumentSlice>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub questions: Option<Vec<QuestionAnswerPair>>,
    // client_card.json as TS wrote it (see src/lib/clientCard/index.ts) —
    // seven short fields, naturally bounded, so passed through whole like
    // `meta` rather than re-modeled here.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub client_card: Option<serde_json::Value>,
}

// Best-effort title lookup for the permission prompt — falls back to the
// bare recordId (still meaningful; see list_performance_reviews.rs,
// record_id is a human-written "<date> <title>" folder name) if meta.json
// is missing or corrupt. Takes `root` explicitly (rather than resolving
// it internally via mcp::paths::records_root(), which reads an env var
// only ever set for the MCP subprocess) so a main-process caller like
// assistant.rs can pass the active Space's real records dir directly —
// same pattern list_performance_reviews::list() already uses, and for
// the same reason: the main process's own env never has that var set, so
// calling through the subprocess-only path here would silently fall back
// to the hardcoded Default Space.
pub fn title_for(root: &Path, record_id: &str) -> String {
    let Ok(text) = std::fs::read_to_string(root.join(record_id).join("meta.json")) else {
        return record_id.to_string();
    };
    serde_json::from_str::<serde_json::Value>(&text)
        .ok()
        .and_then(|value| value.get("title").and_then(|t| t.as_str()).map(str::to_string))
        .unwrap_or_else(|| record_id.to_string())
}

// Errors are model-facing text (server.rs returns them as the tool
// result): an unknown record or document name used to come back as a
// silent `{}`, which the model can't tell apart from an empty record.
pub fn read(
    root: &Path,
    record_id: &str,
    documents: &[String],
    offset: usize,
    limit: usize,
) -> Result<PerformanceReviewContent, String> {
    let documents = checked_documents(documents)?;
    let resolved_id = record_lookup::resolve(root, record_id).map_err(|error| error.to_string())?;
    let dir = root.join(&resolved_id);
    let mut out = PerformanceReviewContent { record_id: resolved_id, ..Default::default() };
    for document in &documents {
        match document.as_str() {
            "meta" => {
                out.meta = std::fs::read_to_string(dir.join("meta.json"))
                    .ok()
                    .and_then(|text| serde_json::from_str(&text).ok());
            }
            "notes" => {
                out.notes = std::fs::read_to_string(dir.join("user_notes.md"))
                    .ok()
                    .map(|text| DocumentSlice::new(&text, offset, limit));
            }
            "transcript" => {
                out.transcript = std::fs::read_to_string(dir.join("transcript.md"))
                    .ok()
                    .map(|text| DocumentSlice::new(&text, offset, limit));
            }
            "questions" => {
                out.questions = std::fs::read_to_string(dir.join("question_analysis.json"))
                    .ok()
                    .and_then(|text| serde_json::from_str::<QuestionAnalysisFile>(&text).ok())
                    .map(|file| file.pairs);
            }
            "client_card" => {
                out.client_card = std::fs::read_to_string(dir.join("client_card.json"))
                    .ok()
                    .and_then(|text| serde_json::from_str(&text).ok());
            }
            _ => unreachable!("checked_documents only lets known names through"),
        }
    }
    Ok(out)
}

// An empty list means "everything", same as leaving the field out.
fn checked_documents(documents: &[String]) -> Result<Vec<String>, String> {
    if documents.is_empty() {
        return Ok(default_documents());
    }
    let known = default_documents();
    match documents.iter().find(|name| !known.contains(name)) {
        Some(unknown) => Err(format!(
            "Unknown document \"{unknown}\". documents may contain any of: {}.",
            known.join(", ")
        )),
        None => Ok(documents.to_vec()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn root_with_record(name: &str) -> std::path::PathBuf {
        let root = std::env::temp_dir().join(format!("mw-get-review-{}-{name}", std::process::id()));
        let dir = root.join("2026-12-20 Recording 1.00.00\u{202F}PM");
        let _ = std::fs::remove_dir_all(&root);
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("meta.json"), r#"{"title":"Alina - Roleplay","date":"2026-12-20"}"#).unwrap();
        std::fs::write(dir.join("transcript.md"), "Speaker 1: Ahoj Alino.").unwrap();
        std::fs::write(dir.join("user_notes.md"), "Strong opener.").unwrap();
        root
    }

    #[test]
    fn title_passed_as_id_returns_the_whole_record() {
        let root = root_with_record("title");
        let content = read(&root, "Alina - Roleplay", &[], 0, DEFAULT_LIMIT).unwrap();
        assert_eq!(content.record_id, "2026-12-20 Recording 1.00.00\u{202F}PM");
        assert!(content.meta.is_some());
        assert_eq!(content.transcript.unwrap().content, "Speaker 1: Ahoj Alino.");
        assert_eq!(content.notes.unwrap().content, "Strong opener.");
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn unknown_document_name_is_an_error_not_an_empty_record() {
        let root = root_with_record("unknown-doc");
        let error = read(&root, "Alina - Roleplay", &["all".into()], 0, DEFAULT_LIMIT).unwrap_err();
        assert!(error.contains("transcript"));
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn missing_record_is_an_error_not_an_empty_record() {
        let root = root_with_record("missing");
        assert!(read(&root, "Somebody else", &[], 0, DEFAULT_LIMIT).is_err());
        let _ = std::fs::remove_dir_all(root);
    }
}
