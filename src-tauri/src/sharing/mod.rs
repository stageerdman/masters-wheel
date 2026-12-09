// Sharing a Performance Review as a public read-only page at
// mw.erdman.xyz/page/<id> (updates/2026-12-10 SHARE-VIDEO - OPEN/).
//   model.rs    - Share and its phases
//   ledger.rs   - every share, saved in <app data>/sharing/shares.json
//   snapshot.rs - record folder -> what the page shows, plus its hash
//   links.rs    - anonymous OneDrive view links (trait + Graph)
//   host.rs     - the public page host (trait + the Worker over curl)
//   engine.rs   - the rules: one step of one share
//   status.rs   - what the Share control reads
//   service.rs  - the worker thread
//   commands.rs - Tauri commands
// The Worker itself lives in web/share/.

pub mod commands;
mod engine;
mod host;
mod ledger;
mod links;
mod model;
pub mod service;
mod snapshot;
mod status;

#[cfg(test)]
mod engine_tests;

pub use service::SharingService;
