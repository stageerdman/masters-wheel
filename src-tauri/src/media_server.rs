// A tiny local HTTP server for streaming hero video files.
//
// Why this exists instead of Tauri's built-in `asset://` protocol
// (`convertFileSrc`): that protocol buffers the *entire* file into memory
// for any request that doesn't carry a `Range` header (see
// `tauri::protocol::asset::get_response` — the no-range branch does
// `Vec::with_capacity(len)` + `read_to_end`). Whether the webview's first
// request for a given video carries a Range header or not is outside our
// control, and for the two longest recordings in this library (~1.5-1.8GB)
// that path reliably fails to load at all. A real HTTP server streams the
// body via `io::copy` regardless, which is how every video site on the
// actual internet already serves multi-gigabyte files.
//
// Scope is intentionally the same as the existing `fs` capability
// (`space-data.json`): anything under the Master's Wheel storage root. This
// introduces no new trust boundary — the frontend can already read that
// whole tree via the fs plugin.
//
// The root is held behind a Mutex, not captured once at spawn time: the
// user can switch Spaces while the app is running, and the server has to
// start serving the newly active Space's records root on the very next
// request — see MediaServerHandle::set_root, called from
// spaces::switch_space_media_root.

use std::{
  fs::File,
  io::{Read, Seek, SeekFrom},
  net::Ipv4Addr,
  path::{Path, PathBuf},
  sync::{
    atomic::{AtomicUsize, Ordering},
    Arc, Mutex,
  },
};

use tiny_http::{Header, Method, Request, Response, Server, StatusCode};

const PORT: u16 = 47821;
// A page with a hero and a few clip players opens well under this; more
// means streams are being left open and not released.
const MANY_ACTIVE_REQUESTS: usize = 16;

// For a video that isn't on this Mac: a URL it can be streamed from
// instead (OneDrive, see storage/service.rs), given its would-be path.
pub type CloudFallback = Arc<dyn Fn(&Path) -> Option<String> + Send + Sync>;

#[derive(Clone)]
pub struct MediaServerHandle {
  root: Arc<Mutex<PathBuf>>,
  fallback: Arc<Mutex<Option<CloudFallback>>>,
  pub stats: Arc<ServerStats>,
}

impl MediaServerHandle {
  pub fn set_root(&self, new_root: PathBuf) {
    *self.root.lock().expect("media server root mutex poisoned") = new_root;
  }

  pub fn set_cloud_fallback(&self, fallback: CloudFallback) {
    *self.fallback.lock().expect("media server fallback mutex poisoned") = Some(fallback);
  }
}

pub fn spawn(initial_root: PathBuf) -> MediaServerHandle {
  spawn_on(PORT, initial_root).0
}

// Performance tracking (updates/2026-12-22 FIX-LAGGING): how many requests
// are being served right now, and how many were served in total.
#[derive(Default)]
pub struct ServerStats {
  pub active_requests: AtomicUsize,
  pub requests: AtomicUsize,
}

// Binds `port` (0 = any free port, for tests and the stress harness) and
// returns the handle plus the port actually bound, or None if binding failed.
pub fn spawn_on(port: u16, initial_root: PathBuf) -> (MediaServerHandle, Option<u16>) {
  let root = Arc::new(Mutex::new(initial_root));
  let fallback: Arc<Mutex<Option<CloudFallback>>> = Arc::new(Mutex::new(None));
  let stats = Arc::new(ServerStats::default());
  let handle = MediaServerHandle { root: Arc::clone(&root), fallback: Arc::clone(&fallback), stats: Arc::clone(&stats) };

  let server = match Server::http((Ipv4Addr::LOCALHOST, port)) {
    Ok(server) => Arc::new(server),
    Err(e) => {
      log::error!("media server: failed to bind 127.0.0.1:{port}: {e}");
      return (handle, None);
    }
  };
  let bound_port = server.server_addr().to_ip().map(|addr| addr.port());

  // One thread per request, not a fixed pool (FIX-LAGGING): a paused player
  // stops reading its `bytes=N-` stream and the thread writing it blocks
  // until the webview closes that socket. With a pool of 4, four paused or
  // abandoned streams starved every later request (the next seek, the next
  // play) until the app restarted. A blocked thread now only holds its own
  // stream, and is freed when the player resumes or drops it.
  std::thread::spawn(move || {
    while let Ok(request) = server.recv() {
      let current_root = root.lock().expect("media server root mutex poisoned").clone();
      let current_fallback = fallback.lock().expect("media server fallback mutex poisoned").clone();
      let active = ActiveRequest::start(Arc::clone(&stats), request.url());
      let spawned = std::thread::Builder::new().name("media-request".into()).spawn(move || {
        let _active = active;
        handle_request(request, &current_root, current_fallback.as_ref());
      });
      if let Err(e) = spawned {
        log::error!("media server: could not start a request thread: {e}");
      }
    }
  });

  (handle, bound_port)
}

// Counts a request as active for exactly as long as it lives, even if
// handling it panics.
struct ActiveRequest(Arc<ServerStats>);

impl ActiveRequest {
  fn start(stats: Arc<ServerStats>, url: &str) -> Self {
    let served = stats.requests.fetch_add(1, Ordering::Relaxed) + 1;
    // Streams that pile up without ever finishing are what caused
    // FIX-LAGGING; say so in app.log if it ever starts happening again.
    if stats.active_requests.fetch_add(1, Ordering::Relaxed) + 1 == MANY_ACTIVE_REQUESTS {
      log::warn!("media server: {MANY_ACTIVE_REQUESTS} requests open at once (request #{served}, {url})");
    }
    Self(stats)
  }
}

impl Drop for ActiveRequest {
  fn drop(&mut self) {
    self.0.active_requests.fetch_sub(1, Ordering::Relaxed);
  }
}

fn handle_request(request: Request, root: &Path, fallback: Option<&CloudFallback>) {
  let raw_path = request.url().split('?').next().unwrap_or("");
  let decoded = percent_decode(raw_path.trim_start_matches('/'));

  // Reject directories explicitly — opening one as a `File` succeeds on
  // macOS, but reading from it later never completes, hanging the
  // connection rather than erroring.
  let resolved = match resolve_within_root(root, &decoded).filter(|path| path.is_file()) {
    Some(path) => path,
    None => {
      // Not on this Mac: stream it from OneDrive if it's there. The
      // fallback only knows exact video paths, so `..` can't reach it.
      let response = match fallback.and_then(|f| f(&root.join(&decoded))) {
        Some(url) => Response::empty(StatusCode(302)).with_header(header("Location", &url)),
        None => Response::empty(StatusCode(404)),
      };
      let _ = request.respond(response);
      return;
    }
  };

  let file = match File::open(&resolved) {
    Ok(file) => file,
    Err(_) => {
      let _ = request.respond(Response::empty(StatusCode(404)));
      return;
    }
  };

  let len = match file.metadata() {
    Ok(meta) => meta.len(),
    Err(_) => {
      let _ = request.respond(Response::empty(StatusCode(500)));
      return;
    }
  };

  let content_type = mime_type_for(&resolved);

  if *request.method() == Method::Head {
    let response = Response::empty(StatusCode(200))
      .with_header(header("Content-Length", &len.to_string()))
      .with_header(header("Accept-Ranges", "bytes"))
      .with_header(header("Content-Type", content_type));
    let _ = request.respond(response);
    return;
  }

  let range_header = request
    .headers()
    .iter()
    .find(|h| h.field.equiv("Range"))
    .map(|h| h.value.as_str().to_string());

  match range_header.and_then(|value| parse_range(&value, len)) {
    Some((start, end)) => respond_partial(request, file, content_type, start, end, len),
    None if range_header_was_present(&request) => {
      let response = Response::empty(StatusCode(416))
        .with_header(header("Content-Range", &format!("bytes */{len}")));
      let _ = request.respond(response);
    }
    None => {
      // No Range header: stream the whole file via `Response::from_file`,
      // which `io::copy`s rather than buffering it — see the module doc.
      let response = Response::from_file(file)
        .with_header(header("Accept-Ranges", "bytes"))
        .with_header(header("Content-Type", content_type));
      let _ = request.respond(response);
    }
  }
}

// `range_header` is consumed by the first lookup above, so a second,
// cheap check here (rather than threading an extra bool through) tells us
// whether a Range header was present but failed to parse/satisfy — that
// case must 416, not fall through to "serve the whole file".
fn range_header_was_present(request: &Request) -> bool {
  request.headers().iter().any(|h| h.field.equiv("Range"))
}

fn respond_partial(
  request: Request,
  mut file: File,
  content_type: &str,
  start: u64,
  end: u64,
  total_len: u64,
) {
  if file.seek(SeekFrom::Start(start)).is_err() {
    let _ = request.respond(Response::empty(StatusCode(500)));
    return;
  }
  let chunk_len = end - start + 1;
  let response = Response::new(
    StatusCode(206),
    vec![
      header("Content-Type", content_type),
      header("Accept-Ranges", "bytes"),
      header("Content-Range", &format!("bytes {start}-{end}/{total_len}")),
    ],
    file.take(chunk_len),
    Some(chunk_len as usize),
    None,
  );
  let _ = request.respond(response);
}

fn header(name: &str, value: &str) -> Header {
  Header::from_bytes(name.as_bytes(), value.as_bytes()).expect("static header name/value is valid ASCII")
}

// Single-range `Range: bytes=start-end` / `bytes=start-` parsing — enough
// for a `<video>` element's needs, no multi-range support.
fn parse_range(header_value: &str, len: u64) -> Option<(u64, u64)> {
  let spec = header_value.strip_prefix("bytes=")?;
  let (start_str, end_str) = spec.split_once('-')?;
  let start: u64 = start_str.parse().ok()?;
  let end: u64 = if end_str.is_empty() {
    len.saturating_sub(1)
  } else {
    end_str.parse().ok()?
  };
  if len == 0 || start > end || start >= len {
    return None;
  }
  Some((start, end.min(len - 1)))
}

fn percent_decode(input: &str) -> String {
  let bytes = input.as_bytes();
  let mut out = Vec::with_capacity(bytes.len());
  let mut i = 0;
  while i < bytes.len() {
    if bytes[i] == b'%' && i + 2 < bytes.len() {
      if let Ok(byte) = u8::from_str_radix(&input[i + 1..i + 3], 16) {
        out.push(byte);
        i += 3;
        continue;
      }
    }
    out.push(bytes[i]);
    i += 1;
  }
  String::from_utf8_lossy(&out).into_owned()
}

// Joins the decoded request path onto the storage root and verifies the
// result still resolves inside it (symlink-aware, via canonicalize) —
// blocks `..` traversal out of the Master's Wheel folder.
fn resolve_within_root(root: &Path, relative: &str) -> Option<PathBuf> {
  let candidate = root.join(relative);
  let canonical_root = root.canonicalize().ok()?;
  let canonical_candidate = candidate.canonicalize().ok()?;
  if canonical_candidate.starts_with(&canonical_root) {
    Some(canonical_candidate)
  } else {
    None
  }
}

fn mime_type_for(path: &Path) -> &'static str {
  match path
    .extension()
    .and_then(|ext| ext.to_str())
    .map(|ext| ext.to_ascii_lowercase())
  {
    Some(ext) if ext == "mov" => "video/quicktime",
    Some(ext) if ext == "mp4" || ext == "m4v" => "video/mp4",
    Some(ext) if ext == "webm" => "video/webm",
    _ => "application/octet-stream",
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  use std::{
    io::Write,
    net::TcpStream,
    time::{Duration, Instant},
  };

  const VIDEO: &str = "call.mp4";

  fn temp_root_with_video(megabytes: usize) -> PathBuf {
    let nanos = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
    let root = std::env::temp_dir().join(format!("mw-media-test-{}-{nanos}", std::process::id()));
    std::fs::create_dir_all(&root).unwrap();
    std::fs::write(root.join(VIDEO), vec![0u8; megabytes * 1024 * 1024]).unwrap();
    root
  }

  fn send_range_request(port: u16, range: &str) -> TcpStream {
    let mut stream = TcpStream::connect((Ipv4Addr::LOCALHOST, port)).unwrap();
    write!(stream, "GET /{VIDEO} HTTP/1.1\r\nHost: localhost\r\nRange: bytes={range}\r\n\r\n").unwrap();
    stream
  }

  // What WebKit's media loader does once a paused player has buffered
  // enough: keeps the `bytes=N-` connection open and stops reading it.
  fn open_stalled_stream(port: u16) -> TcpStream {
    let mut stream = send_range_request(port, "0-");
    let mut first_bytes = [0u8; 4096];
    stream.read_exact(&mut first_bytes).unwrap();
    stream
  }

  fn wait_until(deadline: Duration, condition: impl Fn() -> bool) -> bool {
    let start = Instant::now();
    while start.elapsed() < deadline {
      if condition() {
        return true;
      }
      std::thread::sleep(Duration::from_millis(10));
    }
    condition()
  }

  // Milliseconds until a fresh small range request gets its status line,
  // or None if it took longer than `timeout`.
  fn fresh_request_ms(port: u16, timeout: Duration) -> Option<u128> {
    let start = Instant::now();
    let mut stream = send_range_request(port, "0-1");
    stream.set_read_timeout(Some(timeout)).unwrap();
    let mut status = [0u8; 12];
    stream.read_exact(&mut status).ok().map(|_| start.elapsed().as_millis())
  }

  #[test]
  fn serves_a_fresh_request_while_idle() {
    let (_handle, port) = spawn_on(0, temp_root_with_video(1));
    assert!(fresh_request_ms(port.unwrap(), Duration::from_secs(2)).is_some());
  }

  // FIX-LAGGING regression (updates/2026-12-22 FIX-LAGGING - OPEN): with a
  // fixed pool of 4 workers, the 4th paused player stream starved every
  // later request — the next seek hung until the app restarted.
  #[test]
  fn paused_streams_do_not_block_new_requests() {
    let (handle, port) = spawn_on(0, temp_root_with_video(64));
    let port = port.unwrap();
    let mut held = Vec::new();
    for paused in 1..=12 {
      held.push(open_stalled_stream(port));
      wait_until(Duration::from_secs(1), || active(&handle) >= paused);
      let latency = fresh_request_ms(port, Duration::from_secs(2));
      eprintln!("paused streams={paused} active requests={} fresh request={latency:?} ms", active(&handle));
      assert!(latency.is_some(), "a new request hung with {paused} paused streams open");
    }
  }

  // Repeated pause/seek must not leave anything behind: once the player
  // drops its streams, every request thread is gone again.
  #[test]
  fn dropped_streams_release_their_requests() {
    let (handle, port) = spawn_on(0, temp_root_with_video(64));
    let port = port.unwrap();
    for _round in 0..3 {
      let held: Vec<_> = (0..8).map(|_| open_stalled_stream(port)).collect();
      assert!(wait_until(Duration::from_secs(2), || active(&handle) == 8), "expected 8 open streams, got {}", active(&handle));
      drop(held);
      assert!(wait_until(Duration::from_secs(5), || active(&handle) == 0), "{} requests stayed open after their streams closed", active(&handle));
    }
  }

  fn active(handle: &MediaServerHandle) -> usize {
    handle.stats.active_requests.load(Ordering::Relaxed)
  }
}
