// Every word the Share control shows, derived from `share_status` and the
// popover's own moment-to-moment state (docs/share-page/SPEC.md, Part 1).
// Pure, relative imports only, tested by shareText.test.mjs.

export type ShareState =
  | "none"
  | "notConnected"
  | "signedOut"
  | "waitingForUpload"
  | "linking"
  | "publishing"
  | "live"
  | "stopping"
  | "failed";

export type ShareStatus = {
  state: ShareState;
  url: string | null;
  uploadPercent: number | null;
  offline: boolean;
  reason: string | null;
  linkBroken: boolean;
};

export type ShareUi = { confirming: boolean; justCopied: boolean; justStopped: boolean; copyFailed: boolean };

export type PrimaryAction = "copy" | "start" | "stop" | "none";

export type ShareView = {
  notice: { lead: string; rest: string } | null;
  showConsent: boolean;
  stoppedLine: string | null;
  primary: { label: string; action: PrimaryAction; enabled: boolean } | null;
  fix: { label: string; href: string } | null;
  secondary: "stop" | "cancel" | null;
};

export const CONSENT =
  "Anyone with the link can watch and download the video, and read your notes, the call details and the review. Later changes show up too.";
export const STOPPED_LINE = "Link stopped. Anyone who opens it now sees that it's no longer shared.";
const STORAGE = "/settings?section=storage";

export function buttonLabel(status: ShareStatus): string {
  switch (status.state) {
    case "waitingForUpload":
    case "linking":
    case "publishing":
      return "Sharing…";
    case "live":
      return "Shared";
    case "stopping":
      return "Stopping…";
    default:
      return "Share";
  }
}

// The accent dot and its spoken label, or null when all is well.
export function problemLabel(status: ShareStatus): string | null {
  if (status.state === "live" && status.linkBroken) return "Shared. The link has a problem";
  if (status.state === "failed") return "Share. Couldn't make the link";
  return null;
}

// The icon's tooltip and spoken name: the problem if there is one, else the
// state word. One string, so what you hover is what a screen reader says.
export function iconLabel(status: ShareStatus): string {
  return problemLabel(status) ?? buttonLabel(status);
}

const view = (parts: Partial<ShareView>): ShareView => ({
  notice: null,
  showConsent: true,
  stoppedLine: null,
  primary: null,
  fix: null,
  secondary: null,
  ...parts,
});

const signIn = { label: "Sign in to OneDrive", href: STORAGE };

export function shareView(status: ShareStatus, ui: ShareUi): ShareView {
  const offlineNotice = status.offline ? { lead: "You're offline.", rest: "The link is made when you're back." } : null;
  switch (status.state) {
    case "notConnected":
      return view({
        notice: { lead: "Sharing needs OneDrive.", rest: "The video streams from your OneDrive, so connect it first." },
        // Nothing can be published from here; S1 shows consent before Copy link.
        showConsent: false,
        fix: { label: "Connect OneDrive in Settings", href: STORAGE },
      });
    case "signedOut":
      return view({ notice: { lead: "OneDrive signed out.", rest: "Sign in to share." }, showConsent: false, fix: signIn });
    case "waitingForUpload":
      return view({
        notice: offlineNotice,
        primary: {
          label: status.offline ? "Sharing…" : `Uploading to OneDrive… ${status.uploadPercent ?? 0}%`,
          action: "none",
          enabled: false,
        },
        secondary: "cancel",
      });
    case "linking":
    case "publishing":
      return view({ notice: offlineNotice, primary: { label: "Sharing…", action: "none", enabled: false }, secondary: "cancel" });
    case "live":
      if (ui.confirming) {
        return view({
          notice: {
            lead: "Stop sharing this review?",
            rest: "The link stops working for everyone who has it. Copies already downloaded stay where they are.",
          },
          showConsent: false,
          primary: { label: "Stop sharing", action: "stop", enabled: true },
          secondary: "cancel",
        });
      }
      if (status.linkBroken) {
        return view({
          notice: { lead: "The link can't play the video right now.", rest: status.reason ?? "" },
          fix: status.reason === "signedOut" ? signIn : { label: "Storage settings", href: STORAGE },
          secondary: "stop",
        });
      }
      return view({ primary: copyButton(ui), secondary: "stop" });
    case "stopping":
      if (status.reason === "signedOut") {
        return view({
          notice: { lead: "OneDrive signed out.", rest: "The link stays on until you sign in again." },
          showConsent: false,
          fix: signIn,
        });
      }
      return view({
        notice: status.offline ? { lead: "Waiting for the internet.", rest: "The link stays on until it's stopped." } : null,
        showConsent: false,
        primary: { label: "Stopping…", action: "none", enabled: false },
      });
    case "failed":
      return view({
        notice: { lead: "Couldn't make the link.", rest: status.reason ?? "" },
        primary: { label: "Try again", action: "start", enabled: true },
      });
    case "none":
      return view({
        stoppedLine: ui.justStopped ? STOPPED_LINE : null,
        primary: { label: "Copy link", action: "start", enabled: true },
      });
  }
}

function copyButton(ui: ShareUi): ShareView["primary"] {
  if (ui.copyFailed) return { label: "Couldn't copy. Try again", action: "copy", enabled: true };
  if (ui.justCopied) return { label: "Link copied", action: "copy", enabled: true };
  return { label: "Copy link", action: "copy", enabled: true };
}
