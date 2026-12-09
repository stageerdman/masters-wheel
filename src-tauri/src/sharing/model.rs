// One shared Performance Review and what the engine needs to know about
// its video. Kept in <app data>/sharing/shares.json, never in the record,
// so the share state is never published itself.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Phase {
    // The video isn't in OneDrive yet; the storage engine is uploading it.
    WaitingForUpload,
    Linking,
    Publishing,
    Live,
    // Page first, then the OneDrive link, then the share is dropped.
    Stopping,
    Failed,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Share {
    pub space_id: String,
    pub record_id: String,
    pub phase: Phase,
    pub page_id: Option<String>,
    pub page_url: Option<String>,
    // The OneDrive item the link was made on, its permission and URL.
    pub item_id: Option<String>,
    pub permission_id: Option<String>,
    pub link_url: Option<String>,
    // Hash of the last snapshot the page host accepted.
    pub last_hash: Option<String>,
    // Why it's waiting or failed, e.g. "offline", "signedOut", or a sentence.
    pub reason: Option<String>,
    // Unix seconds; nothing is tried before this.
    pub retry_at: u64,
    // Cancelled before it went live: cleans up quietly, reads as not shared.
    #[serde(default)]
    pub quiet: bool,
}

impl Share {
    pub fn new(space_id: &str, record_id: &str) -> Self {
        Self {
            space_id: space_id.into(),
            record_id: record_id.into(),
            phase: Phase::WaitingForUpload,
            page_id: None,
            page_url: None,
            item_id: None,
            permission_id: None,
            link_url: None,
            last_hash: None,
            reason: None,
            retry_at: 0,
            quiet: false,
        }
    }
}

pub use crate::storage::VideoFacts;
