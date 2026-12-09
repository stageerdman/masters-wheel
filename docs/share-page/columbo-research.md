# Sharing a Performance Review: how people will share and watch (research)

Author: Columbo (UX Detective). First step of the Share work: Columbo → Merlin → Jony → Eraser.
Sources: `docs/performance-review-redesign/01-research.md` and `03-ui-spec.md`, `docs/onedrive-storage/SPEC.md`, the code in `src/elements/PerformanceReview/**` (Detail, the SplitRail views: Question Analysis, Client Card, Scorecard, Victory Wall, Transcript), and how similar tools share calls today: [Gong](https://help.gong.io/docs/share-a-call) and [Fathom](https://help.fathom.video/en/articles/296128) both send a link that works without an account. The page shows the video and transcript, and the owner can stop the link.
I could not watch real users. Every score is a reasoned guess. **Assumptions are marked (A).**

## Summary

**The owner** hires Share for one job: **"get another person's eyes on this call, with as little effort as possible, and without exposing more than I mean to."** Usually that person is a manager, a coach or a peer (A). The owner is at their Mac, often right after reviewing a call. They want a link in their clipboard within seconds, so they can paste it into Slack, WhatsApp or email. They come back to Share for two reasons: to copy the link again, or to stop sharing.

**The viewer** hires the page for one job: **"see the moment they want my opinion on, quickly, and reply."** They open the link from a message, very often **on a phone** (A), with no account and no patience for a sign-in wall. They read the owner's notes first ("what am I looking for?"). Then they press play and jump around. They usually reply in the chat the link came from, not on the page.

The five things that matter most:
1. **Sharing has to be close to instant, but it depends on OneDrive.** A video that isn't safe in OneDrive yet (or an owner who never connected OneDrive) can't be shared. That moment needs to be honest and calm, never a dead end.
2. **The owner must know what the viewer sees before sending.** That means the notes, the Client Card and the scorecard, not just the video. Notes are honest self-criticism, and the Client Card holds facts about the client. Sharing them by surprise breaks trust.
3. **Viewers expect "it just plays."** No login, no Microsoft page, no download needed to watch. It should start fast on a phone on mobile data.
4. **Stop sharing must really stop the link, right away, and every time.** The old link must show a calm "no longer shared" page, never an error or the review.
5. **Read-only must look read-only.** Viewers will try to comment or edit. Nothing on the page should look like a control that doesn't work.

## Scope

**In (MVP):**
- The owner, in the Mac app's Performance Review: create a link, copy it, send it (outside the app), copy it again later, stop sharing. **One way to share.**
- The viewer, on `mw.erdman.xyz/page/[page-id]`, with no login: open the link, watch the video streamed from OneDrive, read the notes and the detail bar (read-only), download the video, and hit a stopped or broken link.
- Phone and laptop browsers for the viewer. Only the Mac app for the owner.

**Out (and why):**
- **Viewer analytics** ("did they watch it?"). People want it (see O8), but it's a second feature and a privacy question. Kept as an open question.
- **Comments, replies or reactions on the page.** Viewers reply in the chat the link came from. Adding comments would make the page a second inbox.
- **Choosing what to include** (hide notes, hide Client Card), **passwords, expiry dates, sharing with specific people.** Each one adds steps or a second path. The MVP has one link with one meaning. W1 and W2 cover the risk this leaves.
- **Sharing a clip or one moment, or a start timestamp in the link.** Useful, but it's a second way to share.
- **Sharing a whole Space, or several reviews at once.** Not an MVP job.
- **Sharing without OneDrive** (uploading the video somewhere else). The goal says the video streams from OneDrive.
- **Training Room and Frame Drills.** Not part of this goal.

## Who and when

- **The seller asking for feedback (A, main owner):** at their desk, just after reviewing a call that went sideways or went great. "I want Anna to see minute 14."
- **The seller with a coach or mentor (A):** weekly. Sends one or two calls before a coaching session.
- **The proud seller (A):** a big win. Sends it to the team or their manager. Victory Wall moments.
- **The manager or coach (main viewer):** gets the link in Slack, WhatsApp or email. Opens it on a phone between meetings, or at their laptop later that day. Busy, and sees many links.
- **The client (A, risky):** some sellers will send the recording to the client after the call ("here's our session"). See W1.
- Owners are on a Mac. Viewers are on anything, **phone first** for the first open (A, based on how links from chat apps get opened).

## Behavior table

L = likelihood, F = frequency (1–10).
For owners, F means how often in a normal month of use. For viewers, F means how often they do it across the links they receive.
Sorted by combined score. **O** = owner, **V** = viewer.

| # | Who | Behavior | L | F | Reason |
|---|---|---|---|---|---|
| 1 | V | **Watch the video** (play, skim, jump) | 9 | 9 | It's the reason the link exists. Almost every open ends in pressing play. |
| 2 | V | **Open the link from a message** (phone or laptop) | 9 | 8 | Every view starts in a chat app or email. On a phone, chat links open in the in-app browser (A). |
| 3 | V | **Read the owner's notes to know what to look for** | 8 | 8 | A 40-minute call is too long. The notes are the "why am I here?" Most owners will write "look at the pricing part" in the notes or the message (A). |
| 4 | O | **Create the link and send it** | 9 | 6 | Every share starts here. Most users share now and then, not daily, so F stays at 6 (unsure, so I picked the lower score). |
| 5 | V | **Jump to a moment using the transcript, or read the scorecard** | 7 | 7 | Clicking a transcript line jumps the video (like in the app). The scorecard answers "how did they do?" without watching. It depends on these views having content. |
| 6 | O | **Open their own link to check what the viewer sees** | 8 | 5 | Nearly everyone checks the first few times ("does it work? what can they see?"), then much less. F set by the long run. |
| 7 | O | **Copy the link again later** | 7 | 5 | The first paste got lost, or a second person asks. It must be the same link, from the same place. |
| 8 | O | **Wonder whether the viewer opened it** | 6 | 5 | A natural worry after sending. The MVP gives no answer, so people will ask in chat. Out of scope, kept as Q5. |
| 9 | V | **Try to comment, reply or edit on the page** | 6 | 5 | The app has editable notes and a clickable title, and the page looks the same. Some will click to type. It must fail politely: nothing should look editable. |
| 10 | O | **Edit notes after sharing and expect the viewer to see the change** | 6 | 4 | "I added a note for you, have a look." Whether the page updates is an open question (Q1). |
| 11 | V | **Download the video** | 6 | 4 | To keep it, to watch offline (plane, bad signal), to cut a clip for team training, or because streaming is slow. Rarer than watching. On a phone it's often a mistake (a big file). |
| 12 | V | **Open the link days or weeks later** | 6 | 4 | Coaches save links for the next session. Old links must still work, or say clearly that they stopped. |
| 13 | O | **Try to share a video that isn't in OneDrive** | 6 | 4 | Never connected OneDrive, or the video is still uploading (a fresh call is the most likely to be shared, and the most likely not to be safe yet). |
| 14 | O | **Stop sharing** | 6 | 3 | After the feedback, after a mistake, or when they've changed their mind about the notes. Rare but high stakes. |
| 15 | O | **Share a big win with the team** | 5 | 3 | Victory Wall moments. Proud, quick, and often to several people at once. |
| 16 | O | **Send the recording to the client** | 5 | 3 | "Here's the recording of our session." Common in coaching and consulting (A). Dangerous with notes and the Client Card visible (W1). |
| 17 | V | **Forward the link to someone else** | 5 | 3 | Manager to their manager, coach to a colleague. The owner can't see it happen (W3). |
| 18 | V | **Show the page on a shared screen** (team meeting) | 4 | 3 | The page becomes a "call review" in a team meeting. Needs a clean, full-width look. |
| 19 | O | **Share several calls in a row** (weekly coaching) | 4 | 3 | One link per review. It's tedious but rare, so the MVP doesn't need a batch tool. |
| 20 | O | **Disconnect OneDrive or remove the video while it's shared** | 3 | 2 | Rare, but it breaks the page quietly (W5). |

### Watch out (low score or edge case, but it can break trust or cause harm)

- **W1. Sharing more than meant.** The page shows the notes and the detail bar: the Client Card (client facts, budget, people), the Question Analysis and the scorecard. A seller who sends the link to the **client**, or to a wide team chat, exposes their private notes and the client's details. The owner must be able to see, **before the link exists**, what anyone with the link will see. This is the biggest trust risk in the feature.
- **W2. The other people in the video.** The recording shows a client who agreed to be recorded, not to be on a public web page. A public link (and a Download button) makes the recording easy to spread. Not ours to solve with UI, but the words should never sound like "publish". Use "anyone with the link", never "public".
- **W3. A link shared by mistake, or forwarded.** Pasted into the wrong chat, or forwarded on. The only fix is **Stop sharing**, so it must be easy to find from the same place, and it must work at once.
- **W4. A link that still works after stopping.** If a stopped link still plays (cached, or the OneDrive file is still reachable by a direct URL), the owner has been lied to. Stopping must cut both the page and the video stream. Never show "stopped" before the server confirms it (our rule: no "done" before it's true).
- **W5. A link that dies quietly.** The owner disconnects OneDrive, removes the video, OneDrive deletes the file, or the sign-in expires. The viewer gets a broken player. The page needs its own calm "this video isn't available right now" state. The owner should see on the Share control that the link is broken (A: in the same place, not a new alert).
- **W6. Slow streaming on a phone.** Mobile data and a large original file (screen recordings can be 1–4 GB an hour). A long black player feels broken. Viewers need words while it loads ("Loading video…"), not just a spinner. Seeking must not restart the whole download (range requests).
- **W7. A viewer who expects to edit or comment.** Notes that look like a text box, a title that looks clickable, or empty views with greyed "Generate" buttons all invite clicks that do nothing. Every generate and edit action must be gone, not disabled.
- **W8. Download on a phone.** Tapping Download on a phone starts a 1 GB+ download into an odd place. The button should say the size (A), so nobody is surprised.
- **W9. A Microsoft or OneDrive screen in front of the viewer.** If streaming falls back to a OneDrive page or a Microsoft sign-in, the viewer thinks the link is broken or a scam. The viewer should never see a login.
- **W10. Link previews in chat apps.** Slack, iMessage and WhatsApp show the page title and image when the link is pasted. A title like "Acme – lost deal, budget issue" leaks into a group chat preview. Be careful about what the preview shows (A: the review title only, no notes).
- **W11. Guessable links.** A page-id that counts up (`/page/41`, `/page/42`) lets strangers browse other people's calls. The id must be long and random.
- **W12. Share again after stopping.** If re-sharing brings back the **old** link, a link the owner thought was dead comes back to life in old chats. Re-sharing should make a new link (Q3).

## Deep dives

The brief asks for 5–8 deep dives. Only a few behaviors have both scores at 7 or more, because sharing is rarer than watching. I took the top six by combined score and added two that the brief names and that carry the most trust risk: **Stop sharing** (W3, W4) and **Download**.

### 1. Watch the video (V)
- **Moment:** a weekday. On a phone in a hallway between meetings, or at a laptop later with headphones on. They just opened the link (see #2).
- **Trigger:** "Anna asked me to look at her call. Minute 14, she said."
- **Thoughts:** "OK, play. Where's minute 14? Drag… too far. Can I make it faster? Is the sound on?"
- **Emotions:** before: willing, a bit rushed. During: focused if it plays at once, irritated if it stalls. After: ready to give an opinion.
- **Expectations:**
  - The player is there at once and starts within a second or two of pressing play.
  - Normal controls: play, scrub, volume, full screen, and speed if possible (A: coaches watch at 1.5×).
  - Seeking is instant-ish. Nothing asks them to download first.
- **Success:** "Tapped play, jumped to the moment, saw it. Took a minute."
- **Friction and fears:**
  - A black box with no words while OneDrive buffers (W6).
  - A Microsoft or OneDrive screen (W9).
  - A player that's tiny on a phone, or that jumps when they rotate.
  - "Is this even the right call?" if there's no title.
- **Product insight:** the video is the page. It should lead, at full width on a phone, with the title close by so they know it's the right call. Buffering needs words, like the app's "Loading from OneDrive…". The app's MediaPlayer behaviour is the standard to meet.

### 2. Open the link from a message (V)
- **Moment:** a notification in Slack, WhatsApp, iMessage or email. Very often on a phone, in the chat app's own browser (A).
- **Trigger:** "Can you take a look at this call? mw.erdman.xyz/page/…"
- **Thoughts:** "What is this site? Do I need an account? Is it safe to tap?"
- **Emotions:** a little guarded (unknown domain), then relieved when it simply opens.
- **Expectations:**
  - It opens with no login, no cookie wall and no app install.
  - It's clear within a second whose call this is and what it is: the title, the date, maybe the owner's name (Q4).
  - The chat preview looks like a real thing, not spam (W10).
- **Success:** "Tapped it, the call was right there."
- **Friction and fears:**
  - Any sign-in prompt. They'll close it and ask for "just the file".
  - A blank page while it loads.
  - A stopped or broken link that looks like a crash, or like a 404 from a hacked site.
- **Product insight:** the first screen must answer "what is this and can I watch it?" with no action. The stopped or broken states are part of this behavior, not edge cases. They need the same look as the page and one plain sentence ("This review is no longer shared."). No navigation bar, no app chrome, no way "into" the owner's app.

### 3. Read the owner's notes to know what to look for (V)
- **Moment:** right after opening, before pressing play, or while the video plays.
- **Trigger:** "This is 40 minutes. What does she want from me?"
- **Thoughts:** "Ah, 'I lost them at pricing, ~14:00'. Let me jump there."
- **Emotions:** oriented, and more willing to help, because the ask is clear.
- **Expectations:**
  - The notes are visible without hunting, near the video, as plain text.
  - Not editable, and not looking editable.
  - On a phone, they're right under the video, not hidden in a tab.
- **Success:** "I knew exactly what to watch."
- **Friction and fears:**
  - Notes that look like an input box (W7).
  - No notes at all, so there's an empty area with a placeholder like "Notes" that looks unfinished.
  - The owner wonders: "Wait, they can read all my notes?" (W1, from the owner's side).
- **Product insight:** notes are the viewer's map, so show them plainly in the app's body style, with no border and no placeholder. If the notes are empty, show nothing rather than an empty box. The same fact makes W1 urgent: since notes are this visible, the owner must know they are shared.

### 4. Create the link and send it (O)
- **Moment:** at the Mac, in Performance Review, right after watching or reviewing the call. Slack or Mail is open in another window.
- **Trigger:** "Anna should see this." Or a manager asked, "send me that call."
- **Thoughts:** "Where's share? Click. Is the link copied? What can they see? Paste into Slack. Done."
- **Emotions:** before: a bit exposed (they're showing their work). During: impatient, it should take seconds. After: relief, and some suspense waiting for a reply.
- **Expectations:**
  - One obvious Share control on the review itself, not in a menu.
  - The link is ready in 1–2 clicks and about 2 seconds, and it ends up **in the clipboard** (that's the real goal; the link is just the means).
  - A clear "Copied" moment they can trust.
  - One plain line saying who can see what: "Anyone with the link can watch, read your notes and download the video."
- **Success:** "Click, copied, pasted. They had it before I'd switched windows."
- **Friction and fears:**
  - **The video isn't in OneDrive yet** (#13). Today's call is the one most likely to be shared, and the one most likely to still be uploading. A blocked Share with no reason is a dead end. "Connect OneDrive in Settings › Storage" is a long detour but an honest one. "Uploading 42%, the link works when it's done" is honest and needs no action from them. Jony decides how; the research only says the reason must be shown where they clicked.
  - Offline: no link can be made.
  - Not knowing whether the notes go along (W1).
  - A second "Share" somewhere else (header, right-click menu) that does something slightly different. That breaks the one-place rule.
- **Product insight:**
  - Share lives in one place on the review.
  - Count the steps: Share, then Copy link, at most 2 clicks from the review to the clipboard. Every extra step needs a safety reason. W1 may justify one, but only if it's the same screen, not a dialog chain.
  - The link must exist on the server before the owner sees "Copied" (never show "done" before it's true).
  - The OneDrive dependency is the main failure path. It needs one clear explanation and one fix in one place, in line with the OneDrive SPEC's "fixes live in Settings › Storage".

### 5. Jump to a moment using the transcript, or read the scorecard (V)
- **Moment:** the same sitting as #1, usually at a laptop. The phone is too small for the rail (A).
- **Trigger:** "Where did the price come up?" or "What score did she get?"
- **Thoughts:** "There's a transcript. Search for 'price'… click, the video jumps. Nice." Or "Scorecard: 3/5 on discovery. Fair."
- **Emotions:** pleasantly surprised. This is more than a video link, and it makes the viewer look prepared when they reply.
- **Expectations:**
  - The detail bar works like in the app: the same bookmarks, and clicking a transcript line seeks the video.
  - Views that have no content say so quietly, or don't show at all. There is never a "Generate" button.
- **Success:** "I found the moment in ten seconds, without scrubbing."
- **Friction and fears:**
  - Four or five coloured bookmark badges (QA, CC, SC, VW, TR) mean nothing to someone who has never used the app.
  - Empty views ("No scorecard yet. Generate") are dead ends for a viewer (W7).
  - Split-rail dragging on a phone.
- **Product insight:**
  - Reuse the detail bar, but read-only: no generate, upload, rename-speaker or undo actions.
  - Views with no content shouldn't appear as empty tabs. A viewer can't fix them, so for a viewer they're noise.
  - The bookmarks need their full names visible somewhere (tooltip or label), because viewers don't know the abbreviations.
  - On a phone, the detail bar goes under the video and notes.

### 6. Open their own link to check what the viewer sees (O)
- **Moment:** just after copying, before or after pasting. On the Mac in a browser, or on their own phone.
- **Trigger:** "Let me make sure it works before my manager clicks it."
- **Thoughts:** "Does it play? Oh, my notes are there. Is the Client Card there too? Can they download it?"
- **Emotions:** a small worry, then reassurance or a jolt (W1).
- **Expectations:**
  - Opening the link is easy (it's in the clipboard, or there's a way to open it from the same Share place).
  - What they see is exactly what the viewer sees, not an "owner view".
- **Success:** "Looks right. Send."
- **Friction and fears:**
  - Discovering only now that the notes are visible, after already pasting the link in a group chat.
  - The page looking different from the app (they wonder if it's even theirs).
  - "Open link" being a second, competing action next to "Copy link" (one-place rule. Jony and Eraser decide whether it earns its place).
- **Product insight:** this behavior is the owner checking consent after the fact. If the Share control already says plainly what's included (#4), this check becomes reassurance rather than discovery. The page should look like Performance Review so the owner recognises their own work at a glance.

### 7. Stop sharing (O), required by the brief, a trust moment
- **Moment:** at the Mac, days after sharing (feedback done), or seconds after (wrong chat).
- **Trigger:** "That went to the wrong channel." Or "Coaching's done, I don't want this floating around."
- **Thoughts:** "Where do I turn it off? Is it really off now? What happens if someone clicks it?"
- **Emotions:** after a mistake: urgent, a little panicked. When tidying up: calm. After: relief, **only if they believe it worked.**
- **Expectations:**
  - It's in the same place they shared from. Clearly destructive, with one confirm (safety reason: it can't be undone for people who already have the link).
  - It takes effect at once.
  - The confirm says what happens: "The link stops working for everyone who has it."
- **Success:** "Stopped. I clicked my old link and it says 'no longer shared'."
- **Friction and fears:**
  - The link still works (W4).
  - Stop sharing is hidden in a menu, or exists in two places.
  - Unclear wording, like "Disable" or "Unpublish".
  - Fear: "if I share again, does the old link come back?" (W12).
- **Product insight:**
  - One place, one confirm, then a state that clearly reads "Not shared".
  - The server must confirm before the app says "stopped".
  - Re-sharing should make a fresh link, so stopping is final for the old one (Q3).
  - The stopped page tells the viewer plainly, with no blame and no detail about why.

### 8. Download the video (V), required by the brief
- **Moment:** at a laptop, wanting a copy. Or on a phone, by accident or because streaming stalls.
- **Trigger:** "I want this for the team training deck," "I'm on a plane tomorrow," or "it keeps buffering, let me just get the file."
- **Thoughts:** "Download. How big is it? Where did it go?"
- **Emotions:** practical. Annoyed if it's huge with no warning, or if it opens a Microsoft page.
- **Expectations:**
  - One clear Download button that gives the original file, with its real name (the review title, A), straight from the browser.
  - The size is shown, so nobody is surprised (W8).
  - Downloading doesn't stop the video playing.
- **Success:** "One click, the file's in my Downloads with a sensible name."
- **Friction and fears:**
  - A 2 GB file starting on mobile data.
  - A file called `hero.mp4`. The app stores videos as `hero.<ext>`, so a viewer gets a meaningless name unless it's renamed.
  - Being sent to OneDrive's own page (W9).
  - The owner's side: "I didn't realise they could keep a copy" (W1, W2).
- **Product insight:** exactly one Download button, labelled with the size. It's the only action on the page apart from playing and reading. The owner's Share line must mention downloading, because a download outlives Stop sharing.

## Key insights

1. **The clipboard is the finish line.** For the owner, Share is done when the link is copied, ideally in 1–2 clicks from the review. Everything else (preview, settings) gets in the way of that.
2. **Say what's shared, once, plainly, before the link exists.** Notes, the detail bar and downloads are part of the share. One honest line at the moment of sharing removes most of the trust risk (W1, W2) without adding a step.
3. **OneDrive is the gate.** "Not in OneDrive yet" is the most likely failure, and it hits exactly the newest calls. It needs a reason where they clicked, and its fix in the place the OneDrive SPEC already uses.
4. **The viewer is on a phone, in a hurry, with no account.** The video leads, notes sit right under it, buffering says so in words, and there's no login, ever.
5. **Read-only means removed, not greyed.** Every generate, edit, upload and rename action is gone. Empty views don't show. Nothing looks like an input.
6. **Stopping must be true.** Same place as Share, one confirm, effective at once for the page and the video, and a calm stopped page. Re-sharing makes a new link.
7. **One way to share.** One Share control on the review, nothing in the header or right-click menu, and Copy link and Stop sharing live in the same place.

## Open questions

- **Q1. Do notes on the page update after sharing?** If the owner edits notes later (#10), does the viewer see the change? **Lean: yes.** The page always shows the latest notes, synced while the app is open, with no "update" button (that would be a second action). A snapshot at share time is simpler to build, but owners will expect "I added a note, look again" to work. Uncle Bob and Jony should decide together. Whichever it is, the owner should never have to guess.
- **Q2. Which detail views appear?** All views that have content, or only some? The Client Card holds client facts and is the riskiest to share (W1). **Lean:** show every view that has content, to keep one simple rule, and name the Client Card in the "what's shared" line if it's included. Captain's call.
- **Q3. Same link or new link after re-sharing?** **Lean: new link**, so a stopped link stays dead (W12).
- **Q4. Does the page show the owner's name?** It helps viewers trust the link (#2), but it's personal data on a public page. **Lean:** the review title and date only, unless the user wants their name shown.
- **Q5. Should the owner see whether the link was opened?** It's a real desire (#8), but out of the MVP. Revisit after launch.
- **Q6. Can a video still uploading be shared?** Options: block with "Uploading 42%. You can share it when it's safe in OneDrive", or make the link now so it starts working once the upload finishes. **Lean: block with the reason.** A link that doesn't play yet would make the viewer's first open a broken one. Jony to decide.
- **Q7. Does the link survive the Mac being off?** It must (viewers open it the next day). That means everything on the page (title, notes, detail bar) has to be on the server, not served by the Mac. This is an assumption for Uncle Bob to confirm.
- **Q8. What happens when OneDrive sign-in expires?** Can the page keep streaming? If not, the owner needs to learn about it from the Share control (W5), and the viewer needs a calm "not available right now" page.
