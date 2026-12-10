// Anonymous "anyone with the link can view" sharing links on OneDrive
// items, for shared Performance Review pages. The link URL goes to the
// public page host; the permission id stays on this Mac so the link can be
// deleted again.

use super::error::OneDriveError;
use super::graph::{call, graph_error, item_id_url, json};

#[derive(Debug, Clone, PartialEq)]
pub struct ViewLink {
    pub permission_id: String,
    pub url: String,
}

pub fn create_view_link(token: &str, item_id: &str) -> Result<ViewLink, OneDriveError> {
    let body = r#"{"type":"view","scope":"anonymous"}"#;
    let response = call(token, "POST", &format!("{}/createLink", item_id_url(item_id)), Some(body))?;
    parse_link(&json(&response).map_err(|e| e.context("creating a share link"))?)
}

// Already gone counts as done.
pub fn delete_permission(token: &str, item_id: &str, permission_id: &str) -> Result<(), OneDriveError> {
    let url = format!("{}/permissions/{}", item_id_url(item_id), safe_id(permission_id));
    let response = call(token, "DELETE", &url, None)?;
    if response.is_success() || response.status == 404 {
        return Ok(());
    }
    Err(graph_error(&response).context("deleting a share link"))
}

fn parse_link(value: &serde_json::Value) -> Result<ViewLink, OneDriveError> {
    let text = |pointer: &str| value.pointer(pointer).and_then(|v| v.as_str()).map(str::to_string);
    let permission_id = text("/id").ok_or_else(|| OneDriveError::Internal("share link without an id".into()))?;
    let url = text("/link/webUrl").ok_or_else(|| OneDriveError::Internal("share link without a URL".into()))?;
    Ok(ViewLink { permission_id, url })
}

// Permission ids are opaque base64-ish strings; keep them inside the path.
fn safe_id(id: &str) -> String {
    id.chars().filter(|c| c.is_ascii_alphanumeric() || matches!(c, '!' | '-' | '_' | '=')).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_created_link_gives_its_permission_id_and_url() {
        let reply = serde_json::json!({
            "id": "aTowIy5m",
            "roles": ["read"],
            "link": { "type": "view", "scope": "anonymous", "webUrl": "https://1drv.ms/v/c/abc/xyz" }
        });
        assert_eq!(
            parse_link(&reply).unwrap(),
            ViewLink { permission_id: "aTowIy5m".into(), url: "https://1drv.ms/v/c/abc/xyz".into() }
        );
    }

    #[test]
    fn a_reply_without_a_url_is_an_error() {
        assert!(parse_link(&serde_json::json!({ "id": "p" })).is_err());
    }

    #[test]
    fn permission_ids_cannot_escape_the_path() {
        assert_eq!(safe_id("aTow/../x?y=1"), "aTowxy=1");
    }
}
