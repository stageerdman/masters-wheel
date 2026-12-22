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
const WORKER_THREADS: usize = 4;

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

// Performance tracking (updates/2026-12-22 FIX-LAGGING): how many workers
// are inside a request right now, and how many requests were served.
#[derive(Default)]
pub struct ServerStats {
  pub busy_workers: AtomicUsize,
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

  for _ in 0..WORKER_THREADS {
    let server = Arc::clone(&server);
    let root = Arc::clone(&root);
    let fallback = Arc::clone(&fallback);
    let stats = Arc::clone(&stats);
    std::thread::spawn(move || {
      while let Ok(request) = server.recv() {
        let current_root = root.lock().expect("media server root mutex poisoned").clone();
        let current_fallback = fallback.lock().expect("media server fallback mutex poisoned").clone();
        let served = stats.requests.fetch_add(1, Ordering::Relaxed) + 1;
        // The FIX-LAGGING suspect: once every worker is inside a request, the
        // next one (a seek) waits. Logged so app.log shows it when the lag hits.
        if stats.busy_workers.fetch_add(1, Ordering::Relaxed) + 1 == WORKER_THREADS {
          log::warn!("media server: all {WORKER_THREADS} workers busy (request #{served}, {})", request.url());
        }
        handle_request(request, &current_root, current_fallback.as_ref());
        stats.busy_workers.fetch_sub(1, Ordering::Relaxed);
      }
    });
  }

  (handle, bound_port)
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

  // FIX-LAGGING root cause (updates/2026-12-22 FIX-LAGGING - OPEN): each
  // paused/abandoned player stream pins one of the WORKER_THREADS forever,
  // so after a few pause/seek cycles every new request — the next seek —
  // waits for a worker that never frees up. Ignored until the fix lands;
  // run it with `npm run test:rust -- media_server --ignored`.
  #[test]
  #[ignore = "reproduces the FIX-LAGGING cause; un-ignore with the fix"]
  fn stalled_streams_do_not_block_new_requests() {
    let (handle, port) = spawn_on(0, temp_root_with_video(64));
    let port = port.unwrap();
    let mut held = Vec::new();
    for paused in 1..=WORKER_THREADS + 2 {
      held.push(open_stalled_stream(port));
      wait_until(Duration::from_secs(1), || handle.stats.busy_workers.load(Ordering::Relaxed) >= paused.min(WORKER_THREADS));
      let busy = handle.stats.busy_workers.load(Ordering::Relaxed);
      let latency = fresh_request_ms(port, Duration::from_secs(2));
      eprintln!("paused streams={paused} busy workers={busy}/{WORKER_THREADS} fresh request={latency:?} ms");
      assert!(latency.is_some(), "a new request hung with {paused} paused streams open ({busy} workers busy)");
    }
  }
}
