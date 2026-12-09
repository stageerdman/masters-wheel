// The sharing rules against a fake OneDrive and a fake page host.

use std::collections::BTreeMap;
use std::sync::Mutex;

use serde_json::Value;

use crate::onedrive::link::ViewLink;
use crate::storage::cloud::{CloudError, CloudResult};
use crate::storage::testdir::TestDir;

use super::engine::{World, step};
use super::host::{HostError, PageHost};
use super::ledger::ShareLedger;
use super::links::Links;
use super::model::{Phase, Share, VideoFacts};
use super::service::SharingService;
use super::status::{Account, status};

#[derive(Default)]
struct FakeLinks {
    links: Mutex<BTreeMap<String, String>>,
    fail: Mutex<Option<CloudError>>,
}

impl Links for FakeLinks {
    fn create(&self, item_id: &str) -> CloudResult<ViewLink> {
        if let Some(e) = self.fail.lock().unwrap().clone() {
            return Err(e);
        }
        let id = format!("perm-{item_id}");
        self.links.lock().unwrap().insert(id.clone(), item_id.into());
        Ok(ViewLink { permission_id: id, url: format!("https://1drv.ms/{item_id}") })
    }
    fn delete(&self, _item: &str, permission_id: &str) -> CloudResult<()> {
        if let Some(e) = self.fail.lock().unwrap().clone() {
            return Err(e);
        }
        self.links.lock().unwrap().remove(permission_id);
        Ok(())
    }
}

#[derive(Default)]
struct FakeHost {
    pages: Mutex<BTreeMap<String, Value>>,
    writes: Mutex<u32>,
    fail: Mutex<Option<HostError>>,
}

impl FakeHost {
    fn check(&self) -> Result<(), HostError> {
        self.fail.lock().unwrap().clone().map_or(Ok(()), Err)
    }
}

impl PageHost for FakeHost {
    fn create(&self, snapshot: &Value, _link: &str) -> Result<String, HostError> {
        self.check()?;
        let id = format!("page{}", self.pages.lock().unwrap().len());
        self.pages.lock().unwrap().insert(id.clone(), snapshot.clone());
        *self.writes.lock().unwrap() += 1;
        Ok(id)
    }
    fn update(&self, page_id: &str, snapshot: &Value, _link: &str) -> Result<(), HostError> {
        self.check()?;
        *self.writes.lock().unwrap() += 1;
        match self.pages.lock().unwrap().get_mut(page_id) {
            Some(page) => {
                *page = snapshot.clone();
                Ok(())
            }
            None => Err(HostError::NotFound),
        }
    }
    fn delete(&self, page_id: &str) -> Result<(), HostError> {
        self.check()?;
        self.pages.lock().unwrap().remove(page_id);
        Ok(())
    }
}

struct Rig {
    dir: TestDir,
    links: FakeLinks,
    host: FakeHost,
}

impl Rig {
    fn new(label: &str) -> Self {
        let dir = TestDir::new(label);
        dir.write("Acme/records/r1/meta.json", r#"{"title":"Call","date":"2026-12-10"}"#);
        dir.write("Acme/records/r1/user_notes.md", "first note");
        Self { dir, links: FakeLinks::default(), host: FakeHost::default() }
    }
    fn world(&self) -> World<'_> {
        World { links: &self.links, host: &self.host, now: 1000, now_ms: 1_000_000 }
    }
    fn facts(&self, item: Option<&str>) -> VideoFacts {
        VideoFacts {
            record_dir: self.dir.path().join("Acme/records/r1"),
            space_dir: self.dir.path().join("Acme"),
            file_name: "hero.mov".into(),
            size: 10,
            item_id: item.map(str::to_string),
            upload_percent: if item.is_some() { None } else { Some(40) },
        }
    }
    // Steps until nothing changes (or the share is gone).
    fn settle(&self, share: Share, facts: Option<&VideoFacts>) -> Option<Share> {
        let mut current = share;
        for _ in 0..10 {
            let next = step(&current, facts, &self.world())?;
            if next == current {
                break;
            }
            current = next;
        }
        Some(current)
    }
    fn live(&self) -> Share {
        self.settle(Share::new("s1", "r1"), Some(&self.facts(Some("item1")))).unwrap()
    }
}

#[test]
fn a_cloud_video_goes_live_with_a_link_then_a_page() {
    let rig = Rig::new("share-happy");
    let share = rig.live();
    assert_eq!(share.phase, Phase::Live);
    assert_eq!(share.page_url.as_deref(), Some("https://mw.erdman.xyz/page/page0"));
    assert_eq!(rig.links.links.lock().unwrap().len(), 1);
    let page = rig.host.pages.lock().unwrap()["page0"].clone();
    assert_eq!(page["files"]["notes"], "first note");
}

#[test]
fn a_local_only_video_waits_for_its_upload_and_shows_no_url() {
    let rig = Rig::new("share-wait");
    let waiting = rig.settle(Share::new("s1", "r1"), Some(&rig.facts(None))).unwrap();
    assert_eq!(waiting.phase, Phase::WaitingForUpload);
    assert!(rig.links.links.lock().unwrap().is_empty());
    let shown = status(Some(&waiting), Account { connected: true, signed_in: true }, Some(&rig.facts(None)));
    assert_eq!((shown.state, shown.url, shown.upload_percent), ("waitingForUpload", None, Some(40)));
    let live = rig.settle(waiting, Some(&rig.facts(Some("item1")))).unwrap();
    assert_eq!(live.phase, Phase::Live);
}

#[test]
fn offline_while_linking_waits_and_retries_later() {
    let rig = Rig::new("share-offline");
    *rig.links.fail.lock().unwrap() = Some(CloudError::Offline("dns".into()));
    let share = rig.settle(Share::new("s1", "r1"), Some(&rig.facts(Some("item1")))).unwrap();
    assert_eq!(share.phase, Phase::Linking);
    assert_eq!(share.reason.as_deref(), Some("offline"));
    assert!(share.retry_at > 1000);
    let shown = status(Some(&share), Account { connected: true, signed_in: true }, None);
    assert!(shown.offline);
}

#[test]
fn a_refused_link_fails_with_a_reason() {
    let rig = Rig::new("share-refused");
    *rig.links.fail.lock().unwrap() = Some(CloudError::NotFound);
    let share = rig.settle(Share::new("s1", "r1"), Some(&rig.facts(Some("item1")))).unwrap();
    assert_eq!(share.phase, Phase::Failed);
    assert_eq!(share.reason.as_deref(), Some("The video isn't in OneDrive any more."));
}

#[test]
fn the_page_host_down_after_linking_keeps_the_link_for_the_next_try() {
    let rig = Rig::new("share-host-down");
    *rig.host.fail.lock().unwrap() = Some(HostError::Offline("down".into()));
    let share = rig.settle(Share::new("s1", "r1"), Some(&rig.facts(Some("item1")))).unwrap();
    assert_eq!(share.phase, Phase::Publishing);
    assert!(share.permission_id.is_some(), "the link is remembered, never orphaned");
    *rig.host.fail.lock().unwrap() = None;
    assert_eq!(rig.settle(share, Some(&rig.facts(Some("item1")))).unwrap().phase, Phase::Live);
    assert_eq!(rig.links.links.lock().unwrap().len(), 1, "no second link");
}

#[test]
fn unchanged_files_publish_nothing_and_a_changed_note_publishes_once() {
    let rig = Rig::new("share-sync");
    let share = rig.live();
    let facts = rig.facts(Some("item1"));
    let same = rig.settle(share, Some(&facts)).unwrap();
    assert_eq!(*rig.host.writes.lock().unwrap(), 1);
    rig.dir.write("Acme/records/r1/user_notes.md", "second note");
    let updated = rig.settle(same, Some(&facts)).unwrap();
    rig.settle(updated, Some(&facts));
    assert_eq!(*rig.host.writes.lock().unwrap(), 2);
    assert_eq!(rig.host.pages.lock().unwrap()["page0"]["files"]["notes"], "second note");
}

#[test]
fn stop_removes_the_page_then_the_link_and_drops_the_share() {
    let rig = Rig::new("share-stop");
    let mut share = rig.live();
    share.phase = Phase::Stopping;
    assert_eq!(rig.settle(share, Some(&rig.facts(Some("item1")))), None);
    assert!(rig.host.pages.lock().unwrap().is_empty());
    assert!(rig.links.links.lock().unwrap().is_empty());
}

#[test]
fn stop_with_the_host_down_or_signed_out_keeps_trying_and_never_says_stopped() {
    let rig = Rig::new("share-stop-retry");
    let mut share = rig.live();
    share.phase = Phase::Stopping;
    *rig.host.fail.lock().unwrap() = Some(HostError::Offline("down".into()));
    let share = rig.settle(share, None).unwrap();
    assert_eq!(share.phase, Phase::Stopping);
    *rig.host.fail.lock().unwrap() = None;
    *rig.links.fail.lock().unwrap() = Some(CloudError::SignedOut);
    let share = rig.settle(share, None).unwrap();
    assert_eq!((share.phase, share.page_id.as_deref()), (Phase::Stopping, None), "page gone, link still to go");
    assert_eq!(share.reason.as_deref(), Some("signedOut"));
    *rig.links.fail.lock().unwrap() = None;
    assert_eq!(rig.settle(share, None), None);
}

#[test]
fn a_deleted_video_stops_its_share() {
    let rig = Rig::new("share-video-gone");
    let share = rig.live();
    assert_eq!(rig.settle(share, None), None);
    assert!(rig.host.pages.lock().unwrap().is_empty());
}

#[test]
fn a_new_onedrive_item_gets_a_new_link_on_the_same_page() {
    let rig = Rig::new("share-relink");
    let share = rig.live();
    let relinked = rig.settle(share, Some(&rig.facts(Some("item2")))).unwrap();
    assert_eq!(relinked.phase, Phase::Live);
    assert_eq!(relinked.page_id.as_deref(), Some("page0"));
    let links = rig.links.links.lock().unwrap();
    assert_eq!(links.values().collect::<Vec<_>>(), ["item2"]);
}

#[test]
fn not_connected_and_signed_out_say_so_without_a_share() {
    let off = status(None, Account { connected: false, signed_in: false }, None);
    assert_eq!(off.state, "notConnected");
    assert_eq!(status(None, Account { connected: true, signed_in: false }, None).state, "signedOut");
    assert_eq!(status(None, Account { connected: true, signed_in: true }, None).state, "none");
}

// A Stop that lands while the worker is making the link must not lose the
// link: the stop keeps going and deletes it.
#[test]
fn stop_during_linking_keeps_the_new_link_so_it_gets_deleted() {
    let rig = Rig::new("share-race");
    let service = SharingService::new(ShareLedger::default(), rig.dir.path().join("shares.json"), Box::new(|| {}));
    service.start("s1", "r1");
    let facts = rig.facts(Some("item1"));
    let before = service.share("s1", "r1").unwrap();
    let after = step(&step(&before, Some(&facts), &rig.world()).unwrap(), Some(&facts), &rig.world());
    service.stop("s1", "r1", true);
    service.apply("s1/r1", &before, after);
    let share = service.share("s1", "r1").unwrap();
    assert_eq!(share.phase, Phase::Stopping);
    assert!(share.permission_id.is_some());
    service.pass(&rig.world(), &|_| Some(facts.clone()), false);
    assert_eq!(service.share("s1", "r1"), None);
    assert!(rig.links.links.lock().unwrap().is_empty());
}
