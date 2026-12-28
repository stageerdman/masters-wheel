// Makes the lighter streaming copy that goes to OneDrive instead of the
// original: 1080p at most, a few Mbit/s, index at the front (+faststart) so
// a shared jump plays fast. Settings were picked by measuring the real
// 27-min call — see updates/2026-12-29 LIGHT-STREAM - OPEN/wiki.md.

use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use crate::util::{media_duration_seconds, resolve_binary};

// Runs on the storage worker thread; `progress` gets 0–100 as it goes.
pub trait Encoder: Send + Sync {
    fn encode(&self, source: &Path, dest: &Path, progress: &dyn Fn(u8)) -> Result<(), String>;
}

pub struct FfmpegEncoder;

const VIDEO_BITRATE: &str = "3M";
const VIDEO_MAXRATE: &str = "4M";
const VIDEO_BUFSIZE: &str = "6M";
const AUDIO_BITRATE: &str = "128k";

impl Encoder for FfmpegEncoder {
    fn encode(&self, source: &Path, dest: &Path, progress: &dyn Fn(u8)) -> Result<(), String> {
        let part = part_path(dest);
        let duration_us = media_duration_seconds(source).map(|s| (s * 1_000_000.0) as u64);
        let result = run_ffmpeg(&args(source, &part), duration_us, progress)
            .and_then(|_| std::fs::rename(&part, dest).map_err(|e| format!("saving {}: {e}", dest.display())));
        if result.is_err() {
            let _ = std::fs::remove_file(&part);
        }
        result.map_err(|e| format!("encoding {}: {e}", source.display()))
    }
}

fn part_path(dest: &Path) -> PathBuf {
    let mut name = dest.as_os_str().to_owned();
    name.push(".part");
    PathBuf::from(name)
}

fn run_ffmpeg(args: &[String], duration_us: Option<u64>, progress: &dyn Fn(u8)) -> Result<(), String> {
    let mut child = Command::new(resolve_binary("ffmpeg"))
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("ffmpeg isn't available ({e})"))?;
    // stderr is drained on its own thread so a chatty ffmpeg never blocks
    // on a full pipe while we read progress from stdout.
    let stderr = child.stderr.take().map(|s| std::thread::spawn(move || std::io::read_to_string(s).unwrap_or_default()));
    if let (Some(stdout), Some(total)) = (child.stdout.take(), duration_us) {
        let mut last = None;
        for line in BufReader::new(stdout).lines().map_while(Result::ok) {
            if let Some(pct) = parse_progress(&line, total).filter(|p| Some(*p) != last) {
                last = Some(pct);
                progress(pct);
            }
        }
    }
    let status = child.wait().map_err(|e| format!("waiting for ffmpeg: {e}"))?;
    let stderr = stderr.and_then(|h| h.join().ok()).unwrap_or_default();
    if !status.success() {
        return Err(last_lines(&stderr, 3));
    }
    Ok(())
}

fn last_lines(text: &str, n: usize) -> String {
    let lines: Vec<&str> = text.lines().filter(|l| !l.trim().is_empty()).collect();
    lines[lines.len().saturating_sub(n)..].join(" / ")
}

// ffmpeg's `-progress` lines look like `out_time_us=12345678`.
pub fn parse_progress(line: &str, duration_us: u64) -> Option<u8> {
    let done: u64 = line.strip_prefix("out_time_us=")?.trim().parse().ok()?;
    if duration_us == 0 {
        return None;
    }
    Some((done.saturating_mul(100) / duration_us).min(99) as u8)
}

pub fn args(source: &Path, dest: &Path) -> Vec<String> {
    let s = |v: &str| v.to_string();
    vec![
        s("-nostdin"),
        s("-y"),
        s("-i"),
        source.display().to_string(),
        // Never upscale; keep the aspect ratio with an even width.
        s("-vf"),
        s("scale=-2:'min(1080,ih)'"),
        s("-c:v"),
        s("h264_videotoolbox"),
        s("-b:v"),
        s(VIDEO_BITRATE),
        s("-maxrate"),
        s(VIDEO_MAXRATE),
        s("-bufsize"),
        s(VIDEO_BUFSIZE),
        s("-pix_fmt"),
        s("yuv420p"),
        // A keyframe every 2 s (at 30 fps) so a jump starts close by.
        s("-g"),
        s("60"),
        s("-c:a"),
        s("aac"),
        s("-b:a"),
        s(AUDIO_BITRATE),
        s("-movflags"),
        s("+faststart"),
        s("-f"),
        s("mp4"),
        s("-progress"),
        s("pipe:1"),
        dest.display().to_string(),
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn progress_is_a_percentage_of_the_duration() {
        assert_eq!(parse_progress("out_time_us=5000000", 10_000_000), Some(50));
        assert_eq!(parse_progress("out_time_us=0", 10_000_000), Some(0));
    }

    #[test]
    fn progress_never_says_done_before_ffmpeg_exits() {
        assert_eq!(parse_progress("out_time_us=12000000", 10_000_000), Some(99));
    }

    #[test]
    fn other_progress_lines_are_ignored() {
        assert_eq!(parse_progress("frame=120", 10_000_000), None);
        assert_eq!(parse_progress("out_time_us=N/A", 10_000_000), None);
        assert_eq!(parse_progress("out_time_us=5", 0), None);
    }

    #[test]
    fn args_make_a_faststart_mp4_at_most_1080p_into_dest() {
        let a = args(Path::new("/in/hero.mov"), Path::new("/out/s-r.mp4.part"));
        let joined = a.join(" ");
        assert!(joined.starts_with("-nostdin -y -i /in/hero.mov "));
        assert!(joined.contains("-movflags +faststart"));
        assert!(joined.contains("min(1080,ih)"));
        assert!(joined.contains("-f mp4"));
        assert_eq!(a.last().unwrap(), "/out/s-r.mp4.part");
    }

    #[test]
    fn part_path_appends_part() {
        assert_eq!(part_path(Path::new("/a/b.mp4")), PathBuf::from("/a/b.mp4.part"));
    }
}
