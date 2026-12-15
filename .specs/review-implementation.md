# Implementation review

Review of the rebuilt applet's code at commit `7dced7d` on `feat/x-applet-rebuild`. The review read every source file under `src/`, the chats servelet, the manifest, the workflows and the records; nothing was built or run for it, so each finding comes from reading code. Items marked *uncertain* could not be settled from the code alone and need a check before a fix.

No rule break was found: the applet sends no request of its own to X, reads no token, cookie or protected field, makes at most one X write per tap and never retries an uncertain write. No blocker was found. The majors below must be fixed before release; minors should be fixed or recorded as known gaps in `current.md`.

## Account, page and write layers

### Major

- **A1. One account gets two owner keys.** `src/page/viewer.ts:106-108` uses the numeric id when known and `handle_<name>` otherwise, depending on which evidence arrives first. `src/account/boundary.ts:80` then treats the change of form as an account change and clears saved state. Searches, drafts, journal, chats and Keep (`src/data/keep.ts:11`) split into two partitions and erase removes one. Own-account checks compare with the handle form only, so with a numeric owner Delete and Pin (`src/page/options.ts:60`), Bio edit (`src/page/edit.ts:9`), own profile (`src/page/profile.ts:158`), own Likes (`src/page/sections.ts:105`) and the self-follow guard (`src/page/relationship.ts:13`) fail. A handle can also be renamed or reassigned. Fix: one canonical key that never changes form within a lease (numeric id, with a stored handle-to-id mapping), and own-account checks against a separately verified viewer handle.
- **A2. Promoted posts in search results appear as ordinary posts.** `src/page/search.ts:113-115` never reads `promotedMetadata`; only `src/page/timeline.ts:90,98` flags ads. A promoted result can be saved to Keep or sent to a provider. Fix: flag `ad` when the item carries promoted metadata, or decode through the timeline walker.
- **A3. Stuck pending entries stop all publishing.** `src/page/articles.ts:122` drops a response once 8 keys are pending; entries leave only on publish (`:111`). They stay when the person leaves before the batch runs, when the owner is null, or when the focal check (`:110`) never matches (a repost's status id normalises to the original's). After 8, no feed or post detail publishes until reload. Fix: expire by time or evict the oldest; map a repost's status id to its focal post.
- **A4. A second engagement tap during verification ends unknown or cancelled.** `src/write/engagement.ts:17` returns null while another inspection runs (4 to 8 s). Fix: queue inspections per target.
- **A5. Each engagement verification loads two X pages.** `src/write/engagement.ts:21-53` drives the `act` context through the status page, Home and the account menu with fixed pauses (2.2 s + 1 s + 0.55 s; 5.2 s for delete). A Like takes 4 to 5 s to confirm. Fix: settle from the mutation response plus the inverse control in the same verified document; keep the fresh-document check for the manual Check.
- **A6. Home pagination may replace earlier rows (*uncertain*).** `src/page/articles.ts:120,125` reads the cursor only from the URL's `variables`. If X sends the timeline request as POST, each page publishes with `replace:true` (`:113`). Fix: never replace once rows exist for a key unless a refresh was requested, or take the cursor from the response.
- **A7. Data is published under an owner the document has not proven.** `src/page/viewer.ts:15-19,70-74` and `src/account/boundary.ts:82-84` let reads inherit the previous lease's owner. After an account switch in the website view, the new account's data is stored under the old owner until contrary evidence arrives. Fix: hold inherited-scope data unpersisted until the page proves the owner.

### Minor

- **A8.** Messages publishes `empty` before the page has loaded (`src/page/sections.ts:40,156-157`). Require a positive loaded marker.
- **A9.** Compose keeps a stale `prepared` target (`src/page/compose.ts:7,34,42`) and `ready()` does not check that the open dialog belongs to it. Clear on close and verify the dialog's target.
- **A10 (*uncertain*).** Compose compares the editor's `innerText` with the draft (`src/page/compose.ts:46,50`); multi-line, emoji or mention text may never match. Normalise both sides.
- **A11.** A malformed link aborts a whole batch: `new URL` without a guard in `src/page/search.ts:23` and `src/routes.ts:24`.
- **A12.** Feed rows never shrink (`src/data/feed.ts:30-35`): stale rows stay, deleted posts remain, memory grows. Cap rows; drop stale ones after a complete refresh.
- **A13.** A feed error stays after recovery (`src/data/articles.ts:20-21`, `src/data/feed.ts:18`). Clear it on any ready snapshot.
- **A14.** Positional row ids with non-replacing publishes (`src/page/sections.ts:53,71,157`) mix old and new rows. Key by content or replace.
- **A15.** Empty-state and notification detection match English strings (`src/page/sections.ts:15,31,100,117`, `src/page/search.ts:40,146`). Prefer structural markers or the tapped response.
- **A16.** `TimelinePinEntry` is skipped (`src/page/timeline.ts:95`): a pinned post is missing and `post.pinned` is never set.
- **A17.** Journal rows never expire (`src/write/journal.ts`); the `sent` map in `src/write/settings.ts:7` is not pruned on failure.
- **A18.** Five `body` subtree observers (viewer, `articles.ts:130-133`, `profile.ts:210-211`, `search.ts:185-186`, `sections.ts:159-162`) each rerun document reads on every mutation burst. Use one shared observer that dispatches by route.
- **A19.** `existing(id)` builds a service path from an unchecked id (`src/data/keep.ts:72`). Apply the `^\d{1,20}$` check.

## AI features and the chats servelet

### Major

- **B1. One failed checkpoint loses a paid answer.** In `src/ai/jobs.ts:98-112,139-144` the `writing` promise chain has no catch and the interval checkpoint's failure aborts the provider request; later `done` writes reject too. Fix: make each link resilient, do not abort on an intermediate failure, retry the final write and keep the answer in memory and in the pill until it lands.
- **B2. `servelets/bookmarks/` is eight tracked symbolic links to files outside the repository** (`../../../servelets/bookmarks/*`). A plain clone, a GitHub checkout or a Windows checkout has dangling links. The cause is in the Hacklet tools: the servelet lookup accepts exactly one root, and the applet's own `servelets/chats` hides the shared root. Fix: remove the links once the tools search several roots (the applet's own `servelets/`, then each configured root).
- **B3. The workflows cannot build this applet.** `.github/workflows/hacklet-check.yml` and `hacklet-release.yml` pass one servelet root, so either `chats` or `bookmarks` is not found; they also pin Hacklet 0.0.3, which predates the `secrets`, `outbound` and `mediaSave` manifest keys. Fix after B2: pin the release that has both. Until then the branch cannot pass CI; the pull request must say so.
- **B4. `published/` holds the 0.6.0 build**, so the "rebuild equals committed build" check fails on this branch by construction. Expected until the developer's release; the pull request must say so.
- **B5. Outbound declarations are broader than the code uses.** `applet.json` allows GET and POST on all of `/v1/` (`/api/v1/` for OpenRouter); the code calls the completion or messages path and `models` only. Fix: list exact paths and methods per provider.
- **B6. No output cap for OpenAI-compatible providers, and truncation is silent** (`src/ai/stream.ts:35-44`). An answer past 131072 bytes throws and the whole paid answer is marked failed. Fix: send an output cap for every provider, stop and keep the text at the size limit, mark truncated answers.
- **B7. Any non-JSON `data:` line fails the request** (`src/ai/stream.ts` decoder). Skip lines that do not parse; treat only an explicit error object as failure.
- **B8. A lease abort cancels every unfinished job** (`src/ai/jobs.ts:56-65`), including queued and failed ones that Queue offers for review. Fix: checkpoint only jobs this session had running.

### Minor

- **B9.** The early-event buffer mixes concurrent requests (`src/ai/provider.ts:164-173`); a new request can overflow on another's chunks. Buffer per request id.
- **B10.** A key can be orphaned when a step after the native save fails (`src/ai/Settings.tsx:298-316`). Show Remove whenever `secrets.has` is true.
- **B11.** The erase list of outbound ids is hard-coded (`src/account/boundary.ts:25`). Derive it from the catalog.
- **B12.** Erase AI data has no busy guard, and its failure Retry calls refresh, not erase (`src/ai/Settings.tsx`).
- **B13.** Jobs have no quota or pruning (`servelets/chats/store.go`). Delete a job at `done` or `cancelled`, or cap per owner.
- **B14.** Paging ends silently when the cursor row was deleted (`servelets/chats/store.go:213-240`). Carry the sort values in the cursor.
- **B15.** Markdown chat export writes the stored post URL raw and leaves line-start constructs unescaped (`src/ai/export.ts:16-29`). Validate and wrap URLs; escape line starts or fence bodies.
- **B16.** One bad snapshot blocks the whole chat export (`src/ai/export.ts:7`). Parse defensively.
- **B17.** Check labels "Likely human" and "Likely AI-written" only at exactly 1.0 (`src/ai/pangram.ts:25`), and each poll writes a log row. Use thresholds or show the fraction; log one row per check. The Pangram endpoints and field names were not compared with its documentation.
- **B18.** Regenerate sends the question twice plus the answer being replaced (`src/ai/Chat.tsx`). Cut the history before the regenerated turn.
- **B19.** With "Stay and watch" off, a failure before the job row exists loses the question (`src/ai/Ask.tsx`, `src/ai/jobs.ts`). Keep the sheet open until the row is written.
- **B20.** `servelets/chats/go.mod` states Go 1.24 while the workflows build with 1.26.2. State the same version as the bookmarks servelet.
- **B21.** `package.json` still has a `test` script for the removed `test/` folder and the `linkedom` dependency it used. Remove both.
- **B22.** The tracked `hacklet/` guidance copy is the 0.0.3 one and does not describe secrets, outbound or files. Resync at the release that changes the pin.
- **B23 (*uncertain*).** Default models `gpt-4o-mini` and `grok-3` may be retired; a retired model fails with a bare status. Prefer choosing from the provider's `models` answer.

## Interface

### Major

- **C1. Every mounted post re-renders on a tap, toast or engagement change.** `src/screens/home/Timeline.tsx:71-88` rebuilds `events` and `render` on each render, and `useToast()` (`src/ui/feedback.tsx:20`) returns a value that changes with the toast; `Tile` subscribes through `useQuiet`. This is the likely cause of the 43 ms listener on opening a post. Fix: memoise over refs; split the toast context into a stable `show` and a state read only by the toast region.
- **C2. Hiding the bars on scroll resizes the feed.** `src/chrome/Shell.tsx:68,115-119` toggles `.scrolled`, which uses negative margins (`src/ui/theme.css:332-333`), so the viewport changes by about 109 px mid-scroll and the feed lays out again. This is the likely cause of the 57 to 67 ms fling frames. Fix: overlay the bars and hide them with `transform`.
- **C3. The list window updates in large synchronous steps** (`src/ui/FeedList.tsx:83-108`): half-viewport steps mount several cells at once, the resize observer forces a second render against a single 156 px estimate, and line 106 writes `scrollTop` during scrolling. Fix: estimate per row type, mount ahead in smaller steps, defer anchor corrections until scrolling stops.
- **C4. More rows load only from a "Load more" button** (`src/ui/FeedList.tsx:124-126`). Fix: load from a sentinel near the end after a user scroll; keep the button for the failed state.
- **C5. An empty follow list shows an error, and long lists stop after the first batch** (`src/screens/profile/Profile.tsx:45,56`). Accept a complete snapshot with zero rows and pass `more`.
- **C6. Tab switches remount the whole screen** (`src/chrome/Shell.tsx:115` with Profile, `Library.tsx:16-20`, `Overview.tsx:18`, `Sections.tsx:78`, Discovery keyed on the URL): header, avatar and cover drop to a skeleton. Keep header and tab strip mounted and key only the list.
- **C7. The post cell is not a tap target** (`src/ui/PostCell.tsx`, `src/ui/posts.css:68-103`): only the text and inner buttons respond. Put the open handler and a press layer on the article.
- **C8. Nested overlays share one Back guard** (`src/sheets/Panel.tsx:11-17`); closing the inner one clears it, so the next Back leaves the screen with the outer sheet open. Keep a stack of close handlers. A changed `title` also re-runs `close()`/`showModal()` and flickers.
- **C9. Most controls have no pressed state** (`src/ui/theme.css:214-223`, `posts.css`, `keep.css:7-13`, `profile.css:11`): action bar, tabs, chips, Keep rows, the compose button and the reply bar. Apply the shared press layer.
- **C10. Every Keep change reloads page one behind a skeleton** (`src/screens/keep/Keep.tsx:30,39-58`). Patch the changed row or folder in place.
- **C11. Dead routes.** `hashtag`, `connect`, `article`, `post-analytics` and `user-communities` (`src/routes.ts:80-81`) have no branch in `src/chrome/Shell.tsx:120-147` and land on Unavailable; local screens `media`, `report`, `export`, `plain-mutes`, `notif-people`, `chat-thread` and `setup` are declared but never navigated to. Send `hashtag` to search results; remove unused ids or build their screens.

### Minor

- **C12.** Pull-to-refresh keeps `pull` in state and applies padding (`src/ui/FeedList.tsx:117`). Drive the indicator with a ref and `transform`.
- **C13.** Missing `try/finally` leaves controls stuck: follow change (`src/screens/profile/Profile.tsx:62-72`), Recovery's Undo and Check (`src/screens/settings/Recovery.tsx:34-59`), Erase Keep without a catch (`src/screens/settings/Settings.tsx:74`). `relationshipLabel` can return "Pending", for which no button renders.
- **C14.** "Download video on Wi-Fi only" enforces nothing (`src/screens/media/Save.tsx:84,94`, `Quiet.tsx:59`). Rename it to what it does or gate on a real signal.
- **C15.** After "Couldn't confirm save" there is no Retry, and the initial quality is read before preferences load (`src/screens/media/Save.tsx:74,88`).
- **C16.** Keep's Markdown export writes the URL unescaped, and the "Share text" fallback has no size cap (`src/screens/keep/Export.tsx:64,228`). Cancelling the system save dialog also discards the prepared file (`:174-176`), and line 142 spreads 49,152 arguments per chunk.
- **C17.** Import is offered only under History, and the Keep tab is local state lost on navigation (`src/screens/sections/Library.tsx:13`, `Keep.tsx:106,139`).
- **C18.** Keep accessibility: "Select loaded" is disabled above 100 rows without a reason, selection uses text glyphs, colour chips are labelled with raw values (`src/screens/keep/Keep.tsx:96,118,144`). `Picker.tsx:24` sorts the store's array in place.
- **C19.** Images lack `loading`, `decoding`, dimensions and sized variants in follow lists, the profile header and the viewer (`src/screens/profile/Profile.tsx:57,74,76`, `Viewer.tsx:60`, `src/shared/post.ts:13-19`). With Autoplay on, each video tile mounts a player and its own observer (`Tile.tsx:17-20`).
- **C20.** Hard-coded colours outside the tokens: `theme.css:319`, `controls.css:25`, `posts.css:64`, `media.css:6,11,15`, `ai.css:88`, the verified glyph in `Icon.tsx`, inline styles in `Sections.tsx:83` and `Overview.tsx:10`.
- **C21.** People and Lists search results are plain rows without avatar or follow control (`src/screens/search/Search.tsx:120-122`).
- **C22.** Controls that do nothing: Views only shows a toast; on other people's posts every menu item but Block is disabled and Block ends at "unavailable here"; the composer shows a static audience and a generic avatar; Edit profile edits Bio only. Build them or remove them.
- **C23.** `http:` links are reported as "Browser unavailable" (`src/screens/home/Timeline.tsx:79`). Say the link is not secure and offer Copy link.
- **C24.** Messages: the 9 s timer and "Check again" race (`src/screens/sections/Messages.tsx:16,32`).
- **C25.** `shell.setBars` is called on every screen change, not only on theme change (`src/ui/appearance.ts:31-38`).

## Checked and found sound

- No `fetch`, XHR, cookie or token read toward X; navigation goes only through the context or the site's own controls.
- A write needs a trusted tap, is single-use per event, is journalled before it is activated and is never retried; an uncertain result becomes "unknown".
- Write commands re-check owner, target and exact element before the one click; moderation stops before the final confirmation.
- Identity evidence comes only from X's account controls outside any post, so post text cannot forge it.
- No HTML injection: site, user and provider text renders as text only.
- Media addresses are limited to X's two https media hosts; outside links need https and no credentials.
- Applet code never sees a provider key; keys are bound per account, provider and origin. Every send passes a review step naming the destination; one tap gives at most one request; the request log holds no content.
- The chats servelet uses parameters for all values, keys every table by owner, checks revisions and enforces quotas on chats and messages.
- CSV export neutralises formula prefixes; exports exclude keys and provider settings.
- Diagnostics render only in a debug build.
- All three themes come from one token set.

## Resolution

2026-12-15 · 🦉 x-applet-rebuild · Local commits on feat/x-applet-rebuild. “Fixed” describes the code. Device evidence and remaining limits are in [current](current.md#implementation-review-verification). The interface pass and its verification limits follow below.

| Finding | Outcome |
| --- | --- |
| A1 | Fixed 7f111ae, 81a0b57, 0542576. Numeric partition and separate viewer handle. Home and own controls verified. |
| A2 | Fixed a5ff499. Propagate promoted metadata through search placements and document updates. Synthetic promoted results only. |
| A3 | Fixed a5ff499, 208d415. Evict oldest pending entry and carry repost alias into detail. |
| A4 | Fixed 70c52af, 94b5f61, 6408d5c. Serialize journal commits and fresh reads, track overlapping attempts by target. |
| A5 | Fixed bbe72b5 for automatic confirmation. Use fresh independently verified reads when targeted proof is absent. Same-document speed remains unresolved. |
| A6 | Fixed a5ff499, 1a3a292. Cursorless POST observed and both tabs retained their first page. |
| A7 | Fixed 7f111ae, 0542576, 28aa268. Removed inherited read scope. Unproven replacements may remain unavailable. |
| A8 | Fixed 208d415. Require positive Messages structure or lock evidence. |
| A9 | Fixed 81a0b57. Bind preparation to the dialog and require the target link. |
| A10 | Fixed 81a0b57. Canonical line endings and Unicode. Rich editor behavior remains unverified. |
| A11 | Fixed a5ff499. Guard URL parsing. |
| A12 | Fixed a5ff499, 1a3a292. Bound list size, reconcile complete snapshots and protect earlier Home rows. |
| A13 | Fixed a5ff499. Clear stale errors on ready. |
| A14 | Fixed 208d415. Replace positional snapshots. |
| A15 | Fixed 208d415. Prefer structural markers with language-dependent fallbacks. |
| A16 | Fixed a5ff499. Decode pinned entries and preserve the flag. |
| A17 | Partial 81a0b57, 28aa268. Bound unresolved rows and retire settings guards. Leave age expiry pending a retention decision because deleting unresolved evidence removes the replay guard. |
| A18 | Fixed 208d415. Share the observer and dispatch by route. |
| A19 | Fixed a5ff499. Validate saved post ids before path construction. |
| B1 | Fixed 2b7f5a4, 2642b66. Recover the write chain and retry final storage without provider replay. |
| B2 | Fixed 06c17c8 with Hacklet dd95551 and c0fe144. No external links. |
| B3 | Left for developer release. Workflow pin predates required capabilities. |
| B4 | Left for developer release. Published bundle remains 0.6.0. |
| B5 | Fixed ca95ee3. Narrow manifest prefixes and check exact method and route pairs in the sender. |
| B6 | Fixed ca95ee3, 2b7f5a4. Bound output, preserve UTF-8 and mark truncation. |
| B7 | Fixed ca95ee3. Ignore malformed SSE data and keep explicit errors. |
| B8 | Fixed 2b7f5a4. Checkpoint active work on revocation without cancelling the entire queue. |
| B9 | Fixed ca95ee3. Buffer events per request id. |
| B10 | Fixed a13c4f9. Offer removal when native storage reports a key. |
| B11 | Fixed ca95ee3. Derive erase bindings from catalog. |
| B12 | Fixed a13c4f9. Guard erase and allow retry of incomplete erasure. |
| B13 | Fixed 2642b66. Limit unfinished jobs and prune terminal receipts. |
| B14 | Fixed 2642b66. Sort-value cursors survive deletion. |
| B15 | Fixed a13c4f9. Escape Markdown and validate linked post ids and URLs. |
| B16 | Fixed a13c4f9. Ignore malformed snapshots while preserving messages. |
| B17 | Fixed ca95ee3. Show fractions and log submission once. Verified field names against [Pangram documentation](https://pangram.readthedocs.io/en/latest/api/rest.html). |
| B18 | Fixed 2b7f5a4. Cut history before the regenerated question. |
| B19 | Fixed 2b7f5a4. Wait for question storage before closing. |
| B20 | Left unchanged. Both servelets already declare Go 1.24. CI’s compiler selection is independent. |
| B21 | Fixed e5b542a. Removed obsolete test command and linkedom dependency. |
| B22 | Left for developer release. Keep the tracked guidance matched to the released pin. |
| B23 | Fixed a13c4f9. No assumed model names. Allow loading provider choices or entering one. Retirement was unproven. |

### Interface resolution

2026-12-15 · 🦉 x-applet-rebuild. Fixed refers to implementation. See [phone evidence](current.md#home-frame-pacing) for timing misses and unverified journeys.

| Finding | Outcome |
| --- | --- |
| C1 | Fixed 256b064. Stable post handlers, projection cache and isolated toast state. Post opening still has long frames. |
| C2 | Fixed 256b064. Home overlays move by transform. Other screens keep fixed chrome. |
| C3 | Fixed 256b064. Content estimates, smaller deferred windows and idle anchor corrections. Frame results vary. |
| C4 | Fixed 4fc538c. Scroll-gated end sentinel with error retry. |
| C5 | Fixed 4fc538c. Complete empty snapshots and scoped paging. Live second page unverified. |
| C6 | Fixed 4fc538c. Preserve shared headers and tab strips, scope new rows separately. |
| C7 | Fixed 4fc538c. Open article whitespace and exclude nested controls. |
| C8 | Fixed 4fc538c. One guard dispatches to the top panel. Title changes leave the dialog mounted. |
| C9 | Fixed 4fc538c. Press feedback on rows, chips, actions, tabs and compose. |
| C10 | Fixed 7385c40. Patch selected rows and folder state. Collection-wide changes still refresh. |
| C11 | Fixed 4fc538c. Hashtag redirects to search. Removed unused routes. Chat thread and Setup have live callers. |
| C12 | Fixed 4fc538c. Transform the pull indicator via ref. |
| C13 | Fixed 4fc538c and 7385c40. Release Follow, Recovery and erase controls. Show pending requests. |
| C14 | Fixed 4c49c53. Rename Wi-Fi restriction as a reminder. |
| C15 | Fixed 4c49c53. Use loaded preference until selection and offer explicit retry with duplicate warning. |
| C16 | Fixed 7385c40. Bound shares and encoding calls, escape links and re-stage cancelled saves. |
| C17 | Fixed 4fc538c and 7385c40. Remember Keep on the lease and open import from Keep through Bookmarks. |
| C18 | Fixed 7385c40. Explain the first 100 limit, draw selection icons, label colours and sort a copy. |
| C19 | Fixed 4c49c53. Gate players through shared visibility, size images and request supported variants. |
| C20 | Fixed 4c49c53. Use tokens for media, overlays, controls, shadows and badges. |
| C21 | Partial 4c49c53. Project images. Direct follow left on the verified profile. No proven List follow write. |
| C22 | Fixed 4c49c53. Verified composer avatar, truthful Bio and audience copy, noninteractive Views and supported menu actions only. |
| C23 | Fixed 4c49c53. Explain HTTP and offer Copy link. |
| C24 | Fixed 4c49c53. Invalidate obsolete retry callbacks immediately. |
| C25 | Fixed 256b064. Only change system bars with the effective theme. |
