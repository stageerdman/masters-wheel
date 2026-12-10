// Every share, keyed like the storage ledger (Space id + record id), saved
// atomically after each step so a quit mid-step resumes where it stopped.

use std::collections::BTreeMap;
use std::path::Path;

use serde::{Deserialize, Serialize};

use super::model::Share;

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct ShareLedger {
    pub shares: BTreeMap<String, Share>,
}

impl ShareLedger {
    pub fn load(path: &Path) -> Result<Self, String> {
        match std::fs::read_to_string(path) {
            Ok(text) => serde_json::from_str(&text).map_err(|e| format!("parsing {}: {e}", path.display())),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(Self::default()),
            Err(e) => Err(format!("reading {}: {e}", path.display())),
        }
    }

    pub fn save(&self, path: &Path) -> Result<(), String> {
        crate::util::save_json_atomic(self, path)
    }
}
