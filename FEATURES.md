# Features

Running tracker: what's built (as UI shell — fake data, no backend) vs. what
still needs to be dictated and built. Update this whenever a feature moves
between the two lists. Each page gets its own section as pages get added.

## Packaging (native app)

### Built
- [x] Packaged as a native macOS app via Tauri: Next.js builds to a static
      export (`output: "export"`), and Tauri wraps it in a real `.app`
      bundle (`npm run app:build`) instead of a browser tab. UI shell is
      unchanged — this only changes how it's launched/distributed.

### To build (real functionality — not started)
- [ ] Windows/Linux packaging (macOS-only for now)
- [ ] Code signing / notarization for distribution outside this machine

## AI Assistant (global — every page)

### Built — real backend
- [x] Real replies: the user's own authenticated local Claude Code CLI,
      invoked headlessly (not the Anthropic API — see
      `updates/2026-10-30 AGENTS-ENGINE - OPEN/wiki.md`), streamed in
      token-by-token. Session continuity via a resumed `claudeSessionId`
      per chat session.
- [x] Knowledge grounding (real RAG, Tier 2 — local embeddings + vector
      search, no server/API key): an agent's knowledge files are
      extracted, chunked, and embedded on-device (`fastembed`), stored in
      a per-agent SQLite + `sqlite-vec` database, and the chunks most
      relevant to each message are retrieved and woven into that turn's
      system prompt — bounded context cost no matter how large the
      underlying knowledge base is.
- [x] Persona-break fix: `assistant.rs` now calls the CLI with
      `--system-prompt` (replaces Claude Code's own default system prompt)
      instead of `--append-system-prompt` (which left it in place
      alongside the persona). Appending left two contradicting identities
      in context — confirmed by hand the model would resolve that by
      explicitly disregarding the persona and self-identifying as Claude
      Code, especially when asked directly what it is/can do; replacing
      removes the contradiction outright. Every agent's system prompt is
      also unconditionally wrapped in `<persona>` tags + a "stay fully in
      character" rule (not just agents with knowledge files) as a second,
      defensive layer. See
      `updates/2026-11-01 MULTI-AGENT-CHAT - OPEN/wiki.md`.
- [x] No default/generic assistant persona. Sending requires exactly one
      real agent active in the chat (dragged in, clicked, or @mentioned);
      0 or 2+ active agents blocks sending with an inline system message
      instead of falling back to a generic voice.
- [x] The chat roster is the same real, persisted `Agent` as the `Agents`
      builder page — not a separate fixture list (see the Agents page
      section below; this was previously an explicitly deferred decision).
- [x] Messages render real markdown (headings, bold/italics, lists,
      blockquotes, tables, links, inline/fenced code) instead of plain
      text — see `updates/2026-10-30 CHAT-UX - OPEN`. Fenced code blocks
      get a monospace font (Geist Mono, a deliberate one-case exception
      to the single-font rule) and a bordered box, but no per-token
      syntax-highlighting colors — that would need a many-color token
      budget the app's deliberate 5-color core palette doesn't have.
      `@mention` highlighting still works inside markdown (bold text,
      list items, etc.) via a custom remark plugin.
- [x] Opening a brand-new, nobody-picked-yet chat shows an agent picker
      (`AgentPicker`) in the chat column instead of the empty composer —
      "who do you want to chat with?" is now the first thing. A header
      button starts a genuinely new chat (previously there was exactly
      one blank session created at mount and no way to get back to that
      state after navigating away from it). A draft session is marked
      explicitly (`ChatSession.isDraft`), not inferred from having no
      agent/messages — a real, legitimately-empty session can't get
      mistaken for one.
- [x] A dedicated chat's empty state shows that agent's own profile
      (photo, name, description) instead of "Ask anything.", and every
      one of that agent's replies carries a tiny avatar + name label —
      which agent you're talking to stays visible the whole conversation,
      not just at the start.
- [x] `HistoryList` shows each past chat's title, how long ago it was,
      and a tiny photo of its agent next to the date — a session's
      "primary" agent is its dedicated `agentId` if there is one, else
      the first `activeAgentIds` entry. Draft (nobody-picked-yet)
      sessions are filtered out of history entirely rather than showing
      as a fake "Now" entry. Right-clicking a history entry offers
      "Delete chat" (native confirmation first, not undoable); deleting
      the active chat falls back to the next most-recently-used one, or
      a fresh draft if none are left.
- [x] The window itself is a real glass surface ("Dock" concept, explored
      as a standalone HTML artifact first — see
      `updates/2026-10-30 CHAT-UX - OPEN`): transparent background +
      `backdrop-filter: blur(4px)` + a hairline border + a faint diagonal
      sheen, one blur region for the whole window (not one per
      sub-panel, deliberately, for performance) — `Sidebar`/`Composer`/
      the chat column all dropped their opaque fill so it shows through
      consistently.
- [x] Every place an agent appears in the chat (`AgentRosterItem`,
      `AgentPicker`, `AgentStrip`, `HistoryListItem`, the `@mention`
      picker in `Composer`) renders its real uploaded photo via the
      shared `AgentAvatar` element, falling back to the initial-letter
      badge only when no photo was uploaded; a blank `description` falls
      back to "No description yet." instead of an empty line
      (`src/lib/agents/description.ts`).

### Built (UI shell only — no real functionality behind it)
- [x] `AIAssistant` replaces the Next.js dev-mode badge: fixed bottom-left
      trigger icon (3 rotating unfinished concentric rings), lives above
      every route via the root layout
- [x] Pressing the trigger expands it into a floating window anchored at
      that corner; a header h-line button collapses it back (both
      directions animate, with a reduced-motion opacity-only fallback)
- [x] Chat content: message list (user bubbles vs. flush assistant text),
      auto-growing composer; empty state is that agent's own profile (see
      "Built — real backend" above) with "Ask anything." as the generic
      fallback for the rare case of no agent at all
- [x] Drag the header to snap the window between 2 docked forms — left
      (small, default, bottom-left) and center (bigger, horizontally
      centered) — both bottom-flush, top-rounded corners only; a
      ghost-box preview of the exact landing geometry shows while
      dragging, with the targeted zone highlighted; disabled below
      640px viewport width
- [x] Drag the window's top-right corner to manually resize whichever
      dock is active; redocking (dragging the header again) always
      snaps back to that zone's predefined size
- [x] Hold Option/Alt while dragging the header or resizing to redefine
      whichever preset (left/center) is currently active — not a
      separate freeform mode, the preset itself permanently takes on the
      new position/size, persisted to `localStorage`; a plain drag still
      always snaps between the 2 presets, now rendering each one's saved
      override if it has been redefined
- [x] Header's side-menu button (left) toggles a `Sidebar` as a real
      split layout — it pushes/narrows the chat column (flex width,
      like Claude's sidebar), not an overlay; collapse button sits on
      the header's right side
- [x] `Sidebar` is a single stacked panel, no tab switcher: `AgentStrip`
      (icon + name, ordered by how recently each agent was chatted with,
      scrolls horizontally rather than wrapping) sits above a small
      standardized "History" label and `HistoryList` below it. Below
      ~480px of content width, the sidebar takes over the whole content
      area instead of splitting (phone-drawer behavior) — closing it is
      the only way back to the chat at that size.
- [x] `HistoryList` switches between past sessions; `AgentStrip` lets you
      click an agent to immediately open your one dedicated chat with
      them, creating it on first click and reusing it after. No
      drag-and-drop — dropped as confusing, UI-only clutter (it added an
      agent to a persistent, separately-tracked "active" roster that
      didn't actually reflect who'd said anything).
- [x] Typing `@` in the composer opens a picker (with real agent photos)
      filtered by what you type (click or Arrow keys + Enter/Tab to pick,
      Escape to dismiss); selecting an agent inserts `@AgentName` in the
      message, rendered as a styled accent tag once sent. Mentioning
      someone only affects who replies to that one message (see below) —
      it no longer adds a persistent chip/"added to the conversation"
      notice to the chat (dropped for the same reason as drag-and-drop
      above: the signal worth keeping is who's actually *replied*, which
      now lives in `HistoryList` instead — see `resolveRespondedAgents`).
- [x] Mention-addressed multi-agent replies: a message with no @mention
      gets a reply from the one agent the chat is dedicated to
      (`session.agentId`); @mentioning one or more agents overrides that
      for just that message — exactly the mentioned agents reply, each
      dispatched in parallel (no turn-taking, no moderator) and each
      under their own avatar (`message.agentId`). Each agent keeps its
      own private resumed Claude Code CLI session even inside a shared
      thread (`ChatSession.claudeSessionIds`, keyed by agent) — one
      agent's replies are never fed into another's native session;
      cross-agent awareness instead comes from injecting a speaker-
      labeled transcript delta (everything since that agent's own last
      reply) into its turn's input. See
      `updates/2026-11-01 MULTI-AGENT-CHAT - OPEN`.
- [x] Chat sessions and their messages persist across reloads —
      `src/lib/chat` writes one real file per real conversation under
      the app's own data directory (same on-disk-JSON precedent as
      `src/lib/agents`), loaded back into `HistoryList` on next open.
      Draft ("pick someone") sessions stay ephemeral/in-memory only, never
      written to disk.
- [x] `HistoryListItem` shows the real photo of every distinct agent
      that has actually replied in that chat (`resolveRespondedAgents`,
      computed from message authorship), not just the chat's dedicated
      agent — a thread where you brought in someone else via `@mention`
      shows that here.
- [x] Right-clicking a chat in history also shows a real context-usage
      gauge (`ContextUsageGauge`, in `ContextMenu`'s new optional header
      slot): a 0–100 bar (green → amber → red, reusing the existing
      status colors as a fill ramp — see its own comment for why that's
      not a new 6th color) plus a compact token count ("400k"), for
      whichever agent in that chat is closest to filling its context
      window. Powered by real numbers from the CLI's own `usage`/
      `modelUsage` report on every reply (`assistant.rs`'s
      `extract_context_usage`), persisted per-agent
      (`ChatSession.contextUsage`) alongside `claudeSessionIds`.
- [x] A chat is auto-named off its first message, the same beat Claude/
      ChatGPT do it at — a new, cheap, one-shot, non-persona Rust command
      (`name_chat`, deliberately separate from `ask_agent`: no `--resume`,
      no MCP tools, no persona system prompt) fires once per session right
      after the first user message sends.
- [x] Picking an agent for a new chat no longer hits disk or shows in
      History by itself — `ChatSession.isDraft` now only flips to `false`
      (and the session only gets its first `saveSession`) once an actual
      message sends. Picking an agent just switches the chat column's
      view (`AgentPicker` → composer); abandoning a picked-but-unsent chat
      leaves nothing behind.
- [x] A new chat's default title (before auto-naming lands, or if it
      fails) is the tagged/suggested Performance Review record's own
      title when one exists ("the client we're talking about"), falling
      back to "Chat with {agent}" otherwise.
- [x] Right-click → **Rename** in `HistoryListItem`, inline-edit (click-
      to-edit input, same idiom as `Hero`'s record title) committed on
      blur/Enter, discarded on Escape.
- [x] Selecting a chat or starting a new one auto-collapses the sidebar,
      but only once it's actually acting as a full-width overlay (the
      same `@container window-content (max-width: 480px)` breakpoint
      `Sidebar` already had) — untouched in the normal side-by-side
      layout. A new shared `src/lib/useNarrowContainer.ts` hook mirrors
      that CSS breakpoint in JS for this one decision that can't be
      expressed in CSS alone.
- [x] A full-screen "universal" chat page at `/chat` (`ChatPage`), wired
      to Main Menu's previously-unwired "Chat with AI" item — the same
      engine and the same designed chat experience as the floating
      widget (`Sidebar`/`AgentPicker`/`TagBar`/`MessageList`/`Composer`,
      reused unchanged, not copy-pasted), just laid out full-screen with
      a persistent, default-open sidebar showing every chat in the active
      Space. Its own independent `useAIAssistant()` instance — disk is
      the shared source of truth, not any live cross-instance link, which
      is why the floating widget hides itself entirely on this route
      (`AIAssistant.tsx`'s `HIDDEN_ON_ROUTES`) rather than risk two
      out-of-sync copies of the same chat state on screen at once. Landing
      this page also meant promoting `Sidebar`/`AgentPicker`/`Composer`/
      `MessageList`/`TagBar` (and their own nested children) out from
      under `AIAssistantWindow/children/` to flat `src/elements/`, per
      this project's own element convention, now that they have a second
      consumer.

### Built — MCP tool calling (Performance Review visibility)
- [x] Every reply is now generated with real MCP tools granted
      (`--mcp-config`/`--strict-mcp-config`/`--allowedTools`, pointing
      at this app's own re-exec'd binary — see
      `src-tauri/src/mcp/server.rs`): `list_performance_reviews`/
      `get_performance_review` (Performance Review's metadata-only list +
      gated real notes/transcript/question-analysis content) and, since
      this was generalized (2026-11-09, see
      `updates/2026-11-06 TRAINING-ROOM - OPEN/wiki.md`), the same pair
      for Training Room — `list_training_sessions`/`get_training_session`
      — covering every discipline, not just Performance Review records.
- [x] A visible tag chip bar between the window header and the chat
      (`TagBar`/`TagChip`) — "suggested" (dashed, muted) follows
      whichever Performance Review record *or Training Room session* is
      currently open (`src/lib/mcp/activeTaggedResource.ts`, one shared
      store for both); "active" (solid, accent) means the AI has
      actually read that resource. Both removable via a hover-revealed
      ×. Scoped to one chat session — switching chats starts with none,
      switching back restores them.
- [x] Reading any resource (either kind) is always allowed — no
      Decline/Allow/Always Allow prompt (removed 2026-11-10, see
      `updates/2026-11-01 MCP-TOOLS - OPEN/update v2.md`'s Phase F: it
      only ever guarded against "irrelevant" reads, which the model's
      own judgment already handles). Reading a suggested-tagged resource
      still promotes it to active automatically, via the same local
      bridge (`src-tauri/src/mcp/bridge.rs`), purely so it keeps feeding
      this chat's context after the user navigates away — not a
      permission grant.
- [x] `search_performance_reviews` (2026-11-10, see
      `updates/2026-11-01 MCP-TOOLS - OPEN/update v2.md`): a literal
      word/phrase search across every record's title, description,
      notes, transcript, and question analysis — lets the AI find which
      call(s) something was actually said in (e.g. "find calls where I
      used temperature check") without opening records one at a time.
      Every content match returns a real snippet; qualitative/subjective
      questions (e.g. "which call was tough for me") are answered by the
      model reasoning over `list_performance_reviews`' already-ungated
      `description` field instead, no search needed. Results render as
      a dedicated `SearchResults` chat card (title/date/description or
      snippet per match), appended the moment the tool result comes
      back mid-reply.

### To build (real functionality — not started)
- [ ] More MCP tools beyond Performance Review/Training Room (e.g.
      Agents, Notion) — the per-tool pattern in
      `src-tauri/src/mcp/tools/` is in place, nothing else wired yet
- [ ] Keyboard-only path to cycle dock states / toggle the side menu
      (currently pointer-only)

## Spaces (global — every page)

### Built — real backend
- [x] Multiple isolated Spaces, each with a genuinely separate set of
      Agents, chat history, and Performance Review records — not a UI
      filter over shared data. Every Space's data lives together under one
      real, Finder-visible folder: `~/Documents/Master's Wheel/
      <Space name>/{agents,chats,records}/`, with a `spaces.json` registry
      (id/name/icon/folder) alongside the Space folders, not inside any of
      them. `src/lib/spaces` owns the registry and active-Space store;
      `src-tauri/src/spaces.rs` owns the one-time migration.
- [x] First launch after this feature shipped auto-migrated all
      pre-existing data (Agents and chats, previously under the hidden app
      data dir; Performance Review records, previously flat under
      `~/Documents/Master's Wheel/`) into a `Default` Space, via real
      filesystem renames (not byte-copies, so even large videos moved
      instantly) — copy-then-delete-source only as an `EXDEV`
      cross-device fallback. See this update's `wiki.md`.
- [x] Switcher lives in Main Menu's top-right corner (`SpaceSwitcher`):
      just the current Space's icon, no label/background chrome at rest —
      click opens a dropdown of every Space (icon + name) plus "Add
      Space". Icons are a curated `@phosphor-icons/react` duotone set (32
      of them), rendered as one uniform white glyph per Space (the icon
      identifies the Space, not a color). The dropdown clamps to the
      viewport (`AnchoredPopup`'s own fix, shared by every other consumer
      of that element too) — it previously overflowed off-screen for a
      trigger this close to the corner.
- [x] "Add Space": name + icon-grid picker, creates the Space's on-disk
      folders and switches into it immediately — a brand-new Space starts
      with zero Agents, zero chat history, and zero records, including in
      the always-mounted AI Assistant (which resets its in-memory state on
      every Space switch, not just on next open).
- [x] Right-click a Space in the dropdown → "Edit Space" (rename + change
      icon — a name change renames the real on-disk folder too, since the
      folder name is derived from the display name; collision-checked the
      same way a new Space's folder name is) or "Delete Space" → a modal
      requiring the literal word "delete" typed in before the button
      enables — the highest-stakes destructive action in the app (an
      entire Space's Agents/chats/records, gone at once), so a higher bar
      than this app's usual native-confirm pattern. Deleting the active
      Space switches to another remaining one first; the last remaining
      Space can't be deleted ("Delete Space" is omitted from the menu
      entirely for it, not shown disabled).

### To build (real functionality — not started)
- [ ] Reordering Spaces in the dropdown
- [ ] Per-Space UI preferences (e.g. `StatFilterBar`'s saved date range,
      the AI Assistant dock position) are still global `localStorage`
      keys, not Space-scoped — low-priority, flagged but not built this
      round

## Main Menu page

### Built (real functionality)
- [x] Top-right corner: `SpaceSwitcher` — see the "Spaces" section above
      for the full feature; this page is just where it's mounted.

### Built (UI shell only — no real functionality behind it)
- [x] `MainMenu` at `/`: wallpaper background, left `NavMenu` (5 items:
      Performance Review, Analytics, Training, Chat with AI, Agents), right
      `SidePanel` (empty until Analytics is activated)
- [x] `NavMenu`: arrow-key highlight + Enter activates; mouse hover
      highlights, click activates (same effect as keyboard); highlighted
      item shows an arrow marker
- [x] Performance Review activation navigates to `/performance-review`;
      Agents activation navigates to `/agents`; Chat with AI activation
      navigates to `/chat` (see `ChatPage` in the AI Assistant section)
- [x] Analytics activation toggles `AnalyticsPanel` in/out of the right
      panel (now the whole right side of the screen, not a narrow column)
      with a pop-in/pop-out animation — doesn't navigate; activating it
      again while open closes it
- [x] Statistics are now a standardized, reusable system instead of one
      hardcoded panel, with a settled vocabulary: a **Space** (`StatSpace`)
      is one page of statistics and holds a **Grid** (`StatGrid`); a Grid
      is made of **Slots** (`StatSlot` — a position + optional size); each
      Slot holds one **Widget** (`StatWidget` — the standalone thing that
      actually renders a statistic, minimal 1x1 footprint, its own
      glass-box look, its own staggered pop-in). `src/lib/statistics` is
      the separate data registry (id → label + `compute(filters)`) each
      Widget's value comes from. `AnalyticsPanel`/`SidePanel` are fully
      transparent shells around a `StatSpace` — no panel-level box or
      heading. 6 real statistics now: **Meetings** (real on-disk records,
      always excludes practice/training — pinned via `fixedFilters` so
      the global session-type filter can't override it), **Closed**,
      **Closed amount** (sum of closed deals' offered amount), **Real
      close rate** (closed ÷ closed+failed, excluding not-qualified
      leads), **Close rate** (closed ÷ closed+failed+not-qualified),
      **Lost amount** (sum of failed deals' offered amount — how much
      money walked away) — all 6 respect the filter bar's date range;
      adding a new stat anywhere in the app means adding one registry
      entry + one Slot, not a new
      panel. Grid cells are 75% of their original size — finer spots for
      the same widgets
- [x] `StatWidget` is a shell (glass box + pop-in) around a `children/`
      content component — `SingleStat` is the first one, centering one
      value + label dead in the middle. Future widget types (a chart,
      etc.) join as siblings under `StatWidget/children/`
- [x] `StatGrid` keeps a bounded 8-cell buffer of empty slots beyond the
      real widgets (grows only when a real widget actually eats into that
      buffer, not from scroll position); `StatSpace` is just the scroll
      viewport, with a hidden scrollbar and a soft fade at the top/bottom
      edges instead of a hard clip
- [x] `StatFilterBar`: an invisible row above the Grid (scrolls away with
      it, not sticky). A date-range chip (3-column popup: presets, start
      calendar, end calendar with day/month/year drill-down) plus a "+"
      add-filter button at the end that opens a menu of filter types not
      yet active — one today, **Session type**, whose options are read
      live off Performance Review's own call-state registry. Both the
      date range and any added filters persist across restarts and are
      actually wired into what each statistic computes
- [x] Training: listed, selectable, inert (no behavior dictated yet)
- [x] `NavMenu` items aren't text-selectable (they're controls, not
      reading content)
- [x] `AppHeader` wordmark is now a link home (`/`) and is brand-aware via
      `HeaderActionsContext` — shows "Master's Wheel" by default, swaps to
      "Performance Review" + logo while that page is mounted; header is
      hidden entirely on Main Menu (`/`)

### To build (real functionality — not started)
- [ ] Training behavior (not dictated yet)
- [ ] Multiple Spaces (swipe/page between `StatSpace` pages, each holding
      its own Grid); live edit mode (drag to add/remove/resize/reorder
      Widgets) — see `updates/2026-10-30 ANALYTICS - OPEN`
- [ ] A new **Settings** page/nav entry (not started — no page, no nav
      item, no storage field yet): a per-Space description of "the
      product I'm selling or what I'm doing as a work in that
      workspace," which the AI should read as context when designing a
      new Chat Roleplay session — see
      `updates/2026-11-06 TRAINING-ROOM - OPEN/wiki.md`'s Backend TODO.

## Performance Review page

### Built (UI shell only — no real functionality behind it)
- [x] App header (global orientation bar)
- [x] 3-column layout: Navigation / Hero / Detail
- [x] Navigation: search bar (client-side filter over the real record list)
- [x] Navigation: scrollable list, call-state icon (closed/training/
      postponed/failed/not qualified, or no icon at all for a freshly
      added, unclassified record), date + title rows, description shown
      as a hover tooltip
- [x] Hero: title (click to rename inline), video, and Notes always
      underneath — no bookmark rail any more (Notes was the only thing
      worth keeping in view next to the video). Core Lessons was dropped.
- [x] Hero: collapsible meta panel (3-dot toggle under the title) —
      meeting date + closed date, offered amount + currency (typeahead
      combobox), 200-char description
- [x] Detail: draggable bookmark rail, reorderable, splits into two
      independent text panes when a bookmark crosses the line. Bookmarks
      are icons now (Question Analysis, Client Card, Scorecard,
      Transcript), name on hover — see `children/KindIcon`.
- [x] Client Card: a summary of the client's situation — their problem,
      what they're trying to avoid, why it has to be solved now, what
      happens if they can't, why they haven't solved it yet, what was
      offered, and the next agreed step. Real local `claude` CLI
      generation from the transcript (default model, grounded with the
      Space's business description — `src/lib/clientCard/generate.ts`),
      persisted as `client_card.json`, readable by the AI Assistant via
      `get_performance_review`'s `client_card` document. One Copy button
      puts the whole card on the clipboard as plain text.
- [x] Scorecard (5th bookmark, "SC"): one row per that Space's
      user-configured scoring criteria (Settings page's Score rows — see
      the Settings section below), each rated Skipped/Poor/Good/Great/
      Outstanding with a color-coded pill (Outstanding gets an animated
      gradient/glow). Clicking a row expands it inline (one row open at a
      time) into the moment(s) that phase occurred at — plural; a phase
      like objection handling can happen more than once in a call, each
      timestamp independently clickable and seeking the real video — and
      the AI's reasoning, which can itself reference a moment as
      `[MM:SS]`/`[HH:MM:SS]` inline, also clickable. A whole-call summary
      sits below the rows, generated from the Summary prompt set on the
      Settings page's Score panel (a fixed last row, not deletable). Empty state
      is just a "Generate Scorecard" button (real generation — see
      "Built (real functionality)" below); on failure shows the error
      inline with a "Try again" button instead of silently doing nothing.
- [x] Header: 3-area layout (logo / dynamic island / reserved), dynamic
      island shows the active record's state (clickable, changes it; each
      option's hover tooltip explains what that status means; an empty,
      still-clickable slot when unclassified — no placeholder glyph),
      plus an "SC" button that generates/regenerates the scorecard
      (confirms first if one already exists — regenerating replaces the
      current analysis), an inert "send to training ground" button, and a
      real "mark as reviewed" check toggle

### Built (real functionality)
- [x] Real local storage: every record is a real folder under
      `~/Documents/Master's Wheel/`, created on demand; `meta.json` holds
      structured fields (title, meeting date, closed date, state, offered
      amount/currency, description); `user_notes.md` is created lazily —
      only once the user actually types something non-empty;
      `scorecard.json`/`question_analysis.json` are written once a
      scorecard/question analysis has actually been generated (real
      generation — see the Scorecard generation and Question Analysis
      entries below)
- [x] Adding a record: drag a file anywhere onto the page (Tauri's native
      window-level drag-drop, not a sandboxed HTML5 drop, with a visible
      drop-zone highlight while hovering) — the "Add record" row was
      dropped as unnecessary. Copies the file in as
      `hero.<ext>` and seed a fresh, unclassified (`state: null`) record
- [x] Real media playback: `MediaPlayer` plays a record's actual hero file,
      streamed by a small local HTTP server (`src-tauri/src/media_server.rs`,
      `127.0.0.1:47821`) rather than Tauri's `asset://` protocol/
      `convertFileSrc` — that protocol buffers an entire file into memory
      for any request without a Range header, which made the longest
      recordings in this library (~1.5GB+) fail to load at all. If a
      record has no hero file, Hero shows an "Upload video" button
      instead of the player (see the upload entry below).
- [x] Notes is a real, editable `.md` file on disk (debounced writes), not
      an in-memory fake
- [x] Title, meeting date, closed date, state, offered amount/currency,
      and description all persist to `meta.json` (debounced writes).
      Closed date auto-fills with today the moment state first becomes
      "closed" (never overwrites a manually-set date); both dates stay
      manually editable afterward
- [x] "Reviewed" flag: header check button toggles whether the user has
      personally reviewed a call; persists to `meta.json`. A reviewed
      record gets a subtle green accent in the Navigation list.
- [x] Open count: how many times each record has been selected/opened is
      tracked and persisted to `meta.json` (no UI surface yet — logged
      for future use)
- [x] Transcript: real `transcript.md` per record, imported via a
      dedicated "Upload a transcript" popup (own drag & drop zone, kept
      deliberately separate from the page's video drop so the two never
      collide — see this update's wiki.md) or a native file picker.
      The popup has two modes — "Drop a file" or "Paste text". Recognizes
      our own format (frontmatter + `**Speaker** [mm:ss]` blocks) and
      Fathom's plain-text transcript (`m:ss - Speaker (Company)` lines,
      optional title/VIEW RECORDING preamble), converted on import.
      Also Markdown call notes (2026-12-29: `# title — date`,
      `**Owner · 33:16**`, a summary section, then `**[m:ss] Name:** text`
      lines; sections found by structure, so any heading language works).
      The summary is kept as a `## Summary` block in `transcript.md` (so the
      AI, scorecard, Victory Wall and share page all see it) and shown above
      the lines; the owner name picks the salesperson.
      Importing never overwrites the existing `transcript.md` until the
      new one has parsed. Imported transcripts are
      rewritten to one canonical, standardized timestamp format on disk.
      Lines are color-coded per speaker, clicking a line seeks + plays the
      real video, right-click renames a speaker everywhere (UI and the
      source file). Renaming onto a name that already belongs to a
      *different* speaker (merging two speakers into one) confirms first;
      a small toolbar above the lines offers one level of undo for that
      (or any rename) and a confirm-guarded "regenerate transcript" button
      that re-runs transcription from the record's existing hero video —
      previously only reachable from the empty state, now available once
      a transcript already exists too.
- [x] Scorecard generation is real: a single local `claude` CLI call (see
      `src/lib/scorecard/generate.ts` + `src-tauri/src/claude_cli.rs`,
      same no-API-key shell-out pattern as the AI Assistant/Chat
      Roleplay), scoring the real transcript against that Space's
      configured criteria (Settings page) and that Space's business
      description. Needs a transcript first (an info dialog says so if
      there isn't one yet). A failed generation shows its error with a
      "Try again" button rather than failing silently.
- [x] Question Analysis (replaces the old, always-empty "AI" bookmark —
      see this update's wiki.md) extracts every question the salesperson
      asked on the call and a clean one-line outcome for its answer, even
      when the real question was messy/rambling or the real answer was
      long or split across several replies. Same local `claude` CLI
      shell-out pattern as Scorecard generation (see
      `src/lib/questionAnalysis/generate.ts`), but deliberately calls it
      with a cheap/simple model+effort override (`haiku`/`low`, see
      `src-tauri/src/claude_cli.rs`) since this is mechanical extraction,
      not a judgment call — needs a transcript first, same guard and
      empty/error states as Scorecard. Persists to
      `question_analysis.json`; each extracted question's timestamp is
      clickable and seeks the real video. The card header shows a live
      total question count. Extracted text always stays in whatever
      language the transcript itself is in (never translated, even
      mid-call language switches). Exposed over MCP too:
      `get_performance_review`'s `questions` document and
      `search_performance_reviews` both read/search it, so an agent can
      look up what was asked/learned on a call without touching the raw
      transcript.
- [x] Victory Wall (laurel bookmark in Detail, 2026-12-01): a "Find my
      wins" button runs one local `claude` CLI call over the transcript
      (same shell-out pattern as Scorecard — `src/lib/victoryWall/`) and
      puts up to 6 of the salesperson's best moments on the wall: each a
      verbatim quote (invented quotes are dropped by a verbatim guard), a
      win type icon, why it worked, and a replayable 3–120 s clip of the
      real video (a `#t=` window that stops on its own). Persists to
      `victory_wall.json`. States: not run yet, running, error + Try again,
      wins, no wins found (a real saved result), re-run, and a failed
      re-run that keeps the old wall. Needs a transcript first. See
      `docs/victory-wall/SPEC.md` and
      `updates/2026-12-01 VICTORY-WALL - OPEN/wiki.md`.
- [x] Right-clicking a record in Navigation opens a context menu: "Open
      folder in Finder" (reveals the record's real on-disk folder),
      "Remove video" (shown only if a hero file exists — deletes just
      `hero.<ext>`, leaving notes/transcript/meta intact so a new video
      can be uploaded in its place), and "Remove record" (deletes the
      whole folder). Both deletions ask for native confirmation first —
      neither is undoable. When a record has no hero file, Hero's media
      slot shows an "Upload video" button instead of the player; it opens
      a dedicated drag & drop popup (same shape as the transcript upload
      modal, its own mutually-exclusive window-drop target) to set that
      record's hero file.
- [x] Real transcription generation: `generate_transcript`/
      `generate_voice_transcript` (`src-tauri/src/transcribe.rs`) detect a
      source file's audio tracks, extract each kept track to mp3 via
      ffmpeg, and transcribe it through ElevenLabs' cloud Speech-to-Text
      API — runs as a cancellable background job, progress streamed to the
      UI. Every extraction also runs through an on-device RNNoise
      background-noise filter (`src-tauri/src/rnnoise.rs`, ffmpeg's
      `arnndn`) before upload, so speech picked up from elsewhere in the
      room (e.g. someone else talking near the mic) doesn't get
      transcribed too — mirrors `~/dev/transcriber`'s own noise filter. The
      model is downloaded once into the app's data dir on first use (same
      caching pattern as the AI Assistant's embedding model) rather than
      bundled or requiring manual setup; any failure to fetch/apply it
      just skips the filter for that run, never fails the transcription.

### To build (real functionality — not started)
- [x] Transcription progress + safety (2026-11-12): live stages —
      "Preparing audio" → "Uploading to ElevenLabs · N%" (real upload
      percentage from curl's progress meter) → "ElevenLabs is
      transcribing…" — plus an elapsed-time counter, in a shared
      `TranscriptionProgress` element (Performance Review + Training
      Room). Audio is uploaded as 16 kHz mono 48 kbps (~2.6x smaller
      than before). Each request has a 10 min + audio-length timeout with
      a clear error/Try again. The ElevenLabs key goes to curl via stdin
      (`-K -`), no longer visible in `ps`.
- [ ] Client Card regenerate button (like Question Analysis, once
      generated there's no in-panel way to re-run it yet)
- [ ] Attachments UI (the `attachments/` folder convention is decided, no
      upload/list/remove flow yet)
- [ ] "Take it to the training ground" button (currently a no-op
      placeholder — behavior not yet dictated)
- [ ] Windows/Linux support for the native fs/dialog plumbing (macOS-only
      verified so far)
- [ ] Auth (not started — no users yet)

## Training Room page

A practice space, deliberately **not tracked in performance** (unlike
Performance Review) — scalable by "discipline"; the first is **Voice
Training**. See `updates/2026-11-06 TRAINING-ROOM - OPEN/`.

### Built — real backend (session metadata + clip files both real storage)
- [x] Same 3-column layout as Performance Review (Navigation / Hero /
      Detail), reusing (and generalizing) its shared primitives —
      `BookmarkBadge`/`SplitRail`/`useSplitRail` are no
      longer hardcoded to Performance Review's content kinds.
- [x] Navigation: pinned "Add a discipline" (+) above the list, Open
      Sessions (sorted by recency of last **update**, not last opened —
      selecting a session is navigation, not an edit, see wiki) and
      Closed Sessions groups below it. Each row: fixed type glyph (per
      discipline, never user-adjustable), click-to-rename name, relative
      "last updated" label (`1d`/`30d`/`2mo`/`1y`,
      `src/lib/formatShortRelativeTime.ts`). Right-click: "Close session"
      (green ✓) / "Reopen session", and "Remove session" (destructive,
      native confirmation first, also deletes its real clip-storage
      folder).
- [x] Hero (Voice Training): empty "Upload a clip" placeholder; once
      clips exist, a scrollable Facebook-feed-style list (newest on top,
      "+ Add another clip" pinned above it) — each clip is a real
      video-or-audio element (reuses `VideoUploadModal`, no extension
      filtering) with an optional "Generate transcript" button per clip.
      The picked file is copied into real on-disk Space storage
      (`src/lib/training`, a `training/<sessionId>/` folder) before
      playback — a picked path is almost never inside Tauri's asset
      protocol scope on its own, so playing it directly silently failed
      until this fix (see wiki). WebM clips (and other WKWebView-hostile
      containers — mkv/avi/flv/wmv) are transcoded to H.264/AAC MP4 at
      import time (`src-tauri/src/transcode.rs`, shelled out to ffmpeg)
      instead of being copied as-is, since Safari/WebKit's `<video>`
      can't decode WebM's VP8/VP9/Opus at all — it loaded as a real file
      but showed the native "can't play this" icon until this fix.
- [x] Lyrics-style synced transcript (new `LyricsTranscript` element):
      word-by-word highlight driven by the clip's real `timeupdate`, click
      any word to seek — now **real per-word timing**, not approximated.
      ElevenLabs' per-word timestamps (`transcribe.rs`'s `WordTiming`) still
      get coalesced into speaker blocks for the displayed
      `transcript.md`-shaped text (one `[mm:ss]` per block, as before), but
      the flat per-word array is no longer thrown away: it's persisted as
      its own `wordTimings` field alongside `transcriptRaw` on the clip/file
      (`session.json`, `src/lib/training`'s `StoredClipMeta`), and
      `LyricsTranscript` buckets those real words into each displayed line
      by time window instead of splitting the line evenly. Falls back to
      the old even-split approximation only for a clip transcribed before
      this field existed. Performance Review's own transcript pipeline is
      untouched — this was scoped to Training Room (Voice Training +
      Learning, which share the same generation call).
- [x] "Generate transcript" is real: the same ElevenLabs cloud Speech-to-
      Text pipeline Performance Review uses (`src-tauri/src/transcribe.rs`,
      `src/lib/transcript/generate.ts`), minus that pipeline's multi-track
      detection step — a practice clip is always one file, so there's no
      track picker, just two choices offered per clip up front: a plain
      transcript, or "with voice recognition" (ElevenLabs' `diarize` word-
      level speaker annotation — a real detected-voice signal, not
      Performance Review's separate-audio-track one) to split the
      transcript by who's actually speaking. Runs as the same kind of
      cancelable background job as Performance Review's version (live
      progress text + an indeterminate bar, Stop, and a real error state
      with Retry/Dismiss), tracked per clip
      (`TrainingRoom.script.ts`'s `generationByClip`) so more than one
      clip can transcribe at once.
- [x] Detail: Notes, through the same generic split-rail mechanism as
      Performance Review's Detail, seeded with a single "notes" kind for
      now (dragging it is a no-op with only one kind — nothing to split
      against yet).
- [x] Dropping a file anywhere on the page appends it as a new clip to
      the selected session's feed (Tauri native window-level drag-drop).
- [x] Session metadata (name, status, notes, which clips belong to it) is
      real on-disk storage too (`src/lib/training`'s `session.json` per
      session folder, same meta.json-per-folder shape as Performance
      Review's `src/lib/records`) — reload/restart no longer wipes the
      session list.
- [x] `DisciplinePicker`: a full-bleed gilded-trading-card cabinet-select
      takeover (Navigation's "Add a discipline" row opens it instead of
      creating a session directly). Each `DisciplineFrame` is a real 3D
      object — hovering flips the whole card to its back face to show the
      discipline's description, not just an inner pane inside a static
      frame. Antique bronze/pewter metal with a cream accent, an icon
      medallion + gold-text name pill on the front. Locked/available/
      hovered/confirming are all real CSS states (locked cards still flip,
      just can't be selected); hovering the grid dims every other card as
      a group, correctly scoped to only fire when a real card — not the
      gaps between them — is hovered. Esc or a click on blank space closes
      it; selecting Voice Training plays a brief gold confirm flash before
      creating the session and returning to Training Room.

### Built (UI shell only — Chat Roleplay discipline, 2026-11-08)
- [x] `DisciplinePicker`'s Chat Roleplay card is unlocked. Selecting it
      opens `ChatRoleplaySession` (replaces the generic Hero/Detail for
      this one discipline): a setup chat (AI asks clarifying questions,
      proposes an editable **Proposal Card** — title, meta, an
      accept/reject/edit/add assumptions checklist) with a sticky "Not
      set up yet" indicator; confirming locks the scenario and hands off
      into the live roleplay.
- [x] Once confirmed, the Hero collapses to one line — a green "set up"
      dot and the scenario's name, which is literally the same
      `TrainingSession.name` Navigation shows and lets you rename (editing
      either place renames both). Clicking that line is the only way to
      expand it; the panel underneath — an internally-scrolling, bounded-
      height area, so a long sessions list or report can never push its
      own buttons off-screen — holds the AI-generated description (or the
      final report, once generated — see below) under an "Assumptions"
      title, the locked assumptions themselves (post-lock edits are
      amendments, old value kept, never overwritten), and a clickable
      **Sessions** list under a matching title. **Next Session** and
      **Generate final report** sit outside that scroll area entirely, in
      their own pinned column — Next Session stays reachable even while
      collapsed, Generate final report joins it once expanded.
- [x] "Sessions" are real rounds (`SessionRound[]`), not a reset-in-place
      counter: only the latest round is live; every earlier one is
      permanently observe-only the moment "Next Session" creates the next
      one — its composer disappears entirely, replaced by a "Viewing
      Session N — read-only" bar with a one-click way back to the live
      round. Each round carries the single adjustment phrase it started
      with and gets its own generated report once it's no longer live.
      Non-live, non-last rounds can be removed from the list.
- [x] **Generate final report** (a green button, visible only while the
      panel is expanded) replaces the description with a generated
      report — real markdown (headings/bold/bullet lists), rendered via
      `react-markdown` (already a dependency, same one `MessageList`'s
      `Message.tsx` renders real AI replies with), every heading mapped
      to the same shared title style "Assumptions"/"Sessions" use rather
      than a separate look — covering session count and each round's
      carried-forward adjustment, and back-fills a report for any round
      (including the still-live one) that didn't already have one.
- [x] The roleplay transcript has a second, hidden-by-default layer:
      private "thoughts" (the roleplay AI's own third-person meta-
      analysis of how/why the persona would respond this way — not the
      persona's own inner voice, see Phase 24 below — or the trainee's
      own private annotation) attached to, and sent together with, the
      message they belong to — one composer, one Send, not two separate
      actions. A thought renders above its message, under the speaker's
      name; one eye-open/closed button shows or hides every thought at
      once (a message with a hidden thought still shows a tiny closed-eye
      marker). The roleplay AI itself never receives the trainee's
      thought, by construction (there's no payload path that would).
- [x] The visual shell above is still exactly this — the UI mechanics
      didn't change. What changed in Phases 17-19 (below) is what drives
      it: every one of these used to be scripted/local state (one running
      "Marcus Webb" example, canned flavor pools for reports) and is now
      a real model call instead.

### Built — real backend (Chat Roleplay's three AI roles, 2026-11-08)
- [x] New `src-tauri/src/roleplay.rs` (shells out to `claude -p`, not
      built on `ask_agent` — see this update's wiki.md for why) plus
      `src/lib/roleplay`: three real calls behind the discipline's whole
      design — `generate_setup_reply` (the scenario designer, grounded in
      the new Settings page's business description), `generate_roleplay_turn`
      (the prospect persona — a `THOUGHT:`/`REPLY:` labeled reply, the
      reply's tone/length actually tracking the reasoned emotional state,
      verified by hand), and `generate_insight` (adjustment phrases, round
      reports, and a real cross-session final-report synthesis, not a
      re-stitch of strings already on hand).
- [x] The setup conversation, the persona's every line (and its private
      thought), "Next Session"'s adjustment phrase, each round's report,
      and the final report are all real now — nothing left scripted in
      `ChatRoleplaySession.data.ts`. A trainee's private "thought" still
      never reaches the persona AI, now enforced by
      `generate_roleplay_turn`'s own signature (no thought parameter
      exists to pass it through) rather than by there simply being no
      model call at all.
- [x] Every async action has a real busy state (composer/buttons disable
      while a call is in flight) and a real failure path (an inline
      message, not a crash, not a silently dropped action).
- [x] **Not yet click-through verified in the running app** — this
      project's CLAUDE.md rules out browser automation here; build/lint/
      tsc/cargo check are clean and the model-call shape was verified by
      hand outside the app, but a manual pass through setup → first reply
      → Next Session → final report in the real `.app` hasn't happened
      yet.

### Built — real backend (persona/assumptions split + real-transcript grounding, 2026-11-08)
User correction after the first pass above: "assumptions" were conflating
persona traits with call context, and thoughts read as the persona's own
voice instead of coaching analysis. Re-split, Phases 23-27:
- [x] **Persona** (hidden from the trainee entirely, never rendered
      anywhere) now exists as its own real thing: name, background, and
      *how they communicate* — response length (short/closed vs long/
      open), emotional openness, language style, limiting beliefs (some
      the persona is aware of, some marked "(unaware)"). Built once by a
      new `generate_persona` call that picks a real past Performance
      Review call matching the chosen difficulty (a `"failed"` call for
      hard, a `"closed"` one otherwise) and extracts these traits from
      its real transcript — verified by hand to actually track the
      source transcript's real behavior, not invent generic traits. Falls
      back to inventing a persona (explicitly, never silently) when no
      matching record with a transcript exists.
      "assumptions" now mean strictly facts about *this call*'s
      circumstances (trust already built, how the lead came in, whether
      the prospect knows why they're on the call) — never personality.
- [x] The Proposal Card's description is now a real **training
      objective** (what's being practiced and why) plus a difficulty
      label, not implied persona bio — the persona never surfaces in the
      UI at all; `RoleplayChat`'s speaker label is the one place its name
      is used, same job "You" does for the trainee.
- [x] **Thoughts rewritten**: no longer the persona's own first-person
      inner monologue — now the roleplay AI's third-person meta-analysis,
      predicting how this specific persona (given their known patterns
      and limiting beliefs) would likely respond and what they'd probably
      feel. Verified by hand: a real call returned genuine third-person
      analysis citing the specific pattern driving the prediction, not
      feeling-talk in the persona's own voice.
- [x] **"Next Session" can now actually adjust the persona** (not just
      emit a flavor phrase) — a new `generate_session_adjustment` call
      decides both the trainee-facing phrase and whether to shift the
      persona's difficulty/characteristics/conversation direction to
      target what the trainee needs to practice next.
- [x] A visible three-dot "thinking" indicator now shows while any reply
      is in flight (setup conversation or a live turn) — previously the
      composer just silently disabled with no feedback at all.

### Built (real functionality — Chat Roleplay's Detail sidebar, 2026-11-08)
- [x] The sidebar's top pane is the real AI Assistant, not a mock, and
      now the *same designed chat experience* as the floating widget —
      a top bar (history toggle + "+" new chat) and the real `Sidebar`
      (`AgentStrip`/`HistoryList`), not just a bare message list: a
      second, independent, always-open `useAIAssistant()` instance (same
      real local-`claude`-CLI backend, same real agents/sessions on disk,
      reusing `Sidebar`/`MessageList`/`Composer`/`AgentPicker`
      unmodified) docked inline instead of floating — the exact
      precedent `ChatPage` already set, including its narrow-container
      history-takeover behavior (reused unchanged via the same named CSS
      container). New `AIAssistant.context.tsx`
      (`AIAssistantVisibilityProvider`) lets this pane hide the floating
      `AIAssistant` widget while it's mounted, so the two are never both
      on screen at once. Its chat history is real and scoped to this one
      training session (`src/lib/training`'s `trainerChatsDir`), not the
      user's whole AI Assistant history and not another training
      session's either (Phase 20, 2026-11-08). The bottom
      pane is Notes, reusing the session's real, already-persisted
      `notes`/`onNotesChange` — never read by any AI, including the
      Trainer pane right above it. Both panes go through the same real
      `SplitRail`/`useSplitRail` every other Detail column in the app
      uses (`DetailContentKind` extended to `"notes" | "trainer"`).
- [x] The Trainer can actually read the roleplay transcript it's coaching
      on: a new, deliberately **ungated** MCP tool
      `get_roleplay_transcript` (Phase 21, 2026-11-08) — this pane is
      already scoped to exactly one training session, unlike the general
      AI Assistant's `get_performance_review`. Supports reading any past
      round or the
      live one, optionally including each turn's private "thought" (the
      Trainer's own access — unrelated to the separate guarantee that a
      trainee's thought never reaches the *roleplay* AI).
- [x] Fixed a real bug (Phase 22, 2026-11-08): the Trainer would claim it
      had "no context" when asked something like "how would you continue
      here?" — it had the tool above but nothing in its system prompt
      ever told it the tool, or a transcript, existed at all. New
      `build_training_context` (mirrors `build_tagged_context`'s job for
      Performance Review records) now always names the tool and anchors
      "here"/"this call"/"this conversation" to it whenever a Trainer
      call is in play.

### Built (real functionality — Mindset Shifting discipline, 2026-11-09)
- [x] `DisciplinePicker`'s Mindset Shifting card is unlocked. Selecting it
      creates a session whose entire main column *is* a single AI chat —
      no Hero feed, no setup thread, no multi-chat history. New
      `MindsetShiftingChat` is its own, deliberately minimal instance of
      the real AI Assistant engine (`useAIAssistant`, the same real local-
      `claude`-CLI backend and real agents on disk, reusing
      `AgentPicker`/`MessageList`/`Composer` unmodified) — but without
      `Sidebar`/`TagBar`/"+ new chat": pick one agent once and the whole
      column becomes that one conversation with them, by construction
      (this component never calls `startNewChat`). Its history is real
      and scoped to this one training session (`src/lib/training`'s
      `mindsetShiftingChatsDir`), isolated the same way Chat Roleplay's
      `trainerChatsDir` is. While mounted it hides the floating
      `AIAssistant` widget via the existing `AIAssistant.context.tsx`,
      same precedent as the Trainer pane.
- [x] The Detail column alongside it is the generic, unmodified `Detail`
      component (notes only, same as Voice Training) — no AI Trainer pane
      stacked above it; the chat itself already fills that role for this
      discipline.
- [ ] Not yet click-through verified in the running app — this project's
      CLAUDE.md rules out browser automation here; build/lint/tsc are
      clean but a manual pass through picking an agent and chatting in
      the real `.app` hasn't happened yet.

### Built (real functionality — Learning discipline, 2026-11-09)
- [x] `DisciplinePicker`'s Learning card is unlocked (new `#i-book` crest).
      Upload any video/audio/pdf/epub file — real on-disk storage
      (`src/lib/training`'s `storeLearningFile`, reusing Voice Training's
      transcode/copy path for video/audio; a plain copy+size() for
      pdf/epub, never transcoded or played back).
- [x] The Hero column is one continuous notes document, not a feed of
      independent per-clip notes: each upload unshifts a real media item
      (or, for a pdf/epub, a file chip with a real Download action — the
      app's first "save a file back out" flow) plus a fresh free-text
      block onto the very top, Word-doc-with-inline-images style —
      visually per-file, but genuinely one notes document in storage
      (`TrainingSession.learning`), not separate note fields per file. A
      session-wide pin toggle keeps the newest file's media fixed at the
      top of the column while everything else (older files + all text)
      scrolls underneath; off, the whole column scrolls together.
- [x] "Generate transcript" (the same plain/"with voice recognition"
      choice Voice Training has) lives in the Detail column instead of
      inline in the feed, for whichever file is currently clicked/
      selected in Hero — a new shared `TranscriptPanel` renders the exact
      same three-state UI (choice/progress+Stop/error+Retry+Dismiss →
      the lyrics-style synced transcript) for both this and Voice
      Training's `ClipFeedItem`, which used to inline this markup itself.
      The transcript-generation job pipeline itself
      (`generationByMedia`/`transcribeVoiceClip`) is shared with Voice
      Training's clips too, not duplicated.
- [x] "Upload transcript" (2026-11-12): attach an existing transcript to
      a Learning video/audio file instead of generating one — same
      shared `TranscriptUploadModal` as Performance Review (drop/pick a
      .txt/.md file, or paste text), Fathom transcripts converted to our
      canonical format on import. Also a ⇪ toolbar button to replace an
      existing transcript. Uploaded transcripts have no real per-word
      timings, so the lyrics highlight interpolates within each line.
- [x] Transcript view picks itself by speaker count (2026-11-12), for
      every source alike (generated, Fathom, ~/dev/transcriber): one
      speaker → Spotify-lyrics style; 2+ → the same speaker-labeled,
      color-coded view Performance Review uses (now the shared
      `SpeakerTranscript` element), with the playing line highlighted.
      Lyrics mode highlights word-by-word only when real word timings
      exist; otherwise just the current line. ~/dev/transcriber's
      single-speaker output (plain paragraphs, no timestamps) imports as
      untimed lines — shown, never highlighted or seekable.
- [x] No PDF/EPUB in-app preview or text extraction yet — store+download
      (+ a generic extension chip) only; both are explicitly future work.
- [ ] Not yet click-through verified in the running app, same caveat as
      Mindset Shifting above.

### Built (real functionality — AI Assistant tag/MCP access, every discipline, 2026-11-09)
- [x] The floating AI Assistant can now see/read any Training Room
      session's notes/transcript the same way it already handles
      Performance Review records — generalized in place, not a separate
      mechanism; see the AI Assistant section above and
      `updates/2026-11-06 TRAINING-ROOM - OPEN/wiki.md` for the full
      design writeup. Opening any session (any discipline) surfaces a
      "suggested" tag in the AI Assistant; the first real read promotes
      it to "active" (no prompt — see Phase F above).

### Built (real functionality — Frame Drills discipline, 2026-11-16)
See `updates/2026-11-16 FRAME-DRILLS - OPEN/`.
- [x] Sixth discipline in `DisciplinePicker` (frame-brackets-around-play
      crest, `--color-discipline-frame-drills`).
- [x] Hero: a Voice-Training-style feed of drills (newest on top,
      "+ New drill" pinned above; an empty session shows "Add a frame to
      drill"). Each drill = auto-growing frame text + its own play button
      + its own timer select (No timer / 10–60 min in 10-minute steps,
      default 30:00; a new drill inherits the latest drill's timer) + a
      live clock.
- [x] Play records real mic audio (`getUserMedia` + `MediaRecorder` in the
      webview; `src-tauri/Info.plist` declares
      `NSMicrophoneUsageDescription`) and starts the timer together. At
      zero a "Time's up" pop shows on the card for 4 s and the clock runs
      into minus in `--color-drill-overtime`. Only one drill can record at
      a time — every other play is disabled. Stop saves the take as an
      audio file in the session folder; takes list under their drill
      (newest first) with a player. Leaving the session mid-take still
      saves it. A denied mic shows an inline error pointing to System
      Settings.
- [x] Each take has a download button (copies it to ~/Downloads as
      "<frame's first line> - Take N.<ext>", never overwriting — adds
      " (2)" etc.; the icon flips to a check for 2 s) and a trash button
      (deletes the take and its file immediately, no confirm).
- [x] Bookmark icon next to the text: name a new template and save it, or
      replace any existing template's text (it keeps its name). Templates are Space-wide
      (`<Space>/frame-templates.json`), shared by every Frame Drills
      session.
- [x] Detail: "FR" (every saved frame by name, text on hover — click to
      add it as a new drill,
      right-click to delete) above "NT" (notes), on the same split rail.
      Training Room's `Detail` is now one shared element for Voice
      Training, Chat Roleplay and Frame Drills (Chat Roleplay's separate
      `RoleplayDetail` copy is gone).
- [x] Right-click a drill → "Remove drill" (confirms first if it has
      recordings, and deletes their files).
- [x] AI Assistant: `get_training_session`'s `notes` includes each
      drill's frame text and take count.

### To build (real functionality — not started)
- [ ] Persisting real per-word timestamps (ElevenLabs returns them, still
      discarded at serialize time) so the lyrics highlight is exact
      instead of interpolated.
- [ ] The one still-locked discipline (Voice Roleplay) — DisciplinePicker
      already lists it, nothing behind it yet.
- [ ] Wiring Performance Review's "Take it to the training ground" button
      (still a no-op) to actually open/seed a Training Room session.
- [ ] PDF/EPUB in-app preview and text extraction for Learning (currently
      store+download only).

## Agents page

### Built — real backend
- [x] Agents are real and persisted: one folder per agent under the app's
      own data directory (`<app data>/agents/<id>/agent.json` +
      `versions.json`), not in-memory fixtures — see `src/lib/agents`.
      Creating, editing, saving, and version history all survive a
      reload.
- [x] Knowledge files are real: picked via the native file dialog
      (`.txt`/`.md`/`.pdf`), copied in, and indexed for retrieval (extract
      → chunk → embed locally → store) — see `src-tauri/src/knowledge/`.
      An agent's knowledge is retrieved and grounds its replies in the AI
      Assistant chat, not just displayed as a file list.
- [x] One shared `Agent` type with the AI Assistant's chat roster — no
      more separate fixture type to keep in sync (previously deferred,
      see `updates/2026-10-30 AGENTS-ENGINE - OPEN/wiki.md`).
- [x] Real photo upload/storage: picked via the native file dialog or a
      window drop, decoded/resized/encoded on the Rust side
      (`src-tauri/src/avatar.rs`) into a persistable `data:` URL — not a
      `blob:` object-URL preview, so it survives a reload (see
      `src/lib/agents/photo.ts`).

### Built (UI shell only — no real functionality behind it)
- [x] `Agents` at `/agents`: left `AgentNav` roster / right `AgentEditor`,
      same 2-column shape as Performance Review's navigation+detail split
- [x] `AgentNav`: "Add new agent" row always first (same shape as a normal
      row, `+` instead of a photo); scrollable list of created agents,
      active-row highlight, empty-roster and untitled-draft states
- [x] `AgentEditor` identity header: photo (local file picker preview, no
      upload), Name, `@Nickname` (auto-derives from Name until the user
      types a different value directly into it, then locks; clearing it
      back to empty unlocks and re-derives), Description — all inline-
      editable
- [x] Instructions: large textarea; typing `@` opens a picker over this
      agent's own knowledge files (substring match); a saved reference
      renders as a styled tag once the field is blurred, same visual
      language as the AI Assistant's chat-mention tags; a reference to a
      since-removed file just reverts to plain text
- [x] Knowledge: add real files via a native file picker or a persistent
      "+ Add file" row, remove via a per-row button; real size/type
      metadata plus a real indexed-chunk count per file (no more fake
      context-window percentage meter — retrieval means file size isn't
      a hard context budget anymore, see this update's wiki.md)
- [x] Save button only appears while there are unsaved edits, with a
      brief "Saved" confirmation; Version History opens a right-side
      panel (reusing the AI Assistant Sidebar's push-split mechanic) of
      past saves with auto-computed change labels, restorable (confirms
      first only if there are unsaved edits to discard)
- [x] Cmd+Z / Cmd+Shift+Z undo/redo every field, even before the first
      Save — text fields commit to the undo stack on blur (native
      per-field undo keeps working while focused); Save clears the stack
- [x] `src/lib/useMentionPicker.ts`: the AI Assistant chat Composer's
      @mention picker, generalized over `{ name: string }` and now shared
      by both features

### To build (real functionality — not started)
- [ ] Only `.txt`/`.md`/`.pdf` knowledge files are supported; `.xlsx`/
      other types are rejected with an error rather than silently failing
- [ ] Tool/MCP calling, and multi-agent replies — same as the AI
      Assistant's "to build" list above, since both features now share
      one real backend
- [ ] Auth (not started — no users yet)

## Settings page

### Built — real backend
- [x] `Settings` at `/settings`: one per-Space `businessDescription` field
      ("what are you selling, or what do you do in this workspace?"),
      debounced-autosave textarea — see `src/lib/settings`
      (`settings.json` alongside `agents/`/`chats/`/`records/`/`training/`
      in each Space's real folder). Built as the grounding Chat Roleplay's
      setup conversation will read from (see
      `updates/2026-11-06 TRAINING-ROOM - OPEN/update v1.md`'s Phase 15),
      not yet consumed by anything.
- [x] Scorecard's scoring criteria are now a real, user-editable,
      per-Space list ("Score 1", "Score 2", ... each with an editable
      name + prompt) instead of 11 hardcoded criteria — `scorecardCriteria`
      in `src/lib/settings`, seeded with the original 11 on first read so
      existing scorecards keep resolving. Editing always keeps exactly one
      blank row at the end to add the next score. See
      `updates/2026-11-10 SETTINGS-REDESIGN - OPEN/update v1.md`.

### Built (UI shell only — no real functionality behind it)
- [x] Full-bleed themed background image (Hogwarts-Legacy-styled,
      `public/settings-background.webp`) behind a left icon sidebar
      (Profile / Score / Storage categories, Phosphor duotone icons) — see
      `updates/2026-11-10 SETTINGS-REDESIGN - OPEN/update v1.md`. Profile's
      business-description field and Score's criteria list are both real
      (see "Built — real backend" above); only the visual shell itself
      (background, sidebar, glass-tinted row chrome) is new UI with no
      separate backend behind the shell itself.

## OneDrive video storage

### Built — real backend (phase 1, 2026-11-25)
- [x] Optional Microsoft sign-in from Settings → Storage: OAuth 2.0 auth
      code + PKCE through the browser and a loopback redirect, Microsoft
      Graph, scopes `Files.ReadWrite.AppFolder User.Read offline_access`.
      Rust owns the tokens: the refresh token sits in the macOS Keychain,
      the access token stays in memory. Disconnect removes both. See
      `src-tauri/src/onedrive/`.
- [x] Connecting creates the app's own OneDrive folder
      (`Apps/<app name>/`) with `<Space>/<Section>/` folders (Performance
      Reviews, Voice Training, Frame Drills) and a `manifest.json` — see
      `src/lib/onedrive/layout.ts`.
- Needs `ONEDRIVE_CLIENT_ID` in `.env` (setup steps in
  `updates/2026-11-25 ONEDRIVE - OPEN/update v1.md`).

### Built — real backend (phases 2–4, 2026-11-25)
- [x] Background, resumable upload of every Performance Review video
      (10 MiB chunks, survives restarts, backs off when offline or full) —
      `src-tauri/src/storage/`.
- [x] Backup / Smart (14 days after added or last opened) / Always in
      cloud modes. A local copy is only deleted after OneDrive's copy is
      confirmed and size-checked, never while the video is open.
- [x] Cloud-only videos still list and play in Performance Review (the
      media server redirects to OneDrive); Smart brings an opened one
      home. Deleting a record or its video deletes the OneDrive copy.
- Not verified with a real Microsoft account yet.

### Built — real backend (phase 5, 2026-11-25)
- [x] Settings › Storage: connect, account, problem notice with its fix,
      Keep videos mode picker with switch preview, numbers line,
      disconnect (keep in OneDrive or download first) — wired to the
      `storage_*` commands.
- [x] Video-list storage status line; clicking it opens Settings › Storage.
- Not verified with a real Microsoft account yet.

### To build (real functionality — not started)
- [ ] Per-video cloud glyphs, player "Playing from OneDrive" lines,
      remove-confirm copy, "wrong account" notice.
- [ ] Transcribing a cloud-only video, Voice Training and Frame Drills
      videos.

## Share a video (`updates/2026-12-10 SHARE-VIDEO - OPEN/`)
- [x] Share control in the Performance Review Hero: makes an anonymous
      OneDrive view link (after the video's upload if it's only on this
      Mac), publishes a snapshot of the call's results and notes, keeps it
      in sync on every edit, and Stop sharing removes page then link —
      `src-tauri/src/sharing/`, `src/elements/PerformanceReview/children/ShareControl/`.
- [x] Public read-only page at `mw.erdman.xyz/page/<id>` (Cloudflare
      Worker `web/share/`, KV; `src/elements/SharedReview/`): the same
      Hero/Detail elements with
      `readOnly`, video streamed from OneDrive through the Worker with
      Range (seeks fetch only their bytes and keep working past the
      OneDrive URL's hour — SHARE-SEEK), served index first (faststart
      view built in the Worker, existing shares included) with a
      "Jumping to h:mm:ss…" notice while a jump loads, one Download button, "not shared any more" and "can't reach" states.
- [x] Deleting a call/video or disconnecting OneDrive stops its shares.
- [ ] A fresh in-app share checked by a person in a private window
      (the Worker routes are verified live; see the update's Status).
- [ ] Upload priority for a shared local-only video; phone tabs on the
      page.
