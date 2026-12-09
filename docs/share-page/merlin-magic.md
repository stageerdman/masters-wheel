# Sharing a Performance Review: the few quiet moments (magic)

Author: Merlin (Magic Director). Second step: Columbo → **Merlin** → Jony → Eraser.
Reads: `columbo-research.md`, `principles/magic-ux/how-we-work.md`, `../performance-review-redesign/02-magic.md`.
Jony builds these. Eraser checks them.

## The human truth
Sharing a call is **asking for help with your own work**. The owner feels a little exposed ("they'll see minute 14"). The viewer is busy, on a phone, and a bit wary of a link from a site they don't know. Neither of them wants a show. The owner wants to **trust** that the link works and that "stopped" really means stopped. The viewer wants it to **just open**.

So the magic here isn't delight. It's **calm proof**: every signal appears only once it is true, and it appears softly.

## The world: the same one we already use
**"Things that become true settle in."** (from `02-magic.md`)
- A signal appears only after the server confirms it. When it appears, it fades up to its resting opacity, like ink drying.
- Something that stops being true disappears **at once**. It doesn't linger.
- Anything already true when the screen loads is just there, with no motion.

I tested other worlds (listed under "Cut"). This one wins because it is already in the app, it costs nothing new, and it says exactly what this feature needs to say: *"this is real now."*

## The three moments

### 1. The link exists and is in your clipboard ("Settle", reused)
- **Moment:** the owner clicks **Share**. The app creates the link on the server, then copies it.
- **What they see:** while the server works, the button reads "Sharing…" (the same width, no spinner needed beyond the app's usual one). Only when the server says the link exists, and the clipboard write has worked, does **"Link copied"** fade in (settle: 600 ms, opacity only). It stays for about 2 s, then the control rests in its shared state: a small "Shared" mark plus **Copy link** and **Stop sharing**. Copy link later shows the same "Link copied" settle, quieter (no other change).
- **What they feel:** "Done. I can paste it." They switch to Slack without checking.
- **Why it helps:** the clipboard is the finish line (research key insight 1). One trustworthy signal means no second click to make sure, and less need to open the link just to check (#6).
- **How it could break or confuse:**
  - Showing "Link copied" before the server confirms. That breaks our core rule. If the server fails, there is **no** "copied", just the error where they clicked.
  - The label changes width and the button jumps. Fix the width, or put the confirmation next to the button.
  - A toast or a second "copied" message elsewhere. That would be two places. Keep it on the control only.
  - Reduced motion: "Link copied" just appears, with no fade.

### 2. Stop sharing is true at once ("Gone means gone")
- **Moment:** the owner confirms **Stop sharing**.
- **What they see:** the confirm button reads "Stopping…" until the server confirms. Then the shared state is **removed at once**, with no fade-out. The control is back to plain **Share**, and one short line settles in under it for a few seconds: *"Link stopped. Anyone who opens it now sees that it's no longer shared."* Then the line goes.
- **What they feel:** relief they can believe. After a wrong-chat mistake, the instant cut matches their urgency. Nothing lingers to make them doubt it.
- **Why it helps:** stopping is the highest-trust moment (W3, W4). An instant removal reads as "cut", and the one line answers "what happens to people who click it now?" without them needing to test the old link.
- **How it could break or confuse:**
  - Removing the state before the server confirms. If it fails, the shared state stays and the error shows on the control.
  - A slow fade-out on stopping. That reads as "still sort of on". No fade-out.
  - A celebratory feel (checkmark burst, green). Stopping is calm housekeeping or damage control, not a win.
  - The line must not promise more than is true: downloads already made aren't recalled, so don't say "removed everywhere".

### 3. The viewer's first open: the call is already there ("Settle", for the video)
- **Moment:** the viewer taps the link in a chat app, often on a phone.
- **What they see:** the title, date and the owner's notes are there on the first paint (sent by the server, no blank page, no motion). The video area shows words, **"Loading video…"**, not a black box. When the first frame is ready, the poster frame settles in (600 ms, opacity only). Nothing else moves.
- **What they feel:** "Oh, it just opened." They know at once what this is and what to look for (the notes), before the video is even ready.
- **Why it helps:** answers "what is this and can I watch it?" with no action (research #2, #3, W6). The first impression decides whether a wary viewer trusts the link.
- **How it could break or confuse:**
  - Fading in the whole page, or the notes. That makes the viewer wait, and it's motion with no news. Only the video settles, because only the video *becomes* ready.
  - The settle replaying on every seek or buffer. It plays once, for the first frame only. Later buffering uses the words "Loading video…" over the frame, with no fade.
  - The stopped or broken page uses the same look with one plain sentence, and **no motion at all**. Nothing there is becoming true.
  - Reduced motion: the frame just appears.

## Names
Our rule: labels stay plain and literal, and magic lives only in motion and tone. The app's world (Performance Review, Training Room, Victory Wall) is a **coach and practice** world, so the names should sound like a coach being shown a call, never like publishing.

| Thing | Name | Why |
|---|---|---|
| Share button | **Share** | Everyone knows it. Its tooltip says what it does: "Make a link anyone can open". |
| Copy link | **Copy link** (confirmation: **Link copied**) | Literal. "Link copied" names the thing in the clipboard. |
| Stop sharing | **Stop sharing** | Says what happens. Never "Disable", "Unpublish" or "Revoke". |
| What's-shared line | *"Anyone with the link can watch, read your notes and the review, and download the video."* | Plain consent, once (W1, W2). Never "public". |
| The public page | **Shared review**, shown as a small label above the title. The browser tab and chat preview use the **review title only** (W10). | Ties the page to "Performance Review" without the app's name doing the explaining. The viewer instantly reads "someone shared a review with me". |
| Stopped page | *"This review is no longer shared."* | Calm, no blame, no reason given. |

Our internal name for the page while building can be **"the film room"** (coaches watching tape with a player). It's never shown to users.

## Shared values (reused, nothing new)
| Name | Value | Used by |
|---|---|---|
| settle | `600ms cubic-bezier(0.2, 0, 0, 1)`, opacity only | "Link copied", "Link stopped" line, first video frame |
| (none) | instant | removing the shared state, stopped page, any later buffering |

- Every motion sits behind `prefers-reduced-motion: no-preference`.
- No sound. The owner often has call audio in their headphones, and the viewer may be in a meeting.
- No toasts. Every signal lives on the Share control or on the page itself.

## Ideas I tried and cut
| Idea | Why cut |
|---|---|
| A themed name ("Send to coach", "Film room", "Pass the tape") | Hides what it does. A link can go to a peer, a client or a team. Labels stay literal. |
| A key world (share = hand over a key, stop = change the lock) | A good fit for "re-share makes a new link" (W12), but it would need an icon or words to explain it. |
| A sealed-letter or wax-seal look for the link | Too ornate, and it suggests privacy we don't offer (anyone with the link can open it). |
| A paper-plane or "sent" animation on Share | We don't send anything. The owner pastes it. It would claim something untrue. |
| Confetti when sharing a big win (Victory Wall) | Loud. And it's a guess about mood: the call might be a disaster they're asking help with. |
| A preview card ("this is what they'll see") before the link exists | A real need (W1), but it's an extra step. The one what's-shared line does the job. |
| Labelling notes "What to look for" on the public page | Notes aren't written for the viewer. Some are self-criticism. Relabelling them would mislead. |
| "Shared by Anna" on the page | Personal data on a public page (Q4). Not magic's call. |
| A welcome line for the viewer ("You've been asked to look at this call") | Warm, but it makes a claim we can't know (it may have been forwarded), and it pushes the video down on a phone. |
| A pulsing dot showing the link is "live" | Motion that repeats forever for no news. A still "Shared" mark is enough. |
| A fade-out when sharing stops | Reads as "still partly on". Gone means gone. |
| Fading in the whole public page | Makes the viewer wait, and nothing just happened. |
| A "viewer opened it" signal | Out of scope (Q5), and it's a privacy question. |
| A chime on "Link copied" | Over a call recording in headphones. No. |
| An animated, branded stopped page | Draws attention to a dead end. Calm and still is kinder. |
| Download button that animates progress | The browser already shows download progress. A second one would be clutter. |

## Hand-off
- **Jony:** use the three moments with the one `settle` value from `02-magic.md`. Fix the Share control's width so "Sharing…", "Link copied" and the shared state don't jump. Show "Link copied" and "Link stopped" only after the server (and the clipboard) confirm. Remove the shared state with no fade. On the page, render the title, date and notes on the first paint, show "Loading video…" in the player, and settle only the first video frame. Use the names table as written. If you change any of it, say why in `jony-design.md`.
- **Eraser:** check that no signal appears before it's true, that there's no toast or second confirmation, no fade-out on stop, no motion on the stopped page or on first paint apart from the video frame, no sound, and that reduced motion gives instant states.
- **Columbo:** I took the leans on Q4 (no owner name) and W10 (title only in previews) as given. If the final call differs, only the names table changes.
