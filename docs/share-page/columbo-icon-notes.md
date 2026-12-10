# Share icon next to the cloud: quick research notes

Author: Columbo. Feeds Jony's "v2 — icon" work. Builds on `columbo-research.md`, `SPEC.md` and `../cloud-status-icon/03-ui-spec.md`. Assumptions are marked **(A)**.

## 1. Where people look for Share today

- **macOS / iOS:** the system Share glyph is a square with an arrow pointing up (Safari, Photos, Notes, Finder toolbar). Mac users read it as "Share" without a label, but only inside a toolbar, top right.
- **Google Drive / Docs:** "Share" is the rightmost action at the top right. In Docs it's a labelled button. In Drive lists it's a "person +" icon. People expect a dialog with "Copy link" and a sentence about who can open it.
- **Loom:** "Share" at the top right of the video page, and copying the link is the main job. People expect the link right away, then they paste it into Slack or email.
- **Notion:** a text "Share" at the top right. The popover says who has access and has a "Copy link" button.

**The pattern:** top right, the last action in the row, one click to a small panel where Copy link is the main button. Nobody looks for Share in the content area. That's why it belongs in the header, not in the Hero.

## 2. What can get mixed up next to the cloud icon

| Risk | Why it happens | What prevents it |
|---|---|---|
| **Share is read as "upload"** | The Apple share glyph's arrow points up, and an arrow next to a cloud reads like "cloud upload". | The tooltip and `aria-label` say "Share". The shape has no cloud in it. The cloud keeps the ring, never an arrow. |
| **The cloud is read as "share"** | Cloud = online = "others can see it" **(A)**. | The cloud's popover says "safe in OneDrive", never "shared". The Share icon is the only place that talks about a link. |
| **Sharing before the upload is done** | Owners share right after the call, while the ring is still filling. Very likely. | Allow it: S2 "Uploading to OneDrive… 42%", and the link is made when the upload is done. Never block it or show an error. |
| **Not sure whether it's shared** | The text button said "Shared". An icon can't say that. | The icon needs a quiet "on" look when live, and the state goes in the `aria-label`: "Share", "Sharing…", "Shared". |
| **Two dots, two meanings** | Cloud problem = accent dot. Share failed or link broken = accent dot. | Accept it **(A)**: in both cases the dot means "click me, something needs you". Each popover names its own problem. |

## 3. Top behaviors

| # | Behavior | L | F | What they expect |
|---|---|---|---|---|
| B1 | **Share right after a call** (the video is still uploading) | 9 | 8 | **Tooltip:** "Share". **Click:** the panel opens at once, with no extra step. **Not in OneDrive yet:** the same panel shows "Uploading to OneDrive… 42%" and a promise that the link comes when it's done. No error, no dead button. |
| B2 | **Copy the link again** (already shared) | 8 | 8 | **Click:** Copy link is the focused primary button, so 2 clicks. They want to see "Link copied" briefly. Same panel every time. |
| B3 | **Hover to check "what is this icon?"** | 8 | 6 | A tooltip within ~0.5 s that names the action: "Share". Lower F: they learn it after one or two uses. |
| B4 | **Glance: "Is this one shared?"** | 7 | 7 | They want an answer without clicking. The icon looks a little different when live. A screen reader says "Shared". |
| B5 | **Stop sharing** | 6 | 3 | Same icon, "Stop sharing" plus a confirm. Kept for trust, not for how often it happens (watch-out). |

**Watch out (low score, high trust cost):** they click Share thinking it's "upload to OneDrive" and make a public link without meaning to. The consent line must be readable *before* the link exists, as in SPEC S1. It must never be clipped in the icon version.

## 4. What makes the public page feel calm and trustworthy to the viewer

- **"Who sent this, and what is it?"** answered in one glance: SHARED REVIEW, the title, the date. Nothing that looks like a login, an app or an ad.
- **The video is the hero.** It plays in place with the native controls. "Loading video…" is honest. Never a spinner that hangs forever.
- **One Download, with its size.** A plain link they recognise. No sign-up and no "open in app".
- **Nothing to break.** No edit controls, no empty "not generated" boxes, no red. If something is missing, one calm sentence says so.
- **Phone first for the viewer (A):** links are mostly opened from chat on a phone. Video edge to edge, a 44 px Download, and no sideways scrolling.

## Guidance for Jony

1. Put Share **right of the cloud**, the same 28 px square, glyph size, stroke, muted colour, hover and focus ring. It's the last action in the row, as in Drive, Loom and Notion.
2. Pick a glyph that **can't be read as upload next to a cloud**. If you use the Apple square-and-arrow, check it against the uploading ring. A link or chain glyph also matches the real job (Copy link). Test both at 18 px beside the cloud.
3. Tooltip and `aria-label`: **"Share"** (the state in the label: "Sharing…", "Shared", "Share. Couldn't make the link"). Keep the longer "Make a link anyone can open" as the panel's lead, not the tooltip.
4. **Never block Share during an upload.** S2 is the most common first click, so make it the friendliest state.
5. Give the live state a **quiet visible difference** (for example, accent glyph colour). The text "Shared" is gone, and B4 needs it.
6. Public page: title, video, Download, notes. Remove anything a first-time viewer would have to work out.
