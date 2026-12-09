// The rules of one share, as a single step function: given the share, the
// video's facts and the outside world (OneDrive links, the page host), do
// the next thing and return the new share (or None once it's fully gone).
// The service saves after every step, so a quit mid-way resumes here and
// never leaves an orphan link: the permission id is saved before the page
// exists, and stopping deletes the page before the link.

use crate::storage::cloud::CloudError;

use super::host::{HostError, PageHost, page_url};
use super::links::Links;
use super::model::{Phase, Share, VideoFacts};
use super::snapshot;

const RETRY_OFFLINE: u64 = 30;
const RETRY_LATER: u64 = 60;

pub struct World<'a> {
    pub links: &'a dyn Links,
    pub host: &'a dyn PageHost,
    // Unix seconds, for retries.
    pub now: u64,
    // Unix milliseconds, stamped on each published snapshot.
    pub now_ms: u64,
}

pub fn step(share: &Share, facts: Option<&VideoFacts>, world: &World) -> Option<Share> {
    let mut s = share.clone();
    match s.phase {
        Phase::WaitingForUpload => match facts {
            None => s.phase = Phase::Stopping,
            Some(VideoFacts { item_id: Some(id), .. }) => {
                s.item_id = Some(id.clone());
                s.phase = Phase::Linking;
            }
            Some(_) => {}
        },
        Phase::Linking => link(&mut s, world),
        Phase::Publishing => match facts {
            None => s.phase = Phase::Stopping,
            Some(facts) => publish(&mut s, facts, world),
        },
        Phase::Live => match facts {
            None => s.phase = Phase::Stopping,
            Some(VideoFacts { item_id: Some(id), .. }) if s.item_id.as_ref() != Some(id) => relink(&mut s, id, world),
            Some(facts) => publish(&mut s, facts, world),
        },
        Phase::Stopping => return stop(s, world),
        Phase::Failed => {}
    }
    Some(s)
}

fn link(s: &mut Share, world: &World) {
    let Some(item_id) = s.item_id.clone() else {
        s.phase = Phase::WaitingForUpload;
        return;
    };
    match world.links.create(&item_id) {
        Ok(link) => {
            s.permission_id = Some(link.permission_id);
            s.link_url = Some(link.url);
            s.phase = Phase::Publishing;
            s.reason = None;
        }
        Err(CloudError::NotFound) => fail(s, "The video isn't in OneDrive any more."),
        Err(CloudError::Revoked) => fail(s, "OneDrive didn't allow a link for this video."),
        Err(e) => wait_on_cloud(s, e, world),
    }
}

// Creates the page, or pushes a changed snapshot to it. Unchanged content
// sends nothing.
fn publish(s: &mut Share, facts: &VideoFacts, world: &World) {
    let Some(link_url) = s.link_url.clone() else {
        s.phase = Phase::Linking;
        return;
    };
    let snap = snapshot::build(&facts.record_dir, &facts.space_dir, &facts.file_name, facts.size);
    if s.page_id.is_some() && s.last_hash.as_ref() == Some(&snap.hash) {
        s.phase = Phase::Live;
        return;
    }
    let body = snap.with_published_at_ms(world.now_ms);
    let result = match &s.page_id {
        None => world.host.create(&body, &link_url).map(|id| {
            s.page_url = Some(page_url(&id));
            s.page_id = Some(id);
        }),
        Some(id) => world.host.update(id, &body, &link_url),
    };
    match result {
        Ok(()) => {
            s.last_hash = Some(snap.hash);
            s.phase = Phase::Live;
            s.reason = None;
        }
        Err(HostError::NotFound) => fail(s, "The page was removed."),
        Err(HostError::Unauthorized) => fail(s, "Sharing isn't set up on this Mac."),
        Err(e) => wait_on_host(s, e, world),
    }
}

// The video was uploaded again under a new OneDrive item: the old link
// points at nothing, so make a new one and keep the same page.
fn relink(s: &mut Share, new_item: &str, world: &World) {
    if let (Some(item), Some(permission)) = (&s.item_id, &s.permission_id) {
        if let Err(e) = world.links.delete(item, permission) {
            return wait_on_cloud(s, e, world);
        }
    }
    s.item_id = Some(new_item.into());
    s.permission_id = None;
    s.link_url = None;
    s.phase = Phase::Linking;
}

// Page first (it 404s at once), then the link (the video stops at once),
// then the share is dropped. Never gives up: it only says stopped when
// both are gone.
fn stop(mut s: Share, world: &World) -> Option<Share> {
    if let Some(page_id) = s.page_id.clone() {
        if let Err(e) = world.host.delete(&page_id) {
            wait_on_host(&mut s, e, world);
            return Some(s);
        }
        s.page_id = None;
        s.page_url = None;
    }
    if let (Some(item), Some(permission)) = (s.item_id.clone(), s.permission_id.clone()) {
        if let Err(e) = world.links.delete(&item, &permission) {
            wait_on_cloud(&mut s, e, world);
            return Some(s);
        }
        s.permission_id = None;
        s.link_url = None;
    }
    None
}

fn fail(s: &mut Share, reason: &str) {
    if s.phase == Phase::Stopping {
        return;
    }
    s.phase = Phase::Failed;
    s.reason = Some(reason.into());
}

fn wait_on_cloud(s: &mut Share, error: CloudError, world: &World) {
    let (reason, delay) = match error {
        CloudError::Offline(_) => ("offline".to_string(), RETRY_OFFLINE),
        CloudError::SignedOut => ("signedOut".to_string(), RETRY_LATER),
        other => (format!("OneDrive: {other}"), RETRY_LATER),
    };
    s.reason = Some(reason);
    s.retry_at = world.now + delay;
}

fn wait_on_host(s: &mut Share, error: HostError, world: &World) {
    let (reason, delay) = match error {
        HostError::Offline(_) => ("offline".to_string(), RETRY_OFFLINE),
        other => (format!("page host: {other:?}"), RETRY_LATER),
    };
    s.reason = Some(reason);
    s.retry_at = world.now + delay;
}
