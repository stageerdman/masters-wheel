// The sharing worker: one thread that moves every share forward with
// engine::step, saves after each step, and tells the webview
// ("sharing://changed"). Live pages are re-checked after a touch (a
// record file was written), at startup, and every 5 minutes as a safety
// net for writes from elsewhere. Network calls run without the ledger
// lock, so commands never wait on OneDrive or the page host.

use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Condvar, Mutex, MutexGuard};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use tauri::{AppHandle, Emitter, Manager};

use crate::onedrive::OneDriveSession;
use crate::storage::{StorageService, video_key};

use super::engine::{World, step};
use super::host::{WorkerHost, load_key};
use super::ledger::ShareLedger;
use super::links::GraphLinks;
use super::model::{Phase, Share, VideoFacts};

pub const CHANGED_EVENT: &str = "sharing://changed";
const LIVE_CHECK_EVERY: Duration = Duration::from_secs(5 * 60);
// While a share is on its way, look again often (upload progress, retries).
const BUSY_WAIT: Duration = Duration::from_secs(10);
const STEPS_PER_PASS: usize = 6;

struct Inner {
    ledger: Mutex<ShareLedger>,
    path: PathBuf,
    poked: Mutex<bool>,
    wake: Condvar,
    check_live: AtomicBool,
    changed: Box<dyn Fn() + Send + Sync>,
}

#[derive(Clone)]
pub struct SharingService(Arc<Inner>);

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64)
}

impl SharingService {
    pub fn spawn(app: AppHandle, data_dir: PathBuf) -> Self {
        let path = data_dir.join("sharing").join("shares.json");
        let ledger = ShareLedger::load(&path).unwrap_or_else(|e| {
            log::warn!(target: "sharing", "[start] {e}; starting with no shares");
            ShareLedger::default()
        });
        let emitter = app.clone();
        let changed = move || {
            if let Err(e) = emitter.emit(CHANGED_EVENT, ()) {
                log::warn!(target: "sharing", "[changed] {e}");
            }
        };
        let service = Self::new(ledger, path, Box::new(changed));
        let worker = service.clone();
        let host = WorkerHost { key: load_key(&data_dir) };
        if host.key.is_none() {
            log::warn!(target: "sharing", "[start] no publish key; sharing will fail until one is set");
        }
        std::thread::Builder::new()
            .name("sharing".into())
            .spawn(move || worker.run(&app, &host))
            .expect("spawn the sharing worker");
        service
    }

    pub(super) fn new(ledger: ShareLedger, path: PathBuf, changed: Box<dyn Fn() + Send + Sync>) -> Self {
        Self(Arc::new(Inner {
            ledger: Mutex::new(ledger),
            path,
            poked: Mutex::new(false),
            wake: Condvar::new(),
            check_live: AtomicBool::new(true),
            changed,
        }))
    }

    pub fn share(&self, space_id: &str, record_id: &str) -> Option<Share> {
        self.ledger().shares.get(&video_key(space_id, record_id)).cloned()
    }

    // Share (or try again after a failure, or take back a cancel). Keeps
    // any link or page it already has, so nothing is orphaned.
    pub fn start(&self, space_id: &str, record_id: &str) {
        self.change(|ledger| {
            let share = ledger.shares.entry(video_key(space_id, record_id)).or_insert_with(|| Share::new(space_id, record_id));
            if share.quiet || share.phase == Phase::Failed {
                share.quiet = false;
                share.reason = None;
                share.retry_at = 0;
                share.phase = if share.link_url.is_some() { Phase::Publishing } else { Phase::WaitingForUpload };
            }
        });
    }

    // Stop sharing (after the confirm), or cancel one not live yet (quiet:
    // it reads as not shared at once while it cleans up).
    pub fn stop(&self, space_id: &str, record_id: &str, quiet: bool) {
        self.change(|ledger| {
            if let Some(share) = ledger.shares.get_mut(&video_key(space_id, record_id)) {
                share.phase = Phase::Stopping;
                share.quiet = quiet;
                share.retry_at = 0;
            }
        });
    }

    // Deleting a record or its video, or disconnecting OneDrive.
    pub fn stop_where(&self, matches: impl Fn(&Share) -> bool) {
        self.change(|ledger| {
            for share in ledger.shares.values_mut().filter(|s| matches(s)) {
                share.phase = Phase::Stopping;
                share.retry_at = 0;
            }
        });
    }

    // A record file was written: live pages compare their snapshot again.
    pub fn touch(&self) {
        self.0.check_live.store(true, Ordering::SeqCst);
        self.poke();
    }

    fn change(&self, edit: impl FnOnce(&mut ShareLedger)) {
        edit(&mut self.ledger());
        self.save();
        (self.0.changed)();
        self.poke();
    }

    fn poke(&self) {
        *self.0.poked.lock().expect("sharing poke mutex") = true;
        self.0.wake.notify_all();
    }

    fn ledger(&self) -> MutexGuard<'_, ShareLedger> {
        self.0.ledger.lock().expect("sharing ledger mutex poisoned")
    }

    fn save(&self) {
        if let Err(e) = self.ledger().save(&self.0.path) {
            log::error!(target: "sharing", "[save] {e}");
        }
    }

    fn run(&self, app: &AppHandle, host: &WorkerHost) {
        let session = app.state::<OneDriveSession>();
        let links = GraphLinks { session: &session };
        let storage = app.state::<StorageService>();
        self.convert_shared_videos(&storage);
        let mut last_live_check = Instant::now();
        loop {
            let check_live = self.0.check_live.swap(false, Ordering::SeqCst) || last_live_check.elapsed() >= LIVE_CHECK_EVERY;
            if check_live {
                last_live_check = Instant::now();
            }
            let now = crate::storage::service::unix_now();
            let world = World { links: &links, host, now, now_ms: now_ms() };
            let busy = self.pass(&world, &|key| storage.video_facts(key), check_live);
            self.idle(if busy { BUSY_WAIT } else { LIVE_CHECK_EVERY });
        }
    }

    // Shares made before lighter copies existed point at old originals:
    // ask storage to replace those (it skips videos already light).
    fn convert_shared_videos(&self, storage: &StorageService) {
        let keys: Vec<String> = self.ledger().shares.keys().cloned().collect();
        if !keys.is_empty() {
            storage.update(|engine| keys.iter().for_each(|key| engine.request_convert(key)));
        }
    }

    // One pass over every share that's due. True while any share is still
    // on its way (so the worker looks again soon).
    pub(super) fn pass(&self, world: &World, facts: &dyn Fn(&str) -> Option<VideoFacts>, check_live: bool) -> bool {
        let due: Vec<(String, Share)> = self
            .ledger()
            .shares
            .iter()
            .filter(|(_, s)| s.retry_at <= world.now && s.phase != Phase::Failed && (s.phase != Phase::Live || check_live))
            .map(|(k, s)| (k.clone(), s.clone()))
            .collect();
        let mut any_change = false;
        for (key, before) in due {
            let after = run_steps(&before, facts(&key).as_ref(), world);
            if after.as_ref() != Some(&before) {
                self.apply(&key, &before, after);
                any_change = true;
            }
        }
        if any_change {
            self.save();
        }
        let busy = self.ledger().shares.values().any(|s| !matches!(s.phase, Phase::Live | Phase::Failed));
        // Upload progress moves without a step; the control re-reads it.
        if any_change || busy {
            (self.0.changed)();
        }
        busy
    }

    // Writes a step's result back. If a command changed the share while
    // the step ran (e.g. Stop during Linking), keep the command's phase but
    // take the step's link and page, so neither is ever lost.
    pub(super) fn apply(&self, key: &str, before: &Share, after: Option<Share>) {
        let mut ledger = self.ledger();
        let Some(current) = ledger.shares.get_mut(key) else { return };
        if current == before {
            match after {
                Some(share) => *current = share,
                None => {
                    ledger.shares.remove(key);
                    log::info!(target: "sharing", "[{key}] stopped");
                }
            }
            return;
        }
        let gone = Share::new(&before.space_id, &before.record_id);
        let result = after.unwrap_or(gone);
        current.page_id = result.page_id;
        current.page_url = result.page_url;
        current.item_id = result.item_id.or(current.item_id.take());
        current.permission_id = result.permission_id;
        current.link_url = result.link_url;
        current.last_hash = result.last_hash;
    }

    fn idle(&self, wait: Duration) {
        let poked = self.0.poked.lock().expect("sharing poke mutex");
        let (mut poked, _) = self.0.wake.wait_timeout_while(poked, wait, |poked| !*poked).expect("sharing poke mutex");
        *poked = false;
    }
}

// Steps until the share stops changing (or is gone), logging each move.
fn run_steps(share: &Share, facts: Option<&VideoFacts>, world: &World) -> Option<Share> {
    let key = video_key(&share.space_id, &share.record_id);
    let mut current = share.clone();
    for _ in 0..STEPS_PER_PASS {
        let Some(next) = step(&current, facts, world) else { return None };
        if next == current {
            break;
        }
        if next.phase != current.phase || next.reason != current.reason {
            log::info!(target: "sharing", "[{key}] {:?} -> {:?} {}", current.phase, next.phase, next.reason.as_deref().unwrap_or(""));
        }
        let waiting = next.retry_at > world.now;
        current = next;
        if waiting {
            break;
        }
    }
    Some(current)
}
