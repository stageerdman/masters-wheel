// Tauri commands for the Share control. Records are named by Space id +
// record id, like storage. All run on the blocking pool.

use tauri::{AppHandle, Manager};

use crate::onedrive::CommandError;
use crate::onedrive::commands::blocking;
use crate::storage::{StorageService, video_key};

use super::service::SharingService;
use super::status::{Account, ShareStatus, status};

fn read_status(app: &AppHandle, space_id: &str, record_id: &str) -> ShareStatus {
    let sharing = app.state::<SharingService>();
    let storage = app.state::<StorageService>();
    let (connected, signed_in) = storage.account();
    let facts = storage.video_facts(&video_key(space_id, record_id));
    status(sharing.share(space_id, record_id).as_ref(), Account { connected, signed_in }, facts.as_ref())
}

#[tauri::command]
pub async fn share_status(app: AppHandle, space_id: String, record_id: String) -> Result<ShareStatus, CommandError> {
    blocking(app, move |app| Ok(read_status(app, &space_id, &record_id))).await
}

// Not connected or signed out: nothing starts; the status says why.
#[tauri::command]
pub async fn share_start(app: AppHandle, space_id: String, record_id: String) -> Result<ShareStatus, CommandError> {
    blocking(app, move |app| {
        let current = read_status(app, &space_id, &record_id);
        if matches!(current.state, "notConnected" | "signedOut") {
            return Ok(current);
        }
        let key = video_key(&space_id, &record_id);
        log::info!(target: "sharing", "[{key}] share");
        app.state::<StorageService>().update(|engine| engine.request_convert(&key));
        app.state::<SharingService>().start(&space_id, &record_id);
        Ok(read_status(app, &space_id, &record_id))
    })
    .await
}

// `quiet`: Cancel before the link exists (reads as not shared at once).
#[tauri::command]
pub async fn share_stop(app: AppHandle, space_id: String, record_id: String, quiet: bool) -> Result<ShareStatus, CommandError> {
    blocking(app, move |app| {
        log::info!(target: "sharing", "[{}] stop (quiet: {quiet})", video_key(&space_id, &record_id));
        app.state::<SharingService>().stop(&space_id, &record_id, quiet);
        Ok(read_status(app, &space_id, &record_id))
    })
    .await
}

// Called after the app writes a record file; live pages re-check theirs.
#[tauri::command]
pub async fn share_touch(app: AppHandle) -> Result<(), CommandError> {
    blocking(app, |app| {
        app.state::<SharingService>().touch();
        Ok(())
    })
    .await
}
