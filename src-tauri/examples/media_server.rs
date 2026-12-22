// The app's real media server, standalone, for scripts/perf/video-stress.mjs
// (updates/2026-12-22 FIX-LAGGING - OPEN). Usage: media_server <root> [port]
// Prints `PORT <n>` once, then `STATS active=<a> requests=<r>` every 200 ms.

use std::{path::PathBuf, sync::atomic::Ordering, time::Duration};

use app_lib::media_server::spawn_on;

fn main() {
  let mut args = std::env::args().skip(1);
  let root = PathBuf::from(args.next().expect("usage: media_server <root> [port]"));
  let port: u16 = args.next().map(|p| p.parse().expect("port must be a number")).unwrap_or(0);

  let (handle, bound) = spawn_on(port, root);
  let bound = bound.unwrap_or_else(|| panic!("media server could not bind port {port}"));
  println!("PORT {bound}");
  loop {
    let active = handle.stats.active_requests.load(Ordering::Relaxed);
    let requests = handle.stats.requests.load(Ordering::Relaxed);
    println!("STATS active={active} requests={requests}");
    std::thread::sleep(Duration::from_millis(200));
  }
}
