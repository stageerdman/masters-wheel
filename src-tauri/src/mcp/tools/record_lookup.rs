// Turns the record_id the model sends into the real folder on disk.
//
// The id is a folder name made from the original video file name (see
// src/lib/records/index.ts's slugify), so it can hold characters the model
// can't echo back byte-for-byte: U+202F/U+00A0 spaces from macOS file
// names, decomposed (NFD) diacritics from Finder, en dashes. The model
// also sometimes sends the title it was shown instead of the id. Joining
// that straight onto the root used to miss the folder and read nothing —
// the "empty record" bug (see updates/2026-12-22 AI-RECORD-LOOKUP).
// The exact folder always wins; the forgiving match only runs on a miss,
// and only accepts a single unambiguous hit.

use std::fmt;
use std::path::Path;

use unicode_normalization::UnicodeNormalization;

use crate::mcp::tools::list_performance_reviews;

#[derive(Debug, PartialEq)]
pub enum LookupError {
    NotFound { requested: String },
    Ambiguous { requested: String, matches: Vec<String> },
}

// Written for the model: it reads this as the tool result and should be
// able to recover on its own.
impl fmt::Display for LookupError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotFound { requested } => write!(
                f,
                "No Performance Review record has record_id \"{requested}\". Call list_performance_reviews (or search_performance_reviews) and pass a record_id exactly as it returns it."
            ),
            Self::Ambiguous { requested, matches } => write!(
                f,
                "\"{requested}\" matches more than one record: {}. Call get_performance_review again with one of these record_ids.",
                matches.iter().map(|id| format!("\"{id}\"")).collect::<Vec<_>>().join(", ")
            ),
        }
    }
}

/// The real folder name for `requested` under `root`.
// Always answers with the folder's own spelling, never the model's — APFS
// would open a case- or NFD-different path too, but the id is also used
// as the chat tag key (permission::mark_read), which must match exactly.
pub fn resolve(root: &Path, requested: &str) -> Result<String, LookupError> {
    let reviews = list_performance_reviews::list(root);
    if reviews.iter().any(|review| review.record_id == requested) {
        return Ok(requested.to_string());
    }
    let wanted = match_key(requested);
    let matches: Vec<String> = reviews
        .into_iter()
        .filter(|review| {
            [review.record_id.clone(), review.title.clone(), format!("{} {}", review.date, review.title)]
                .iter()
                .any(|candidate| match_key(candidate) == wanted)
        })
        .map(|review| review.record_id)
        .collect();
    match matches.len() {
        1 => Ok(matches.into_iter().next().unwrap_or_default()),
        // A folder with no readable meta.json isn't in the list, but its
        // notes/transcript may still be there.
        0 if !requested.is_empty() && root.join(requested).is_dir() => Ok(requested.to_string()),
        0 => Err(LookupError::NotFound { requested: requested.to_string() }),
        _ => Err(LookupError::Ambiguous { requested: requested.to_string(), matches }),
    }
}

// Two names that look the same to a person get the same key.
fn match_key(name: &str) -> String {
    let unified: String = name
        .nfc()
        .map(|ch| match ch {
            '\u{2010}'..='\u{2015}' | '\u{2212}' => '-',
            '\u{2018}' | '\u{2019}' => '\'',
            '\u{201C}' | '\u{201D}' => '"',
            other => other,
        })
        .collect();
    unified.split_whitespace().collect::<Vec<_>>().join(" ").to_lowercase()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    struct TempRoot(PathBuf);

    impl TempRoot {
        fn new(name: &str) -> Self {
            let dir = std::env::temp_dir().join(format!("mw-record-lookup-{}-{name}", std::process::id()));
            let _ = std::fs::remove_dir_all(&dir);
            std::fs::create_dir_all(&dir).unwrap();
            Self(dir)
        }

        fn add(&self, id: &str, title: &str, date: &str) -> &Self {
            let dir = self.0.join(id);
            std::fs::create_dir_all(&dir).unwrap();
            let meta = serde_json::json!({ "title": title, "date": date });
            std::fs::write(dir.join("meta.json"), meta.to_string()).unwrap();
            self
        }
    }

    impl Drop for TempRoot {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn exact_folder_name_resolves_to_itself() {
        let root = TempRoot::new("exact");
        root.add("2026-12-20 Alina Roleplay", "Alina - Roleplay", "2026-12-20");
        assert_eq!(resolve(&root.0, "2026-12-20 Alina Roleplay"), Ok("2026-12-20 Alina Roleplay".into()));
    }

    #[test]
    fn narrow_no_break_space_in_folder_matches_plain_space() {
        let root = TempRoot::new("nnbsp");
        let id = "2026-12-20 Recording at 1.00.00\u{202F}PM";
        root.add(id, "Alina - Roleplay", "2026-12-20");
        assert_eq!(resolve(&root.0, "2026-12-20 Recording at 1.00.00 PM"), Ok(id.into()));
    }

    // The real "Alina - Roleplay" folder: a Google Drive export name with a
    // no-break space before the en dash, which the chat tag stored as a
    // plain space.
    #[test]
    fn no_break_space_before_en_dash_matches_plain_space() {
        let root = TempRoot::new("nbsp-dash");
        let id = "2026-12-21 RolePlay   DealMakers   2026\u{29F8}12\u{29F8}18 18 34 CET\u{00A0}\u{2013} Recording [1d3F]";
        root.add(id, "Alina - Roleplay", "2026-12-21");
        let as_tagged = "2026-12-21 RolePlay   DealMakers   2026\u{29F8}12\u{29F8}18 18 34 CET \u{2013} Recording [1d3F]";
        assert_eq!(resolve(&root.0, as_tagged), Ok(id.into()));
    }

    #[test]
    fn decomposed_diacritics_match_composed() {
        let root = TempRoot::new("nfd");
        let id = "2026-12-20 Ali\u{0301}na Roleplay";
        root.add(id, "Alína", "2026-12-20");
        assert_eq!(resolve(&root.0, "2026-12-20 Al\u{00ED}na roleplay"), Ok(id.into()));
    }

    #[test]
    fn en_dash_and_double_space_match_plain_dash() {
        let root = TempRoot::new("dash");
        let id = "2026-12-20 Alina \u{2013}  Roleplay";
        root.add(id, "x", "2026-12-20");
        assert_eq!(resolve(&root.0, "2026-12-20 Alina - Roleplay"), Ok(id.into()));
    }

    #[test]
    fn title_or_date_plus_title_finds_the_record() {
        let root = TempRoot::new("title");
        root.add("2026-12-20 zoom_0042", "Alina - Roleplay", "2026-12-20");
        assert_eq!(resolve(&root.0, "Alina - Roleplay"), Ok("2026-12-20 zoom_0042".into()));
        assert_eq!(resolve(&root.0, "2026-12-20 Alina - Roleplay"), Ok("2026-12-20 zoom_0042".into()));
    }

    #[test]
    fn shared_title_is_ambiguous_not_a_guess() {
        let root = TempRoot::new("ambiguous");
        root.add("a", "Roleplay", "2026-12-01").add("b", "Roleplay", "2026-12-02");
        assert!(matches!(resolve(&root.0, "Roleplay"), Err(LookupError::Ambiguous { matches, .. }) if matches.len() == 2));
    }

    #[test]
    fn unknown_record_is_a_clear_error() {
        let root = TempRoot::new("missing");
        root.add("a", "Roleplay", "2026-12-01");
        let error = resolve(&root.0, "Nobody").unwrap_err();
        assert!(error.to_string().contains("list_performance_reviews"));
    }
}
