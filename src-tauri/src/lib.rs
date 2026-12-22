mod assistant;
mod avatar;
mod claude_cli;
mod dotenv;
mod knowledge;
// pub for examples/media_server.rs (the FIX-LAGGING stress harness).
pub mod media_server;
pub mod mcp;
mod onedrive;
mod rnnoise;
mod roleplay;
mod sharing;
mod spaces;
mod storage;
mod transcode;
mod transcribe;
mod util;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let dotenv = dotenv::load();
  tauri::Builder::default()
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_opener::init())
    .plugin(tauri_plugin_clipboard_manager::init())
    .manage(transcribe::TranscribeJobs::default())
    .manage(onedrive::OneDriveSession::default())
    .invoke_handler(tauri::generate_handler![
      transcribe::probe_audio_tracks,
      transcribe::generate_transcript,
      transcribe::generate_voice_transcript,
      transcribe::cancel_generate_transcript,
      assistant::ask_agent,
      assistant::name_chat,
      assistant::debug_log,
      claude_cli::run_claude_once,
      knowledge::commands::ingest_knowledge_file,
      knowledge::commands::remove_knowledge_file,
      avatar::read_image_as_data_url,
      mcp::bridge::sync_mcp_tags,
      onedrive::commands::onedrive_connect,
      onedrive::commands::onedrive_cancel_connect,
      onedrive::commands::onedrive_show_folder,
      onedrive::commands::onedrive_ensure_folder,
      onedrive::commands::onedrive_read_text,
      onedrive::commands::onedrive_write_text,
      roleplay::generate_setup_reply,
      roleplay::generate_persona,
      roleplay::generate_roleplay_turn,
      roleplay::generate_session_adjustment,
      roleplay::generate_insight,
      storage::commands::storage_overview,
      storage::commands::storage_preview_switch,
      storage::commands::storage_set_mode,
      storage::commands::storage_video_opened,
      storage::commands::storage_video_closed,
      storage::commands::storage_video_removed,
      storage::commands::storage_wake,
      storage::commands::storage_retry_unreadable,
      storage::commands::storage_ensure_local,
      storage::commands::storage_disconnect,
      storage::commands::storage_stop_disconnect,
      sharing::commands::share_status,
      sharing::commands::share_start,
      sharing::commands::share_stop,
      sharing::commands::share_touch,
      spaces::migrate_legacy_data_to_default_space,
      spaces::switch_space_media_root,
      transcode::transcode_to_mp4
    ])
    .setup(move |app| {
      // Release builds log too: a stalled upload must leave a trail. The
      // file sits in the app data folder (logs/), next to the ledger.
      let mut logger = tauri_plugin_log::Builder::default()
        .level(log::LevelFilter::Info)
        .max_file_size(5_000_000)
        .rotation_strategy(tauri_plugin_log::RotationStrategy::KeepOne);
      if let Ok(data_dir) = app.path().app_data_dir() {
        let folder = tauri_plugin_log::TargetKind::Folder { path: data_dir.join("logs"), file_name: Some("app".into()) };
        logger = logger.target(tauri_plugin_log::Target::new(folder));
      }
      app.handle().plugin(logger.build())?;
      log::info!("build: commit {}", env!("BUILD_COMMIT"));
      log::info!("dotenv: loaded {:?}", dotenv.sources);
      if let Some(error) = &dotenv.mirror_error {
        log::warn!("dotenv: {error}");
      }
      if let Ok(documents) = app.path().document_dir() {
        // Guesses "Default" as the initial root — correct on every
        // launch except the rare case where the user's last-active Space
        // wasn't Default, and even then only until the frontend mounts
        // and calls switch_space_media_root with the real active Space
        // moments later (src/lib/spaces/context.tsx's init effect), well
        // before anything could actually request a video.
        let wheel_root = documents.join("Master's Wheel");
        let initial_root = wheel_root.join("Default").join("records");
        let media = media_server::spawn(initial_root);
        if let Ok(data_dir) = app.path().app_data_dir() {
          let storage = storage::StorageService::spawn(app.handle().clone(), wheel_root, data_dir.clone());
          let (streams, handle) = (storage.clone(), app.handle().clone());
          media.set_cloud_fallback(std::sync::Arc::new(move |path| {
            streams.stream_url_for_path(path, &handle.state::<onedrive::OneDriveSession>())
          }));
          app.manage(storage);
          app.manage(sharing::SharingService::spawn(app.handle().clone(), data_dir));
        }
        app.manage(media);
      }
      app.manage(mcp::bridge::spawn(app.handle().clone()));
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
