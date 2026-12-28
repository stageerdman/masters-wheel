// Stands in for ffmpeg in tests: the "lighter copy" is the first half of
// the source (or, as told, the whole source or a failure).

use std::path::Path;

use super::encode::Encoder;

#[derive(Debug, Clone, Copy, PartialEq, Default)]
pub enum FakeEncoder {
    #[default]
    Half,
    // The copy comes out as big as the source: not lighter.
    Same,
    Fails,
}

impl Encoder for FakeEncoder {
    fn encode(&self, source: &Path, dest: &Path, progress: &dyn Fn(u8)) -> Result<(), String> {
        let bytes = std::fs::read(source).map_err(|e| format!("reading {}: {e}", source.display()))?;
        let kept = match self {
            FakeEncoder::Half => &bytes[..bytes.len() / 2],
            FakeEncoder::Same => &bytes[..],
            FakeEncoder::Fails => return Err("ffmpeg said no".into()),
        };
        progress(50);
        std::fs::write(dest, kept).map_err(|e| format!("writing {}: {e}", dest.display()))?;
        progress(100);
        Ok(())
    }
}
