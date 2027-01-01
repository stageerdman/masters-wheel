// Perf runs must never make a sound (the user works with headphones on, and
// the review page calls video.play() on every seek). Every browser the perf
// scripts open goes through here: headless, every media element forced muted
// at volume 0 whatever the page asks for, Web Audio removed, and a check that
// stops the run if a media element is ever audible.
import { webkit } from "playwright";

export function launchSilentWebKit() {
  return webkit.launch({ headless: true });
}

// Opens a page whose media can't be unmuted. Use instead of browser.newPage().
export async function newSilentPage(browser, options) {
  const page = await browser.newPage(options);
  await page.addInitScript(forceSilence);
  return page;
}

// Runs in the page before any of its scripts.
function forceSilence() {
  const proto = HTMLMediaElement.prototype;
  const muted = Object.getOwnPropertyDescriptor(proto, "muted");
  const volume = Object.getOwnPropertyDescriptor(proto, "volume");
  const play = proto.play;
  const hush = (el) => {
    muted.set.call(el, true);
    volume.set.call(el, 0);
  };
  Object.defineProperty(proto, "muted", { ...muted, set() { muted.set.call(this, true); } });
  Object.defineProperty(proto, "volume", { ...volume, set() { volume.set.call(this, 0); } });
  proto.play = function silentPlay() {
    hush(this);
    return play.call(this);
  };
  // Autoplay and native controls start playback without play(); media events
  // don't bubble, so catch them on the way down.
  for (const type of ["loadstart", "play", "playing", "volumechange"]) {
    document.addEventListener(type, (e) => e.target instanceof HTMLMediaElement && hush(e.target), true);
  }
  delete window.AudioContext;
  delete window.webkitAudioContext;
  delete window.OfflineAudioContext;
  window.__mwAudible = () =>
    [...document.querySelectorAll("audio, video")].filter((el) => !el.muted || el.volume > 0).length;
}

export class AudibleMediaError extends Error {}

// Throws if any media element on the page could make a sound.
export async function assertSilent(page) {
  const audible = await page.evaluate(() => window.__mwAudible?.() ?? -1);
  if (audible !== 0) {
    throw new AudibleMediaError(audible < 0 ? "silence guard not installed on the page" : `${audible} media element(s) not muted`);
  }
}
