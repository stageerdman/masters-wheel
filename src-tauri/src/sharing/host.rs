// The public page host (the mw.erdman.xyz Worker, web/share/), as a trait
// so the engine is tested against a fake. The publish key goes to curl on
// stdin inside its config, never in argv (see onedrive/curl.rs).

use std::path::Path;

use serde_json::{Value, json};

use crate::onedrive::curl::{self, HttpRequest};

pub const BASE_URL: &str = "https://mw.erdman.xyz";

#[derive(Debug, Clone, PartialEq)]
pub enum HostError {
    Offline(String),
    // The publish key is missing or wrong.
    Unauthorized,
    // The page is gone (PUT on a stopped page).
    NotFound,
    Other(String),
}

pub trait PageHost: Send + Sync {
    // Returns the new page id.
    fn create(&self, snapshot: &Value, link_url: &str) -> Result<String, HostError>;
    fn update(&self, page_id: &str, snapshot: &Value, link_url: &str) -> Result<(), HostError>;
    // Already gone counts as done.
    fn delete(&self, page_id: &str) -> Result<(), HostError>;
}

pub fn page_url(page_id: &str) -> String {
    format!("{BASE_URL}/page/{page_id}")
}

pub struct WorkerHost {
    pub key: Option<String>,
}

// MW_SHARE_PUBLISH_KEY, else <app data>/sharing/publish-key (made once at
// setup; see updates/2026-12-10 SHARE-VIDEO - OPEN/wiki.md).
pub fn load_key(data_dir: &Path) -> Option<String> {
    let from_env = std::env::var("MW_SHARE_PUBLISH_KEY").ok();
    let from_file = || std::fs::read_to_string(data_dir.join("sharing").join("publish-key")).ok();
    from_env.or_else(from_file).map(|k| k.trim().to_string()).filter(|k| !k.is_empty())
}

impl WorkerHost {
    fn send(&self, method: &str, path: &str, body: Option<&str>) -> Result<curl::HttpResponse, HostError> {
        let key = self.key.as_deref().ok_or(HostError::Unauthorized)?;
        let mut headers = vec![format!("Authorization: Bearer {key}")];
        if body.is_some() {
            headers.push("Content-Type: application/json".into());
        }
        let url = format!("{BASE_URL}{path}");
        let response = curl::send(&HttpRequest { method, url: &url, headers, body, ..Default::default() })
            .map_err(|e| HostError::Offline(e.to_string()))?;
        match response.status {
            401 => Err(HostError::Unauthorized),
            404 => Err(HostError::NotFound),
            _ if response.is_success() => Ok(response),
            status => Err(HostError::Other(format!("{method} {path}: {status} {}", response.body.trim()))),
        }
    }
}

fn body(snapshot: &Value, link_url: &str) -> String {
    json!({ "snapshot": snapshot, "linkUrl": link_url }).to_string()
}

impl PageHost for WorkerHost {
    fn create(&self, snapshot: &Value, link_url: &str) -> Result<String, HostError> {
        let response = self.send("POST", "/api/pages", Some(&body(snapshot, link_url)))?;
        serde_json::from_str::<Value>(&response.body)
            .ok()
            .and_then(|v| v.get("id")?.as_str().map(str::to_string))
            .ok_or_else(|| HostError::Other(format!("no page id in {:?}", response.body)))
    }

    fn update(&self, page_id: &str, snapshot: &Value, link_url: &str) -> Result<(), HostError> {
        self.send("PUT", &format!("/api/pages/{page_id}"), Some(&body(snapshot, link_url))).map(drop)
    }

    fn delete(&self, page_id: &str) -> Result<(), HostError> {
        match self.send("DELETE", &format!("/api/pages/{page_id}"), None) {
            Ok(_) | Err(HostError::NotFound) => Ok(()),
            Err(e) => Err(e),
        }
    }
}
