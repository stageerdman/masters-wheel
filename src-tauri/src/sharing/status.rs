// What the Share control reads (docs/share-page/SPEC.md, `share_status`).
// The page URL is only ever given out once the page really works (live).

use serde::Serialize;

use super::model::{Phase, Share, VideoFacts};

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ShareStatus {
    pub state: &'static str,
    pub url: Option<String>,
    pub upload_percent: Option<u8>,
    pub offline: bool,
    pub reason: Option<String>,
    pub link_broken: bool,
}

#[derive(Debug, Clone, Copy)]
pub struct Account {
    pub connected: bool,
    pub signed_in: bool,
}

pub fn status(share: Option<&Share>, account: Account, facts: Option<&VideoFacts>) -> ShareStatus {
    let mut out = ShareStatus { state: "none", url: None, upload_percent: None, offline: false, reason: None, link_broken: false };
    let Some(share) = share.filter(|s| !s.quiet) else {
        out.state = if !account.connected {
            "notConnected"
        } else if !account.signed_in {
            "signedOut"
        } else {
            "none"
        };
        return out;
    };
    out.offline = share.reason.as_deref() == Some("offline");
    out.reason = share.reason.clone().filter(|_| !out.offline);
    out.state = match share.phase {
        Phase::WaitingForUpload => {
            out.upload_percent = facts.and_then(|f| f.upload_percent);
            "waitingForUpload"
        }
        Phase::Linking => "linking",
        Phase::Publishing => "publishing",
        Phase::Live => {
            out.url = share.page_url.clone();
            if facts.is_none_or(|f| f.item_id.is_none()) {
                out.link_broken = true;
                out.reason = Some("The video isn't in OneDrive any more.".into());
            }
            "live"
        }
        Phase::Stopping => "stopping",
        Phase::Failed => "failed",
    };
    out
}
