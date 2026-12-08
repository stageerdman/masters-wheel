use std::process::Command;

fn main() {
  stamp_build_commit();
  tauri_build::build()
}

// The app logs this at start, so app.log shows which commit is running —
// a stale build otherwise looks exactly like a fix that didn't work.
fn stamp_build_commit() {
  let commit = git(&["rev-parse", "--short", "HEAD"]).unwrap_or_else(|| "unknown".into());
  let dirty = git(&["status", "--porcelain", "--untracked-files=no"]).is_some_and(|s| !s.is_empty());
  println!("cargo:rustc-env=BUILD_COMMIT={commit}{}", if dirty { "+changes" } else { "" });
  if let Some(git_dir) = git(&["rev-parse", "--absolute-git-dir"]) {
    println!("cargo:rerun-if-changed={git_dir}/HEAD");
    println!("cargo:rerun-if-changed={git_dir}/logs/HEAD");
    println!("cargo:rerun-if-changed={git_dir}/index");
  }
}

fn git(args: &[&str]) -> Option<String> {
  let output = Command::new("git").args(args).output().ok()?;
  output.status.success().then(|| String::from_utf8_lossy(&output.stdout).trim().to_string())
}
