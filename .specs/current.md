# Current specification

Problem id: `x-applet-rebuild` · 🦉 Owl · Status: build notes before the implementation plan. Nothing in this file is implemented yet; every row below is `planned` until the plan and the code say otherwise.

This file answers one question: what has to be built, and how the pieces fit, so that the 235 requirements in [the PRD](../PRD.md) and the 470 frames in [the designs](design-index.html) become one coherent app and not 470 separate screens. The PRD says what each feature does. The designs say how each frame looks. This file says which screen, layer, shared element, record and write each of them is built from. Frame ids (`S-`, `SH-`, `DLG-`, `MN-`, `TST-`, `FL-`, `C-`) and requirement ids are the PRD's.

Supporting records: [official app inventory](investigation-official-app.md), [platform and site brief](investigation-platform-and-site.md) (gaps G1–G14, tensions T1–T10), [decisions](decisions.md). The records of the 0.6.0 applet are on the branch `backup/v0.6.0`.

## Identity

| Item | Value |
| --- | --- |
| Name and applet id | X, `x-bookmarks` (kept, so the installed applet updates in place) |
| Origin | `https://x.com` |
| Contexts | `primary` (starts at `/home`) and `act` (lazy, for writes whose target no open page shows). No third context: decision-0003 |
| Service | The shared bookmarks servelet (`applets/servelets/bookmarks`), started on the first folder, bookmark-store or chat action, never at launch |
| Manifest schema, bundle format, protocol, page control API | 6, 3, 2, 1 today. Any change needs the user's approval |
| `hacklet` | 0.0.3 in the 0.6.0 applet; the rebuild uses the version this branch of `hacklet` publishes. Unknown until the plan |

## Product scope

The PRD owns scope. In one paragraph: every x.com page a signed-in, non-Premium account uses is a native screen in the look of the official Android app, in Light, Dim, Lights out and System; every primary action is done from our UI through X's own controls; the website shows only for sign-in and the 13 hand-offs in PRD section 9; an AI-native layer (Quiet, Keep, Ask, Verify) sits on top with the reader's own keys.

Delivery target: the Hacklet Android applet, verified on a physical phone. Exclusions the user approved: none beyond the PRD's non-goals, which came from the user's brief and from decisions recorded in [decisions](decisions.md).

## How the app is layered

Seven layers, from the bottom up. Each frame in the designs belongs to exactly one.

| Layer | What it is | Who owns its state | Frames |
| --- | --- | --- | --- |
| 1. Route screen | A screen that mirrors an x.com URL. Opening it navigates the hidden page to that URL, and the screen draws from feeds the page module publishes | The context's history (one history, shared with the website) | Most `S-` frames |
| 2. Overlay screen | An applet-only screen with no page of its own: Chat, composer, media viewer, local settings, Stats, setup | The router's overlay stack | `S-chat-*`, `S-compose-*`, `S-media-viewer`, `S-video-player`, `S-set-ai` and children, `S-stats`, `S-setup` |
| 3. Chrome | Top app bar, tab row, bottom bar, FAB, drawer. Hides on scroll down, returns on scroll up | The shell component | `C-appbars`, `C-tabs`, `C-bottom-bar`, `C-fab`, `S-drawer` |
| 4. Aside pill | One pill above the bottom bar, on every screen | The ask queue | `C-aside-pill`, `S-pill-*` |
| 5. Sheets and menus | One sheet host and one menu host; at most one sheet and one menu open | The sheet host | `SH-*`, `MN-*` |
| 6. Dialogs | One dialog host; a dialog can sit over a sheet | The dialog host | `DLG-*` |
| 7. Toasts | One toast host; one toast at a time, queued; sits above the bottom bar and above the pill | The toast host | `TST-*` |

Rules that keep the layers coherent:

- Back closes the top layer first: dialog, then menu, then sheet, then overlay screen, then drawer, then the route screen (SYS-7).
- The pill never covers the composer, a sheet, the keyboard or the bottom bar (K5). When a sheet or the composer is open the pill is hidden, not moved.
- The top-right 60 px belongs to the Hacklet menu button on every screen and overlay (SYS-3).
- A state frame is not a screen. `S-home-skeleton`, `S-home-error`, `S-like-pending` and the like are states of one screen component, driven by the feed's status. The designs draw 271 `S-` frames; the build has about 95 screen components.

## Navigation map

One context carries all four website tabs. Home, Explore, Notifications and Messages are tab roots in `primary`: choosing a tab navigates the hidden page to the tab's URL with `mode: "root"`, and the screen draws at once from the tab's kept feed. Chat is an overlay root. A second or third always-on context was rejected for memory (about 300 MB each on a 4 GB phone).

```text
Bottom bar ── Home ─────────── For you | Following | pinned Lists and Communities
           ├─ Explore ──────── For you | Trending | News | Sports | Entertainment ── Search
           ├─ Chat (overlay) ─ Recents ── conversation ── post chat
           ├─ Notifications ── All | Verified | Mentions
           └─ Messages ─────── inbox ── conversation ── info
Avatar ───── Drawer ────────── Profile, Premium ↗, Bookmarks, Lists, Communities, Spaces, Settings, display sheet, accounts
FAB ──────── Composer (overlay): post, reply, quote, thread, poll, schedule, drafts
Any post ─── Post detail ───── quotes, reposts, likes, analytics, hidden replies, edit history, media viewer, private row
Any name ─── Profile ───────── tabs, follow lists, Lists, edit profile (own)
Any pill ─── Answer sheet ──── full-screen chat
```

Reachability rules:

- Post cell, avatar and name, @mention, #hashtag, link, quoted post and media each have one tap target and one destination everywhere: post detail, profile, profile, search, the Android browser (after link validation), post detail of the quoted post, and the media viewer.
- Every screen reachable from a tab is also reachable from a landing URL of the same shape (a shared x.com link), because route screens are x.com URLs.
- `↗` marks a hand-off. Nothing else leaves the app.

## Routes

The router table will be in `src/routes.ts` with an explicit `decide`. A URL without a route shows the website only if it is one of the hand-offs; any other unrouted x.com URL shows `S-error-generic` with Back, never the website (HAND-2). All routes use `primary` unless the row says otherwise.

The source column names the site's request the page module taps. Operation names come from the platform and site brief; every one is to be confirmed by a fresh operation census before the code that depends on it (decision-0006), so the Status of all rows is `planned, source unconfirmed` unless the brief lists the operation as observed.

| Route id | Pattern | Screen component | Frames (states included) | Source | Reqs |
| --- | --- | --- | --- | --- | --- |
| `home` | `/home` | Home | `S-home-foryou`, `-following`, `-pinned-list`, `-skeleton`, `-refreshing`, `-new-posts`, `-refresh-failed`, `-error`, `-following-empty`, `-load-more`, `-scrolled`, `-not-interested`, `-post-pending`, `-post-failed`, `S-firstrun-card`, `S-catchup-button` | HomeTimeline, HomeLatestTimeline; a pinned List tab reads the List timeline. The site's Home tabs are not URLs: switching runs a tab command in the page | HOME-1–6, COMPOSE-13, SETUP-1 |
| `home-tabs` | `/i/lists` (pinned) | Pinned timelines | `S-home-manage-tabs` | Lists management | HOME-2 |
| `post` | `/:handle/status/:id` | Post detail | `S-post-detail`, `-thread`, `-skeleton`, `-unavailable`, `-error`, `S-post-private-row*`, `S-check-*`, `S-videos-off-detail` | TweetDetail | POST-1–3, K1, V2, PRIV-1 |
| `post-quotes` | `/:handle/status/:id/quotes` | Post list | `S-post-quotes` | SearchTimeline (quoted post) | POST-4 |
| `post-reposts` | `/:handle/status/:id/retweets` | People list | `S-post-reposts` | Retweeters | POST-4 |
| `post-likes` | `/:handle/status/:id/likes` | People list | `S-post-likes` | Favoriters (own posts) | POST-4 |
| `post-hidden` | `/:handle/status/:id/hidden` | Post list | `S-post-hidden-replies` | Hidden replies | POST-3 |
| `post-history` | `/:handle/status/:id/history` | Post list | `S-post-edit-history` | Edit history | POST-6 |
| `post-analytics` | `/:handle/status/:id/analytics` | Analytics | `S-post-analytics` | Counts already in the post record; the hidden page is not sent to this URL | POST-5 |
| `explore` | `/explore`, `/explore/tabs/:tab` | Explore | `S-explore*`, `S-videos-off-explore` | ExplorePage and the tab timelines | EXPL-1–3 |
| `search` | `/search?q=&f=` | Search results | `S-search-top`, `-latest`, `-people`, `-media`, `-lists`, `-empty`, `S-videos-off-search` | SearchTimeline | SEARCH-2–4 |
| `search-entry` | overlay over `explore` | Search entry | `S-search-recent`, `-typeahead`, `S-search-advanced` | Typeahead response, got by typing in the site's own search box | SEARCH-1, 4 |
| `notifications` | `/notifications`, `/notifications/verified`, `/notifications/mentions` | Notifications | `S-notif-*` | NotificationsTimeline | NOTIF-1–3 |
| `notif-people` | overlay | People list | `S-notif-people` | The notification record's users | NOTIF-3 |
| `messages` | `/i/chat` | Inbox | `S-dm-inbox*`, `S-dm-passcode`, `S-dm-search` | Inbox response; shape unconfirmed | DM-1, 2, 8 |
| `message-requests` | `/i/chat/requests` | Requests | `S-dm-requests`, `S-dm-request-view` | Requests response; unconfirmed | DM-3 |
| `conversation` | `/i/chat/:id` | Conversation | `S-dm-conversation`, `-sending`, `-group`, `S-videos-off-messages` | Conversation response; unconfirmed | DM-4, 5 |
| `conversation-info` | `/i/chat/:id/info` | Conversation info | `S-dm-info` | Conversation record | DM-7 |
| `message-new` | `/i/chat/compose` | New message | `S-dm-new`, `-new-group` | People typeahead | DM-6 |
| `profile` | `/:handle`, `/with_replies`, `/highlights`, `/articles`, `/media`, `/likes` | Profile | `S-profile-*`, `S-videos-off-profile` | UserByScreenName, UserTweets, UserTweetsAndReplies, UserMedia, Likes | PROF-1–5 |
| `follow-lists` | `/:handle/followers`, `/following`, `/verified_followers`, `/followers_you_follow` | People list | `S-followers`, `S-following`, `S-verified-followers`, `S-followers-you-know`, `S-follow-empty` | Followers, Following and their variants | FOLLOW-1, 3 |
| `connect` | `/i/connect_people` | People list | `S-connect` | ConnectTabTimeline | FOLLOW-3 |
| `edit-profile` | `/settings/profile` | Edit profile | `S-edit-profile`, `-crop`, `-birthdate`, `-saving`, `-failed` | The profile record; the site's edit form for the write | EDIT-1–3 |
| `bookmarks` | `/i/bookmarks` | Bookmarks | `S-bookmarks*`, `S-folders-manage`, `S-ask-folder` | Bookmarks response joined with the bookmark store | BOOK-1, L1–L11 |
| `lists` | `/:handle/lists`, `/:handle/lists/memberships` | Lists | `S-lists`, `-empty`, `S-lists-membership` | ListsManagementPageTimeline | LIST-1 |
| `list` | `/i/lists/:id`, `/members`, `/followers` | List | `S-list`, `-members`, `-followers` | ListLatestTweetsTimeline, ListMembers, ListSubscribers | LIST-1, 3 |
| `list-edit` | `/i/lists/create`, `/i/lists/:id/edit`, `/i/lists/:id/members/suggested` | List form | `S-list-create`, `-edit`, `-add` | The site's List form for the write | LIST-2 |
| `communities` | `/:handle/communities`, `/i/communities/suggested` | Communities | `S-communities*` | Communities timelines | COMM-1 |
| `community` | `/i/communities/:id`, `/about`, `/members` | Community | `S-community*` | Community timelines, about and members | COMM-2, 3 |
| `spaces` | overlay | Spaces | `S-spaces`, `SH-space` | None: an explanation card | SPACE-1 |
| `drafts` | `/compose/post/unsent/drafts`, `/scheduled` | Unsent posts | `S-drafts`, `S-scheduled` | The site's drafts and scheduled lists | COMPOSE-7, 8 |
| `settings` | `/settings` and one pattern per X-stored page (PRD section 8 lists them) | Settings page (one generic component plus a few custom ones) | `S-set-root` to `S-set-resources` | The site's settings responses and documents | SET-1–12, SAFE-4, EXPL-4, SPACE-2 |
| `signed-out` | any URL while signed out | Signed out | `S-signed-out`, `S-signin-handoff`, `S-signing-in`, `S-session-expired`, `S-account-switching` | A `ready` reader with positive evidence of a signed-in session | AUTH-1–3 |
| hand-offs | The 13 pages of PRD section 9 | The website itself, after `DLG-handoff` | `S-premium`, `S-creator-studio`, `S-dm-passcode`, the website rows of `S-set-*` | The website | HAND-1, 2, PREM-1, 2 |

Overlay screens (no route, no hidden navigation):

| Overlay id | Screen component | Frames | Reads | Reqs |
| --- | --- | --- | --- | --- |
| `chat` | Chat recents (tab root) | `S-chat-recents*`, `S-chat-search` | Chat store | C2, C3, GROK-1 |
| `chat-thread` | Chat conversation | `S-chat-new`, `-streaming`, `-conversation`, `-error`, `-post`, `-post-deleted`, `S-answer-full`, `S-ask-resumed` | Chat store, ask queue | C1, C4–C8, K6, K7 |
| `compose` | Composer | `S-compose-*` | Draft store; the post being replied to or quoted | COMPOSE-1–13 |
| `media` | Media viewer and video player | `S-media-viewer`, `S-video-player`, `S-video-next`, `S-videos-off-player`, `S-download-progress-detail` | The post record's media | MEDIA-1–3, D1 |
| `report` | Report steps | `S-report-reason`, `-detail`, `-done` | The site's report form through commands | SAFE-3 |
| `local-settings` | AI and integrations and children, Display › Media, Data usage › Downloads, Bookmarks settings, Appearance, Stats, setup, backup | `S-set-ai` to `S-set-backup`, `S-set-media`, `S-set-downloads`, `S-set-bookmarks`, `S-set-store-remote`, `S-set-appearance`, `S-stats`, `S-setup` | Applet storage, secret store, bookmark store | AISET-1, 2, Q1, D3, D7, STATS-1, SETUP-1, THEME-1–3 |
| `export` | Export preview and progress | `S-export-card-preview`, `S-export-progress`, `S-export-background` | Bookmark store, chat store | E1–E11 |
| `plain-mutes` | Plain-language mutes | `S-plain-mute-input`, `-review` | Applet storage | PMUTE-1 |

Notes on the route table:

- The media viewer is an overlay, not a route: opening a photo must not navigate the hidden page. A landing URL ending in `/photo/:n` or `/video/:n` opens `post` with the viewer on top.
- The composer is an overlay: the reader types in our field. On Post, the `act` context opens `/compose/post` and the command types and submits there. The primary page keeps its place.
- Settings splits in two. Pages whose values X stores are route screens that read and write through the site's settings pages (SET-12). Pages whose values are ours are overlays over applet storage, and each says "Stored on this device".
- `post-analytics` draws from counts the post record already has and does not load X's analytics page.

## Sheets, menus, dialogs and toasts

One host per kind, opened by id with typed parameters, so every sheet has the same grabber, scrim, drag-to-close, Back handling and keyboard behaviour. The families:

| Family | Members | Opened from |
| --- | --- | --- |
| Post actions | `SH-post-overflow`, `SH-post-overflow-own`, `SH-repost`, `SH-repost-undo`, `SH-share`, `SH-share-dm`, `SH-reply-sort`, `SH-add-to-lists`, `SH-notify-bell` | The post cell, post detail, profile |
| Media and download | `SH-media-options`, `SH-video-options`, `MN-media-longpress-*`, `SH-download-quality`, `SH-download-pick`, `SH-gif-save`, `MN-video-summarise` | Media in any post, the viewer, the private row |
| Compose | `SH-reply-settings`, `SH-audience`, `SH-poll-length`, `MN-fab-speed-dial`, `SH-second-reader` | The composer, the FAB |
| Library | `SH-folder-picker*`, `SH-folder-new`, `SH-folder-edit`, `MN-folder`, `SH-move-folder`, `MN-bookmark-row`, `SH-bookmark-note`, `MN-bookmarks`, `SH-export*`, `SH-ask-folder-large` | Bookmarks, the bookmark icon, the private row |
| Ask and chat | `SH-ask-composer*`, `SH-ask-nokey`, `SH-answer-half`, `SH-answer-failed`, `SH-answer-replies-digest`, `SH-model-picker`, `MN-chat-header`, `SH-chat-attach*`, `SH-chat-export`, `SH-catchup-brief`, `SH-author-card` | The private row, the pill, Chat |
| Check | `SH-check-result`, `SH-check-nokey`, `SH-check-thread` | The private row |
| People and safety | `SH-profile-overflow`, `MN-profile-own`, `SH-list-overflow`, `SH-trend-overflow`, `SH-notif-row`, `SH-dm-message`, `MN-dm-attach`, `MN-dm-filter`, `MN-dm-info-more`, `MN-search-overflow`, `SH-search-filters`, `SH-following-sort`, `SH-space` | Profiles, lists, rows |
| Shell and settings | `SH-account-switcher`, `SH-display-quick`, `SH-theme`, `SH-edit-photo`, `SH-default-model`, `SH-soft-limit`, `SH-prompt-edit`, `SH-backup-export` | The drawer, settings |
| Dialogs | 29 `DLG-*`: one confirm component with title, body, a primary and a secondary action, and a danger variant. `DLG-handoff` is the only way to the website | Destructive or disclosing actions |
| Toasts | 29 `TST-*`: one toast component with text, an optional action (Undo, View, Retry, Open) and a kind (plain, success after receipt, failure) | Write and job outcomes |

## Shared UI elements

Built once, in this order, before any screen. Each maps to a `C-` frame and names who uses it. Start from the Hacklet UI kit (`ScreenStack`, `SheetHost`, `VirtualList`, its states and feedback) and set its tokens; add what the kit lacks.

| Element | Frames | Used by | Notes |
| --- | --- | --- | --- |
| Tokens and themes | `C-tokens`, `C-type`, `C-spacing-motion` | Everything | Three palettes (Light, Dim, Lights out) plus System. The kit has light and dark only: a third palette is a kit change or a token override (plan decides). Font-size steps scale one root variable |
| Icons | `C-icons` | Everything | One inline SVG set, outline and filled pairs |
| App bar, tab row, bottom bar, FAB | `C-appbars`, `C-tabs`, `C-bottom-bar`, `C-bottom-bar-ai`, `C-fab` | Every screen | Hide-on-scroll is one behaviour shared by the top and bottom bars |
| Post cell | `C-post-cell`, `C-avatar`, `C-badges`, `C-media-grid`, `C-video-poster`, `C-video-label`, `C-quote-card`, `C-poll`, `C-link-card` | Home, post detail, profile, search, lists, communities, bookmarks, notifications, quotes, chat post card, export card | One component with three sizes: timeline, focal (17 sp) and compact (quote, chat card, export). Rich text is our own run model (text, mention, hashtag, link, emphasis), never site HTML |
| Action row | `C-action-row` | The post cell, post detail, the media viewer | Reads each action's state from the write queue: off, on, pending, failed |
| Private row | `C-private-row`, `C-progress-ring`, `C-score-bar` | Post detail only | Ask, Check, Download, File; hides items that do not apply |
| People, list and settings rows | `C-list-rows`, `C-settings-rows`, `C-website-cue` | Follow lists, search People, lists, members, settings, notifications | The Follow button inside a people row is the same component as on a profile |
| List scaffold | `C-skeleton`, `C-empty-state`, `C-error-state`, `C-notice`, `C-ptr`, `C-new-posts-pill` | Every list | One wrapper that takes a feed and renders skeleton (after 250 ms, at least 500 ms), rows, empty, error, refresh-failed notice, offline notice, load-more and load-more-failed. No screen writes these states itself (STATE-1–4) |
| Buttons and inputs | `C-buttons`, `C-inputs` | Everything | Busy for at least 800 ms; "Still …" after 4 s |
| Sheet, menu, dialog, toast | `C-sheet`, `C-menu`, `C-dialog`, `C-toast` | The hosts above | |
| Message bubbles | `C-dm-bubbles` | Conversation | |
| Chat message and attached post card | `C-chat-message`, `C-post-link-card` | Chat, answer sheet, ask composer | Markdown and code rendering is ours and escapes everything |
| Aside pill | `C-aside-pill` | Every screen | |
| Folder chip and rail | `C-folder-chip` | Bookmarks, the folder picker | |
| Export format tiles | `C-export-format` | Export sheets | |
| Video surface | `C-video-poster`, `C-video-label` | Post cell, viewer, conversation | The only place a `<video>` is ever mounted. It asks the Videos setting first, so Q2 and Q5 hold everywhere by construction |

## Data

The page provides evidence, the data layer reconciles it, and screens own only presentation state. Choose the owner first.

| Record | Owner | Key | Where it lives | Notes |
| --- | --- | --- | --- | --- |
| Post (text runs, media, counts, quote, poll, card, author id, viewer flags) | x.com | Post id | Feed stores in memory, kept per feed within the kit's limits | One entity table shared by every feed, so a like in Home shows in post detail and profile at once |
| Account (name, handle, avatar, badge, bio, counts, viewer relationship) | x.com | User id | Entity table | Follow, mute and block state are viewer fields on it |
| Timeline (ordered ids, cursor, coverage) | x.com | Route plus tab | Feed store | Prunes rows X no longer lists |
| Notification, trend, List, Community, conversation, message, setting value | x.com | The site's ids | Feed stores | Messages are never attachable to a chat, never exported (C4) |
| Viewer (current account id, handle, avatar, accounts in the session) | x.com | — | Memory only | Dropped at an account boundary |
| Pending write | The applet | Write id | Write queue, persisted minimally (kind, target id, time, outcome) | Needed for AUTH-2 ("writes that may not have gone through") |
| Draft in the composer | The applet until saved; X after "Save draft" | Local id | Applet storage | X's Drafts list is the site's |
| Layer settings (Videos, downloads, bookmarks options, prompts, appearance, first-run flags) | The applet | Setting key | Applet storage | Exportable (Q8); keys excluded unless chosen |
| Provider and Pangram keys | The reader | Provider id | Platform secure storage (G1). Nowhere else | Never in storage, records, logs or exports |
| Provider configuration (base URL, default model, instructions, soft limit, usage) | The applet | Provider id | Applet storage | |
| Bookmark snapshot, folder, membership, note | The reader's bookmark store | Post id, folder id | The bookmarks servelet (SQLite on the phone), with a small queue of unsent changes in applet storage | Local-first: the UI applies a change at once and queues it (L6) |
| Chat, message, attached post snapshot, ask job | The applet | Chat id | See the storage question below | A cut answer keeps its partial text (K9) |
| Check result | The applet | Post id plus text hash | Applet storage, bounded | Reused until Check again or the post is edited (V6) |
| Request log | The applet | Entry id | Applet storage, 30 days, bounded | Keys redacted |
| Stats counters | The applet | Counter | Applet storage | Never leaves the device |
| Download job | The applet | Job id | Memory, plus the platform's own download record | |

Storage question for the plan: applet storage is 4 MiB per applet. Chats with long answers, the request log and a meaning-search index do not fit there for long. The plan must choose between keeping chats in the bookmarks servelet's database (it is on the phone, which still satisfies "chats stay on the device", but it means Chat needs the servelet running), a larger or second storage area as a platform change, or a hard cap with oldest-first pruning that the reader is told about.

Account boundary: caches are per account. Log out and account switch call `hacklet.forgetCached()`, drop the entity table, feeds, viewer and write queue, and keep layer settings, chats and the bookmark store, which belong to the reader and not to the X account. Whether chats and folders should be per X account is an open point for review.

## Writes

Every write is one page module command started by one tap. It proves its target before acting (the control it found belongs to this post or this account), acts through the site's own control, and settles only on the site's own response. The queue gives every write the same four outcomes: observed, failed, unknown, cancelled (ACT-4). Rapid toggles collapse to the final state. Nothing is retried on an unknown outcome.

Where a write runs: on the open page when the target is on it, otherwise in `act`, sent to the target's own URL. All receipts below are assumed names; the census confirms each, and a write whose receipt cannot be confirmed can only end as unknown and is not shipped as P0.

| Write | Started from | Runs at | Receipt to confirm | Reqs |
| --- | --- | --- | --- | --- |
| Like, unlike | Action row | Post's page or `act` at the post URL | FavoriteTweet, UnfavoriteTweet | ACT-1 |
| Repost, undo | `SH-repost` | Same | CreateRetweet, DeleteRetweet | ACT-2 |
| Bookmark, remove | Action row | Same | CreateBookmark, DeleteBookmark; then the store write | ACT-3, L3 |
| Post, reply, quote, thread, poll, community post, with media | Composer | `act` at `/compose/post` | CreateTweet (one per thread post, in order) | COMPOSE-1–13 |
| Schedule, save draft, delete draft | Composer, Unsent posts | `act` | CreateScheduledTweet, CreateDraftTweet | COMPOSE-7, 8 |
| Delete post, pin, unpin, change who can reply | `SH-post-overflow-own` | Post URL | DeleteTweet, PinTweet, UnpinTweet | POST-7, 8 |
| Not interested, show fewer, trend feedback | Overflow sheets | The open page | The feedback response | HOME-6, ACT-5, EXPL-3 |
| Follow, unfollow, cancel request, bell | Follow button, `SH-notify-bell` | Profile URL | friendships create, destroy, update. Never proven before (R2): prove first | FOLLOW-2, PROF-5 |
| Mute, unmute, block, unblock | Overflow sheets, settings | Profile URL | mutes and blocks create and destroy | SAFE-1, 2 |
| Report | Report overlay | The site's report flow | The flow's final response; website fallback | SAFE-3 |
| Muted word add, edit, remove | Settings | `/settings/muted_keywords` | mutes keywords create and destroy | SAFE-4 |
| List create, edit, delete, add and remove member, follow, pin | List screens, `SH-add-to-lists` | List URLs | CreateList, UpdateList, DeleteList, ListAddMember, ListRemoveMember, ListSubscribe, ListPin | LIST-2–4, HOME-2 |
| Community join, leave | Community | Community URL | JoinCommunity, LeaveCommunity | COMM-3 |
| Message send (text, photo, GIF), reaction, delete for you | Conversation | Conversation URL | The send response; unconfirmed | DM-4, 5 |
| Request accept, delete; conversation mute, delete, leave | Requests, info | Conversation URL | Unconfirmed | DM-3, 7 |
| Profile save (name, bio, location, website, avatar, banner, birth date) | Edit profile | `/settings/profile` | update_profile and the image updates | EDIT-1–3 |
| Setting change (each switch, radio and checkbox X stores), username | Settings pages | The setting's own URL | The settings response | SET-2–12 |
| Session log out, app revoke | Settings | Their URLs | Unconfirmed | SET-3 |
| Clear all bookmarks | `MN-bookmarks` | `/i/bookmarks` | BookmarksAllDelete | BOOK-1 |
| Search submit, saved search | Search entry | The site's search box | SearchTimeline arriving | SEARCH-1, 4 |
| Account switch, log out | `SH-account-switcher`, `DLG-logout` | The site's account menu | The viewer changing; a signed-out page | SHELL-3, AUTH-3 |

Writes that are not to x.com follow the same four outcomes but different rules: bookmark-store changes are local-first and replay from a queue; provider and Pangram calls go through declared outbound HTTP (G2) and are never retried automatically more than once (K9).

## Interactions that must behave the same everywhere

| Control | Result | Pending, failure and unknown |
| --- | --- | --- |
| Like, repost, bookmark on any post cell | Turns on at once with the pending underline; count moves by one | Rolls back with `TST-like-failed` or `TST-write-failed` and Retry; unknown shows `TST-unknown-outcome` and `S-repost-unknown` wording, no replay |
| Follow button anywhere | "Following" at once, pending | Rolls back with a toast; unfollow asks `DLG-unfollow` first |
| Any destructive action (delete, block, leave, clear, remove) | A dialog first, then the write | The row stays until the receipt; failure restores it |
| Any toggle in settings | Moves at once, pending mark | Moves back with a notice on failure |
| Pull to refresh, reselect a tab | Refreshes the feed; reselect returns to the tab start, then scrolls to top | `S-refresh-failed` notice, last copy kept |
| Any control with the website cue | `DLG-handoff`, then the website, then reload of what may have changed | Nothing is assumed to have succeeded |
| Long-press on media | `MN-media-longpress-*`, Download first | Download job states |
| Long-press on the bookmark icon | `SH-folder-picker` | Store queue states, `SH-folder-picker-offline` |
| The pill | `SH-answer-half`, expands to `S-answer-full` | `S-pill-failed`, `SH-answer-failed` with the reason and Retry |

Feature availability is computed in one place and read by every surface, so a control never appears in one screen and is missing in another for the same post:

| Feature | Shown when | No-key or not-available state |
| --- | --- | --- |
| Ask | Post detail, always | `SH-ask-nokey`; "Not available in this version yet" until G1 and G2 |
| Check | Post detail, post has text of at least the minimum length | `SH-check-nokey`, `S-check-too-short` |
| Download | The post has photo, GIF or video; not a live broadcast | `MN-media-longpress-live` |
| File | Always | `S-bookmarks-nostore`, `SH-folder-picker-offline` |
| Video playback | Videos is Autoplay or Tap to play, or the reader tapped this video's label | Still and label |
| Protected-account post | Any provider call asks `DLG-ask-protected` every time; excluded from image cards | — |

## Flows

The 18 journeys the designs draw. Each must work end to end on the phone, including its failure branch. The numbers are build order within the flow, not screens.

| Flow | Path | Failure branch that must be shown |
| --- | --- | --- |
| `FL-read-reply` (FLOW-1) | Home → post cell → post detail (cell content shown at once, thread and replies fill in) → reply bar → reply composer → Post → pending reply under the post → receipt → `TST-reply-sent` | Reply fails: content kept, Retry, Edit, Discard |
| `FL-compose-media` (FLOW-2) | FAB → composer → pick photos (Android picker, one tap) → thumbnails, ALT → Post → composer closes at once → `S-home-post-pending` → receipt → `TST-post-sent` | Upload or post fails: `S-home-post-failed`; leaving early: `DLG-discard-draft` and Drafts |
| `FL-repost-quote` (FLOW-3) | Repost icon → `SH-repost` → Repost, or Quote → quote composer | Unknown outcome: `S-repost-unknown` |
| `FL-like-bookmark` (FLOW-4) | Like or bookmark → pending → observed; bookmark shows `TST-saved-add-folder` | `S-like-failed` |
| `FL-follow` (FLOW-5) | Follow on a profile, a people row or the overflow → pending → observed; unfollow through `DLG-unfollow` | Rolls back; protected account becomes `S-profile-pending` |
| `FL-search` (FLOW-6) | Explore → search field → recents and typeahead → submit → Top → other tabs → a result | `S-search-empty`, error with Retry |
| `FL-dm-send` (FLOW-7) | Messages → conversation → type → Send → "Sending…" → sent | `TST-dm-failed`, "Not sent. Tap to retry."; passcode gate hands off |
| `FL-edit-profile` (FLOW-8) | Profile → Edit profile → change fields, pick and crop photo → Save (busy until receipt) → `TST-profile-saved` | `S-edit-failed` keeps the edits; `DLG-edit-discard` |
| `FL-mute-block-report` (FLOW-9) | Overflow → Mute (toast with Undo), Block (`DLG-block`, toast), Report (three steps, then offer mute or block) | Report falls back to the website at the last step |
| `FL-signout-signin` (FLOW-10) | Settings → Log out → `DLG-logout` → caches cleared → `S-signed-out` → Sign in ↗ → website → signed-in evidence → Home | `S-session-expired` lists writes that may not have gone through |
| `FL-website-handoff` (FLOW-11) | Cue → `DLG-handoff` → website → Back → reload affected data | Nothing assumed |
| `FL-ask-aside` | Post detail → Ask in the private row → `SH-ask-composer` with the post card and four prompts → Send → sheet closes within 300 ms, `TST-asked`, pill thinking → reader keeps scrolling → pill ready → `SH-answer-half` → follow-up → chat in Recents | No key; first-send disclosure; protected post; offline queue; cut and resumed; failed with Retry |
| `FL-save-and-file` | Bookmark tap → X bookmark write and store snapshot → `TST-saved-add-folder` → `SH-folder-picker` → tick or create → `TST-filed` | Store stopped or offline: change queued; X write failed: snapshot still kept, said plainly |
| `FL-export` | Folder, selection, bookmark, chat or Recents → `SH-export` → format → what to include, preview → progress → `SH-export-done` (Save, Share) | Cancel; too large for text share until G4 |
| `FL-check` | Private row → Check → first-time consent → running → band with score bar → `SH-check-result` | No key; too short; failed; quota |
| `FL-download` | Long-press media or private row → first-time notice → quality or "This one / All" → progress ring → saved toast with Open | Wi-Fi only; failed with Retry; cancelled; Downloads fallback |
| `FL-first-run` | Update → card on Home → Set up or Not now → `S-setup` with one row per pillar | Dismissed card never returns |
| `FL-videos-off` | Display › Media → Videos Off → every video is a still with a label → tap label → plays that one | — |

## Website features

| Feature and where the site offers it | Handling | Status |
| --- | --- | --- |
| Attach photos, GIF or video to a post, a message or the profile | The reader picks in our composer from one tap; the command hands the file to the site's own file input (the "post with photos or video" recipe) | planned |
| Save an image or video | Platform download from the media address in the post record; Photos needs G3 | planned, needs platform |
| Play a video | Our player on the video address with `referrerPolicy="no-referrer"`; the hidden page blocks media | planned |
| Share | Android share with text (4000 characters at most); files need G4 | planned, needs platform |
| Copy | Clipboard needs G6; share sheet until then | planned, needs platform |
| Open a link | The Android browser after validating the URL; in-app browser is G12 | planned |
| Sign-in, passcode, payments, account security | The website, through `DLG-handoff` | planned |
| Location, camera, notifications | Not used: no location tagging, picker only, in-app badges only | not applicable |

## Order of work

The order that keeps each step usable and avoids rework. The implementation plan turns it into steps with gates.

1. **Spike and census.** On the phone: capture which operations and settings responses the site uses today, prove one read (Home), and prove the risky writes before building on them: like, post, reply, follow, message send. Results go into this file.
2. **Platform work that screens depend on.** Secure storage (G1), declared outbound HTTP with streaming (G2), save to Photos with progress (G3), file save and share (G4), and the small ones (clipboard G6, system bars G11, haptics G9). Each ships behind a capability the applet can test for, so the applet degrades to the PRD's "without it" column.
3. **Foundation.** Tokens and three themes, icons, the hosts, the list scaffold, the post cell and action row, the entity table and feed stores, the write queue, the router and the shell with tabs and drawer.
4. **Read path.** Home, post detail, profile, follow lists, Explore, search, notifications, bookmarks, Lists, Communities, Messages, settings pages. Each with all its states.
5. **Write path.** In receipt-proof order: like, repost, bookmark; composer (post, reply, quote, media); follow; mute and block; delete and pin; Lists; Communities; messages; edit profile; settings toggles; then the P1 writes.
6. **Media.** Viewer, player, Videos setting (Quiet), download.
7. **Keep.** Bookmark store, folders, picker, multi-select, search, import, export.
8. **Ask and Verify.** Providers and keys, Chat, ask composer, queue and pill, answer sheet, check.
9. **Setup, Stats, settings for the layer, then the beyond-the-brief items by priority.**
10. **Polish and acceptance.** The native-feel bar below, budgets, accessibility, the phone exploration.

## Points for review

Things these notes found that the PRD and designs do not settle. The review should confirm or correct each.

1. **Poll voting** has no requirement or write, though polls are drawn (SYS-4).
2. **Long posts, "Show more" and translation**: no requirement says how a truncated post expands or whether "Translate post" exists.
3. **Hashtag, cashtag, mention and link taps** are implied by the post cell but have no acceptance line.
4. **Storage size**: chats, the request log and the meaning index against the 4 MiB applet storage (see Data).
5. **Per-account or per-reader**: are folders, chats and layer settings shared across X accounts in the session, or kept apart?
6. **Typeahead** needs typing in the site's search box on every keystroke. If that is too slow or needs trusted input, SEARCH-1 falls back to recents plus submit.
7. **Home tab switching** is not a URL on x.com. If the tab command proves unreliable, For you and Following need another source.
8. **"Website state is never copied into applet storage"** (a platform requirement) against bookmark snapshots in the reader's store. The snapshot is the product's point and goes to a service, not applet storage, but the decision should be explicit.
9. **Import (L8)** pages the hidden Bookmarks page in a loop. Reads are not writes, but it is the only loop in the app and needs the reader watching, a visible Stop and human pacing.
10. **Messages** rest on response shapes nobody has observed, behind X's passcode gate. If the census cannot read them, DM-1 to DM-7 become a hand-off or wait, and that is a P0 change the user must hear about.
11. **Investigation files** sit beside this file though the records guide wants investigations inside the current spec. They are kept as annexes for size; confirm that is acceptable.

## Native feel

Not checked yet. The acceptance bar from the native-feel guide applies in full; each item will be marked with device evidence at the end of the build.

- [ ] Cold start signed in and signed out, from cached rows, with no website or skeleton flash
- [ ] Response-to-paint median within 0.3 s
- [ ] Landing URLs routed or listed as website pages
- [ ] Skeleton, error, empty and stale state on every routed screen
- [ ] Details open at once
- [ ] Pressed state, busy, outcome and Undo on every control; writes optimistic and settled by the site's response
- [ ] Back, overlays and scroll restoration
- [ ] Screen motion, no leftover copy after rapid Back
- [ ] Refresh
- [ ] Themes (three), 200% text, narrow width, reduced motion
- [ ] Website cue on every control that shows the website

## Current work and verification

| Item | Status | Evidence |
| --- | --- | --- |
| Official app inventory | done | Device, the official app, 2026-12-15 |
| Platform and site brief | done | Static reading of the platform code and the 0.6.0 records |
| PRD and designs, parity and AI-native | done, in review | Static: id and tag checks |
| These notes | done, in review | Static |
| Implementation plan | next | — |
| Everything in the tables above | planned | None |
