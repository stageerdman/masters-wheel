// Brings a cloud-only video home before something reads the file (making a
// transcript). The download runs on the caller's thread but goes through the
// engine like the worker's own: the video is claimed so the worker never
// writes the same .part file, and finish() moves it into place. Using it
// counts as watching it, so Smart keeps it; Always in cloud offloads it
// again only once the reader lets go of it.

use std::fmt;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use super::cloud::{Cloud, CloudError};
use super::local;
use super::policy::Step;
use super::service::{StorageService, unix_now};
use super::work::{Job, Outcome, part_path, perform};

const WAIT_FOR_WORKER: Duration = Duration::from_millis(500);
const PROGRESS_EVERY: Duration = Duration::from_millis(300);

#[derive(Debug, Clone, PartialEq)]
pub enum FetchError {
    // Not on this Mac and OneDrive has no receipt for it.
    NotInCloud,
    Offline,
    SignedOut,
    // OneDrive had it once and no longer does.
    Missing,
    Failed(String),
}

impl fmt::Display for FetchError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotInCloud => write!(f, "The video isn't on this Mac, and there's no copy of it in OneDrive."),
            Self::Offline => write!(f, "You're offline. Connect to the internet and try again."),
            Self::SignedOut => write!(f, "OneDrive is signed out. Reconnect it in Settings → Storage, then try again."),
            Self::Missing => write!(f, "This video is no longer in OneDrive."),
            Self::Failed(reason) => write!(f, "Couldn't download the video from OneDrive: {reason}"),
        }
    }
}

impl From<CloudError> for FetchError {
    fn from(error: CloudError) -> Self {
        match error {
            CloudError::Offline(_) => Self::Offline,
            CloudError::SignedOut | CloudError::Revoked => Self::SignedOut,
            CloudError::NotFound => Self::Missing,
            CloudError::Transient(reason) => Self::Failed(reason),
            other => Self::Failed(format!("{other:?}")),
        }
    }
}

// Keeps a video on this Mac while something reads it: Always in cloud
// never offloads a pinned video. Unpins when dropped.
pub struct LocalUse<'a> {
    service: &'a StorageService,
    key: Option<String>,
}

impl Drop for LocalUse<'_> {
    fn drop(&mut self) {
        if let Some(key) = &self.key {
            self.service.update(|engine| engine.unpin(key));
        }
    }
}

// Ok once `path` is on this Mac; it stays there until the returned guard is
// dropped, so hold it for as long as the file is read. `on_progress` hears
// 0–100 while it downloads. A file the ledger doesn't know is used as is.
pub fn use_local<'a>(
    service: &'a StorageService,
    cloud: &dyn Cloud,
    path: &Path,
    on_progress: &(dyn Fn(u8) + Sync),
) -> Result<LocalUse<'a>, FetchError> {
    let key = service.read(|engine| engine.key_for_path(path));
    if let Some(key) = &key {
        let disk = service.disk();
        service.update(|engine| engine.video_opened(key, unix_now(), disk));
    }
    // Made before fetching so a failed download still unpins.
    let guard = LocalUse { service, key };
    if !path.exists() {
        fetch(service, cloud, path, on_progress)?;
        // Judged above while it was cloud-only (and maybe short of room);
        // now it is home and being read, so it counts.
        if let Some(key) = &guard.key {
            service.update(|engine| engine.video_watched(key, unix_now()));
        }
    }
    Ok(guard)
}

fn fetch(service: &StorageService, cloud: &dyn Cloud, path: &Path, on_progress: &(dyn Fn(u8) + Sync)) -> Result<(), FetchError> {
    let (key, part, total) = cloud_copy(service, path)?;
    log::info!(target: "storage", "[{key}] fetch: downloading before use");
    let result = report_progress(&part, total, on_progress, || download(service, cloud, &key, path));
    match &result {
        Ok(()) => on_progress(100),
        Err(e) => log::warn!(target: "storage", "[{key}] fetch: {e:?}"),
    }
    result
}

// The video's key, its .part file, and OneDrive's size for it.
fn cloud_copy(service: &StorageService, path: &Path) -> Result<(String, std::path::PathBuf, u64), FetchError> {
    let wheel_root = &service.context().wheel_root;
    service.read(|engine| {
        let key = engine.key_for_path(path).ok_or(FetchError::NotInCloud)?;
        let video = &engine.ledger.videos[&key];
        let receipt = video.receipt.as_ref().ok_or(FetchError::NotInCloud)?;
        Ok((key, part_path(video, wheel_root), receipt.size))
    })
}

fn download(service: &StorageService, cloud: &dyn Cloud, key: &str, path: &Path) -> Result<(), FetchError> {
    if !claim_unless_home(service, key, path) {
        return Ok(());
    }
    // Read after claiming: the worker may have changed it meanwhile.
    let video = service.read(|engine| engine.ledger.videos.get(key).filter(|v| v.receipt.is_some()).cloned());
    let Some(video) = video.filter(|_| !path.exists()) else {
        service.release(key);
        return if path.exists() { Ok(()) } else { Err(FetchError::NotInCloud) };
    };
    let job = Job { key: key.to_string(), step: Step::Download, video };
    let outcome = perform(&job, cloud, service.context(), &|_| {});
    let failure = match &outcome {
        Outcome::Failed(error) => Some(error.clone()),
        _ => None,
    };
    // Always through the engine: it releases the claim, records offline or
    // signed out, and moves the finished .part into place.
    service.finish_job(&job, outcome);
    match failure {
        Some(error) => Err(error.into()),
        None if path.exists() => Ok(()),
        None => Err(FetchError::Failed("the download didn't land on this Mac".into())),
    }
}

// Waits out a job the worker is running on this video (it may be bringing
// it home already). False when the video got home meanwhile.
fn claim_unless_home(service: &StorageService, key: &str, path: &Path) -> bool {
    loop {
        if service.try_claim(key) {
            return true;
        }
        if path.exists() {
            return false;
        }
        std::thread::sleep(WAIT_FOR_WORKER);
    }
}

// Runs `work` while a side thread reports how much of `part` has arrived.
fn report_progress<T>(part: &Path, total: u64, on_progress: &(dyn Fn(u8) + Sync), work: impl FnOnce() -> T) -> T {
    let done = AtomicBool::new(false);
    std::thread::scope(|scope| {
        scope.spawn(|| {
            let mut last = None;
            while !done.load(Ordering::SeqCst) {
                let percent = percent(local::file_size(part).unwrap_or(0), total);
                if last != Some(percent) {
                    on_progress(percent);
                    last = Some(percent);
                }
                std::thread::sleep(PROGRESS_EVERY);
            }
        });
        let result = work();
        done.store(true, Ordering::SeqCst);
        result
    })
}

// 100 is only said once the file is in place.
fn percent(have: u64, total: u64) -> u8 {
    if total == 0 {
        return 0;
    }
    (have.saturating_mul(100) / total).min(99) as u8
}

#[cfg(test)]
mod tests {
    use std::sync::Mutex;

    use super::*;
    use crate::storage::fake_cloud::FakeCloud;
    use crate::storage::fake_encoder::FakeEncoder;
    use crate::storage::work::Context;
    use crate::storage::ledger::Ledger;
    use crate::storage::model::{Mode, Receipt, Video};
    use crate::storage::testdir::TestDir;

    const BYTES: &[u8] = b"0123456789abcdefghij";
    const KEY: &str = "s1/r1";

    struct World {
        dir: TestDir,
        cloud: FakeCloud,
        service: StorageService,
    }

    impl World {
        // One video that lives only in OneDrive, as Always in cloud leaves it.
        fn new(label: &str) -> Self {
            let dir = TestDir::new(label);
            let root = dir.path().to_path_buf();
            let context = Context::new(root.clone(), &root, Box::new(FakeEncoder::default()));
            let service = StorageService::new(Ledger::default(), root.join("videos.json"), context, Box::new(|| {}));
            let cloud = FakeCloud::default();
            let item_id = cloud.put("Acme/hero.mp4", BYTES);
            std::fs::create_dir_all(root.join("Acme/records/r1")).unwrap();
            let video = Video {
                space_id: "s1".into(),
                space_folder: "Acme".into(),
                record_id: "r1".into(),
                file_name: "hero.mp4".into(),
                size: BYTES.len() as u64,
                added_at: 1,
                last_watched_at: None,
                on_mac: false,
                upload: None,
                awaiting_check: None,
                receipt: Some(Receipt {
                    item_id,
                    size: BYTES.len() as u64,
                    web_url: "https://onedrive/item".into(),
                    source_size: Some(BYTES.len() as u64),
                }),
                problem: None,
                removed: false,
                stream: None,
                convert: false,
            };
            service.update(|engine| {
                engine.set_account(Some("me@example.com".into()));
                engine.set_mode(Mode::Smart);
                engine.ledger.videos.insert(KEY.into(), video);
            });
            Self { dir, cloud, service }
        }

        fn hero(&self) -> std::path::PathBuf {
            self.dir.path().join("Acme/records/r1/hero.mp4")
        }

        fn fetch(&self) -> (Result<(), FetchError>, Vec<u8>) {
            let heard = Mutex::new(Vec::new());
            let result = use_local(&self.service, &self.cloud, &self.hero(), &|p| heard.lock().unwrap().push(p)).map(drop);
            (result, heard.into_inner().unwrap())
        }

        fn video(&self) -> Video {
            self.service.read(|engine| engine.ledger.videos[KEY].clone())
        }
    }

    // Broke before: "Create transcript" failed with "No such file or
    // directory" once Always in cloud had removed the local copy.
    #[test]
    fn a_cloud_only_video_is_downloaded_and_counts_as_watched() {
        let w = World::new("fetch-download");
        let (result, heard) = w.fetch();
        assert_eq!(result, Ok(()));
        assert_eq!(std::fs::read(w.hero()).unwrap(), BYTES);
        assert_eq!(heard.last(), Some(&100));
        assert!(w.video().on_mac && w.video().last_watched_at.is_some());
        assert!(!part_path(&w.video(), w.dir.path()).exists());
        assert!(w.service.try_claim(KEY), "the claim was released");
    }

    // Broke before: under Always in cloud the worker offloaded the video
    // right after the download, so ffprobe/ffmpeg found no file.
    #[test]
    fn always_in_cloud_keeps_the_video_home_while_it_is_read() {
        let w = World::new("fetch-in-use");
        w.service.update(|engine| engine.set_mode(Mode::AlwaysInCloud));
        let next_step = || {
            let disk = w.service.disk();
            let step = w.service.update(|engine| engine.take_job(unix_now(), disk).map(|job| job.step));
            w.service.release(KEY);
            step
        };
        let reading = use_local(&w.service, &w.cloud, &w.hero(), &|_| {}).unwrap();
        assert!(w.hero().exists());
        assert_eq!(next_step(), None, "nothing offloads a video being read");
        drop(reading);
        assert_eq!(next_step(), Some(Step::Offload));
    }

    #[test]
    fn a_video_already_on_this_mac_is_left_as_is() {
        let w = World::new("fetch-local");
        std::fs::write(w.hero(), b"local").unwrap();
        let (result, heard) = w.fetch();
        assert_eq!(result, Ok(()));
        assert_eq!(std::fs::read(w.hero()).unwrap(), b"local");
        assert!(heard.is_empty());
    }

    #[test]
    fn offline_says_so_and_a_retry_works() {
        let w = World::new("fetch-offline");
        w.cloud.fail_with(Some(CloudError::Offline("no network".into())));
        assert_eq!(w.fetch().0, Err(FetchError::Offline));
        assert!(!w.hero().exists());
        w.cloud.fail_with(None);
        assert_eq!(w.fetch().0, Ok(()));
    }

    #[test]
    fn signed_out_says_so() {
        let w = World::new("fetch-signed-out");
        w.cloud.fail_with(Some(CloudError::SignedOut));
        assert_eq!(w.fetch().0, Err(FetchError::SignedOut));
        assert!(!w.service.read(|engine| engine.health.signed_in));
    }

    #[test]
    fn a_video_gone_from_onedrive_says_so() {
        let w = World::new("fetch-missing");
        w.cloud.fail_with(Some(CloudError::NotFound));
        assert_eq!(w.fetch().0, Err(FetchError::Missing));
    }

    #[test]
    fn a_video_with_no_cloud_copy_says_so() {
        let w = World::new("fetch-no-receipt");
        w.service.update(|engine| engine.ledger.videos.get_mut(KEY).unwrap().receipt = None);
        assert_eq!(w.fetch().0, Err(FetchError::NotInCloud));
    }

    #[test]
    fn progress_never_says_done_before_the_file_is_in_place() {
        assert_eq!(percent(0, 20), 0);
        assert_eq!(percent(10, 20), 50);
        assert_eq!(percent(20, 20), 99);
        assert_eq!(percent(5, 0), 0);
    }
}
