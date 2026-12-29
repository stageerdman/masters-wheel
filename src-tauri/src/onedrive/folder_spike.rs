// LIGHT-STREAM spike, run by hand only: lists what OneDrive really holds in
// a few app-folder paths (name, id, size), to check that a lighter copy
// replaced its old original instead of sitting next to it.
//   SPIKE_FOLDERS="Coach/Performance Reviews/2026-12,Closer/Performance Reviews/2026-12" \
//     npm run test:rust -- folder_spike --ignored --nocapture
// Uses the real signed-in account from the Keychain.

use super::graph::{call, item_url, json, split_path};
use super::session::OneDriveSession;

#[test]
#[ignore]
fn folder_spike_list() {
    let folders = std::env::var("SPIKE_FOLDERS").expect("SPIKE_FOLDERS");
    let token = OneDriveSession::default().access_token().expect("token");
    for folder in folders.split(',') {
        let url = format!("{}/children?$select=name,id,size&$top=200", item_url(&split_path(folder).unwrap()));
        let listing = json(&call(&token, "GET", &url, None).unwrap()).expect(folder);
        println!("{folder}:");
        for item in listing["value"].as_array().into_iter().flatten() {
            println!("  {} | {} | {}", item["name"], item["id"], item["size"]);
        }
    }
}
