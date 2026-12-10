// Anonymous OneDrive view links, as a trait so the engine is tested against
// a fake. Errors are sorted with the storage engine's CloudError, so
// "offline" and "signed out" mean the same thing in both engines.

use crate::onedrive::OneDriveSession;
use crate::onedrive::link::{self, ViewLink};
use crate::storage::cloud::{CloudResult, retry_rejected_token};

pub trait Links: Send + Sync {
    fn create(&self, item_id: &str) -> CloudResult<ViewLink>;
    // Already gone counts as done.
    fn delete(&self, item_id: &str, permission_id: &str) -> CloudResult<()>;
}

pub struct GraphLinks<'a> {
    pub session: &'a OneDriveSession,
}

impl Links for GraphLinks<'_> {
    fn create(&self, item_id: &str) -> CloudResult<ViewLink> {
        let session = self.session;
        retry_rejected_token(|| session.access_token(), || session.forget_access_token(), |t| link::create_view_link(t, item_id))
    }

    fn delete(&self, item_id: &str, permission_id: &str) -> CloudResult<()> {
        let session = self.session;
        retry_rejected_token(
            || session.access_token(),
            || session.forget_access_token(),
            |t| link::delete_permission(t, item_id, permission_id),
        )
    }
}
