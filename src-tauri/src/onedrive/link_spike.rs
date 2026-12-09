// SHARE-VIDEO phase 0 spike, run by hand only:
//   SPIKE_ITEM=<item id> npm run test:rust -- link_spike --ignored --nocapture
// Uses the real signed-in account from the Keychain. Writes what it learns
// to the update folder's spike/ for the node half (anonymous checks).

use std::path::PathBuf;

use super::link;
use super::session::OneDriveSession;

fn out_dir() -> PathBuf {
    let root = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("..");
    root.join("updates/2026-12-10 SHARE-VIDEO - OPEN/spike")
}

#[test]
#[ignore]
fn link_spike_create() {
    let item = std::env::var("SPIKE_ITEM").expect("SPIKE_ITEM");
    let token = OneDriveSession::default().access_token().expect("token");
    let result = link::create_view_link(&token, &item);
    println!("createLink: {result:?}");
    let created = result.expect("createLink");
    let json = serde_json::json!({ "itemId": item, "permissionId": created.permission_id, "url": created.url });
    std::fs::create_dir_all(out_dir()).unwrap();
    std::fs::write(out_dir().join("link.json"), json.to_string()).unwrap();
}

#[test]
#[ignore]
fn link_spike_delete() {
    let saved: serde_json::Value =
        serde_json::from_str(&std::fs::read_to_string(out_dir().join("link.json")).unwrap()).unwrap();
    let token = OneDriveSession::default().access_token().expect("token");
    let item = saved["itemId"].as_str().unwrap();
    let permission = saved["permissionId"].as_str().unwrap();
    println!("delete: {:?}", link::delete_permission(&token, item, permission));
}
