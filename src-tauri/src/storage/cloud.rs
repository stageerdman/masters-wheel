// What the engine needs from OneDrive, as a trait so the engine's rules are
// tested against a fake. GraphCloud is the real one; CloudError sorts
// OneDriveError into the few cases the engine reacts to differently.

use std::path::Path;

use crate::onedrive::drive::{self, ChunkReply, DriveItem};
use crate::onedrive::{self, OneDriveError, OneDriveSession};

#[derive(Debug, Clone, PartialEq)]
pub enum CloudError {
    // No network, or OneDrive unreachable: wait and retry.
    Offline(String),
    SignedOut,
    Full,
    // The organization took the app's access away.
    Revoked,
    NotFound,
    // The upload session lost track of where it was.
    RangeMismatch,
    // Short server trouble: retry with a backoff.
    Transient(String),
}

impl From<OneDriveError> for CloudError {
    fn from(error: OneDriveError) -> Self {
        match error {
            OneDriveError::Http(m) => Self::Offline(m),
            OneDriveError::NotConnected | OneDriveError::SignInExpired => Self::SignedOut,
            OneDriveError::Graph { status: 401, .. } => Self::SignedOut,
            OneDriveError::Graph { status: 403, .. } => Self::Revoked,
            OneDriveError::Graph { status: 404, .. } => Self::NotFound,
            OneDriveError::Graph { status: 416, .. } => Self::RangeMismatch,
            OneDriveError::Graph { status: 507, .. } => Self::Full,
            other => Self::Transient(other.to_string()),
        }
    }
}

// Upload-session and download URLs are pre-signed: they carry their own
// short-lived permission, not the sign-in. A 401/403/404 from one means the
// link expired or is gone, never that the user is signed out.
fn from_presigned_upload(error: OneDriveError) -> CloudError {
    match error {
        OneDriveError::Graph { status: status @ (401 | 403 | 404), message } => {
            log::warn!(target: "storage", "upload link refused ({status}: {message}); starting a new upload");
            CloudError::NotFound
        }
        other => other.into(),
    }
}

// The next try asks OneDrive for a fresh download link, so retry.
fn from_presigned_download(error: OneDriveError) -> CloudError {
    match error {
        OneDriveError::Graph { status: status @ (401 | 403 | 404), message } => {
            CloudError::Transient(format!("download link expired ({status}: {message})"))
        }
        other => other.into(),
    }
}

impl std::fmt::Display for CloudError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{self:?}")
    }
}

pub type CloudResult<T> = Result<T, CloudError>;

pub trait Cloud: Send + Sync {
    fn find(&self, path: &str) -> CloudResult<Option<DriveItem>>;
    fn item(&self, id: &str) -> CloudResult<Option<DriveItem>>;
    fn ensure_folder(&self, path: &str) -> CloudResult<()>;
    fn start_upload(&self, path: &str) -> CloudResult<String>;
    fn upload_chunk(&self, url: &str, chunk: &Path, start: u64, len: u64, total: u64) -> CloudResult<ChunkReply>;
    fn upload_status(&self, url: &str) -> CloudResult<u64>;
    // Appends the item's bytes to `part` from its current length.
    fn download(&self, id: &str, part: &Path) -> CloudResult<()>;
    fn delete(&self, id: &str) -> CloudResult<()>;
}

pub struct GraphCloud<'a> {
    pub session: &'a OneDriveSession,
}

impl GraphCloud<'_> {
    fn with_token<T>(&self, call: impl Fn(&str) -> Result<T, OneDriveError>) -> CloudResult<T> {
        retry_rejected_token(|| self.session.access_token(), || self.session.forget_access_token(), call)
    }
}

// A 401 on a bearer call can be one stale token (clock skew, revoked early),
// so get a fresh one and try once more before calling it a sign-out.
pub fn retry_rejected_token<T>(
    token: impl Fn() -> Result<String, OneDriveError>,
    forget: impl Fn(),
    call: impl Fn(&str) -> Result<T, OneDriveError>,
) -> CloudResult<T> {
    match call(&token()?) {
        Err(OneDriveError::Graph { status: 401, message }) => {
            log::warn!(target: "storage", "OneDrive refused the access token, refreshing it: {message}");
            forget();
            call(&token()?).map_err(|e| {
                log::warn!(target: "storage", "OneDrive refused the fresh access token too: {e}");
                e.into()
            })
        }
        other => Ok(other?),
    }
}

impl Cloud for GraphCloud<'_> {
    fn find(&self, path: &str) -> CloudResult<Option<DriveItem>> {
        self.with_token(|t| drive::item_at_path(t, path))
    }

    fn item(&self, id: &str) -> CloudResult<Option<DriveItem>> {
        self.with_token(|t| drive::item_by_id(t, id))
    }

    fn ensure_folder(&self, path: &str) -> CloudResult<()> {
        self.with_token(|t| onedrive::ensure_folder(t, path))
    }

    fn start_upload(&self, path: &str) -> CloudResult<String> {
        self.with_token(|t| drive::create_upload_session(t, path))
    }

    fn upload_chunk(&self, url: &str, chunk: &Path, start: u64, len: u64, total: u64) -> CloudResult<ChunkReply> {
        drive::upload_chunk(url, chunk, start, len, total).map_err(from_presigned_upload)
    }

    fn upload_status(&self, url: &str) -> CloudResult<u64> {
        drive::upload_status(url).map_err(from_presigned_upload)
    }

    fn download(&self, id: &str, part: &Path) -> CloudResult<()> {
        let item = self.item(id)?.ok_or(CloudError::NotFound)?;
        let url = item.download_url.ok_or_else(|| CloudError::Transient("no download URL".into()))?;
        drive::download(&url, part).map_err(from_presigned_download)
    }

    fn delete(&self, id: &str) -> CloudResult<()> {
        self.with_token(|t| drive::delete_item(t, id))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn graph(status: u16) -> CloudError {
        OneDriveError::Graph { status, message: "x".into() }.into()
    }

    #[test]
    fn errors_sort_into_what_the_engine_does_next() {
        assert!(matches!(CloudError::from(OneDriveError::Http("dns".into())), CloudError::Offline(_)));
        assert_eq!(CloudError::from(OneDriveError::SignInExpired), CloudError::SignedOut);
        assert_eq!(graph(401), CloudError::SignedOut);
        assert_eq!(graph(403), CloudError::Revoked);
        assert_eq!(graph(404), CloudError::NotFound);
        assert_eq!(graph(416), CloudError::RangeMismatch);
        assert_eq!(graph(507), CloudError::Full);
        assert!(matches!(graph(503), CloudError::Transient(_)));
    }

    fn status(code: u16) -> OneDriveError {
        OneDriveError::Graph { status: code, message: "x".into() }
    }

    // Regression: an expired upload link (401) signed the user out for good.
    #[test]
    fn a_dead_upload_link_means_start_a_new_upload_not_signed_out() {
        for code in [401, 403, 404] {
            assert_eq!(from_presigned_upload(status(code)), CloudError::NotFound, "status {code}");
        }
        assert_eq!(from_presigned_upload(status(416)), CloudError::RangeMismatch);
        assert!(matches!(from_presigned_upload(OneDriveError::Http("dns".into())), CloudError::Offline(_)));
    }

    #[test]
    fn a_dead_download_link_is_retried_not_signed_out_or_missing() {
        for code in [401, 403, 404] {
            assert!(matches!(from_presigned_download(status(code)), CloudError::Transient(_)), "status {code}");
        }
    }

    mod token_retry {
        use super::*;
        use std::cell::{Cell, RefCell};

        // Hands out "t1", "t2", … and counts how often the cache was dropped.
        struct Tokens {
            issued: Cell<u32>,
            forgotten: Cell<u32>,
        }

        impl Tokens {
            fn new() -> Self {
                Self { issued: Cell::new(0), forgotten: Cell::new(0) }
            }
            fn token(&self) -> Result<String, OneDriveError> {
                self.issued.set(self.issued.get() + 1);
                Ok(format!("t{}", self.issued.get()))
            }
        }

        fn run(tokens: &Tokens, replies: Vec<Result<u8, OneDriveError>>) -> (CloudResult<u8>, Vec<String>) {
            let seen = RefCell::new(Vec::new());
            let replies = RefCell::new(replies.into_iter());
            let result = retry_rejected_token(
                || tokens.token(),
                || tokens.forgotten.set(tokens.forgotten.get() + 1),
                |t| {
                    seen.borrow_mut().push(t.to_string());
                    replies.borrow_mut().next().unwrap()
                },
            );
            (result, seen.into_inner())
        }

        #[test]
        fn a_refused_token_is_refreshed_once_and_the_call_goes_through() {
            let tokens = Tokens::new();
            let (result, seen) = run(&tokens, vec![Err(status(401)), Ok(7)]);
            assert_eq!(result, Ok(7));
            assert_eq!(seen, ["t1", "t2"]);
            assert_eq!(tokens.forgotten.get(), 1);
        }

        #[test]
        fn refused_twice_is_a_real_sign_out() {
            let tokens = Tokens::new();
            let (result, seen) = run(&tokens, vec![Err(status(401)), Err(status(401))]);
            assert_eq!(result, Err(CloudError::SignedOut));
            assert_eq!(seen.len(), 2);
        }

        #[test]
        fn other_errors_are_not_retried() {
            let tokens = Tokens::new();
            let (result, seen) = run(&tokens, vec![Err(status(404))]);
            assert_eq!(result, Err(CloudError::NotFound));
            assert_eq!(seen, ["t1"]);
            assert_eq!(tokens.forgotten.get(), 0);
        }
    }
}
