# Investigation: what Hacklet and x.com allow for the X rebuild

| Field | Value |
| --- | --- |
| Problem ID | x-applet-rebuild |
| Problem | Rebuild the X applet from scratch with official-app parity plus the AI-native PRD |
| Spirit animal | 🦉 Owl |
| Applet | `x-bookmarks` (repository `xlet`), from-scratch rebuild on `feat/x-applet-rebuild` |
| Kind | Research brief, no code changed. Inputs: the runtime and hacklet repositories at the rebuild branch, the old applet at `508c58c` (v0.6.0, also `backup/v0.6.0`), the AI-native PRD, the shared `bookmarks` servelet and the sibling applets |

How to read this brief:
- **verified** means the statement was checked against the code at the paths given.
- **old-applet** means it comes from the v0.6.0 decisions or sources, where the old team recorded it as observed on a device.
- **assumed** means nobody has confirmed it.

Paths are relative to the repository named first: `runtime/…`, `hacklet/…`, or `xlet@508c58c:…` for the old applet.

---

## 1. Summary for planners

- **Most of the product fits the platform as it is**, as the old applet showed:
  - the reading surfaces (Home, post, profile, search, Explore, notifications, bookmarks, likes);
  - inline and fullscreen video in the applet;
  - writes through X's own controls;
  - a native composer that drives X's composer;
  - folders on the shared servelet;
  - passive notifications.
- **Most of the AI-native PRD does not fit the platform as specified.** The pillars that break:
  - **Ask (BYOK):** there is no secure place for a user's API key.
  - **Verify (Pangram):** CORS blocks Pangram from the applet UI, and no shell path can reach it.
  - **Keep · Download:** the shell saves to Downloads with no progress, not to Photos.
  - **Keep · Export:** a saved `data:` file is capped at 240 KiB, shared text at 4000 characters, and no files can be shared.
  - **Background work and K-pill survival:** an applet suspended for 10 minutes is retired, and there is no foreground service.
- The old applet had solved most of these with workarounds that cut the PRD down. That record is in section 4.
- **The website rules are compatible with the PRD's "no request X would not have made" acceptance**, as long as the data layer stays tap-only and writes stay one tap per write.
- **The hard tensions are Messages, replies and the L8 import.** Messages has a passcode gate and stays on the website. The L8 import scrolls X's Bookmarks list at human speed. Section 5 covers both.

---

## 2. Platform capability map

### 2.1 Manifest and packaging (verified: `hacklet/factory/applets/guides/sdk-reference.md`)

| Item | Contract and limits |
| --- | --- |
| Schema | `schemaVersion` 6. Compatibility: bundle 3, protocol 2, `adapterApi` 1 |
| Origins | `origins: ["https://x.com"]` today. Navigation outside the declared origins is refused |
| Contexts | `contexts: [{ id, startUrl, start?: "lazy" }]`; the first cannot be lazy. A lazy context is discarded after 60 s idle. Each costs about 200 MB in the renderer plus about 100 MB in the app. `check` warns above 3 contexts. No `context.release` exists |
| Capabilities | `storage`; `services: [{ id, config }]`; `notifications: {}` or `{ service, path, intervalMinutes 15–1440 }` |
| Shell | `shell.accent`, `shell.icon` (PNG, 192–1024 px, at most 256 KiB). The shell's menu corner is always drawn and cannot be hidden. The status bar, navigation bar and splash do not follow the applet theme |
| Bundle budgets | UI JS under 350 KiB gzip; page script under 100 KiB; one IIFE bundle, no code splitting; `screen.shown` within 100 ms |

### 2.2 Page module: reading the site (verified: `hacklet/factory/applets/guides/page-modules.md`; `runtime/android/app/src/main/assets/hacklet-webview/net.js`)

| Capability | API | Limits and behaviour |
| --- | --- | --- |
| Module | `definePageModule({ readers, commands, start })` from `hacklet/sdk/page` | `feed()`, `value()` readers; commands return a value or steps |
| Response tap | `page.net.tap(patterns, handler)`, registered synchronously in `start` | Plain substrings of the final URL. Copies the URL, method, status and text body of the document's own `fetch` and XHR. Early buffer: 8 MiB, until the agent has run or 10 s. **Not copied:** bodies over 4 MiB, opaque responses, event streams, WebSocket messages, binary or media types, failed or aborted requests, the document itself, frame and worker requests, documents outside the declared origins. **Request bodies are never copied**, so POST variables are not seen |
| Block | `page.net.block({ types: image\|media\|font, urls: globs })` | Only while the website is hidden; the latest rule replaces the earlier one |
| Document | `page.onDocument`, DOM readers, `watch` | At most 32 watches per page; `pageMaxBytes` 192 KiB, larger feed snapshots are sent in parts; `patchMaxBytes` 64 KiB and 200 records |
| Feeds | `feed({ shape, keyed, persist, max })` | Default 150 records; 200,000 bytes per feed, 48,000 per record, 50 keys. The persisted feed is the cache, not a source of truth |
| `check` rules for page code | `hacklet/packages/hacklet/tools/applet/check.mjs`, `PAGE_MODULE_RULES` | Refuses `fetch`, XHR, `eval`, `document.cookie`, local storage, React internals (`__reactProps…`), extension APIs and the user agent in page modules. Nothing comparable applies to UI code |

### 2.3 Page control: writing through the site (verified: `hacklet/factory/applets/guides/interactions.md`, `sdk-reference.md`)

| Capability | API | Limits |
| --- | --- | --- |
| Input | `click`, `longPress`, `hover`, `focus`/`blur`, `fill`, `type`, `press`, `select`, `check`, `submit`, `attachFiles`, `scroll`, `run`, `invoke` | Each `run` has a 15 s deadline; `actionTimeoutMs` and `documentReadyMs` are 15 s. Input budget: burst 20, then 1 per second (`RATE_LIMITED`) |
| Trusted input | `input: "trusted"` on `click`, `hover`, `type`, `press`; needs `limits.trustedInput` | At most 64 trusted events per call and 2000 characters per `type`; no clipboard keys. Refused while the website is shown. A rich editor that ignores synthetic input reports `editor-needs-trusted-input` |
| Attach | `attachFiles` | 1–16 files, 128 MiB in total, `via` input, drop or paste |
| Receipts | `hacklet.actions.perform`, `lookup`, `begin` (`features.actionJournal`) | Outcomes `observed`, `failed`, `unknown`, `cancelled`. An unknown is never replayed |
| Navigation | `navigate`, `back`, `forward`, `reload`; `sameDocument: true` | Nothing may be awaited before `navigate`. History holds 16 entries; Back must answer within 300 ms |

### 2.4 UI, data and state (verified: `sdk-reference.md`, `ui-kit.md`, `services-and-data.md`)

| Capability | API | Limits |
| --- | --- | --- |
| Data | `hacklet/sdk/data`: `feedStore`, `derived`, `createScheduler`, `createEntities`; React: `useScreenData`, `useEntity`, `useLoadMore(after)` | `hacklet.entities` holds at most 2000 entries; `createEntities` defaults to 3000 |
| Router | `hacklet/sdk/router`, `/react` | Every route declares `requiresAccount`, and `decide` must be explicit. The website shows when signed out, on request, or for an unrouted or `website` route |
| UI kit | `ScreenStack` (page, sheet, drawer, modal, viewer), `SheetHost`, `VirtualList` (`columns`, `recycle`), `usePullGesture`, `tap()`, `pager`, `/gestures` | Light and dark tokens only |
| Storage | `capabilities.storage`; collections | Persisted: 4 MiB per applet, 256 KiB per value, 7 days. Kept in memory: 64 values, 8 MiB. **No secure storage, and no Keystore-backed secret for user-entered values** |
| Services | `hacklet.services.request(id, path, { method, body })`, `useService` | A local servelet, or a remote service with one fixed origin set by the user under Service connections; the token is sealed with the Keystore. Requests and responses are JSON of at most 256 KiB. Connect and read time out after 3 s each, with **a 4 s total deadline**. Only `Authorization: Bearer` and `Accept: application/json` are sent; no redirects (`runtime/android/app/src/main/java/hacklet/nirvana/computer/ServiceClient.java` around lines 229–261) |
| Shared library | The `bookmarks` servelet (`applets/servelets/bookmarks/README.md`) | 64 namespaces per applet, 200 folders per namespace, 20 folders per bookmark, 50,000 bookmarks per namespace. The snapshot is at most 32 KiB; `searchText` 4 KiB; note 280. Batches of 100; `bookmark-ids` pages of 2000 |
| Lifecycle | `onResume`, `onSuspend`, `onRetired`, `useAppResume`; activity awake, running or resting; `hold("awake")` for at most 30 s | The host retires an applet that has been suspended for 10 minutes unless it holds a page (`runtime/crates/host/src/host.rs:21`, `SUSPEND_RETIRE_MS`). At most 3 applets live at once (`host.rs:26`). Idle grace is 12 s (`runtime/crates/host/src/activity.rs:21`). Resting pauses the WebView but never its timers (`WebViewPage.java:440–446`) |
| Debug | `hacklet.debug` | |

### 2.5 User actions (verified: `hacklet/factory/applets/guides/protocol.md:517–528`, runtime Java)

Each of these needs a tap on the applet UI in the last 3 s, and each tap starts only one.

| Action | Contract | What it cannot do |
| --- | --- | --- |
| `files.pick` | Up to 16 files of up to 64 MiB; ids live 30 minutes | |
| `downloads.save({ context, url, filename? })` | An `https` URL, or a `data:` URL of at most 240 KiB (`runtime/crates/contracts/src/lib.rs:431`, `SAVE_DATA_URL_MAX = MESSAGE_MAX_BYTES - 16 KiB`). An `https` save carries the context's cookies and User-Agent. The file goes to **Downloads** through DownloadManager (`runtime/android/app/src/main/java/hacklet/nirvana/computer/Downloads.java:195–201`) | No Photos or gallery (no MediaStore Images or Video). No progress or cancel reaches the UI; only the system notification shows them. One file per tap. No `blob:` from the UI |
| `share({ text, title, url })` | `ACTION_SEND text/plain` (`UserActions.java:239`). Text at most 4000 characters (`SHARE_TEXT_MAX`, `lib.rs:436`), title at most 200 | No files or images |
| `links.openExternal` | Opens another app; an `https` link opens only in a non-browser app | No in-app browser or Custom Tab |
| `notifications.enable`, `notify` | id up to 64, title up to 120, body up to 500 characters; at most 5 per background check; `url` must be on a declared origin | Background checks need a service; a local servelet cannot poll in the background |
| `context.allow(fullscreen\|download\|window\|handoff\|location)` | A grant lasts 5 s | |

### 2.6 What the shell does not offer (verified)

| Missing | Evidence |
| --- | --- |
| Clipboard API | No applet method exists. `ClipboardManager` appears only in the shell's own `ui/Tokens.java` and `settings/Kit.java`, and trusted input refuses clipboard keys. In the UI WebView, `navigator.clipboard.writeText` within a user gesture may work; this is assumed and unverified on a device |
| Haptics | `AndroidManifest.xml` has no `VIBRATE` permission, so `navigator.vibrate` does nothing. There is no haptic API |
| Background execution | `FOREGROUND_SERVICE` is removed (`AndroidManifest.xml:17`). WorkManager is used only for notification polling (`Notifications.java`, `NotificationWorker.java`) |
| x.com deep links | The intent filters are MAIN, SEND `application/json` and `text/plain`, and VIEW for `.bundle.json` and `content:`. X links arrive only through Share to Hacklet |
| Theme-aware system bars | The shell does not expose them, as recorded in the old decisions 0085 and 0096 |

### 2.7 A path the guides do not mention: direct `fetch` from the UI (verified in code)

- **What happens:** for the foreground UI, `WebViewPage.shouldInterceptRequest` (`runtime/android/app/src/main/java/hacklet/nirvana/computer/WebViewPage.java:564–578`) returns `null` for requests outside the applet's own origin. Those requests go to the network unchanged, so the UI can `fetch` any HTTPS API that allows CORS. No CSP was found in the hacklet tools, and `check` does not restrict UI code.
- **Who relied on it:** the old applet called the LLM providers this way (`xlet@508c58c:src/ai/providers.ts`).
- **The risk:** the guides do not sanction this path, so a future shell or `check` rule may close it. Section 3, gap G2, asks the platform to make it a declared contract.

---

## 3. Gap list, ranked by how badly each blocks the product

Sizes: **S** is under a day in one layer; **M** is a few days and may touch the protocol; **L** touches several layers, the protocol and the review process.

| Rank | Gap | Why the product needs it | Smallest general contract | Layer | Size | Workaround today | Code paths |
| --- | --- | --- | --- | --- | --- | --- | --- |
| G1 | **Secure secret storage for user-entered keys** | Ask (BYOK) stores provider keys. The PRD requires secure storage, and `services-and-data.md:222` forbids tokens in applet files and records | `hacklet.secrets.set/get/delete(name)`, sealed with the Keystore per applet, never in backups. Or better: let a declared outbound origin (G2) name a secret the shell injects as a header, so the UI never reads the key | runtime shell, protocol, SDK | M | Keys in plain applet storage, as the old applet did (decision 0038). This breaks the PRD and the guide | `ServiceClient.java` already seals with the Keystore and could be reused; `runtime/crates/contracts/src/lib.rs` |
| G2 | **Declared outbound HTTP for non-site APIs** (CORS-free, with custom headers and streaming) | Verify (Pangram) fails because its preflight answers 405 with no CORS headers (old decision 0037 spike). Anthropic needs `x-api-key` and a browser opt-in header. LLM answers need SSE and run longer than 4 s | Manifest `capabilities.outbound: [{ id, origin, headers: { "x-api-key": "secret:<name>" } }]`, plus `hacklet.outbound.fetch(id, path, init)` returning a stream, made by the shell, CORS-free, never to the site's origins. The existing service client cannot do this: Bearer only, 4 s total, 256 KiB, JSON only | runtime shell, protocol, SDK, `check` | L | LLMs: direct UI `fetch` (works for Anthropic, OpenAI, xAI and OpenRouter per the spike; unsanctioned). Pangram: none. A user-run proxy as a remote service would still hit the 4 s and 256 KiB limits and could not poll | `WebViewPage.java:564–578`; `ServiceClient.java:229–261` |
| G3 | **Save to Photos, with progress and cancel** | Keep · Download D1–D10: highest resolution, to Photos, with progress | `hacklet.media.save({ context?, url, kind: image\|video, album? })` into MediaStore, plus progress events `{ id, bytes, total, state }` and `cancel(id)` | runtime shell, protocol, SDK | M | `downloads.save` to Downloads; Android's notification shows progress. The UI can show only "started". The highest-resolution URLs (`pbs.twimg.com …?name=orig`, the largest `video.twimg.com` mp4) do work with `downloads.save` | `Downloads.java:195–201`; `UserActions` |
| G4 | **Saving and sharing large generated files** | Keep · Export E1–E11: PNG cards, PDF and archives, background export above 500 posts; share sheet with files | Save and share from bytes the UI made: `hacklet.files.saveBytes({ name, type, bytes })` streamed in parts, and `share({ files })` with `ACTION_SEND` / `SEND_MULTIPLE` through a FileProvider | runtime shell, protocol, SDK | M | Under 240 KiB, a `data:` save works. Above that, split into parts; an export of 500 or more posts becomes many files, one tap each. Share sends text of at most 4000 characters. The old applet assumed 2 MiB and 100,000 characters, both wrong today | `lib.rs:429–436`; `UserActions.java:239` |
| G5 | **Background work and survival** | The K pill must keep up to 5 asks in flight through suspension (K1–K13); background export above 500 posts; the L8 import at human speed takes minutes | A bounded `hacklet.background.run(taskId, { maxMinutes })` with a foreground-service notification, which keeps the applet live past `SUSPEND_RETIRE_MS` | runtime shell, host, protocol | L | Re-ask a cut stream once on resume (old decision 0039). Keep the import running only while the applet is open; save progress so it can continue later | `host.rs:21–30`; `AndroidManifest.xml:17` |
| G6 | **Clipboard write** | Copy for answers (C-series), links and post text; the official app copies links | `hacklet.clipboard.writeText(text)` after a tap, plain text, with a length cap | runtime shell, protocol, SDK | S | `navigator.clipboard.writeText` in the UI WebView, falling back to Share; the platform does not promise it | `UserActions.java` (pattern); the shell's own `ui/Tokens.java` |
| G7 | **One action, many files** | Download all media of a post; export a folder; the L8 batch | Allow `downloads.save` with a list of URLs, up to N per tap | runtime shell, protocol | S | One tap per file | `protocol.md:517` |
| G8 | **Context release** | Free the `act` context (about 300 MB) as soon as a write ends; lower the memory cost of the old 3-context design (8.5–11.2 s, about 530 MB cold, old decision 0019) | `hacklet.contexts.release(id)` for a lazy context | host, protocol, SDK | S | The 60 s idle discard | `runtime/crates/host/src/host.rs` |
| G9 | **Haptics** | The parity feel of like, repost and pull | `hacklet.haptics.impact(light\|medium\|selection)`, plus the `VIBRATE` permission | runtime shell, SDK | S | None | `AndroidManifest.xml` |
| G10 | **x.com deep links** | Open X links from other apps in the applet | Manifest `links: { hosts: ["x.com", "twitter.com"] }`, with a shell VIEW filter and a chooser | runtime shell (manifest verification), protocol | M | Share to Hacklet | `AndroidManifest.xml:37–67` |
| G11 | **System bars follow the applet theme** | Solarized, dim and black themes | `shell.statusBar` that follows the applet's `color-scheme` or a token, at runtime | runtime shell | S | Light or dark tokens only | old decisions 0085, 0096 |
| G12 | **In-app browser for outside links** | Parity: links in posts open in an in-app tab | `links.openInApp(url)` through Custom Tabs | runtime shell | S | `links.openExternal` (only non-browser apps); the website route for links on x.com | `UserActions.java` |
| G13 | **Bundle budget for PDF and ZIP** | E-series PDF and archive | Either raise the UI budget for a lazily loaded chunk, or have the shell create PDF and ZIP from parts (`files.saveBytes` with `pack: zip`) | hacklet tools, or runtime | M | Plain text, Markdown and JSON exports; PNG cards drawn on canvas. Whether the canvas stays untainted with `pbs.twimg.com` images under `crossOrigin="anonymous"` is assumed and unverified | `hacklet/packages/hacklet/tools/applet/check.mjs` (budgets) |
| G14 | **Live broadcast and HLS save** | Download of live or replayed Spaces and broadcasts | None proposed; out of scope | — | — | Show "Open on X" | old decision 0095 |

Ranking notes:
- **G1 and G2 decide whether the Ask and Verify pillars can ship at all.** Without them, Ask ships against the guide, and Verify does not ship.
- **G3 and G4 decide whether Keep matches the PRD's wording** ("to Photos", "PDF", "background").
- **G5 is the K-pill promise.**
- The rest is polish or memory.

---

## 4. x.com data-source inventory

### 4.1 How the old applet read the site (old-applet; `xlet@508c58c:src/page/*.ts`)

- **One tap, many surfaces.** One tap with the pattern `/graphql/` (plus `/1.1/` and `/2/` for REST) feeds a list of surfaces (`src/page/surfaces.ts`).
- **One parser decides the operation.** `xApiOf(url)` (`src/page/normalize.ts`) accepts only `https` URLs on `x.com`, `twitter.com` or their subdomains, and returns:
  - `/graphql/<queryId>/<Operation>`, with or without the `/i/api` prefix;
  - `/1.1/…` or `/2/…` as `rest:<version>/<path>`.
- **Variables come only from GETs.** They are read from the `variables` query parameter; POST variables are invisible.

| Surface | Operations received | Route | Status |
| --- | --- | --- | --- |
| Home | `HomeTimeline` (For you), `HomeLatestTimeline` / `HomeLatestTimelineQuery` (Following) | `/home`, `/` | old-applet, observed |
| Post | `TweetDetail` (focal post and replies), `TweetResultByRestId` (sent first) | `/:handle/status/:id`, `/i/web/status/:id` | observed |
| Profile | `UserByScreenName`, `UserTweets`, `UserOriginalsTimeline`, `UserTweetsAndReplies`, `UserRepliesTimeline`, `UserMedia`, `UserVideoTimeline` | `/:handle`, `/with_replies`, `/media` | observed for the main ones; the variants are probes |
| Search | `SearchTimeline`, `SearchByRawQuery` | `/search?q=`, `/hashtag/:tag`, `/explore/*` | observed. Search tabs need a full load while X's document is still loading (decision 0091) |
| Explore | `ExplorePage` / `explorePageQuery`, `GenericTimelineById` / `genericTimelineQuery` (trends only under `/explore`) | `/explore/*` | observed for trends; stories, people and posts not read |
| Notifications | `NotificationsTimeline` | `/notifications` | observed. Opening it marks notifications read on X |
| Bookmarks and likes | `Bookmarks`, `BookmarkTimeline`, `Likes`, `likesQuery` | `/i/history`, `/i/bookmarks`, `/i/history/likes`, `/:handle/likes` | observed. X moved bookmarks to `/i/history` |
| Session | Statuses of home and badge operations; `viewerQuery`; `UserByScreenName` of the viewer; X's account control in the document | any | observed. 401 or 403 means signed out unless X still shows an account |
| Activity | `ViewerBadgeCounts`, `fetchNotificationBadgeCountsQuery`, `rest:2/badge_count/badge_count`; `rest:1.1/dm/inbox_initial_state`, `rest:1.1/dm/user_updates` | any | **assumed**: the source says "none confirmed on a device yet" |
| Writes (responses) | `FavoriteTweet`, `UnfavoriteTweet`, `CreateRetweet`, `DeleteRetweet`, `CreateBookmark` / `BookmarkAdd`, `DeleteBookmark` / `BookmarkDelete`, `CreateTweet` / `CreateNoteTweet`, `DeleteTweet`; relay-style aliases `likeButtonControlUnfavoriteMutation`, `retweetButtonUnretweetMutation`, `createTweetNoteTweetMutation` | — | **assumed names**: `mutations.ts` says they "were not observed by the census" and match by pattern |

- **Two families of names.** Lower-camel names (`likesQuery`, `explorePageQuery`, `viewerQuery`) appear next to the classic GraphQL names, which suggests X's mobile web serves a second, relay-style family. Plan for both and take a census before trusting either.
- **Where the API lives.** X has served GraphQL at `x.com/i/api/graphql/<id>/<Op>` and at `api.x.com/graphql/<id>/<Op>` (old decision 0079).
  - On WebView, the tap wraps the document's own `fetch` and XHR and copies any readable response, so a CORS-readable `api.x.com` response from an `x.com` document is copied (`net.js:13–24`).
  - The guide's line "anything outside the manifest's origins" refers to documents.
  - Verify on a device that `api.x.com` responses arrive, and on GeckoView if that engine is used.

### 4.2 Response shapes and normalising (old-applet; `src/page/normalize.ts`)

- **Timeline instructions:** `TimelineAddEntries`, `TimelinePinEntry`, `TimelineReplaceEntry`, `TimelineAddToModule`, `TimelineClearCache` and `TimelineTerminateTimeline`. They are found breadth-first up to 8 levels deep, because X moves the root.
- **Skipped entries:** promoted, `superhero`, who-to-follow and who-to-subscribe, trends, message prompts, bookmark prompts and pivots. This is a regular expression on the entry id.
- **Each field is probed at several paths:** a tweet can be wrapped, as in `TweetWithVisibilityResults`; the user's legacy and core fields; note tweets for long text.
- **Limits:**
  - Post text is cut at 1000 characters in rows, 6000 for the focal post and 300 for a quote.
  - At most 4 media per post and 8 mp4 variants.
  - The time comes from the snowflake epoch `1288834974657`.
- **Media:**
  - Images are on `pbs.twimg.com`; `?name=orig` gives the full size (assumed from common use, not in the old specs).
  - Videos list `video/mp4` variants on `video.twimg.com` with bitrates (old decision 0095). The row picks one at or below about 2.2 Mbps, fullscreen picks the largest, and live broadcasts have no file.
  - `video.twimg.com` refused requests carrying the applet's referrer (decision 0030), so use `referrerPolicy="no-referrer"` on media.
  - Media need no sign-in, so `<img>` and `<video src>` in the UI work.
- **Paging:**
  - Cursors come from the request's `variables.cursor` and from `cursor-top` / `cursor-bottom` entries.
  - The first page replaces the list and later pages merge.
  - Home's For you sends disjoint copies that must be merged (decisions 0090, 0093); Following stays in time order.
  - Load more takes 2–4 s, with a median of about 1.85 s (old lifecycle review).

### 4.3 How the old applet wrote (old-applet; `src/page/act.ts`, `mutations.ts`, `src/adapter/compose.ts`)

- **Like, repost, bookmark and quote**: `act({ postId, handle, action, on, dryRun? })` clicks X's own control.
  - It fails closed: exactly one article must prove by its own links that it is the post, a selector built from the id must resolve to that article alone, and exactly one control must match.
  - The statuses it reports are `would-click`, `satisfied`, `not-found`, `ambiguous`, `unproven`, `no-control`, `busy` and `bad-args`.
  - The confirmation is X's tapped mutation response, matched within 20 s. A response that names no post answers only a sole pending write of that action (decision 0088). X errors 139 and 327 mean the state already holds; a 403 can come while signed in (decision 0081).
  - It runs in `primary` when that page shows the post, else in the lazy `act` context, which navigates to it.
- **Controls:**
  - X dropped `data-testid`, so controls are found by ARIA role, label, structure and address (decisions 0084, 0087).
  - The labels are English only, which is fragile for other UI languages.
  - Self-test runs a locate dry run.
- **Compose:**
  - X's mobile-web composer is a `textarea` at `/compose/post` (decision 0025).
  - The applet's composer fills it and attaches photos with `attachFiles` (decision 0010).
  - Quote goes through `/compose/post`.
  - X's "Save post?" sheet is dismissed with Discard through X's Back.
- **Replies:** the old applet kept X's own composer for them (`/compose/post?in_reply_to=`, a website route, decision 0027).
- **Follow:** it opens the profile on X, because no follow write had proof of its target (decision 0086).
- **Messages (`/i/chat`), lists and settings:** these stay on the website on purpose. X Chat has a passcode gate (old official-app investigation).

### 4.4 What was fragile

| Fragility | Effect | Mitigation that worked |
| --- | --- | --- |
| Query ids and operation names change | Feeds go empty silently | Match on the operation name, never on the id; count unknown operations in debug; one tolerant normalizer with fixtures |
| Field paths move | Partial rows | Probe several paths; skip and count, never throw |
| `data-testid` removed | Writes could not find controls | ARIA, structure and address; dry-run self-test |
| English-only labels | Writes fail for non-English UIs | **Open** |
| Mutation names unobserved | A write can end up `unknown` | Treat `unknown` as unknown, never replay it; reread the post |
| A menu X left open takes the next click | Wrong target | `busy` status; close with Escape |
| Account switch mid-action | Writes go to the wrong account | Forget everything on an account change (decision 0089); retire pages and invalidate queued taps |
| Opening `/notifications` marks them read | Changes the account's state | Read badge counts passively (decision 0097) |
| Hidden page loads media and fonts | Memory and bandwidth | Block images, media, fonts and `video.twimg.com` while hidden (decision 0077) |
| Cold start | Live data 5–7 s after open; cached Home in about 3 s | Persisted feeds as cache; one context at start |

---

## 5. Lessons (old decisions, reviews, changelog)

1. **The data layer must be tap-first** (decision 0076). DOM-scraped rows did not survive X virtualizing its list. Video files, sizes and ids exist only in responses. The Instagram applet came to the same conclusion (its decision-0014).
2. **Play video in the applet from the mp4 file X names** (decision 0095, superseding 0021, 0030 and 0035).
   - Driving X's player in a hidden page cost 1.5–12 s and needed fullscreen grants.
   - The applet player counts no views on X. The planning team should decide whether that is acceptable.
3. **Keep the number of contexts small.**
   - Three contexts cost 8.5–11.2 s and about 530 MB cold (decision 0019).
   - A lazy account context made the first Profile open take 4–9 s (decisions 0052, 0073, 0074, withdrawn).
   - Start with `primary` plus a lazy `act` only.
4. **Every write needs proof of its target and a receipt** (decisions 0081, 0088, 0101). Show the change at once; on a failure or an unknown, roll back and say so.
5. **Don't start the servelet at launch.** The wasm servelet raised the native heap from 24 to 78 MB, so keep a local copy of saved ids and start the servelet only when the Library is used (decisions 0033, 0034).
6. **Re-check the export limits against the contracts before designing.** Decision 0036 assumed a 2 MiB `data:` limit and 100,000-character shares. The contracts say about 240 KiB and 4000.
7. **Spike first.** The provider spike (decision 0037) found the Pangram CORS wall before any UI existed. Do the same for G2 before committing to Verify.
8. **Held lists need pruning rules**, from the video-and-feed review:
   - Lists per name.
   - Drop rows X no longer lists between two rows it does.
   - Rows no longer on X's page stop being actionable.
   - Cap the position map.
   - Save the anchor on unmount.
9. **Loading skeletons decide how fast the applet feels** (lifecycle review). Routing took 100–350 ms; what users noticed was how long the skeletons stayed up.
10. **Notifications only arrive while X's page runs.** A local servelet cannot poll, so "Quiet" notification features stay in-session (decision 0097).
11. **Sibling patterns are reusable.**
    - Instagram: a reels pager over an overlay screen; stories from tapped answers; writes through `act`; `localStorage` dry-run switch for checks without live writes.
    - Discord: composer and drawer handling.

---

## 6. Constraint tensions and options

| # | Tension | Options |
| --- | --- | --- |
| T1 | **BYOK keys vs "tokens never in applet files or records"** (`services-and-data.md:222`) | (a) Close G1 first and ship Ask on it. (b) Ship Ask with keys in applet storage behind a clear warning; this goes against the guide and is not recommended for a public applet. (c) Ship Ask only through a user-run proxy configured as a remote service; Bearer-only, 4 s and no streaming make this unusable for chat |
| T2 | **Third-party AI calls from the UI vs the platform contract** | The rules forbid the applet's own requests to the site, not to other origins. Direct UI `fetch` works today but is unsanctioned (section 2.7). (a) Ask the platform to make G2 the sanctioned path. (b) Ship on direct `fetch` and record the dependency. Pangram needs G2 either way |
| T3 | **"Never show the website" vs Messages, replies, lists and settings** | Messages has X Chat's passcode gate; replies used X's composer; lists and settings were website routes. (a) Keep them as website routes, the rule-compliant default. (b) A native reply composer driving `/compose/post?in_reply_to=` the same way as new posts (a `textarea` per decision 0025), at the risk of an editor that needs trusted input. (c) Messages read-only from the DM inbox responses (assumed shapes), with the website for sending |
| T4 | **L8 import "at human speed" vs one site action per tap and no background work** | Scrolling X's Bookmarks to import is a read: no writes, and it makes the same requests the site makes. That fits "no request the stock app would not have made" if it scrolls at reading pace. It does not survive suspension (G5). Options: (a) import while the applet is open, with saved progress; (b) import only what the user has scrolled |
| T5 | **"No request X would not have made" vs preloading and refresh** | Prefetching threads or profiles for speed would send requests the person did not ask for. Load only what the person opens; never navigate the hidden page ahead of them; refresh only on pull, resume or reselect |
| T6 | **Download to Photos vs Downloads only** | (a) Close G3. (b) Ship to Downloads and word it "Save"; Android's gallery shows Downloads images on most devices (assumed) |
| T7 | **Export formats vs the 240 KiB cap, text-only share and the bundle budget** | (a) Close G4 and G13. (b) Ship Markdown, JSON and text in parts, plus a single PNG card per post; drop PDF and archives for v1 |
| T8 | **The K pill keeps up to 5 asks through suspension vs retirement after 10 minutes and no foreground service** | (a) Close G5. (b) Persist each ask's state; on resume, re-ask once; label cut answers. Limit to 3 concurrent, as decision 0039 did |
| T9 | **Verify sends post text to a third party** | The PRD has already decided to send it. The planning team should still confirm that the user consents per check and that protected accounts get an explicit confirmation, as decision 0039 did for Ask |
| T10 | **English-only control labels vs a global user base** | Locate controls by role, structure and address; treat label matching as a fallback, and fail closed with "Open on X" |

---

## 7. Confirmed versus assumed

**Confirmed in code for this brief:**
- Every runtime limit in sections 2 and 3, with the paths given: service client, downloads, share, `data:` cap, permissions, intent filters, suspension and retirement, tap behaviour.

**Confirmed on a device by the old applet:**
- The read operations for Home, post, profile, search, Explore, notifications, bookmarks and likes.
- The mp4 variants on `video.twimg.com`, and that they play in the UI.
- X's composer `textarea`.
- The ARIA-based write controls and their 139 / 327 / 403 behaviour.
- The LLM providers answering CORS requests from the UI.
- Pangram's preflight failing.

**Assumed, to verify before building:**
- The names of the mutation operations.
- The DM and badge REST shapes.
- `api.x.com` responses reaching the tap on both engines.
- Canvas staying untainted with `pbs.twimg.com` images.
- `navigator.clipboard` in the UI WebView.
- `?name=orig` giving the full size.
- Whether the old operation names still hold in December 2026: they were last observed at v0.6.0, so take a fresh census first.
