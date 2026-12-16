# Current specification

Problem id: `x-applet-rebuild` · 🦉 Owl · Status: diagnostics verified, census paused for GeckoView sign-in. Home, Keep, Ask, Chat, Check and setup are in development. AI journeys have synthetic evidence only. See Requirements and the verification entries at the end.

This file answers one question: what has to be built, and how the pieces fit, so that the 262 requirements in [the PRD](../PRD.md) and the 502 frames in [the designs](design-index.html) become one coherent app and not 502 separate screens. The PRD says what each feature does. The designs say how each frame looks. This file says which screen, layer, shared element, record and write each of them is built from. Frame ids (`S-`, `SH-`, `DLG-`, `MN-`, `TST-`, `FL-`, `C-`) and requirement ids are the PRD's.

Supporting records: [official app inventory](investigation-official-app.md) and [platform and site brief](investigation-platform-and-site.md) (gaps G1–G14, tensions T1–T10), both kept as annexes of this file (decision-0007); [decisions](decisions.md); [review of the PRD, designs and these notes](review-prd-designs-notes.md). The records of the 0.6.0 applet are on the branch `backup/v0.6.0`.

## Identity

| Item | Value |
| --- | --- |
| Name and applet id | X, `x-bookmarks` (kept, so the installed applet updates in place) |
| Origin | `https://x.com` |
| Contexts | `primary` (starts at `/home`) and `act` (eager at `/settings` for viewer proof, then used for writes). No third context. See decision-0036 |
| Service | The shared bookmarks servelet (`applets/servelets/bookmarks`), and the applet’s chats servelet (`servelets/chats`). Both receive a health check at launch |
| Manifest schema, bundle format, protocol, page control API | 6, 3, 2, 1 today. Any change needs the user's approval |
| `hacklet` | 0.0.3 in the 0.6.0 applet; the rebuild uses the version this branch of `hacklet` publishes. Unknown until the plan |

## Product scope

The PRD owns scope. In one paragraph: every x.com page a signed-in, non-Premium account uses is a native screen in the look of the official Android app, in Light, Dim, Lights out and System; every primary action is done from our UI through X's own controls; the website shows only for the hand-off steps in PRD section 9 (sign-in and account creation, passwords, codes and challenges, passkeys and third-party sign-in, the X Chat passcode and payment; decision-0015); features the platform cannot carry yet are native tracked gaps (PRD section 6.1); an AI-native layer (Quiet, Keep, Ask, Verify) sits on top with the reader's own keys.

Delivery target: the Hacklet Android applet, verified on a physical phone. Exclusions the user approved: none beyond the brief. Every other exclusion and tracked gap is an agent proposal, marked as such in PRD section 6.1 and open to the user's correction.

## How the app is layered

Seven layers, from the bottom up. Each frame in the designs belongs to exactly one.

| Layer | What it is | Who owns its state | Frames |
| --- | --- | --- | --- |
| 1. Route screen | A screen that mirrors an x.com URL. Opening it navigates the hidden page to that URL, and the screen draws from feeds the page module publishes | The context's history (one history, shared with the website) | Most `S-` frames |
| 2. Local screen | An applet-only screen (`app:` destination) with no page of its own: Chat, composer, media viewer, local settings, Stats, setup, the recovery journal, the unavailable page | The router's overlay stack | `S-chat-*`, `S-compose-*`, `S-media-viewer`, `S-video-player`, `S-set-ai` and children, `S-stats`, `S-setup`, `S-recovery-journal`, `S-unavailable-page` |
| 3. Chrome | Top app bar, tab row, bottom bar, FAB, drawer. Hides on scroll down, returns on scroll up | The shell component | `C-appbars`, `C-tabs`, `C-bottom-bar`, `C-fab`, `S-drawer` |
| 4. Aside pill | One pill above the bottom bar, on every screen | The ask queue | `C-aside-pill`, `S-pill-*` |
| 5. Sheets and menus | One sheet host and one menu host; at most one sheet and one menu open | The sheet host | `SH-*`, `MN-*` |
| 6. Dialogs | One dialog host; a dialog can sit over a sheet | The dialog host | `DLG-*` |
| 7. Toasts | One toast host; one toast at a time, queued; placed by the inset model: above the navigation or input bar, the keyboard and the progress strip, below the pill and the FAB | The toast host | `TST-*` |

Rules that keep the layers coherent:

- Back closes the actual topmost surface first: dialog, then menu, then sheet, then local screen, then drawer, then the route screen (SYS-7). A sheet replaced by a nested picker returns to the sheet with the selection.
- One measured bottom inset model places the navigation or input bar, keyboard, progress, toast, pill and FAB (SYS-11); see Interactions.
- The pill never covers the composer, a sheet, the keyboard or the bottom bar (K5). When a sheet or the composer is open the pill is hidden, not moved.
- The top-right 60 px belongs to the Hacklet menu button on every screen and overlay (SYS-3).
- A state frame is not a screen. `S-home-skeleton`, `S-home-error`, `S-like-pending` and the like are states of one screen component, driven by the feed's status. The designs draw 296 `S-` frames; the build has about 105 screen components.

## Navigation map

One context carries all four website tabs. Home, Explore, Notifications and Messages are tab roots in `primary`: choosing a tab navigates the hidden page to the tab's URL with `mode: "replace"` (the SDK reserves `root` for overlays), and the screen draws at once from the tab's kept feed. Chat is an overlay root. A second or third always-on context was rejected for memory (about 300 MB each on a 4 GB phone).

```text
Bottom bar ── Home ─────────── For you | Following | pinned Lists and Communities
           ├─ Explore ──────── For you | Trending | News | Sports | Entertainment ── Search
           ├─ Chat (overlay) ─ Recents ── conversation ── post chat
           ├─ Notifications ── All | Verified | Mentions
           └─ Messages ─────── inbox ── conversation ── info
Avatar ───── Drawer ────────── Profile, Premium, Calls (gap), Communities, History, Lists, Spaces (gap), Creator Studio, Automate work (gap), Settings, Help Center (outside link), display sheet, accounts
FAB ──────── Speed dial: Post, Drafts, Create a Space (gap) ── Composer (local): post, reply, quote, thread, poll, schedule
Any post ─── Post detail ───── quotes, reposts, likes, analytics, hidden replies, edit history, media viewer, private row
Any name ─── Profile ───────── tabs, follow lists, Lists, edit profile (own)
Any pill ─── Answer sheet ──── full-screen chat
```

Reachability rules:

- Post cell, avatar and name, @mention, #hashtag or $cashtag, x.com link, outside link, quoted post and media each have one tap target and one destination everywhere: post detail, profile, profile, search (encoded), the native destination, `SH-outside-link` (a browser view once G12 exists), post detail of the quoted post, and the media viewer.
- Every screen reachable from a tab is also reachable from a landing URL of the same shape (a shared x.com link), because route screens are x.com URLs.
- `↗` with "opens website" marks a hand-off (PRD section 9); "↗ outside link" marks a link that is not the X session. Nothing else leaves the app.

## Routes

The router table is in `src/routes.ts` with an explicit `decide`, matched top to bottom (decision-0008, SHELL-5, SHELL-6). Exact reserved paths and hand-offs come first, then parameter patterns, then one same-origin catch-all. The website shows only from `DLG-handoff` (or `DLG-challenge`) for the steps in PRD section 9, or from the shell's own View website command; an unmatched x.com address renders the native `S-unavailable-page`, never the website. Any route while signed out renders the signed-out screens. All routes use `primary` unless the row says otherwise. Every row is tested from a tap, a redirect, a shared link and a cold landing.

The source column names the site's request or control the page module taps. Operation names come from the platform and site brief; every one is confirmed by the census before the code that depends on it (decision-0006), so the Census column records the evidence so far.

Handle validation: a `:handle` is 1–15 letters, digits or underscores and is not a reserved first segment (`home`, `explore`, `search`, `notifications`, `messages`, `i`, `settings`, `compose`, `hashtag`, `account`, `login`, `logout`, `signup`, `tos`, `privacy`, `intent`, `share`, `jobs`). Anything else falls through to the catch-all.

| Order | Route id | Pattern | Screen component | Frames (states included) | Source | Reqs | Census |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `handoff` | Sign-in, sign-up, add account, password, code, challenge, passkey, third-party sign-in, passcode and payment pages (exact paths from the census; candidates `/i/flow/login`, `/i/flow/signup`, `/account/access`) | The website, after `DLG-handoff` or `DLG-challenge` | `S-signin-handoff`, `S-dm-passcode`, `DLG-challenge`, the password rows of `S-set-account` | The website; on return, a re-read without resubmission | HAND-1–3, AUTH-1, AUTH-4 | Observed. GeckoView redirected Home to / with sign-in link and control. Stopped before entry. |
| 2 | `home` | `/`, `/home` | Home | `S-home-foryou`, `-following`, `-pinned-list`, `-skeleton`, `-refreshing`, `-new-posts`, `-refresh-failed`, `-error`, `-following-empty`, `-load-more`, `-feed-end`, `-tab-recovery`, `-scrolled`, `-not-interested`, `-post-pending`, `-post-failed`, `S-firstrun-card`, `S-catchup-button` | HomeTimeline, HomeLatestTimeline; a pinned List tab reads the List timeline. Home tabs are not URLs: the native selection moves at once, then the site tab is selected and its response verified (decision-0020) | HOME-1–7, COMPOSE-13, SETUP-1 | Observed. HomeLatestTimelineQuery and HomeTimeline, article and selected tab. Pinned list unproven. |
| 3 | `explore` | `/explore`, `/explore/tabs/:tab` | Explore | `S-explore*`, `S-videos-off-explore` | ExplorePage and the tab timelines | EXPL-1–3 | Observed. explorePageQuery.explore_page, genericTimelineQuery.timeline and combobox. Individual tabs assumed. |
| 4 | `search` | `/search` with the query parsed apart: `q` required, `f` optional (`top`, `live`, `user`, `media`, `list`); no `q` opens `search-entry` | Search results | `S-search-top`, `-latest`, `-people`, `-media`, `-lists`, `-empty`, `S-videos-off-search` | SearchTimeline | SEARCH-2–4 | Observed. SearchBox_Search_Input, combobox and articles. SearchTimeline unconfirmed. |
| 5 | `hashtag` | `/hashtag/:tag` | Search results for `#tag` (encoded) | `S-search-top` | SearchTimeline | POST-14 | Assumed. Search result layout, no hashtag-specific proof. |
| 6 | `notifications` | `/notifications`, `/notifications/verified`, `/notifications/mentions` | Notifications | `S-notif-*` | NotificationsTimeline. Opening marks them read, as on X; never visited speculatively | NOTIF-1–3 | Partial. All and Mentions observed on explicit visits. Verified redirected. |
| 7 | `message-new` | `/i/chat/compose` (before `/i/chat/:id`) | New message | `S-dm-new`, `-new-group` | People typeahead | DM-6 | Blocked. Compose landing and viewerQuery, no recipient proof. |
| 8 | `message-requests` | `/i/chat/requests` | Requests | `S-dm-requests`, `S-dm-request-view`, `S-dm-request-other` | Requests response; unconfirmed | DM-3, DM-9 | Observed. GetMessageRequestsPageQuery.get_message_requests_page. Blocked on passcode, no validated rows. |
| 9 | `messages` | `/messages` (alias), `/i/chat` | Inbox | `S-dm-inbox*`, `S-dm-passcode`, `S-dm-search`, `S-dm-unavailable` | Inbox response; unconfirmed. Census gate first (DM-11) | DM-1, 2, 8, 9, 11 | Blocked. Viewer and member queries do not establish an inbox. |
| 10 | `conversation` | `/i/chat/:id`, `/i/chat/:id/info`, `/i/chat/:id/search` | Conversation, info, search | `S-dm-conversation`, `-sending`, `-group`, `S-dm-info`, `S-dm-info-media`, `S-dm-conv-search`, `S-videos-off-messages` | Conversation response; unconfirmed | DM-4, 5, 7, 10 | Blocked. No unlocked conversation, history, info or search evidence. |
| 11 | `bookmarks` | `/i/bookmarks` | Bookmarks | `S-bookmarks*`, `S-folders-manage`, `S-ask-folder` | X's Bookmarks feed, joined to folders by post id (decision-0013) | BOOK-1, L1–L11 | Observed. Redirect to History and BookmarkTimeline, article rows. |
| 12 | `history` | `/i/history`, `/i/history/likes` | History | `S-history-bookmarks`, `S-history-likes` | The observed History pages: Bookmarks and own Likes | PROF-6 | Observed. History and Likes tabs with articles. Likes operation unconfirmed. |
| 13 | `list-edit` | `/i/lists/create` (before `/i/lists/:id`), `/i/lists/:id/edit`, `/i/lists/:id/members/suggested` | List form | `S-list-create`, `-edit`, `-add` | The site's List form for the write | LIST-2 | Observed. Create dialog with textarea, combobox and checkbox. Edit and membership unverified. |
| 14 | `list` | `/i/lists/:id`, `/members`, `/followers` | List | `S-list`, `-members`, `-followers` | ListLatestTweetsTimeline, ListMembers, ListSubscribers | LIST-1, 3 | Blocked. List links only, no list-specific rows or people verified. |
| 15 | `communities` | `/i/communities/suggested` (before `/i/communities/:id`) | Communities | `S-communities-explore` | Communities timelines | COMM-1 | Observed. Suggested page, searchbox, community anchors and articles. |
| 16 | `community` | `/i/communities/:id`, `/about`, `/members` | Community | `S-community*` | Community timelines, about and members | COMM-2, 3 | Blocked. No community-specific member, about or timeline evidence. |
| 17 | `connect` | `/i/connect_people` | People list | `S-connect` | ConnectTabTimeline | FOLLOW-3 | Assumed. Selected tab, no confirmed people records. |
| 18 | `status-short` | `/i/web/status/:id` | Post detail (handle taken from the post record) | `S-post-detail` | TweetDetail | POST-1 | Assumed. Short link resolution unproven. |
| 19 | `premium` | Premium overview page (path from the census) | Premium | `S-premium` | The page's tiers; only payment hands off | PREM-1 | Blocked. Candidate premium path showed Home structure, no validated tier data. |
| 20 | `calls`, `grok`, `spaces` | Calls, X's Grok and Space pages (paths from the census) | Tracked-gap screens and sheets | `S-calls`, `SH-grok-gap`, `S-grok-x`, `S-spaces`, `SH-space` | None until built: native "not available in this app yet" | SPACE-1, SPACE-3, GROK-2 | Blocked. Grok education dialog only. Calls and Spaces paths unconfirmed. |
| 21 | `drafts` | `/compose/post/unsent/drafts`, `/compose/post/unsent/scheduled` | Unsent posts | `S-drafts`, `S-scheduled` | The site's drafts and scheduled lists | COMPOSE-7, 8 | Observed. Unsent dialogs and scheduledPostsQuery. List contents unverified. |
| 22 | `edit-profile` | `/settings/profile` (before `/settings/*`) | Edit profile | `S-edit-profile`, `-crop`, `-birthdate`, `-saving`, `-failed` | The profile record; the site's edit form for the write | EDIT-1–3 | Observed. editProfileButton, dialog and textarea. No field readback. |
| 23 | `settings` | `/settings` and one exact pattern per X-stored page (PRD section 8 lists them). `/settings/direct_messages` is the canonical landing of Messages settings; its rows are local subviews (`S-set-chat`, `S-set-dm-privacy`) | Settings page (one generic component plus a few custom ones) | `S-set-root` to `S-set-resources` | The site's settings responses and documents; scope claims need readback | SET-1–14, SAFE-4, EXPL-4, SPACE-2 | Observed in part. See Census for individual pages. Scope and saves blocked. |
| 24 | `post` | `/:handle/status/:id`, with media aliases `/photo/:n` and `/video/:n` (open `post` with the viewer on top) | Post detail | `S-post-detail`, `-thread`, `-skeleton`, `-unavailable`, `-error`, `-poll-vote`, `-show-more`, `-more-replies`, `-community-note`, `-translated`, `-entities`, `S-post-private-row*`, `S-check-*`, `S-videos-off-detail` | TweetDetail | POST-1–3, POST-10–15, K1, V2, PRIV-1 | Observed. Article status link opened TweetResultByRestId and TweetDetail, both with tweet_result_by_rest_id. Replies and media aliases unproven. |
| 25 | `post-lists` | `/:handle/status/:id/quotes`, `/retweets`, `/likes`, `/hidden`, `/history` | Post list or people list | `S-post-quotes`, `S-post-reposts`, `S-post-likes`, `S-post-hidden-replies`, `S-post-edit-history` | SearchTimeline (quoted post), Retweeters, Favoriters, hidden replies, edit history | POST-3, 4, 6 | Partial. Quotes, Reposts and empty Hidden replies observed. Own Likes and edit history unverified. |
| 26 | `post-analytics` | `/:handle/status/:id/analytics` | Analytics | `S-post-analytics` | The post's own analytics control, matched in `act`; blocked until the census proves it (decision-0016) | POST-5 | Blocked. No matched analytics control. |
| 27 | `article` | `/:handle/article/:id` | Article reader | `S-article-reader` | The article page landed by the tap, in `primary`; one bounded read; missing-data state | PROF-7 | Blocked. No article landing verified. |
| 28 | `follow-lists` | `/:handle/followers`, `/following`, `/verified_followers`, `/followers_you_follow` | People list | `S-followers`, `S-following`, `S-verified-followers`, `S-followers-you-know`, `S-follow-empty` | Followers, Following and their variants | FOLLOW-1, 3 | Observed Following account rows. Other lists unverified. |
| 29 | `lists` | `/:handle/lists`, `/:handle/lists/memberships` | Lists | `S-lists`, `-empty`, `S-lists-membership` | ListsManagementPageTimeline | LIST-1 | Blocked. No management or membership feed verified. |
| 30 | `user-communities` | `/:handle/communities` | Communities | `S-communities`, `-empty` | Communities timelines | COMM-1 | Blocked. No user community feed verified. |
| 31 | `profile` | `/:handle` (validated), `/with_replies`, `/highlights`, `/articles`, `/media`, `/likes`, and the Reposts and Videos tabs where X has them | Profile | `S-profile-*`, `S-videos-off-profile` | UserByScreenName, UserTweets, UserTweetsAndReplies, UserMedia, Likes | PROF-1–5 | Observed. Author link, UserByScreenName and UserOriginalsTimeline under user_result_by_screen_name. Other tabs assumed. |
| 32 | `unavailable` | Any other same-origin path | "This page isn't available in the app yet" | `S-unavailable-page` | None; Back and Copy link | SHELL-5 | Assumed. Local fallback, no site read required. |

Off-origin links never navigate the hidden page: they open `SH-outside-link` (Copy link, Share) until the browser view G12 exists (HAND-4).

Local screens (applet destinations with `app:`; no route, no hidden navigation; never loaded in the hidden session):

| Local id | Screen component | Frames | Reads | Reqs |
| --- | --- | --- | --- | --- |
| `setup` | Optional setup | First run | Account preferences | SETUP-1 |
| `stats` | Local statistics | Stats | Keep and private counters | STATS-1 |
| `ai-settings` | AI and integrations | Provider and privacy sheets | Account preferences and native secrets | AISET-1 |
| `chat` | Chat recents (tab root) | `S-chat-recents*`, `S-chat-search`, `S-chat-not-ready` | Chat store (servelet) | C2, C3, GROK-1 |
| `chat-thread` | Chat conversation | `S-chat-new`, `-streaming`, `-conversation`, `-error`, `-post`, `-post-deleted`, `S-answer-full`, `S-ask-resumed` | Chat store, ask queue | C1, C4–C8, K6, K7 |
| `compose` | Composer | `S-compose-*` | Draft store (per account); the post being replied to or quoted | COMPOSE-1–13 |
| `media` | Media viewer and video player | `S-media-viewer`, `S-video-player`, `S-video-next`, `S-videos-off-player`, `S-download-progress-detail` | The post record's media | MEDIA-1–3, D1 |
| `report` | Report steps | `S-report-reason`, `-detail`, `-done` | X's report flow in `act`; no website fallback (blocked if unproven) | SAFE-3 |
| `local-settings` | AI and integrations and children, Display › Media, Data usage › Downloads, Bookmarks settings, Appearance, Stats, setup, backup, request log | `S-set-ai` to `S-set-backup`, `S-set-media`, `S-set-downloads`, `S-set-bookmarks`, `S-set-store-remote`, `S-set-appearance`, `S-stats`, `S-setup` | Applet storage, secret store, bookmark store | AISET-1, 2, Q1, D3, D7, STATS-1, SETUP-1, THEME-1–3 |
| `recovery-journal` | Unconfirmed actions | `S-recovery-journal` | The owner-scoped journal | ACT-6 |
| `export` | Export preview and progress | `S-export-card-preview`, `S-export-progress`, `S-export-background` | Bookmark store, chat store | E1–E11 |
| `plain-mutes` | Plain-language mutes | `S-plain-mute-input`, `-review` | Applet storage | PMUTE-1 |
| `notif-people` | People list | `S-notif-people` | The notification record's users | NOTIF-3 |
| `search-entry` | Search entry, over `explore` | `S-search-recent`, `-typeahead`, `S-search-advanced` | Local recents at once; site typeahead from the site's own search box only once proven; stale results rejected (decision-0020) | SEARCH-1, 4 |

Read paths of overlay features (decision-0016): each opens its destination at once, then reads.

| Feature | Source | Bounded to | Return path | Missing data |
| --- | --- | --- | --- | --- |
| Articles reader | The article page landed by the tap, in `primary` | One article | Back to the tab or card | "This article couldn't load" with Retry |
| Pasted post link in Chat attach | The post page matched in `act` | One post | Back to the attach sheet | "Couldn't load that post" |
| GIF search | X's GIF picker opened by the reader's tap in `act` | One page of results per query | Back to the composer | "GIFs aren't available right now" |
| Composer suggestions | X's mention and hashtag typeahead in `act`, once proven | The current token | Inline | Plain typing, no suggestions |
| Suggested videos | Blocked until a source is observed | — | — | The next-video row is hidden |
| Analytics | The post's own analytics control, matched in `act` | One post | Back to the post | "Analytics aren't available in this app yet" |

Notes on the route table:

- The composer is an overlay: the reader types in our field. On Post, `act` opens `/compose/post` and the command types and submits there. The primary page keeps its place.
- Settings splits in two. Pages whose values X stores are route screens that read and write through the site's settings pages (SET-12). Pages whose values are ours are local screens, and each says "Stored on this device".

## Sheets, menus, dialogs and toasts

One host per kind, opened by id with typed parameters, so every sheet has the same grabber, scrim, drag-to-close, Back handling and keyboard behaviour. The families:

| Family | Members | Opened from |
| --- | --- | --- |
| Post actions | `SH-post-overflow`, `SH-post-overflow-own`, `SH-repost`, `SH-repost-undo`, `SH-share`, `SH-share-dm`, `SH-reply-sort`, `SH-add-to-lists`, `SH-notify-bell`, `SH-outside-link`, `SH-grok-gap` | The post cell, post detail, profile, links |
| Media and download | `SH-media-options`, `SH-video-options`, `MN-media-longpress-*`, `SH-download-quality`, `SH-download-pick`, `SH-gif-save`, `MN-video-summarise` | Media in any post, the viewer, the private row |
| Compose | `SH-reply-settings`, `SH-audience`, `SH-poll-length`, `MN-fab-speed-dial`, `SH-second-reader` | The composer, the FAB |
| Library | `SH-folder-picker*`, `SH-folder-new`, `SH-folder-edit`, `MN-folder`, `SH-move-folder`, `MN-bookmark-row`, `SH-bookmark-note`, `SH-archive-info`, `MN-bookmarks`, `SH-export*`, `SH-ask-folder-large` | Bookmarks, the bookmark icon, the private row |
| Ask and chat | `SH-ask-composer*`, `SH-ask-nokey`, `SH-answer-half`, `SH-answer-failed`, `SH-answer-replies-digest`, `SH-model-picker`, `MN-chat-header`, `SH-chat-attach*`, `SH-chat-export`, `SH-catchup-brief`, `SH-author-card` | The private row, the pill, Chat |
| Check | `SH-check-result`, `SH-check-nokey`, `SH-check-thread` | The private row |
| People and safety | `SH-profile-overflow`, `MN-profile-own`, `SH-list-overflow`, `SH-trend-overflow`, `SH-notif-row`, `SH-dm-message`, `MN-dm-attach`, `MN-dm-filter`, `MN-dm-info-more`, `MN-search-overflow`, `SH-search-filters`, `SH-following-sort`, `SH-space` | Profiles, lists, rows |
| Shell and settings | `SH-account-switcher`, `SH-display-quick`, `SH-theme`, `SH-edit-photo`, `SH-default-model`, `SH-soft-limit`, `SH-prompt-edit`, `SH-backup-export` | The drawer, settings |
| Dialogs | 32 `DLG-*`: one confirm component with title, body, a primary and a secondary action, and a danger variant. `DLG-handoff` and `DLG-challenge` are the only ways to the website | Destructive or disclosing actions |
| Toasts | 29 `TST-*`: one toast component with text, an optional action (Undo, View, Retry, Check, Open) and a kind (plain, success after receipt, failure, unknown) | Write and job outcomes |

## Shared UI elements

Built once, in this order, before any screen. Each maps to a `C-` frame and names who uses it. Start from the Hacklet UI kit (`ScreenStack`, `SheetHost`, `VirtualList`, its states and feedback) and set its tokens; add what the kit lacks.

| Element | Frames | Used by | Notes |
| --- | --- | --- | --- |
| Tokens and themes | `C-tokens`, `C-type`, `C-spacing-motion` | Everything | Three palettes (Light, Dim, Lights out) plus System, which uses the chosen dark theme (Lights out by default). Text tokens `accent-text`, `accent-fill` and `danger-text` pass 4.5:1; brand blue is for decoration and large text. The kit has light and dark only: a third palette is a kit change or a token override (plan decides). Font-size steps scale one root variable |
| Icons | `C-icons` | Everything | One inline SVG set, outline and filled pairs |
| App bar, tab row, bottom bar, FAB | `C-appbars`, `C-tabs`, `C-bottom-bar`, `C-bottom-bar-ai`, `C-fab` | Every screen | Hide-on-scroll is one behaviour shared by the top and bottom bars |
| Post cell | `C-post-cell`, `C-avatar`, `C-badges`, `C-media-grid`, `C-video-poster`, `C-video-label`, `C-quote-card`, `C-poll`, `C-link-card` | Home, post detail, profile, search, lists, communities, bookmarks, notifications, quotes, chat post card, export card | One component with three sizes: timeline, focal (17 sp) and compact (quote, chat card, export). Rich text is our own run model (text, mention, hashtag, link, emphasis), never site HTML |
| Action row | `C-action-row` | The post cell, post detail, the media viewer | Reads each action's state from the write contract: off, on, pending, failed (Retry), unknown (Check) |
| Private row | `C-private-row`, `C-progress-ring`, `C-score-bar` | Post detail only | Ask, Check, Download, File; 48 dp hit boxes on 36 px buttons; availability from one place |
| Hit areas and insets | `C-hit-areas`, `S-inset-combined`, `S-inset-keyboard` | Every control, the bottom stack | 48 dp hit boxes; one measured bottom inset model (SYS-11) |
| Tracked-gap row and unavailable page | `S-unavailable-page`, `S-calls`, `SH-grok-gap` | Drawer, settings, Messages info, Creator Studio | One "not available in this app yet" row and one screen; never the website |
| People, list and settings rows | `C-list-rows`, `C-settings-rows`, `C-website-cue` | Follow lists, search People, lists, members, settings, notifications | The Follow button inside a people row is the same component as on a profile. The website cue only on PRD section 9 steps; outside links carry their own cue |
| List scaffold | `C-skeleton`, `C-empty-state`, `C-error-state`, `C-notice`, `C-ptr`, `C-new-posts-pill` | Every list | One wrapper that takes a feed and renders skeleton (after 250 ms, at least 500 ms), rows, empty, error, refresh-failed notice, offline notice, load-more, load-more-failed and end of feed (only on positive evidence). No screen writes these states itself (STATE-1–4, HOME-7) |
| Buttons and inputs | `C-buttons`, `C-inputs` | Everything | Busy for at least 800 ms; "Still …" after 4 s |
| Sheet, menu, dialog, toast | `C-sheet`, `C-menu`, `C-dialog`, `C-toast` | The hosts above | |
| Message bubbles | `C-dm-bubbles` | Conversation | |
| Chat message and attached post card | `C-chat-message`, `C-post-link-card` | Chat, answer sheet, ask composer | Markdown and code rendering is ours, escapes everything, loads no remote images and invokes no action |
| Aside pill | `C-aside-pill` | Every screen | |
| Folder chip and rail | `C-folder-chip` | Bookmarks, the folder picker | |
| Export format tiles | `C-export-format` | Export sheets | |
| Video surface | `C-video-poster`, `C-video-label` | Post cell, viewer, conversation | The only place a `<video>` is ever mounted. It asks the Videos setting first, so our UI never plays a video under Videos Off; the device-wide zero-byte promise (Q2) also needs the hidden page's blocking to hold from the first request, which the Quiet test proves |

## Data

The page provides evidence, the data layer reconciles it, and screens own only presentation state. Choose the owner first. Everything private is partitioned by the verified X account (decision-0011): the Partition column says "account" for those, "device" only for appearance.

| Record | Owner | Partition | Key | Where it lives | Notes |
| --- | --- | --- | --- | --- | --- |
| Post (text runs, media, counts, quote, poll, card, author id, viewer flags) | x.com | account | Post id | Feed stores in memory, kept per feed within the kit's limits | One entity table per account, so a like in Home shows in post detail and profile at once |
| Account (name, handle, avatar, badge, bio, counts, viewer relationship) | x.com | account | User id | Entity table | Follow, mute and block state are viewer fields on it |
| Timeline (ordered ids, cursor, coverage, end evidence) | x.com | account | Route, canonical parameters and filter | Feed store | Feed contract (PRD 10.3): refresh replaces the head, load-more appends, end only on positive evidence, stale rows kept and marked, never dropped on a partial refresh |
| Notification, trend, List, Community, conversation, message, setting value | x.com | account | The site's ids | Feed stores | Messages are never attachable to a chat, never exported (C4) |
| Viewer (current account id, handle, avatar, accounts in the session, identity epoch) | x.com | — | — | Memory only | A changed epoch blanks the private UI and cancels writes in preparation |
| Recovery journal (write kind, exact target, desired state, attempt time, outcome, per-field parts) | The applet | account | Attempt id | Applet storage, bounded | Survives restart; shown in `S-recovery-journal` with Check; never replayed (ACT-6) |
| Draft in the composer, with its revisions | The applet until saved; X after "Save draft" | account | Local id | Applet storage | Revisions kept until X confirms the submission |
| Appearance (theme, System dark theme, font size, reduce motion) | The reader | device | Setting key | Applet storage | The only shared data |
| Layer settings (Videos, downloads, bookmarks options, prompts, first-run flags) | The reader | account | Setting key | Applet storage | Exportable in a backup without keys (decision-0012) |
| Provider keys, Pangram key, remote-store token | The reader | account | Provider id and confirmed HTTPS host | Platform secure storage (G1). Nowhere else | Entry disabled without G1; a host change asks again; never sent on redirects; never in a backup |
| Provider configuration (base URL, default model, instructions, soft limit, usage) | The reader | account | Provider id | Applet storage | |
| Folder, membership, note | The reader | account | Folder id, post id | The bookmarks servelet (SQLite on the phone), the durable local authority; optional remote sync with idempotent replay | Readable when the remote is unreachable; the cold case has its own state (`S-bookmarks-nostore`). Replay never writes to X |
| Reader archive (snapshot) | The reader | account | Post id plus saved time | The bookmarks servelet | Immutable; created only by a reader action (bookmark in our app, file, Import, attach); provenance: saved time, source link, account; never live data. Needs the guidance extension (decision-0013) |
| Chat, message, attached snapshot, ask job | The reader | account | Chat id | The servelet's chat store, a durable database on the phone (decision-0019) | A cut answer keeps its partial text (K9); never pruned silently |
| Check result | The reader | account | Post id, scope and ordered text hash | Applet storage, bounded | Reused until Check again or the post is edited (V6) |
| Request log | The reader | account | Entry id | Applet storage: metadata only (host, time, size, outcome, model, tokens), 30 days, at most 500 entries | Clear log; no payloads (decision-0012) |
| Meaning index | The reader | account | Post id | The bookmarks servelet, bounded and rebuildable | Rebuilt on demand, never the only copy of anything |
| Import checkpoint | The reader | account | Run id | Applet storage | Last page, seen ids; Resume after a pause |
| Stats counters | The reader | account | Counter | Applet storage | Never leaves the device |
| Download job | The applet | account | Job id | Memory, plus the platform's own download record | "Saved" only on the platform's completion event |

Storage: applet storage (32 KiB a document, 256 KiB an operation) keeps only small preferences, identifiers and bounded metadata. The archive and the meaning index live in the bookmarks servelet's database, and chats in the applet's own chats servelet, both on the phone, so "chats stay on the device" still holds; Chat needs the servelet running. Tests: quota exhaustion, partial-stream recovery, deletion and database start failure. The feed cache budget stays separate.

Account boundary: on log out, account switch or identity loss the private UI blanks at once (`S-session-expired`); both contexts are invalidated; late results and pending sends are dropped; `hacklet.forgetCached()` runs; the entity table, feeds and viewer are dropped. Durable private stores stay partitioned across sign-out. They reopen only after verification of the same owner. Personalised Home and Messages are never shown before identity is known. Nothing is copied between accounts. Tests: a switch during upload, sign-out during an ask, a cold launch under another account.

## Writes

Every X write follows the write contract in PRD section 10.1 (decision-0010): a dry run, the verified viewer, the exact target and desired end state, one submission grant per tap, revalidation after preparation, a receipt tied to that attempt, partial and unknown per field with Check (never Retry, never replay), and the recovery journal. Only unsent reversible changes are coalesced. An X write is never queued offline. Multi-select and store replay never issue X writes (decision-0009).

Where a write runs: on the open page when the target is on it, otherwise in `act`, sent to the target's own URL. Receipt names are assumed until the census confirms each; a write whose attempt-tied receipt cannot be confirmed can only end as unknown, and its P0 is reported blocked, not downgraded.

Planned verification levels (decision-0010, authority updated by decision-0021): **V-live** for the user-authorized writes (like, comment, share, create posts) and reversible self-contained writes on the owner's own account; **V-locate** (dry run only) for messages to other people, blocks, mutes beyond a reversible check, reports and anything irreversible; **V-user** where the user performs the step.

| Write | Started from | Runs at | Receipt tied to the attempt | Partial and unknown | Level now | Reqs | Census |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Like, unlike | Action row | Post's page or `act` at the post URL | FavoriteTweet / UnfavoriteTweet for that post id, and the viewer flag | Unknown → Check re-reads the flag | V-live | ACT-1 | Observed. FavoriteTweet, inverse Liked and fresh read. Unlike verified via Check only. |
| Repost, undo | `SH-repost` | Same | CreateRetweet / DeleteRetweet for that post id | Same | V-live | ACT-2 | Observed via Check in both directions. X’s menu needs its own confirmation click. Neither acknowledgement was sufficient alone. |
| Bookmark, remove on X | Action row, per-row control | Same | CreateBookmark / DeleteBookmark for that post id; separate from local filing | Local filing has its own outcome | V-live | ACT-3, L3 | Observed. Both directions acknowledged and checked in a new document. |
| Clear all bookmarks | `MN-bookmarks` | `/i/bookmarks` | BookmarksAllDelete, then an empty re-read | Unknown → Check | V-locate | BOOK-1 | Blocked. Clear control and empty readback unverified. |
| Post, reply, quote, poll, community post, with media | Composer | `act` at `/compose/post` | CreateTweet returning a post whose parent id or quoted id equals the target | Unknown → Check by reading the own timeline | V-live | COMPOSE-1–13 | Blocked. Composer dialog and textarea observed. Parent, quote, poll, community and attachment targets unverified. |
| Thread | Composer | `act` | X's own Post all, one submission; each returned post matched to its part | Unconfirmed parts kept (`S-compose-thread-partial`), never replayed | V-live | COMPOSE-9, ACT-7 | Blocked. No prepared thread or Post all target. |
| Schedule, save draft, delete draft | Composer, Unsent posts | `act` | The scheduled or drafts list re-read shows (or no longer shows) the item | Draft revision kept until confirmed | V-live | COMPOSE-7, 8 | Blocked. Schedule post button observed. No dated draft or scheduled item matched. |
| Delete post, pin, unpin | `SH-post-overflow-own` | Post URL | DeleteTweet / PinTweet / UnpinTweet for that id, and a re-read | Unknown → Check | V-live (own posts) | POST-7, 8 | Delete checked on a fresh read. Pin unverified. |
| Change who can reply | `SH-reply-settings` | Post URL | The post's reply setting, re-read | Unknown → Check | V-live (own posts) | POST-8 | Blocked. No verified own post for reply settings. |
| Poll vote | Post cell, post detail | Post URL | This viewer's own vote on that poll, observed; totals prove nothing | Unknown → Check | V-locate | POST-10 | Blocked. No eligible poll and viewer vote evidence. |
| Not interested, show fewer, trend feedback | Overflow sheets | The open page | The feedback response for that entry | Unknown → no replay | V-locate | HOME-6, ACT-5, EXPL-3 | Blocked. No entry-specific feedback target. |
| Follow, unfollow, cancel request, bell | Follow button, `SH-notify-bell` | Profile URL | The relationship flags of that account, re-read (R2: prove first) | Unknown → Check | V-live (follow then unfollow) | FOLLOW-2, PROF-5 | Blocked. No verified relationship readback. |
| Mute, unmute | Overflow sheets, settings | Profile URL | The mute flag, re-read | Unknown → Check | V-live as a reversible check only | SAFE-1 | Blocked. No mute flag readback. |
| Block, unblock | Overflow sheets, settings | Profile URL | The block flag, re-read | Unknown → Check | V-locate | SAFE-2 | Blocked. No block flag readback. |
| Report | Report overlay | X's report flow in `act` | The flow's own confirmation step | Blocked if unproven; no website fallback | V-locate | SAFE-3 | Blocked. No report flow confirmation target. |
| Muted word add, edit, remove | Settings | `/settings/muted_keywords` | The muted words list, re-read | Unknown → Check | V-live | SAFE-4 | Blocked. No exact keyword target verified. |
| Saved search add, remove | Search | The site's search box | X's saved-search list, re-read (results arriving prove nothing) | Unknown → Check | V-live | SEARCH-4 | Blocked. No saved-search list readback. |
| List create, edit, delete, add and remove member, follow, pin | List screens, `SH-add-to-lists` | List URLs | The List record or membership, re-read. Several Lists: X's own sheet, one submission, else one tap each | Per List | V-live (own Lists) | LIST-2–4, HOME-2 | Blocked. No owned list and member targets verified. |
| Community join, leave | Community | Community URL | The membership flag, re-read | Unknown → Check | V-locate | COMM-3 | Blocked. No membership flag readback. |
| Message send (text, photo, GIF), reaction, delete for you | Conversation | Conversation URL | The sent message returned with its id ("Sent"); "Seen" only when observed | Unknown → Check | V-locate | DM-4, 5 | Blocked. No unlocked conversation or sent id. |
| Request accept, delete; Delete all requests; Mark all read; archive | Requests, inbox | Inbox URLs | The inbox or requests list, re-read | Unknown → Check | V-locate | DM-3, DM-9 | Blocked. No confirmed requests or inbox records. |
| Conversation mute, delete, leave; group rename, photo, add, remove | Info | Conversation URL | The conversation record, re-read | Unknown → Check | V-locate | DM-7, DM-10 | Blocked. No conversation or group target. |
| Profile save (name, bio, location, website, avatar, banner, birth date) | Edit profile | `/settings/profile` | Each field re-read: text and images settle apart | Per field: saved, failed or unknown with Check (`S-edit-failed`) | V-live (edit then restore) | EDIT-1–3 | Blocked. No owner-bound form and per-field readback. |
| Setting change (each switch, radio and checkbox X stores), username | Settings pages | The setting's own URL | The setting value, re-read; scope claims need readback | Unknown → Check | V-live (toggle then restore) | SET-2–13 | Blocked. No per-key and scope readback. |
| Remove all contacts | `DLG-remove-contacts` | Discoverability page | The contacts state, re-read | Unknown → Check | V-locate | SET-14 | Blocked. No prepared destructive confirmation. |
| Session log out, app revoke | Settings | Their URLs | The sessions or apps list, re-read | Unknown → Check | V-locate | SET-3 | Blocked. No session or app target verified. |
| Account switch, log out | `SH-account-switcher`, `DLG-logout` | The site's account menu | The viewer changing; a signed-out page | — | V-user | SHELL-3, AUTH-3 | Blocked. No switch or logout performed. Returning owner unverified. |

Writes that are not to x.com: folder and note changes are durable in the store on the phone and replay idempotently to a remote store; replay never writes to X. Provider and Pangram calls go through declared outbound HTTP (G2), are bound to the chosen provider and account, and resume at most once (K9), warning about a possible duplicate charge.

## Interactions that must behave the same everywhere

| Control | Result | Pending, failure and unknown |
| --- | --- | --- |
| Like, repost, bookmark on any post cell | Turns on at once with the pending underline; count moves by one | Rolls back with `TST-like-failed` or `TST-write-failed` and Retry; unknown shows `TST-unknown-outcome` with Check, and the journal entry; no replay |
| Follow button anywhere | "Following" at once, pending | Rolls back with a toast; unfollow asks `DLG-unfollow` first |
| Any destructive action (delete, block, leave, clear, remove) | A dialog first, then one write | The row stays until the receipt; failure restores it |
| Multi-select Remove in Bookmarks | `DLG-remove-bookmarks`: removes from our library and folders in one local action | Removing X's bookmark is one tap per row, or X's own Clear all |
| Any toggle in settings | Moves at once, pending mark | Moves back with a notice on failure; unknown shows Check |
| Pull to refresh, reselect a tab | Refreshes the feed; reselect returns to the tab start, then scrolls to top | `S-refresh-failed` notice, last copy kept |
| Any control with the website cue (only the PRD section 9 steps) | `DLG-handoff`, then the website, then a re-read of what may have changed | Nothing is assumed to have succeeded or resubmitted |
| A challenge during a native write | `DLG-challenge`; the write becomes unknown | Re-read after return, no resubmission (HAND-3) |
| Outside link (other sites, X help and legal) | `SH-outside-link` with Copy link and Share until G12 | — |
| Mention, hashtag, cashtag, x.com link | Routes inside the app (`S-post-entities`) | Invalid link: no action, parent row not activated |
| Long-press on media | `MN-media-longpress-*`, Download first | Download job states; "Saving to Downloads" until the platform confirms |
| Long-press on the bookmark icon | `SH-folder-picker` | Local filing outcome; `SH-folder-picker-offline` when the remote is unreachable |
| The pill | `SH-answer-half`, expands to `S-answer-full` | `S-pill-failed`, `SH-answer-failed` with the reason and Retry |

Back closes the actual topmost surface first: dialog, then menu, then sheet, then local screen, then drawer, then the route screen (SYS-7). A sheet replaced by a nested picker returns to the sheet with the selection made.

Bottom insets follow one measured model (SYS-11): from the bottom, the gesture area, the bottom navigation or the reply/input bar, the keyboard, the progress strip, the toast, the pill, then the FAB (`S-inset-combined`, `S-inset-keyboard`). The top-end 60 px shell corner stays free.

Feature availability is computed in one place and read by every surface, so a control never appears in one screen and is missing in another for the same post:

| Feature | Shown when | No-key or not-available state |
| --- | --- | --- |
| Ask | Post detail, always | `SH-ask-nokey`; "Not available in this version yet" until G1 and G2 |
| Check | Post detail, the post has text | Hidden only with no text; disabled with the reason below the minimum length (`S-check-too-short`); `SH-check-nokey` |
| Download | The post has photo, GIF or video; not a live broadcast | `MN-media-longpress-live` |
| File | Always | `S-bookmarks-nostore` (store can't start), `SH-folder-picker-offline` |
| Video playback | Videos is Autoplay or Tap to play, or the reader tapped this video's label | Still and label |
| Protected-account post | Every transmission, resume included, asks `DLG-ask-protected` naming the destination, or skips; excluded from image cards | — |

## Flows

The 18 journeys the designs draw. Each must work end to end on the phone, including its failure branch.

| Flow | Path | Failure branch that must be shown |
| --- | --- | --- |
| `FL-read-reply` (FLOW-1) | Home → post cell → post detail (cell content shown at once, thread and replies fill in) → reply bar → reply composer → Post → pending reply under the post → receipt (parent id matches) → `TST-reply-sent` | Reply fails: content kept, Retry, Edit, Discard; unknown: Check |
| `FL-compose-media` (FLOW-2) | FAB → composer → pick photos (Android picker, one tap) → thumbnails, ALT → Post → composer closes at once → `S-home-post-pending` → receipt → `TST-post-sent` | Upload or post fails: `S-home-post-failed`; leaving early: `DLG-discard-draft` and Drafts |
| `FL-repost-quote` (FLOW-3) | Repost icon → `SH-repost` → Repost, or Quote → quote composer | Unknown outcome: `S-repost-unknown` with Check |
| `FL-like-bookmark` (FLOW-4) | Like or bookmark → pending → observed; bookmark shows `TST-saved-add-folder` | `S-like-failed` |
| `FL-follow` (FLOW-5) | Follow on a profile, a people row or the overflow → pending → observed; unfollow through `DLG-unfollow` | Rolls back; protected account becomes `S-profile-pending` |
| `FL-search` (FLOW-6) | Explore → search field → local recents at once, typeahead once proven → submit → Top → other tabs → a result | `S-search-empty`, error with Retry |
| `FL-dm-send` (FLOW-7) | Messages → conversation → type → Send → "Sending…" → "Sent" (observed) | `TST-dm-failed`, "Not sent. Tap to retry."; the passcode step hands off; census failure shows `S-dm-unavailable` |
| `FL-edit-profile` (FLOW-8) | Profile → Edit profile → change fields, pick and crop photo → Save (busy until receipts) → `TST-profile-saved` | `S-edit-failed` settles each field: photo saved, text failed, or unknown with Check; `DLG-edit-discard` |
| `FL-mute-block-report` (FLOW-9) | Overflow → Mute (toast with Undo), Block (`DLG-block`, toast), Report (three native steps, then offer mute or block) | Report unproven: recorded as blocked; no website fallback |
| `FL-signout-signin` (FLOW-10) | Settings → Log out → `DLG-logout` → private UI blanks, caches cleared → `S-signed-out` → Sign in ↗ → website → signed-in evidence → Home | `S-session-expired` blanks the private UI; the recovery journal lists unconfirmed writes for the returning owner |
| `FL-website-handoff` (FLOW-11) | Cue → `DLG-handoff` → website → Back → re-read affected data | Nothing assumed, nothing resubmitted |
| `FL-ask-aside` | Post detail → Ask in the private row → `SH-ask-composer` with the post card and four prompts → Send → sheet closes within 300 ms, `TST-asked`, pill thinking → reader keeps scrolling → pill ready → `SH-answer-half` → follow-up → chat in Recents | No key; first-send disclosure from the computed payload with Preview; protected post each time; offline queue bound to provider and account; cut and resumed once with a duplicate-charge note; failed with Retry |
| `FL-save-and-file` | Bookmark tap → X bookmark write (only if "Also bookmark on X" is on) and the local archive entry, each with its own outcome → `TST-saved-add-folder` → `SH-folder-picker` → tick or create → `TST-filed` | Remote unreachable: local filing still works and syncs later; store can't start: filing waits with its own state; X write failed or offline: said plainly, never queued |
| `FL-export` | Folder, selection, bookmark, chat or Recents → `SH-export` → format → what to include, preview → progress → `SH-export-done` (Save, Share) | Cancel; too large for text share until G4; formats waiting on G4 or G13 marked incomplete |
| `FL-check` | Private row → Check → first-time consent → running → band with score bar → `SH-check-result` | No key; too short (disabled with reason); failed; quota |
| `FL-download` | Long-press media or private row → first-time notice → quality or "This one / All" (one tap per file until G7) → progress ring → "Saving to Downloads" → saved toast with Open only on the platform's completion event | Wi-Fi only; failed with Retry; cancelled; Downloads fallback |
| `FL-first-run` | Update → card on Home → Set up or Not now → `S-setup` with one row per pillar | Dismissed card never returns |
| `FL-videos-off` | Display › Media → Videos Off → every video is a still with a label → tap label → plays that one | Early request leak found by the Quiet test: Q2 blocked on platform blocking |

## Website features

| Feature and where the site offers it | Handling | Status |
| --- | --- | --- |
| Attach photos, GIF or video to a post, a message or the profile | The reader picks in our composer from one tap; the command hands the file to the site's own file input (the "post with photos or video" recipe) | planned |
| Save an image or video | Platform download from a validated media address in the post record, with a safe file name; "Saving to Downloads" until the platform confirms; Photos needs G3 | planned, needs platform |
| Play a video | Our player on the video address with `referrerPolicy="no-referrer"`; the hidden page blocks media | planned |
| Share | Android share with text (4000 characters at most); files need G4 | planned, needs platform |
| Copy | Clipboard needs G6; share sheet until then | planned, needs platform |
| Open an outside link | Platform browser view (G12, required platform work); until then `SH-outside-link` with Copy link and Share. HTTPS `openExternal` is not used: it opens only a claiming app | planned, needs platform |
| Sign-in, account creation, passwords, codes, challenges, passkeys, third-party sign-in, passcode, payment | The website, through `DLG-handoff` or `DLG-challenge` | planned |
| Location, camera, notifications | Not used: no location tagging, picker only, in-app badges only | not applicable |

## Platform capability checks

The schema 6 manifest adds `capabilities.secrets.names` (`key`, scoped by provider and account), `capabilities.outbound` (OpenAI, xAI, Anthropic, OpenRouter and Pangram with fixed HTTPS origins, plus keyed and keyless custom destinations requiring native confirmation), and `capabilities.mediaSave.origins` (pbs.twimg.com and video.twimg.com over HTTPS). Older hosts may reject the manifest. Only the debug shell exposes probes. Production UI must check the host flags and still implement the account and consent rules.

| Flag | Host | Android 11 evidence and gaps |
| --- | --- | --- |
| secrets | true | Native fake-key entry, cancellation, replacement, presence, deletion, capture refusal, unchanged storage revision and no matching log entries |
| outbound | false | Wi-Fi 401, ordered SSE, cancellation, refusal and size checks passed. Mobile network failed |
| fileTransfer | true | Canvas PNG saved to Downloads and rendered in Android Print preview through Share |
| mediaSave | true | Feed image progress, cancellation and Pictures publication. MP4 gallery publication verified |
| clipboard | false | Web clipboard write and paste matched. No host method needed |
| browser | false | Site link refused. No default browser to verify launch |
| haptics | false | Android received three kinds. Only medium had confirmed vibration |
| bars | false | Status colors and reset observed. No independently visible navigation bar |

## Order of work

The order that keeps each step usable and avoids rework. Gates come first; the implementation plan turns this into steps.

1. **Census gates on the phone.** Operations and settings responses in use today; one read (Home); the Messages census (inbox, requests, older pages, outgoing confirmation, lock recurrence) as an early gate (DM-11); the read paths of decision-0016; Home tab selection and typeahead proofs (decision-0020); the Quiet early-request test (Q2). Each write's dry run at V-locate, then V-live only where decision-0010 allows: like, post, reply, quote, thread with Post all, bookmark, follow then unfollow, profile edit then restore. A failed gate yields the native locked or unavailable state and a report of each affected P0 to the user. Results go into this file.
2. **Platform and guidance gates.** G1 for every secret (keys and remote-store tokens), G2 with streaming, G12 browser view for outside links, G3 Photos with progress, G4 file save and share (prove file delivery, canvas media access, archive storage and bundle size before the export UI), G6, G11, G9. The platform guidance extension for the reader archive (decision-0013). Each capability is testable so the applet degrades to the PRD's "without it" column.
3. **Servelets.** The applet's own chats servelet (needed before Chat); for the bookmarks servelet, remote address and token under G1, changes-since, sub-folders (decision-0005, decision-0019).
4. **Foundation.** Tokens (text tokens that pass 4.5:1), three themes, icons, the hosts, 48 dp hit boxes, the inset model, the list scaffold with the feed contract, the post cell and action row, per-account entity table and feed stores, the account partition, the write contract with the recovery journal, the router in match order with the catch-all, and the shell with tabs (Chat tab shell and not-ready state), drawer and tracked-gap rows.
5. **Read path.** Home, post detail (poll, Show more, more replies, Community Notes, entities), profile, History, Articles, follow lists, Explore, search, notifications, bookmarks, Lists, Communities, Messages, settings pages. Each with all its states.
6. **Write path.** In receipt-proof order: like, repost, bookmark; composer (post, reply, quote, media, thread); follow; mute and block; delete and pin; Lists; Communities; poll vote; messages; edit profile; settings toggles; then the P1 writes.
7. **Media.** Viewer, player, Videos setting (Quiet), download.
8. **Keep.** Store, folders, picker, multi-select (local only), search, import (foreground, checkpointed), export.
9. **Ask, Chat and Verify.** Providers and keys, Chat with chat export, ask composer, queue and pill, answer sheet, check.
10. **Setup, Stats, settings for the layer, then the beyond-the-brief items by priority.**
11. **Polish and acceptance.** The native-feel bar below, matched comparisons with the official app and the performance guide's measures per milestone, budgets, accessibility, the phone exploration.

## Resolved in review

The review (`review-prd-designs-notes.md`) answered the points these notes raised; each is now settled by a decision.

1. Poll voting: POST-10 and its write row (decision-0018).
2. Long posts, Show more and translation: POST-11, POST-15, translation only when X's control is observed (decision-0018).
3. Hashtag, cashtag, mention and link taps: POST-14, SHELL-6 (decision-0008, decision-0015).
4. Storage size: the archive in the bookmarks servelet's database and chats in the applet's own chats servelet, bounded metadata in applet storage (decision-0019).
5. Per-account or per-reader: everything private per verified account, appearance shared (decision-0011).
6. Typeahead: local and instant; site suggestions only once proven; recents plus submit is a degraded SEARCH-1 (decision-0020).
7. Home tab switching: native selection at once, verified after, per-tab recovery (decision-0020).
8. Snapshots and "no second website database": an explicitly saved reader archive, gated on a guidance extension (decision-0013).
9. Import: foreground, explicit, read-only, checkpointed, with Stop (decision-0020).
10. Messages: the census is an early gate; failure gives a native locked state and a report (decision-0017).
11. Investigation files: kept as annexes, an explicit exception to the records guide (decision-0007).

The 25 review findings are applied in the PRD, the designs and this file; decisions 0008 to 0020 record the rulings.

## Native feel

Not checked yet. The acceptance bar from the native-feel guide applies in full; each item will be marked with device evidence at the end of the build, in matched comparisons with the official app (PRD section 10).

- [ ] Cold start signed in and signed out, from cached rows, with no website or skeleton flash; 20 cold opens measured
- [ ] Response-to-paint median within 0.3 s; long tasks, frames after navigation, fling and a 30-second idle measured per milestone
- [ ] Every landing URL routed in match order; unmatched addresses show `S-unavailable-page`
- [ ] Skeleton, error, empty and stale state on every routed screen
- [ ] Details open at once
- [ ] Pressed state, busy, outcome and Undo on every control; writes optimistic and settled by an attempt-tied receipt
- [ ] Back by the topmost surface, overlays and scroll restoration
- [ ] Screen motion, no leftover copy after rapid Back
- [ ] Refresh
- [ ] Themes (three), 200% text, narrow width, reduced motion, 4.5:1 text contrast, 48 dp hit boxes
- [ ] Website cue only on the section 9 steps; outside-link cue on outside links

## Census

Phone, development revisions 23–27, 15 December 2026. Observed means a response name, field path or document structure was present. It does not establish complete coverage, a write receipt or a working screen. Assumed means a candidate from the inventory. Blocked means the screen needs a native unavailable state until the named evidence exists. The route and write columns above refer to this pass. Response taps accumulate over a document, so a Home response under a settings dialog does not prove a settings read.

| Probe | Result |
| --- | --- |
| Home and selection | Observed. Following showed `HomeLatestTimelineQuery`, selecting For you produced `HomeTimeline`, then Following was selected again. `data.home.home_timeline_urt.instructions[]`, `[role=tab][aria-selected=true]`, `article`, status anchors and id suffixes `-author`, `-text`, `-counts`. No reliance on a tweet test id. |
| Identity | Observed on WebView. Chat has viewerQuery.data.viewer.user_results.result.rest_id. Home supplied no usable id or bootstrap. After the badge response, opening Account menu produced a dialog with one Profile path and matching duplicate handle labels. Close can be absent. Escape worked after the entrance animation. The page never visits Chat for identity. See decision-0022. |
| Search | Observed. Filling the Explore combobox triggered `globalSearchTypeaheadQuery.viewer`. Suggestion matching and obsolete-result rejection unproven. |
| Notifications | Observed badge operation `fetchNotificationBadgeCountsQuery`. All linked article and Mentions empty observed. Verified returned to All. Opening can mark items read. |
| Messages | Blocked. Inbox, requests and compose were opened. `GetUsersByIdsForXChat.get_member_results` and `viewerQuery` do not establish message data. Requests produced `GetMessageRequestsPageQuery.get_message_requests_page` and `DmSettingsQuery.dm_settings`. Enter Passcode appeared. No passcode entry or outgoing action. DM-1 inbox, DM-2 state coverage, DM-3 requests, DM-4 conversation and older pages, DM-5 delivery, DM-6 recipient picker, DM-7 info, DM-8 lock recurrence, DM-9 inbox actions, DM-10 groups and DM-11 end-to-end proof remain open. |
| Settings switches | Observed dialog with switch and aria-checked on accessibility, content_you_see, contacts, audience_and_tagging, data, explore, your_tweets, spaces, notifications/filters and notifications/advanced_filters. The last also returned `advanced_filters`. Radio on display, switch and radio on add_muted_keyword. No per-key or all-device readback. |
| Settings navigation | Observed dialogs on account, privacy_and_safety, direct_messages, muted_keywords, notifications, security_and_account_access, languages, mute_and_block, blocked/all, muted/all, sessions, connected_accounts, about, about_your_account and screen_name. Muted keywords returned `list`. Username availability ran on landing, no username supplied or saved. Direct message settings lack confirmed per-row values. |
| Settings gaps | Blocked. Root, ads_preferences and explore/location were still opening at sampling. off_twitter_activity landed elsewhere. Email and push notification settings showed navigation markup, no validated choices. |
| Overlays | Blocked. No article reader, pasted post in act, suggested videos or analytics source. GIF picker selector unconfirmed. No composer suggestion proof. Explore suggestions do not establish composer suggestions. |
| Two contexts | Observed. The lazy act context opened /compose/post with a dialog, textarea and Schedule post control. Primary still returned Home articles. No memory-pressure or process-death claim. |
| Write preparation | Observed one enabled button per Like, Repost, Bookmark, Share and More label within an article with a numeric status permalink. Reply label suffix also present. No activation, verified owner match or attempt receipt. The Level column records planned checks. No write is V-live or ready to ship. |
| Site side effects | Observed on the Grok landing at approximately 05:56 IST. X issued `grokTabEducationSeenMutation.add_client_education_flag_put` itself. Persistence unknown. No applet write command, account edit, like, post or message was submitted. |
| Media | Observed `pbs.twimg.com` image sources and `video.twimg.com` references and video sources. Credential-free image and MP4 saves verified. Playback needed no-referrer on the foreground document. |
| Quiet | Blocked. A cold debug start with media and video host blocking and over two minutes of WebView Home scrolling yielded no copied video response. The tap misses workers and native media loads. No network trace, second-engine signed-in run, GIF, nested quote, mode change or return proof. |
| Themes | Observed. Light, Dim and Lights out controls applied data-theme in diagnostics. No production chrome, system bars or contrast acceptance yet. |
| GeckoView | Observed. Separate session redirected /home to / with a sign-in link and control. Revision 27 stopped at the sign-in hand-off. Every signed-in route and write on this engine is blocked until the reader signs in. All other site observations above are WebView only. |

Local screens have no site landing. Local storage, Chat, media, recovery, export, settings and mute screens remain planned. Search entry has the Explore typeahead evidence above. Report and notification people remain blocked on their source records.

Mobile Home uses details.full_text, counts, perspective, media_entities2 and core.user_results. Selected tab labels include extra text. Same-document navigation briefly unbinds the viewer watch. Freeze the lease until the same document reproves it. X replaces the account button with Back in threads.

Like uses the exact article and the Liked button with aria-pressed. FavoriteTweet returned a scalar acknowledgement. A secondary context can load the post, read its control, follow Home after hydration and reverify the account in that document. The host requires actions.perform for a submission in the receipt field.

Repost opens a menu. Match its single Repost or Undo repost item and guard the original button again. Bookmarks use a single click. Observed the inverse control for each and the verified account after Home in the fresh detail document.

## Requirements

Evidence applies to the part built or the reason for the block. Static evidence for unstarted rows means only that the PRD assigns the work.

| Id | Priority | Stage | Status | Evidence |
| --- | --- | --- | --- | --- |
| SYS-1 | P0 | A2a | built | static |
| SYS-2 | P0 | A2a | built | phone observed, partial |
| SYS-3 | P0 | A2a | partial, tab geometry and scrolling still open | phone observed |
| SYS-4 | P0 | A2c | built, integration blocked on owner | static |
| SYS-5 | P0 | A2c | built, integration blocked on owner | static |
| SYS-6 | P0 | A2a | built, variants unverified | static |
| SYS-7 | P0 | A2a | built | static |
| SYS-8 | P0 | A2c | partial, 2/490 sampled intervals over 50.5 ms, budget missed | phone observed |
| SYS-9 | P0 | A2a | built, integration blocked on owner | static |
| SYS-10 | P0 | A2e | built | phone observed, sign-in cue |
| SYS-11 | P0 | A2a | blocked, combined keyboard and progress layout unverified | static |
| SYS-12 | P0 | A2a | blocked, full contrast and target audit pending | static |
| THEME-1 | P0 | A2a | built | phone observed, partial |
| THEME-2 | P0 | A2a | built | phone observed, partial |
| THEME-3 | P1 | A2a | built | phone observed, preview only |
| SHELL-1 | P0 | A2a | built | phone observed, partial |
| SHELL-2 | P0 | A2a | partial, drawer profile and counts missing | phone observed |
| SHELL-3 | P1 | A2a | blocked, switch and logout not implemented | phone observed, verified status only |
| SHELL-4 | P1 | A2a | built | static |
| SHELL-5 | P0 | A2a | built | phone observed, partial |
| SHELL-6 | P0 | A2a | built, inline entity integration pending | synthetic |
| HOME-1 | P0 | A3a | built in part, see A3a | phone observed |
| HOME-2 | P1 | A3a | not started | static |
| HOME-3 | P0 | A3a | built in part, see A3a | static |
| HOME-4 | P0 | A3a | built in part, see A3a | phone observed |
| HOME-5 | P1 | A3a | not started | static |
| HOME-6 | P1 | A3a | not started | static |
| HOME-7 | P0 | A3a | built in part, see A3a | static |
| POST-1 | P0 | A3a | built in part, see A3a | phone observed |
| POST-2 | P0 | A3a | built in part, see A3a | static |
| POST-3 | P1 | A3a | partial, empty Hidden replies, no sorting | phone observed |
| POST-4 | P0 | A3a | partial, Quotes and Reposts, own Likes unverified | phone observed |
| POST-5 | P1 | A3a | not started | static |
| POST-6 | P1 | A3a | partial, version evidence and history reader unverified | static |
| POST-7 | P0 | A4a | partial, menu observed, moderation not verified | phone observed |
| POST-8 | P0 | A4a | partial, Delete checked on fresh document, pin unverified | phone observed |
| POST-9 | P0 | A4a | partial, Messages unavailable | phone observed |
| POST-10 | P0 | A3a | not started | static |
| POST-11 | P0 | A3a | built in part, see A3a | phone observed |
| POST-12 | P1 | A3a | partial, evidence-gated controls with retry, expansion unverified | static |
| POST-13 | P1 | A3a | built in part, see A3a | static |
| POST-14 | P0 | A3a | built in part, see A3a | phone observed |
| POST-15 | P2 | A3a | not started | static |
| MEDIA-1 | P0 | A5 | partial, photo swipe, close and gallery save, pinch unverified | phone observed |
| MEDIA-2 | P0 | A5 | partial, MP4 playback and speed, no captions source | phone observed |
| MEDIA-3 | P2 | A5 | blocked, no suggested-video feed | static |
| MEDIA-4 | P0 | A5 | partial, sensitive, ALT and still frames | phone observed |
| ACT-1 | P0 | A3b | built, automatic Like and Unlike verified by fresh read | phone observed |
| ACT-2 | P0 | A4a | built, repost and undo confirmed, quote opens composer | phone observed |
| ACT-3 | P0 | A4a | built, View needs History | phone observed |
| ACT-4 | P0 | A2d | blocked, no verified driver | synthetic |
| ACT-5 | P1 | A4a | blocked, controls unproven | static |
| ACT-6 | P0 | A2d | blocked, no verified driver | synthetic |
| ACT-7 | P0 | A2d | blocked, no verified driver | synthetic |
| COMPOSE-1 | P0 | A4b | partial, editor, ring and plain Post confirmed | phone observed |
| COMPOSE-2 | P0 | A4b | partial, picker, preview and attachment observed, publication unknown | phone observed |
| COMPOSE-3 | P1 | A4b | blocked, unproven picker | static |
| COMPOSE-4 | P1 | A4b | blocked, poll controls unproven | static |
| COMPOSE-7 | P1 | A4b | blocked, schedule confirmation unproven | static |
| COMPOSE-8 | P1 | A4b | partial, local text drafts only | phone observed |
| COMPOSE-9 | P1 | A4b | blocked, Post all unproven | static |
| COMPOSE-10 | P0 | A4b | blocked, audience and reply selectors unproven | static |
| COMPOSE-11 | P0 | A4b | partial, reply visible, text quote confirmed, image quote unknown | phone observed |
| COMPOSE-12 | P1 | A4b | blocked, suggestions unproven | static |
| COMPOSE-13 | P0 | A4b | partial, pending editor, recovery incomplete | static |
| SEARCH-1 | P0 | A4d | partial, repeated people suggestions and recents verified, topics open | phone observed |
| SEARCH-2 | P0 | A4d | built, five populated tabs, result links partly unverified | phone observed |
| SEARCH-3 | P0 | A4d | partial, empty result evidence unverified | static |
| SEARCH-4 | P1 | A4d | blocked, filtered and saved search proof missing | static |
| EXPL-1 | P0 | A4d | partial, For you trends observed, category coverage unverified | phone observed |
| EXPL-2 | P0 | A4d | partial, retry and trend rows observed | phone observed |
| EXPL-3 | P1 | A4d | blocked, no feedback receipt | static |
| EXPL-4 | P1 | A4d | blocked, no location and preference evidence | static |
| NOTIF-1 | P0 | A4e | partial, All and Mentions, Verified redirects | phone observed |
| NOTIF-2 | P0 | A4e | built, loading, empty and Retry | phone observed |
| NOTIF-3 | P1 | A4e | partial, grouped links unproven, options absent | static |
| NOTIF-4 | P2 | A4e | not started | static |
| DM-1 | P0 | A4g | blocked, no unlocked session | static |
| DM-2 | P0 | A4g | blocked, no unlocked session | static |
| DM-3 | P0 | A4g | blocked, no unlocked session | static |
| DM-4 | P0 | A4g | blocked, no unlocked session | static |
| DM-5 | P0 | A4g | blocked, no unlocked session | static |
| DM-6 | P0 | A4g | blocked, no unlocked session | static |
| DM-7 | P1 | A4g | blocked, no unlocked session | static |
| DM-8 | P0 | A4g | partial, lock and disclosure only | WebView light and dim |
| DM-9 | P0 | A4g | blocked, no unlocked session | static |
| DM-10 | P1 | A4g | blocked, no unlocked session | static |
| DM-11 | P0 | A4g | gated, native lock and unavailable state | WebView lock only |
| PROF-1 | P0 | A4c | partial, header and counts | phone observed |
| PROF-2 | P0 | A4c | partial, Posts, tabs and explicit Media empty | phone observed |
| PROF-3 | P0 | A4c | partial, retry and state labels | static |
| PROF-4 | P0 | A4c | blocked, protected profile unproven | static |
| PROF-5 | P0 | A4c | blocked, controls unproven | static |
| PROF-6 | P1 | A4c | History and Likes | WebView light |
| PROF-7 | P1 | A4c | blocked, article source unproven | static |
| FOLLOW-1 | P0 | A4c | partial, Following observed, other lists unverified | phone observed |
| FOLLOW-2 | P0 | A4c | partial, follow and unfollow via Check | phone observed |
| FOLLOW-3 | P1 | A4c | blocked, empty and suggested rows unverified | static |
| EDIT-1 | P0 | A4c | partial, Bio saved and restored | phone observed |
| EDIT-2 | P1 | A4c | blocked, date control unproven | static |
| EDIT-3 | P0 | A4c | partial, Bio guards and readback | synthetic, phone observed |
| BOOK-1 | P0 | A4f | partial, loaded rows only | WebView light |
| LIST-1 | P0 | A4f | partial, links, timeline and empty Member of | WebView light |
| LIST-2 | P0 | A4f | blocked, ownership and membership unverified | static |
| LIST-3 | P1 | A4f | blocked, ownership and membership unverified | static |
| LIST-4 | P0 | A4f | blocked, ownership and membership unverified | static |
| COMM-1 | P0 | A4h | partial, suggested links | WebView light |
| COMM-2 | P0 | A4h | partial, timeline and members | WebView light |
| COMM-3 | P0 | A4h | blocked, rules and membership proof missing | static |
| COMM-4 | P0 | A4h | blocked, audience control unverified | static |
| SPACE-1 | P1 | A4h | blocked, live audio unavailable | static |
| SPACE-2 | P1 | A4h | read-only if observed | static |
| SPACE-3 | P1 | A4h | native unavailable screen | WebView light |
| GROK-1 | P0 | A4h | built | phone observed, partial |
| GROK-2 | P2 | A4h | drawer unavailable screen only | static |
| PREM-1 | P0 | A4h | tier reader unverified | static |
| PREM-2 | P1 | A4h | unavailable sections only | static |
| SAFE-1 | P0 | A4h | blocked, no verified control and receipt | static |
| SAFE-2 | P0 | A4h | blocked, no verified control and receipt | static |
| SAFE-3 | P1 | A4h | blocked, no verified control and receipt | static |
| SAFE-4 | P0 | A4h | blocked, no verified control and receipt | static |
| SET-1 | P0 | A4h | partial, root and search | WebView light |
| SET-2 | P0 | A4h | partial navigation, unverified controls | static |
| SET-3 | P1 | A4h | partial navigation, unverified controls | static |
| SET-4 | P0 | A4h | partial navigation, unverified controls | static |
| SET-5 | P0 | A4h | partial navigation, unverified controls | static |
| SET-6 | P1 | A4h | partial navigation, unverified controls | static |
| SET-7 | P1 | A4h | partial navigation, unverified controls | static |
| SET-8 | P1 | A4h | partial navigation, unverified controls | static |
| SET-9 | P1 | A4h | partial navigation, unverified controls | static |
| SET-10 | P0 | A4h | partial, appearance and accessibility | WebView three themes |
| SET-11 | P0 | A4h | partial, copy and share, no logout | static |
| SET-12 | P0 | A4h | partial, three accessibility switches | WebView contrast restored |
| SET-13 | P1 | A4h | ten disabled rows only | static |
| SET-14 | P1 | A4h | blocked, no receipt | static |
| AUTH-1 | P0 | A2b | partial, Home verified but sign-in return untested | phone observed |
| AUTH-2 | P0 | A2b | partial, profile navigation retained, live expiry and sign-in return blocked | synthetic, phone observed on re-entry |
| AUTH-3 | P0 | A2b | blocked, no native logout or live return | synthetic |
| AUTH-4 | P0 | A2b | partial, separate owner keys and journal, durable stores and second account unverified | synthetic, phone observed with one account |
| STATE-1 | P0 | A2c | built, integration blocked on owner | static |
| STATE-2 | P0 | A2c | built, integration blocked on owner | static |
| STATE-3 | P0 | A2c | built, integration blocked on owner | static |
| STATE-4 | P0 | A2c | built, integration blocked on owner | static |
| STATE-5 | P0 | A2d | blocked, no verified driver | synthetic |
| HAND-1 | P0 | A2e | built, return unverified | phone observed, cancel only |
| HAND-2 | P0 | A2e | blocked, incomplete protected path evidence | synthetic |
| HAND-3 | P0 | A2e | blocked, challenge during a write unverified | static |
| HAND-4 | P0 | A2e | built | static |
| FLOW-1 | P0 | A4b | not started | static |
| FLOW-2 | P0 | A4b | not started | static |
| FLOW-3 | P0 | A4b | not started | static |
| FLOW-4 | P0 | A4a | not started | static |
| FLOW-5 | P0 | A4c | not started | static |
| FLOW-6 | P0 | A4d | partial, results and Back, result opening unverified | phone observed |
| FLOW-7 | P0 | A4g | not started | static |
| FLOW-8 | P0 | A4c | not started | static |
| FLOW-9 | P0 | A4h | not started | static |
| FLOW-10 | P0 | A4h | not started | static |
| FLOW-11 | P0 | A2e | not started | static |
| Q1 | P0 | A5 | built, default Tap to play without site evidence | phone observed |
| Q2 | P0 | A5 | blocked, no worker or cold network proof | static |
| Q3 | P0 | A5 | built, inline play | phone observed |
| Q4 | P0 | A5 | no suggested feed or video carousels | static |
| Q5 | P0 | A5 | partial, shared tiles, Messages unavailable | static |
| Q6 | P1 | A5 | built, GIF playback unverified | static |
| Q7 | P1 | A5 | built, timeline filtering | static |
| Q8 | P1 | A5 | blocked, no settings backup yet | static |
| Q9 | P0 | A5 | unverified, no live audio surface | static |
| D1 | P0 | A7 | partial, long press, viewer and notice | phone observed |
| D2 | P0 | A7 | payload photo URL | phone observed |
| D3 | P0 | A7 | quality options and size unknown | phone observed |
| D4 | P0 | A7 | one tap per file | phone observed |
| D5 | P0 | A7 | gallery save, no Open | phone observed |
| D6 | P0 | A7 | partial, progress and saved, cancel race | phone observed |
| D7 | P1 | A7 | unknown network prompt | phone observed |
| D8 | P1 | A7 | metadata unavailable disclosure | phone observed |
| D9 | P2 | A7 | MP4 only, no GIF encoder | static |
| D10 | P0 | A7 | unavailable without file | static |
| L1 | P0 | A7 | built, create and delete observed, rename and reorder unverified | phone observed |
| L2 | P0 | A7 | built, All and Unfiled counts | phone observed |
| L3 | P0 | A7 | partial, File separate, X toggle integration unverified | phone observed |
| L4 | P0 | A7 | built, inline create and selection | phone observed |
| L5 | P0 | A7 | partial, six unfiled copies removed with notes, zero remaining | phone observed |
| L6 | P0 | A7 | local service only, no remote sync | phone observed |
| L7 | P0 | A7 | bounded search text and folder matches | phone observed |
| L8 | P0 | A7 | partial, five imported, paused without false completion | phone observed |
| L9 | P1 | A7 | built, note persisted | phone observed |
| L10 | P2 | A7 | blocked, flat service | static |
| L11 | P0 | A7 | built, folder removal preserved copy | phone observed |
| ARCH-1 | P0 | A7 | create-only text snapshot with source, time and namespace | phone observed and synthetic |
| E1 | P0 | A7 | partial, preview and file save for one chat | phone observed |
| E2 | P0 | A7 | Links, Markdown, CSV | synthetic |
| E3 | P0 | A7 | partial, JSON saved, no chats or live flags | phone observed |
| E4 | P0 | A7 | blocked, PNG cards absent | static |
| E5 | P1 | A7 | partial, text Markdown only | synthetic |
| E6 | P0 | A7 | partial, Markdown and JSON saved in Light, PDF unavailable | phone observed |
| E7 | P1 | A7 | blocked, answer image cards absent | static |
| E8 | P0 | A7 | partial, foreground transfer and cancel, no archive | phone observed |
| E9 | P0 | A7 | blocked, no image cards | static |
| E10 | P0 | A7 | saved copy status, no live overlay | synthetic |
| E11 | P1 | A7 | blocked, no background jobs | static |
| A1 | P0 | A8 | partial, provider list and native OpenAI key entry in Light | phone observed |
| A2 | P0 | A8 | partial, native entry and replacement, default model | phone observed |
| A3 | P0 | A8 | partial, sample refusal for Pangram | phone observed |
| A4 | P0 | A8 | built, connection and storage journeys unverified | static |
| A5 | P0 | A8 | built, connection and storage journeys unverified | static |
| A6 | P0 | A8 | built, connection and storage journeys unverified | static |
| A7 | P1 | A8 | partial, optional blended rates and reported tokens only | synthetic |
| A8 | P1 | A8 | partial, optional blended rates and reported tokens only | synthetic |
| A9 | P0 | A8 | partial, both test providers returned to Add, retention on removal unverified | phone observed |
| A10 | P0 | A8 | built, connection and storage journeys unverified | static |
| C1 | P0 | A8 | partial, generic question and Stop, successful answers unverified | phone observed |
| C2 | P0 | A8 | partial, empty and populated Recents | phone observed |
| C3 | P0 | A8 | partial, generated titles and confirmed deletion in Light | phone observed |
| C4 | P0 | A8 | partial, link validation and Keep picker, fresh act landing unverified | synthetic |
| C5 | P1 | A8 | blocked, images and notifications unavailable | static |
| C6 | P1 | A8 | partial, two questions survived restart, sync unavailable | phone observed |
| C7 | P1 | A8 | built, connection and storage journeys unverified | static |
| C8 | P0 | A8 | built, no remote tools or actions | static |
| K1 | P0 | A8 | partial, opened post exposed Ask | phone observed |
| K2 | P0 | A8 | partial, prompt to review, transmission unverified | phone observed |
| K3 | P0 | A8 | partial, local chat and pill, device journeys unverified | static |
| K4 | P0 | A8 | partial, review each send, selectable replies, no images | static |
| K5 | P0 | A8 | partial, thinking and failed pill across themes | phone observed |
| K6 | P0 | A8 | partial, failure sheet and provider settings | phone observed |
| K7 | P0 | A8 | partial, attributed copies, phone landing unverified | static |
| K8 | P0 | A8 | partial, local chat and pill, device journeys unverified | static |
| K9 | P0 | A8 | partial, recovery and partition cancellation exercised | synthetic |
| K10 | P1 | A8 | built, remembered Stay mode | static |
| K11 | P1 | A8 | built, phone acceptance pending | static |
| K12 | P2 | A8 | blocked, images and notifications unavailable | static |
| K13 | P1 | A8 | partial, manual queue and one retry, lifecycle unverified | synthetic |
| PILL-1 | P0 | A8 | partial, thinking and refusal pill, sheet to settings in Light | phone observed |
| V1 | P0 | A8f | partial, native setup and sample refusal, quota unverified | phone observed |
| V2 | P0 | A8f | built, bounded author context and local results | synthetic |
| V3 | P0 | A8f | built, bounded author context and local results | synthetic |
| V4 | P0 | A8f | built, bounded author context and local results | synthetic |
| V5 | P0 | A8f | built, bounded author context and local results | synthetic |
| V6 | P0 | A8f | built, bounded author context and local results | synthetic |
| V7 | P1 | A8f | built, bounded author context and local results | synthetic |
| V8 | P0 | A8f | built, bounded author context and local results | synthetic |
| V9 | P1 | A8f | built, explicit JSON inclusion for matching single posts | synthetic |
| V10 | P2 | A8f | blocked, explicit transmission only | static |
| V11 | P2 | A8f | built, bounded author context and local results | synthetic |
| PRIV-1 | P0 | A8 | built, locked actions and first three hints | static |
| PRIV-2 | P0 | A8 | built, media and folder holds | static |
| PRIV-3 | P0 | A8 | partial, question review and named destination | phone observed |
| PRIV-4 | P0 | A8 | built, connection and storage journeys unverified | static |
| SETUP-1 | P0 | A8 | partial, Home invitation and setup choices in Light | phone observed |
| SETUP-2 | P0 | A8 | built, phone acceptance pending | static |
| AISET-1 | P0 | A8 | partial, provider, prompts, usage, Keep and local settings | static |
| AISET-2 | P0 | A8 | partial, provider, prompts, usage, Keep and local settings | static |
| STATS-1 | P1 | A9 | partial, local counts screen in Light | phone observed |
| SUG-1 | P1 | A9 | partial, preference and destination, inference unverified | phone observed |
| SEM-1 | P1 | A9 | deferred, no meaning index | static |
| ASKF-1 | P1 | A9 | partial, selected Keep copies and loaded reply digest | static |
| DIG-1 | P1 | A9 | partial, loaded fields and posts only, no since-last-open cursor | static |
| BRIEF-1 | P2 | A9 | partial, loaded fields and posts only, no since-last-open cursor | static |
| VTT-1 | P2 | A9 | blocked, no verified caption track | static |
| ACARD-1 | P2 | A9 | partial, loaded fields and posts only, no since-last-open cursor | static |
| PMUTE-1 | P2 | A9 | partial, reviewed, saved and removed a local phrase | phone observed |
| DRAFT-1 | P3 | A9 | built, user review required | static |

## Current work and verification

| Item | Status | Evidence |
| --- | --- | --- |
| Official app inventory | done | Device, the official app, 2026-12-15 |
| Platform and site brief | done | Static reading of the platform code and the 0.6.0 records |
| PRD and designs, parity and AI-native | done, reviewed | Static: id and tag checks |
| Review of the PRD, designs and these notes | done | `review-prd-designs-notes.md`, 25 findings and 11 answers |
| Review findings applied to the PRD, designs and these notes | done, not re-reviewed | Static: id and tag checks after the change |
| A0 census | Partial, stopped at GeckoView sign-in | WebView route and control samples below. No live write receipt. |
| Implementation plan | written, in review | Stages A0 to A9 follow "Order of work" above; platform steps: detection flags, G1, G2, G4, G3, G6, G9, G11, G7, G12, reader-archive guidance. Bookmarks servelet changes for remote sync and sub-folders are not in this build |
| Other screens and writes | planned or blocked | See Requirements |
| S0 diagnostics shell | Verified on phone | Revision 21 stalled at Opening X. Revision 22 reported first layout, displayed diagnostics and listed enabled capabilities on tap. Normal build excludes the marker. |
| A1 routing and scaffold | Built | Static checks passed. Revision 28 opened the native unavailable page on the signed-out redirect. |
| A2a shell | Partial | Revisions 29–31. Home, Chat, Explore, Android Back, appearance, drawer, three palettes and Dim reopen observed. Badges, profile, scrolling, system bars and full route matrix unverified. |
| A2b account | Home verified, live sign-out and return: not verified, needs the developer | Revisions 54–55 on Android 11. Accounts showed verified in Light, Dim and Lights out. Explore and Back from Settings cleared the old lease on document replacement and Home verified again. Sign-out, second account and GeckoView signed-in checks remain open. Synthetic checks covered conflicting handles, invalid bootstrap ids, sign-out and cancellation. |
| A2c feeds | Components built, integration blocked | Synthetic merge checks and phone appearance preview. No verified private timeline, scroll timing or end proof. |
| A2d recovery | Contract built, no live driver | Revision 54 locked recovery after loading X Settings. Revision 55 keeps Appearance and Unconfirmed actions local over Home. The empty journal opened in System (light), Dim and Lights out. Back returned through Settings to Home. No pending record or restart verified live. |
| A2e hand-off | Partial | Revisions 37 and 38. Cancel and Android Back closed the sign-in confirmation. Synthetic matching reached 108 registered paths. No credentials entered or live challenge tested. |
| A2 controls | Built | Revision 39 showed the selected theme in Settings, opened locked recovery, and returned via Back. Other row variants static only. |


### A3a · Home and post reads

WebView 56–67. Both tabs returned distinct feeds. Home, post, replies, Back and appearance exercised across Light, Dim and Lights out, with matching status bars. The first selection had raced the account dialog. Waiting for its dismissal fixed cold selection. Check, typecheck and build passed (114482 and 33521 gzip bytes). No live writes. No usable screen.shown series in this shell. Paint, idle, fling and cold-open budgets remain unverified.

Unverified live: load-more, refresh, incoming pill, restoration at depth, unavailable posts, long text expansion, media variants, notes, polls, entity routing, signed-in GeckoView. Pinned tabs, feedback, sorts, engagement lists, edit history, voting, translation, extra reply controls and profile header remain open. Do not infer identity on a directly loaded thread without proof.


### A3b · Like and recovery

WebView revisions 68–76. Applet check, typecheck and build passed. UI 116193 bytes gzip, page 34372. Synthetic with no site connection: injected loss before activation persisted unknown, the same event was rejected, Check settled without activation. Live actions on 2026-12-15 IST, each a separate tap:

- 07:39:30 Home Like blocked before dispatch by the host grant check. Later Check showed off.
- 07:41:28 Home Like returned FavoriteTweet. Unknown until Check verified Liked. 07:51:04 Undo on the same post returned unknown. Check verified off.
- 07:53:55 Home Like on another post matched FavoriteTweet, inverse control, fresh post and same viewer. 07:54:18 Home Unlike on that post changed its control but no matching acknowledgement arrived. Check at 07:54:42 verified off.

No outstanding test Like. Offline, official-app comparison, other themes for live submission, signed-in GeckoView and direct unlike mutation acknowledgement remain unverified.


### A4a · Post actions

Applet check, typecheck and normal build passed. Revision 78 installed (117270 and 34732 gzip bytes). Synthetic isolation check kept two fields and two viewer leases separate. Phone: WebView 77–78. Opened Share, More and Repost across the three palettes, Quote preview in Light and Lights out, and cancelled the Android share flow without a recipient. Restored System and checked that recovery was empty. Live actions on a Following post, 2026-12-15 IST:

- 07:58:53 Bookmark from Share and 07:59:18 Remove bookmark from the row both matched the acknowledgement, changed control and verified re-read.
- 08:00:17 Repost and 08:01:09 Undo repost returned unknown. Separate read-only Checks at 08:00:42 and 08:01:29 verified each result. No outstanding change.

A4a gaps: the More sheet exposes unavailable rows for unproven controls. No moderation, account or own-post actions submitted. Quote and reply show their target only. Sending, copy fallback, History destination and action parity on other engines remain unverified. No independent official-app comparison. A floating button covered one low Share target during verification. Hide it with the chrome on downward scroll.

Development log sample across the last Like pair and A4a: 12 locate calls median 3.5 ms, worst 22 ms. Six activation calls including timeouts median 4638 ms, worst 7501 ms. Twelve state reads median 2 ms, worst 5 ms. One scroll sample with no over-50 ms frames. 45 long frame events, median 74 ms and worst 153 ms. These are command and log timings. Tap to paint, response to paint, idle, sustained fling, twenty cold starts and the per-journey screen.shown series remain unverified.


### verify inverse controls in a fresh document and reduce list layout work

Use the changed action button to start an independent read in a new document for Unlike and both repost directions. Require the exact post state and viewer before settling. Missing proof leaves Check. Keep exact scroll memory, move list updates to one third of a viewport, use observer dimensions and stop animating layout margins. Hide the floating button while scrolling down.

Check, typecheck and build passed. WebView revision 79, UI 117348 and page 34763 bytes gzip. Following, 2026-12-15 IST, same test target throughout. Like 08:14:17 needed Check (08:14:44 confirmed on). Unlike 08:14:58, Repost 08:15:32 and Undo repost 08:16:13 each confirmed automatically with inverse and fresh state. Both left off. System light only. Other themes, official app and lost receipt not rechecked. Signed-in GeckoView, second account and sign-out and return not verified, needs the developer.

One four-fling Home sample per build with different live rows. Revision 78 had 10/31 frames over 50 ms, worst 134 ms. Revision 79 had 4/61, worst 102 ms. Opening the first post produced one long frame of 83 ms before and three of 70, 58 and 58 ms after. The earlier 45 events spanned multiple interactions. Sheet taps still forced 29–36 ms layout. No sustained or cold-start budget claim.


### gate post options and extra replies on site controls

Match the author and status link before opening More. Prepare Block only as far as its dialog. Gate delete and pin on the owner's menu and a second confirmation, and require a target-matched response. Read extra reply choices from the thread. Remove the computed-style read during screen changes.

Check, typecheck and build passed. Revision 82 installed, 118523 UI and 35957 page bytes gzip. WebView revisions 80–81 exposed Mute, Block and Report in More. System light, Dim and Lights out opened the sheet and System was restored. Report opened /i/safety/report_story_start in the native unavailable screen. Back restored Home. Report disabled in 82 pending a proven reason reader. No live writes. No screenshot parity claim. Block preparation, owner controls, independent pin readback and extra replies unverified. Mute, feedback, reply sort, engagement lists and edit history remain blocked.


### add owner-checked editor, local drafts and attachment previews

Open an editor in the verified action document. Keep draft text per account, release picker handles, and compare a single submission against the returned author, content, parent, quote and media count. Unknown outcomes remain in recovery. Drafts save text locally only.

Check, typecheck and build passed, revision 87 installed, UI 121654 and page 37006 gzip bytes. Synthetic DOM checks covered the viewer, changed text, wrong reply parent and a matching plain receipt. WebView 83–87: verified one textarea and one Post button in the same document, typed locally, saved a draft, reopened it after install, deleted it and observed the empty state. Opened the composer in System light, Dim and Lights out and restored System. No pixel comparison. At 08:32:55 IST the attempted Post tap opened the host menu. No fill or submission command observed. A second tap was refused by approval review and never dispatched. Reserved the shell corner. No confirmed live post, reply, quote or deletion. Media upload, poll, threads, audience, reply settings, scheduling and recovery after document retirement remain unverified or blocked.


### render account headers, post tabs and guarded profile actions

Scope profile data and positions by viewer, handle and tab. Project X’s profile response and filter unrelated posts. Limit relationship controls to the header before the counts. Bio checks the original field before filling and requires a response with the correct owner and value.

Check, typecheck and build passed. Revision 91 installed, 124146 UI and 39732 page bytes gzip. Synthetic route isolation, stale Bio, wrong target and matching response passed. WebView 88–91 opened own profile with counts and posts, More with Delete and Pin (cancelled), Bio with unchanged Save disabled, Following and Back. The test post text was absent from the visible own rows. Following showed Retry instead of accounts. Profile opened in System light, Dim and Lights out, then System restored. No pixel comparison or live write. Follow, unfollow and Bio save remain unverified. Other edit fields, profile states, History and Articles remain open.


### project live trends, account recents and tabbed results

Read nested trend placements in Explore. Coalesce suggestions and require the response query to match the site field and the current local text. Keep twenty searches per viewer with Clear all. Use the post window and separate people and list feeds. Preserve the custom screen during account checks.

Check, typecheck and build passed. Revision 94 installed, 126032 UI and 42062 page bytes gzip. Synthetic Unicode encoding and tab isolation passed. WebView 92–94: initial Explore timed out before the timeline reader. For you then showed trends. Search opened in System light, Dim and Lights out. Verified live people suggestions for a new query. A repeated query did not always refresh suggestions. Submitted search showed Top, Latest and People. Media and Lists populated in 94. Back returned to Explore. The recent survived install and Clear all restored empty. Restored System. No X writes. Individual Explore categories, topic suggestions, empty results, filters, saved searches, trend actions, settings and full theme comparisons remain unverified.


### read accounts from relationship rows

Use the selected tab route instead of English tab copy. Match one handle to its profile link and skip ambiguous cells without a matching link. Construct the profile destination from that handle and request in-page history navigation.

Check, typecheck, build and install passed. Revision 97, UI 126047 and page 42171 gzip bytes. Synthetic row checks excluded navigation, ambiguous names and extra mentions. WebView System light showed Following rows in 96 and 97. Opening a row lost viewer proof in 96. In 97 Posts appeared selected on the target. Android Back briefly showed Following before account verification failed. The visible controls differed from native controls during this transition, so native-only presentation is unverified. Return Home recovered the feed. Keep the viewer gate. Other lists, dark themes for this journey and relationship changes remain unverified. No live write.

### retain viewer scope through profile navigation

A missing menu and a temporary watch gap no longer revoke the session. Replacement documents can scope reads to the verified session. Site writes still need local viewer proof. Check, typecheck, build and install passed. Revision 99 gzip bytes 125988 UI and 42211 page. Synthetic watch gaps, document replacement, sign-out, change and conflicting id passed. WebView System light revision 98 lost verification on opening a Following row. Revision 99 showed the profile posts and Android Back restored Following. Header avatar and counts missing on the other profile. No matching new test post on own visible rows and no live writes. Dark variants unverified. Live sign-out and return, second account and signed-in GeckoView not verified, needs the developer.

### verify Like through the fresh post and viewer

Check, typecheck, build and install passed. Revision 100 gzip bytes 125983 UI and 42207 page. WebView System light on 2026-12-15 IST. At 09:17:02 Like on a Home post showed the inverse. The new document matched at 09:17:06. At 09:17:23 Unlike on the same post showed the inverse and matched at 09:17:27. Neither had a mutation acknowledgement at the inverse control. No manual Check, no replay, left off. The inverse only starts the independent read. Dark themes, lost receipt and official app comparison not rechecked.

### open targeted drafts and wait for attached media

Skip the dismissed sheet guard when opening a targeted editor. Check media previews and the enabled control, keep an uncertain draft locked, and accept additional receipt fields. Seed only the focal post while X replaces the profile. Try an independent deletion read after both clicks. Check, typecheck, build and install passed. Revision 104 gzip bytes 126131 UI and 42358 page. WebView System light, 2026-12-15 IST. 09:18:27 plain Post confirmed and visible. 09:21:33 Reply once, receipt unknown, visible in the thread. 09:23:47 Delete reply once, receipt unknown, fresh thread showed zero replies. 09:25:13 quote preparation with test PNG attached but no dispatch. 09:27:16 new quote with test PNG, attachment observed, submission unknown. Absent on fresh Posts and Replies, Media errored. No replay. 09:29:23 Delete original once, receipt unknown, fresh profile back to prior rows. Unknown journal rows remain. Automatic deletion read and alternate receipt fields need verification. No dark theme or official app comparison.

### refresh saved bios and reconcile relationship receipts

Check, typecheck, build and install passed. Revision 107 gzip bytes 126260 UI and 42563 page. WebView System light on 2026-12-15 IST. 09:31:12 temporary Bio edit matched. Stale cached Bio and double Back fixed. Fresh profile showed the edit. 09:32:58 restoration matched and returned to the original profile. Read relationship controls before profile tabs with matching identity. 09:34:33 Follow timed out, Check at 09:35:19 and fresh profile confirmed Following. 09:36:12 Unfollow stopped at an unconsumed host receipt without invoking the command. Check confirmed no change. Reconcile host receipts after exact readback, including deletion. 09:39:39 Unfollow reached X after fresh readback, timed out, Check at 09:40:01 confirmed Follow. No pending change to Bio or relationship. Automatic relationship receipts and dark theme comparisons unverified.

### keep row observers and isolate scrolling from shell renders

Reuse the row observer across virtual windows, contain layout and paint, reuse date formatting and change chrome visibility without rendering the shell on scroll. Check, typecheck, build and install passed. WebView System light revision 108 gzip bytes 126365 UI and 42563 page. Two four-fling Home samples, alternating direction, 500 ms pause. 1/190 over 50 ms, max 84 ms, then 2/192 max 100 ms. The second sample included 81 and 62 ms long frames with zero attributed scripts and 0 and 1 ms layout. One Home to post transition logged a 61 ms event listener frame with 3 ms forced layout at +125 ms. Back returned Home. Budgets failed. The log cannot attribute the remaining gaps to a particular process. No screen.shown events from this shell, no ten-run paint or cold series, no dark comparison. Different rows prevent a controlled comparison. No live writes.

### keep exact suggestion matches across repeated input

The entry cleared its only result on every edit, even when an identical value would produce no feed update. Read the initial bound snapshot and reuse at most twelve exact query matches for two minutes in the current viewer lease. Late values update only their own key. No durable suggestion storage. Check, typecheck, build and install passed. Revision 109 gzip bytes 126468 UI and 42563 page. WebView System light returned matching people, then the same results after clear and retype. Topic suggestions, dark themes and website cache behavior not verified. No live writes.

### read selected notification tabs and linked people

A4e. Subscribe only after opening Notifications. Project linked rows, grouped handles and explicit empty headings through scoped virtual lists. Check, typecheck, build and install passed, revision 111 gzip bytes 127194 UI and 43280 page. Synthetic tab isolation passed. WebView 09:45–09:48 IST, opening Notifications may mark items read. All showed an author link in System light, Dim and Lights out, then restored System. Compared header and tabs to the frames. Body text missing on the live row. Mentions reached Retry in 110 and explicit empty in 111. Verified returned to All twice. Grouped people, unread state and row options unverified, no badge or push support. No explicit site writes.

### show saved posts, likes and linked List timelines

A4f partial. Applet check, typecheck, build and dev install passed, revision 118, gzip UI/page 127998/43962 bytes. WebView System light showed saved posts and Likes on separate icon tabs, linked List names with counts running together, a List timeline, Back and Member of retry. A long default watch id crashed the membership screen during development. Explicit shorter watch ids fixed it. Never reuse suggested links underneath a membership dialog. Search covers loaded rows only. Folders, Clear all, ownership and pin status, memberships, people, List creation and management are unverified or missing. No reliable owned record, post-create readback or delete target was established, so no List writes. No dark comparison or new synthetic test in this stage.

### recognize X passcode recovery and guard locked routes

A4g census gate. Applet check, typecheck, build and install passed, revision 120, gzip UI/page 128408/44128 bytes. WebView redirected Messages to /i/chat/pin/recovery. Added the exact route to protected steps. System light showed the native lock, disclosure and Cancel. Cancel returned Home with a transient retry. Dim showed the lock. Hardware Back exited the applet during the theme sequence, Lights out unverified. No website opened, no credentials handled, no messages sent. DM-1–7 and DM-9–10 remain blocked individually pending an unlocked census. No inbox, conversation, requests or send simulation. DM-8 unlock and lock recurrence not verified, needs the developer. No new synthetic test.

### browse Communities and verify accessibility changes

A4h partial. Applet check, typecheck, build, install passed. Revision 125 gzip UI/page 131461/45156 bytes. Synthetic section isolation, invalid path exclusions and watch lengths passed. WebView light showed suggestions, a Community timeline, members and the Calls gap. About still showed a skeleton during the check. No community writes. Compared Settings order with S-set-root and corrected it. Search returned the matching privacy row. Accessibility showed three switches in light, Dim and Lights out, restored System. Local erase covers recent searches and drafts only, leaves the action journal intact and was not run.

Live writes on 2026-12-15 IST. 10:12 Increase color contrast on, direct reload showed On but lacked independent viewer proof. 10:13 verified visit showed On, journal check only. 10:13:43 restored Off, reload showed Off. 10:14 new verified visit showed Off and confirmed the receipt. No replay. Direct Settings reload hides the account menu, so writes remain disabled until viewer verification returns. No other settings writes. No logout, erase, credential step, payment, report or block. Live sign-out and return, second account and signed-in GeckoView not verified, needs the developer.

Missing or unproven: joined feed, Community filters, rules and membership, Premium tiers, Creator Studio features, complete account, security, privacy and notification values and changes, safety flows and logout. Only the three named accessibility switches have guarded write paths. Read-only projections and native unavailable states cover other destinations. Full frame comparisons and the complete theme matrix remain outstanding.

### isolate Media and open the original post from quote recovery

- Goal. Check the uncertain image quote without replay.
- Changes. Remount timelines per filter. Read media placements and grid links. Recognize X’s Videos heading on /media and the explicit missing page. Recovery opens the original post without submitting.
- Evidence. WebView light showed zero photos and videos, the earlier target said the page does not exist. The image quote remains unknown. At 10:30 IST on 15 December a new text quote of another test post was submitted once, matched, opened and independently seen on the profile. At 10:31 Delete was dispatched once, receipt unknown. No retry.
- Verification. Check, typecheck, build and install passed. Revision 129 including pending deletion changes, gzip UI/page 131266/45895 bytes. Media showed No media to show. Populated grid, dark themes and official app comparison unverified.

### check a deleted post in a fresh verified document

- Goal. Resolve uncertain own-post deletes without dispatching another write.
- Changes. Read X’s missing-page explanation across adjacent text nodes on the target URL and require no article. Verify the viewer again in the same document. Recognize additional mutation names and deletion status messages after a guarded confirmation.
- Decision. A missing article alone proves nothing. The journal checks the desired absence, not which client removed the post.
- Verification. Check, typecheck, build and install passed. Revision 132 gzip UI/page 131305/45979 bytes including membership work. WebView Check confirmed the 10:31, 09:29 and 09:23 deletions. No replay. Image quote and reply send receipts remain unknown. Automatic check immediately after dispatch, alternate mutations and pin unverified.

### read standalone membership pages and explicit empty results

- Goal. Replace Retry on a recognized empty Member of page.
- Changes. Require the membership heading and use the site’s dialog or main region. Recognize its explicit empty sentence and project it to the membership tab. Exclude the discovery surface and preserve errors when the site gives no evidence.
- Decision. A zero count of links never proves emptiness. No List write and no inferred ownership.
- Verification. Applet check, typecheck, build and install passed. WebView revision 130 showed the empty state and Back in System light, Dim and Lights out. Profile Media empty also passed all three. Restored System. Revision 132 gzip UI/page 131305/45979 bytes. Nonempty memberships and pixel comparison remain unverified.

### reuse date formatters and reduce virtual window updates

- Goal. Attribute Home stalls and cut work during flings.
- Changes. Request asynchronous image decoding, reuse short dates and shift the virtual window each half viewport. Ignore subpixel resize noise.
- Phone. WebView, four alternating flings 500 ms apart. Revision 133 rAF gaps above 50.5 ms 6/236 and 4/235, maxima 101/84 ms. Six of ten long animation frames had no attributed script, layout tails 0–2 ms, no feed merges or window messages. One 72 ms frame had 61 ms script. Post open 1/82, 67 ms max, 82 ms long frame with 43 ms event listener, two updates, 11 ms measured render and merge work.
- Limits. Revision 134 1/247 and 1/243, maxima 67/57 ms. Different content. Image load counts cannot prove decode time. Native bridge, GPU and scheduling unresolved. Budget missed. No ten-run series. Removed probes, check/typecheck/build/install passed, revision 135 UI/page 131321/45979 gzip bytes.

### play and save post media and add Quiet and browser handling

- Goal. View and save the selected attachment without leaving the applet.
- Changes. Validate MP4 variants, suppress referrers, support zoom, paging, native playback, quality, speed, account settings, gallery events and a separate Downloads fallback. Outside HTTPS links try the browser, with Copy and Share on failure.
- Phone. WebView revisions 136–139. Gallery confirmed photo and video saves. Image 1 to 2 of 3, swipe down, video play/pause controls, inline play with Off and Help Center unavailable observed. Media settings in Dim and Lights out, restored System and Tap to play. A late Cancel appeared to start another download. Separated controls, revision 139 showed 91% then Saved with no duplicate control. No X writes.
- Verification. Check, typecheck, build and install passed, UI/page 135678/46457 gzip bytes. No new synthetic run. Cancellation before completion, GIFs, zoom, full theme comparison, captions, suggested feed, browser launch and cold network isolation unverified. Hidden page logged repeated blocked video requests.

### Keep storage mapping

Use the bundled library service. Each verified handle owns x:<lowercase handle>, numeric viewers use x:id:<id>. One namespace per account. GET returns counts, namespace revision and up to 200 flat folders with eight colours or none. Use UUIDs, the complete folder-order endpoint, and revision checks for folder edits and deletes. A deleted folder removes membership only. No remote sync, tags or subfolders in the contract.

Use the post id as item id. PUT with null revision only on explicit filing, bookmark or import. An existing snapshot never changes. Source URL, saved time and namespace establish provenance. Keep text, author, date and media descriptions within 32 KiB, exclude flags, tokens, media addresses and HTML. Search text is bounded to 4096 bytes. Notes and membership use separate revision-checked endpoints, 280 code points and 20 folders. Batch changes are local, at most 100 items. Read in cursor pages capped at 192 KiB. Surface conflicts and refresh, never replay a write. Erase deletes this namespace by revision and clears its import checkpoint. Never initiate an X write from the library.

### file immutable local copies and export selected bookmarks

- Goal. File posts privately and keep them readable without a fresh site response.
- Changes. See decision-0025. Added the account library, folder picker, notes, search, multi-select, foreground History import with Stop, and export of loaded copies. Up to 500 for file preparation, 100 for batch edits. No remote sync, subfolders, PDF, PNG cards, archives or background jobs.
- Phone. WebView revisions 140–142. Created a folder, filed a post, added a note, saved JSON to Downloads, prepared Markdown. Imported five, paused without claiming completion. Deleting the test folder left six unfiled, still present after install. Opened Keep in System light, Dim and Lights out, restored System. Review blocked Share and removal of the six local copies. No X write.
- Checks. Applet check, typecheck, build and install passed. UI/page 143194/46457 gzip bytes. Synthetic snapshot size, identity, revoked access, ad rejection, CSV safety and format exclusions passed. Offline restart, full theme matrix, large imports, conflicts, account erase and combined X bookmark remain unverified.

### read post engagements and hidden replies from selected X views

- Goal. Open related lists without replacing a conversation with its quotes.
- Changes. Scope activity by post, viewer, selected tab or heading. Read articles and profile links from the current site view. Gate Likes by author handle and Last edited by version evidence. Offer inline retry for a failed thread expansion.
- Phone. WebView revision 147. System light Reposts showed profile rows, Quotes showed articles with Load more, Hidden replies showed explicit empty. Dim empty Quotes and Lights out empty Hidden replies. Back worked, restored System. No X writes.
- Checks. Applet check, typecheck, build and install passed, gzip UI/page 143964/47112 bytes. No new synthetic checks. Own Likes, edit history, nonempty hidden replies, pagination, expansion and full design comparisons unverified. Reply sorting remains absent.

### store account chats, messages and resumable jobs locally

Isolate by caller and account. Check revisions, page by key, and finish answers transactionally. Link shared sources individually because the CLI selects only one servelets directory. No test files created.

Health, applet check, typecheck and build passed. 13 in-memory calls covered isolation, duplicate creation, stale edits, partial recovery, search and erase. UI/page gzip 143825/46973 bytes. Installed revision 148. Two launch attempts stayed in Gallery. No device database journey.

### configure native provider bindings and request privacy

Use native key entry and confirmation. Changing custom hosts requires removal. A no-op cancellation checks debug availability when the normal flag is false. Log metadata is capped at 30 days, 500 entries or 30 KB. Preview belongs to each sending screen.

Servelet health, applet check, typecheck and build passed. UI/page gzip 147702/46973 bytes, revision 150 installed. Synthetic unavailable, origin validation and authentication refusal passed. Device remained in Gallery. Fake key entry, replacement, deletion, logs and consent unverified.

### preview selected post context and stream inert answers

Add the opened post’s locked action row and suggested questions. Always require preview confirmation because protection status may be unknown. Send text and attributed context only, never media credentials. Render the response as inert text and offer Stop.

Health, check, types and build passed. UI/page gzip 149822/46973 bytes, revision 151 installed. Character-split OpenAI and Anthropic events decoded, malformed and incomplete responses failed closed. T3 launch blocked phone verification including themes.

### checkpoint partial answers and require review before retry

Keep streams outside screens. Save changed text every 600 ms. Bind retries to the saved provider generation, model and account. Show the duplicate charge warning before retry. Cancellation during account teardown is best effort. Queue reads currently stop after at least 100 jobs.

Health, applet check, types and build passed. UI/page gzip 151425/46973 bytes, revision 152 installed. Synthetic offline, midstream network loss, checkpoint, explicit recovery and atomic finish passed with the compiled module. Phone launch blocked. Account switch and retirement not verified, needs the developer.

### open recent chats and export attributed conversations

Add virtual Recents, title and text search, pinned chats, rename and deletion, Keep attachments, follow-ups, code blocks, answer pill and export. First 50 Keep items and 20 recent messages for context. No pasted link retrieval, full Markdown, PDF, image attachment or remote sync.

Servelet health, applet check, types and build passed. UI/page gzip 154011/46973 bytes. Revision 153 installed. Synthetic JSON excluded binding metadata. Markdown preserved attribution and escaped image syntax. T3 launch blocked phone checks including visual comparison and file delivery.

### review and cache private Pangram writing estimates

Require review every time. Allow GET under the same task path for the asynchronous result. Use a 50-word floor and classify fractions conservatively, marking assisted and heterogeneous text Mixed. Cache 120 scoped hashes. No automatic sends or sharing.

Health, check, types and build passed. UI/page gzip 155608/46973 bytes, revision 154 installed. Synthetic task creation, status retrieval, 49/50 words, malformed classification and edit invalidation passed. T3 launch blocked phone verification. Real quota and classification remain unverified.

### offer optional setup, private counters and saved post questions

Offer setup over the Home list without blocking Home navigation. Keep counts on this phone. Show unavailable measurements honestly. Allow custom suggested prompts, up to 50 selected saved copies and loaded reply questions. Cap sizes still apply.

Health, check, types and build passed. UI/page gzip 157231/46973 bytes. Installed revision 155. Synthetic concurrent increments stayed separate across accounts. Device launch blocked. Themes, 200% text, reduced motion, cold starts, response timing and cleanup remain unverified.

### cancel every unfinished job for a revoked binding

Replace first-page cleanup with one transaction. Account departure cancels unfinished jobs across the entire partition. Provider replacement or removal cancels only the old binding. Explicit stop clears partial display. Bound the foreground wait even if a terminal event is lost.

Health, applet check, typecheck and build passed. UI/page gzip 157227/46973 bytes, revision 156 installed. 90 synthetic calls passed including a 66-job partition, paging, provider-specific cancellation, isolation and rejected late checkpoint. Account transition on the phone remains unverified.

### review folder suggestions, local mutes and contextual questions

Review exact content, remove individual attachments and send explicitly. Folder suggestions accept only valid list numbers and require a tap. Local mute phrases are parsed on-device. The draft reader leaves the composer intact. The Following brief covers up to 30 loaded posts.

Health, check, types and build passed, UI/page gzip 159250/46973 bytes. Revision 158 installed. Prior parser checks cover the shared transport. T3 launch blocked the device journeys. No caption extraction or generated answer quality verified.

### watch answers in place and warn about estimated spend

Remember Stay in account preferences. Display the matching job only. Estimate spend using a reader-supplied blended rate per million tokens and reported usage. Warn at 80% and when the estimate using request bytes plus 4096 tokens approaches the limit. Block provider sends at the recorded limit until it is raised, removed or the month changes. Reset monthly totals at UTC month changes. Responses without token data remain excluded.

Health, applet check, types and build passed. UI/page gzip 160226/46973 bytes, revision 159 installed. Synthetic near-limit, month rollover, streamed token totals and split events passed. T3 launch blocked phone journeys and typography checks.

### match early provider responses and retain the selected answer

Buffer a bounded set of callbacks during the host acknowledgement. Replay only the matching request’s callbacks in order. Lock an expanded pill to its answer. Permit per-question model selection, clear abandoned attachment choices and document setup and limitations. Format AI modules.

Health, applet check, typecheck and build passed. Revision 161 installed, UI/page gzip 160431/46973 bytes. Synthetic early 401 and interleaved stream passed with payload-free metadata. T3 launch blocked phone checks.

### attach exact X post links and opt in to private result export

Accept exact post links, discard URL extras and require the target post in a fresh matched act document. Share the existing nonpersistent feed reader. Limit link selection to ten. Include a private Check result only when selected for a JSON export and its scoped content hash matches.

Health, applet check, typecheck and build passed. Revision 162 installed, UI/page gzip 161417/46973 bytes. Synthetic post links accepted, DMs and unrelated routes rejected. Synthetic JSON included a private estimate only when selected. Phone launch blocked live landing and file delivery.

### virtualize conversation history and preserve saved copy times

Reuse the measured list for conversations and bound position memory to 16 threads per lease. Account for prepended rows. Keep follow-up controls outside the scroll viewport. Record snapshot time on explicit attachment and omit it from provider payloads. Disable short single-post checks separately from thread review.

Health, applet check, types and build passed. Installed revision 163. CLI gzip 161760/46973 bytes, Node gzip 161969/47112 bytes. Repeated 90 Wasm calls, synthetic recovery, early refusal, parser, link, Check, export and metadata exclusion checks passed. Device launch blocked visual and performance acceptance.

### Refusal recovery on Android 11

Revisions 163–166, Light. Hacklet listed chats and library. Chat showed empty Recents before setup. Native entry identified the provider and destination. A dummy key produced a refusal after explicit review. Saved questions and retry counts survived relaunch. A failed request no longer reads as an interruption. The floating answer dialog now accepts taps and opened provider settings. Successful answers, interrupted streaming and offline behavior remain unverified. Applet check, types, build and install passed, foreground and page JavaScript gzip 161844 and 46973 bytes.

### fix/(chat): leave the conversation after confirmed deletion

- Goal. Return to Recents after deleting a conversation.
- Changes. Unmount the confirmation before asking the router to go back. Otherwise its leave guard consumes Back and leaves deleted text visible.
- Decisions. Preserve the caller and existing confirmation. Only pop after the service accepts deletion.
- Verification. Revision 166 kept the deleted thread onscreen. Revision 167 returned directly to empty Recents after deleting the remaining test chat. Android reported both Markdown and JSON saves for a generic conversation on revision 166. Applet check, types, build and install passed. JavaScript gzip 161857 and 46973 bytes. No assistant answer verified.

### fix/(export): describe chat files separately from Keep copies

- Goal. Explain what a chat file contains and avoid reporting the previous format’s result.
- Changes. Use a singular heading for one chat and a count for several. Describe conversation text and links separately from the Keep limit. Clear status on format change.
- Decisions. Keep PDF and image card limitations explicit. E6 covers transcript files. E7 remains blocked.
- Verification. Revision 168, Light. Stopped a generic request, opened its chat, prepared Markdown, cancelled in Android, switched to JSON and verified the preview changed and the old status disappeared. Deleted the chat and removed the dummy provider. Applet check, typecheck, build and install passed. JavaScript gzip 161916 and 46973 bytes, combined foreground script and CSS gzip 169943 bytes.

#### Phone evidence across revisions 163–168

Light, Dim and Lights out reached provider settings, setup, stats, local mute controls, review, refusal pill and sheet, conversation, export preparation and confirmed deletion. Light also covered native key entry, replacement, removal, retry warning and limit, restart persistence, Stop, Android save of Markdown and JSON, a local phrase saved and removed, and six unfiled copies removed with notes. Pangram rejected a sample in Light and Lights out. Dim reached the sample test. Suggestion preference toggled on and off. Post Ask stopped at review. A short post disabled Check. No private post was sent.

Light regression reached both Home timelines, post detail, reply confirmation cancelled, profile Posts, Replies and Media, Explore and search results, notification tabs, History Bookmarks, Lists, Messages unlock disclosure cancelled, Communities, settings, video viewer, Quiet, Keep and Chat. No live X writes. The Android file picker offered no delete action for a saved export. Device exports remain. No proof of full visual parity, startup or frame budgets, every tab’s data, offline recovery, folder inference, live post transmission, successful answers or real-key behavior.

## Implementation review verification

2026-12-15 · 🦉 x-applet-rebuild. See [resolution](review-implementation.md#resolution) for the finding-to-commit map. This entry supersedes the earlier dual Keep namespace and inherited read behavior. Numeric partitions only. Decision 0027 explains why old handle-only test records remain inaccessible. The lease holds the handle mapping. A newly opened document must independently identify its viewer. Home reads X’s own profile timeline in the lazy context when only the account handle is available. A missing proof can leave that route unavailable. Opening a profile and going Back must preserve the current account without assigning a new document to it by default.

**Static.** Checks, typecheck and build passed using the workspace Hacklet copy. The final normal bundle is 163653 foreground JS, 8228 CSS and 48212 page JS bytes gzip, within 350 KiB UI and 100 KiB page. Chats check built the Wasm and passed health. There are no supplied chats check cases. The SDK exposes method, URL, status and response body, with no request body. A POST cursor therefore cannot be inferred from a missing URL parameter. The prior composer compared raw strings, so CRLF and LF or canonically equivalent characters could differ. A10 normalizes only those equivalents. Mention and emoji behavior on X remains unproven. B23 had fixed defaults despite an existing model discovery path. No provider retirement is assumed. The outbound manifest supports prefixes and a shared method list. The sender enforces exact method and path combinations. Search flags promoted entries as ads and preserves the flag across document updates.

**Synthetic.** In-memory probes exercised Home POST merges, delayed owner, pending eviction, pinned entries, promoted search placements and duplicates, overlapping out-of-order Like acknowledgements, a bare acknowledgement and revoked viewer, malformed stream events, UTF-8 truncation, export with malformed snapshots and unsafe links. A simulated intermediate checkpoint failure and first final-save failure recovered with one provider request. A throwaway Wasm database had 55 chats. Removing the last row of the first 50 left all five on the next page. A duplicate final checkpoint produced only one answer. No test files added.

**Phone.** Android 11, WebView, Light. Revision 169 installed with local chats and shared bookmarks. Early opens stayed in Gallery. Revision 171 reached account verification but did not resolve the mobile profile. Temporary structural diagnostics identified UserOriginalsTimeline and the own profile marker. Revision 175 reached Home, a labelled Home ad, Profile, Delete and Pin on an own post, and Edit profile with Bio. Cancelled the menu and left Bio unchanged. Search returned Top rows with no identified promoted sample. A generic question with no attachments and a dummy key reached authentication refusal. The queue offered review and cancellation, the pill showed refusal and then Stopped after cancellation. Removed the dummy provider. The generic chat remains because deletion was outside the approved scope. No second page of real chats, in-flight cancellation, successful provider answer or post transmission verified.

**Live writes, IST.** Revision 175, two own test posts, both initially off. Like taps in 12:52:13–14 and 12:52:14–16. Both pending together, both unknown by 12:52:33. Read-only Check taps at 12:52:43–45 confirmed the second by 12:52:56. The first needed a further read-only Check and was confirmed by 12:53:27. Unlike taps in 12:53:36–37 and 12:53:37–38. Both unknown by 12:54:01. Read-only checks at 12:54:11–16 verified both off by 12:54:29. Four write taps total, no replay. A5 remains partial. The prior revision 100 record measured about four seconds on Home. This pass has no new before measurement and no automatic after confirmation time. A targetless response or an optimistic control alone is insufficient. Another live timing run would exceed the authorized scope.

**Paging.** Temporary counters measured only counts, request method and cursor presence. Revision 176 stalled with the last rendered article target. Revision 177 reached the end of the site page but Following overflowed the SDK limit. Revision 178 observed cursorless POST pagination. For you grew from 38 to 73 with all 38 retained. Following grew from 30 to 117 and then 120 with all 30 retained. At the count or byte budget the applet stops adding rows and offers refresh. Revision 179 removed diagnostics and counters, installed and opened to Home. No startup or frame budget claim.

**Remaining.** A17 keeps up to 100 unresolved attempts and blocks further writes at the limit. Age-based expiry needs a developer retention decision to preserve uncertain-write protection. B3, B4 and B22 await the developer’s Hacklet and applet releases, workflow pin update, publication and guidance sync. B20 needs no change because both modules declare Go 1.24. Interface findings remain separate.

### engagement-confirmation

2026-12-15, WebView, System light. Launch with the bound `agent-device open hacklet.nirvana.computer.dev --activity hacklet.nirvana.computer.dev/hacklet.nirvana.computer.MainActivity`. Package-only open stayed in Gallery. Open X, then Open. Profile → own posts → toggle → inverse → Back. Revision 180 lost the generation during a status redirect. Revision 181 pins the document immediately before reading and requires that document to prove the viewer. Automatic fresh reads cost more than the old four-second sample. The targeted fast path was not established by the phone run. No write retries. Bookmark also saves a local Keep copy by design, independent of removing the X bookmark.

Phone log, IST click time reconstructed from completion minus elapsed milliseconds (native click timestamp through journal settlement). First three lines revision 180, remainder 181. The first two Like and Unlike pairs on 181 used different posts. All ended off. Static check, typecheck and build passed, gzip JS/CSS/page 163517/8236/48046 bytes.

```
13:20:46.326 Write like on unknown 4516
13:21:21.406 Check like on observed 6564
13:22:00.764 Write like off observed 7561
13:24:05.659 Write like on observed 7993
13:24:06.437 Write like on observed 14200
13:24:33.258 Write like off observed 7293
13:24:34.064 Write like off observed 13430
13:25:15.487 Write like on observed 7818
13:25:26.266 Write like off observed 8236
13:25:38.724 Write repost on observed 8603
13:26:09.308 Write repost off observed 7607
13:26:22.701 Write repost on observed 7713
13:26:36.014 Write repost off observed 9420
13:26:51.090 Write repost on observed 7932
13:27:06.981 Write repost off observed 7413
13:27:32.298 Write bookmark on observed 7603
13:27:45.176 Write bookmark off observed 7731
13:27:57.143 Write bookmark on observed 7414
13:28:09.289 Write bookmark off observed 8128
13:28:21.945 Write bookmark on observed 7303
13:28:34.755 Write bookmark off observed 7688
13:28:57.459 Write like on observed 7444
13:29:08.969 Write like off observed 7419
13:29:19.828 Write like on observed 7261
13:29:30.651 Write like off observed 8078
```

### home-frame-pacing

2026-12-15, Android 11 WebView System light. Non-debug builds with disposable rAF counters. Six alternating bound swipes (520,1650 to 520,610), 500 ms pause, per Home timeline. SDK scroll.frames shows over50 / frames, maximum ms and over33. Independent 1 s rAF windows count gaps above 50.5 ms. Five post text taps and Back, four Following and one For you on 182, five Following on 183/184. Missing rows or a tap without an open excluded. Live rows varied.

| Revision | For you SDK | Following SDK | rAF scroll over threshold, For you / Following | Post 1 s peaks in ms | Post over threshold |
|---|---|---|---|---|---|
|182 before|4/285, 112, 12|5/288, 101, 7|2/282, 2/288|50 50 67 34 34|1/270|
|183 stable events, overlay, smaller steps|3/294, 83, 5|1/288, 87, 5|1/291, 1/295|67 33 34 50 67|3/262|
|184 passive scroll, transitions, theme-only bars|0/297, 34, 3|0/302, 34, 2|0/300, 0/301|67 34 67 50 34|2/264|

184 met the zero over50 fling requirement in this series. Missed zero over33 and no long frames in 500 ms after navigation. First open had a 58 ms listener frame with 38 ms script, 3 ms forced layout. Third had a 56 ms frame with no attributed script followed by 50 ms with 32 ms script. A Back listener forced 18 ms layout. No proof of a platform cause. No screen.shown first-frame evidence, so the 100 ms navigation requirement is unverified. Probe removed and redundant zero scrollTop restoration skipped on 185. Check, typecheck, build passed, gzip JS/CSS/page 163932/8346/48046. Normal revision 185 For you recheck had 3/300 over50, 69 ms peak, 5 over33. The scrolling result is not repeatably within budget.

### timeline-interactions

Revision 186, WebView System light. Check, typecheck, build and install passed. JS/CSS/page gzip 164779/8467/48232. A left-edge post tap reached detail. Back, drawer, Profile and Media showed the profile controls and selected tab. No live follow changes. Empty follow lists, second-page accounts, nested hardware Back and hashtag redirects not verified live. C11 keeps setup and chat-thread because Setup, Settings and Chat navigate there. Connect, article, post analytics and user communities have no verified adapter and fall through to Unavailable.

### keep-and-recovery

Revision 187, WebView System light. Keep → Export → Prepare → Save file → Android Back returned to Save file. Close and Select worked. No delivery, erasure, live import or batch changes tested. Check/typecheck/build passed. JS/CSS/page gzip 165273/8493/48232. Import and deleting a folder still refresh the collection because membership changes outside the selection. Other edits patch loaded rows.

### media-and-controls

Revision 188 showed a fallback composer icon. Revision 189 picked up the verified viewer's portrait, displayed it in the composer and returned via Cancel. Chat → only General test thread → Delete → Delete → No chats here yet. No website write during this pass. Static JS/CSS/page gzip 165646/8593/48456. Check, typecheck and build passed.

C14–C15. The SDK provides no reliable Wi-Fi signal. The setting now describes a reminder. Retrying an uncertain download warns about duplicates. No real download tested. C19–C20. Size variants only for supported media URL shapes. Shared autoplay visibility gates players. No live autoplay count. Existing section styles reference tokens. C21. Search shows available images and profile or List destinations. Follow is on the profile because the verified command requires that profile's header, and List follow has no proven write. C22. Views is a count. Share and View profile remain on others’ menus. Removed unsupported moderation, audience and unsupported own actions. Edit bio matches the only verified field. No other editor fields, audience picker or moderation writes claimed. C23–C24. HTTP offers Copy link. The retry invalidates older Messages callbacks. No insecure-link or timed race fixture.

### theme-review

2026-12-15, revision 190. Check, typecheck and production build passed. JS 165646 + CSS 8703 = 174349 bytes gzip, page 48456. Both within 350/100 KiB limits. No version or platform change. In-memory probes only, no test files. Six engagement driver probes covered targeted, fresh, missing viewer, wrong state, missing inverse and lost response. Each activated once. Markdown destination escaping and allowed media origin/size checks passed.

Phone, revisions 188–190. Light, Dim and Lights out each visited Home, Explore, Notifications, Chat, Messages, drawer, Profile, Keep, Settings, History, Lists and Communities. Composer opened without posting in System light, Dim and Lights out. Cancelled protected Messages handoffs. Restored System, returned Home and released the device. Compared frame styles with shared tokens and spot-checked composer and Settings visually. Navigation checks do not establish pixel parity for all screens or states. No screenshots saved. Profile Media showed Retry after Back on one run. The automatic approval reviewer rejected a further masked post tap because it could not rule out an engagement write. No dispatch. Detail timing uses the earlier five-open series, without a full three-theme detail comparison.

Final normal Lights out Home, six alternating flings per timeline at 500 ms spacing. SDK For you 0/296 over50, peak 33 ms, 2 over33. Following 0/292, peak 50 ms, 5 over33. Passed zero over50 in this sample. Goal missed. Previous misses and unresolved post opener attribution remain. No first-frame, cold launch or idle claim. C21 retains profile-based follow. No new authority for moderation, unsupported List actions or protected input was assumed.

## Phone exploration fix pass · 2026-12-15

Revision 198, WebView on Android 11, runtime 4cfaa1a. See the [resolution and live write log](review-phone-exploration-triage.md#resolution) for individual outcomes. Source through 6670703. Applet check, typecheck and production build passed. Gzip JS 166,576 plus CSS 8,772 gives 175,348 UI bytes. Page 49,066 bytes. Schema 6 unchanged.

A reply opens directly. Bind the owner and exact opener before the mobile article unmounts, then require the original modal, field and URL if the parent permalink is absent. Conflicting links block the submission. A reply receipt still needs independently matching response fields. Unknown sends are never replayed. A failed toggle stays visible beside the row. A read that loses its document must discard the earlier sample and prove viewer and post again. Home retains a prefix of up to 120 posts per tab across SDK byte trims. Content tabs replace history. Drawer entries without working targets are hidden.

Six alternating flings at 500 ms spacing per timeline. For you 0/349 frames over 50 ms, peak 34 ms. Following 0/311, peak 33 ms. During the subsequent 19 one-way flings to the end of Following one logged window had 20/144 over 50 ms with an 84 ms peak. The budget is not reliably met. The SDK recorded 118 and then 120 Following rows. No new cold-launch, idle or navigation timing claim.

### X usability repairs · 15 December 2026 · 🦉 Owl · x-applet-rebuild

Decision 0028 replaces the requirement to open the account menu on every new document. A cold start still resolves a verified handle if X supplies no numeric id. Internal returns should reuse the current lease and show retained rows. A conflicting viewer must clear the account boundary. WebView probes at revisions 205 and 206 found no initial session field on Home, profile, search, Notifications or post detail. Explore was inconclusive.

Revision 207 failed cold verification. Restricting the interactive signal to timeline and viewer responses restored Home on revision 208. Its diagnostic trace followed unverified, menu, handle and verified. Removed the trace. Typecheck, applet check and build passed on the diagnostic revision.

### Engagement evidence

A covered focal button stopped notification-detail input before dispatch. Center the exact guarded button when obstructed. A generic success is sufficient only when the request proves the operation and target, X returns success without errors and the inverse control appears. Keep read-only inspection for older hosts. Serialize journal work, keep unknown attempts checkable, and change Keep after confirmation.

Phone samples in milliseconds, WebView only. Revision 209 Home Like 2125/1700, Bookmark 2226/1736, Repost 2009/1757, on/off. Revision 210 notification detail Like failed before dispatch with a covered control. Revision 211 after centering, Like 1780/1762. One matching response per successful tap. Each pair ended off. These samples do not establish final coverage or independent request counts.

### Composer and relationships

Use a shared queue for editor preparation, checks and journal writes. Match CreateTweet variables and the owner of the returned id. Keep the id and a SHA-256 digest for read-only recovery against the owner's recent posts or replies. A missing or ambiguous match remains unknown. Center the original guarded controls before opening an editor or owner menu.

WebView diagnostics. Revision 212 confirmed a post and a reply to it without Check. Both were deleted, as was the earlier standalone test post. A quote editor closed before dispatch on revision 213 and the draft was discarded. Android Back dismissed the keyboard then closed a blank quote on revision 214. The floating utility intercepted Cancel. Revision 214 Follow and Unfollow both confirmed without Check. X returned create.json and destroy.json with response id_str and no string request body. Match the operation, returned account id and inverse button. Lost-send recovery and attachments remain unverified.

### Reads, navigation and verification · WebView revision 217

A lease owns up to 12 inactive or mounted feed stores, with mounted entries pinned during eviction. Abort closes the watches. No private feed goes to disk. Back draws the last available snapshot while X refreshes. The page accepts posts only from a response matching both rawQuery and product. This site used SearchByRawQuery with Top and Latest. The first page replaces previous results. A document may update only post ids already seen for that query and tab. Use scoped signatures, up to 120 article or section records, 160 people and 60 discovery rows. Settings and tab changes push URLs. Refresh asks the context to reload.

**Static checks.** Typecheck, applet check, build and whitespace checks passed. UI gzip 167,220 JS plus 8,788 CSS, 176,008 bytes combined. Page gzip 51,271 bytes. Schema stays 6.

**Synthetic checks.** Inline checks passed for a session id with no user entity, two errors array cases, a mismatched target and a matching target. No new test files.

**Physical phone.** Revision 217, source 2c89022. Time in milliseconds from the activation event to journal settlement, on/off. One trial per direction. For Repost the activation event is the menu choice. Each of the 48 successful taps produced one matching response and the inverse control. All pairs ended off. This measures response matches, not an independent outgoing request count. History used Bookmarks for Like and Repost and Likes for Bookmark.

| Surface | Like | Bookmark | Repost | Median |
| --- | --- | --- | --- | --- |
| Home | 2221/2125 | 2304/2405 | 1905/1990 | 2173 |
| Following | 1395/1303 | 1829/1388 | 1999/1631 | 1513 |
| Profile | 1939/1405 | 1962/1997 | 1372/1462 | 1700.5 |
| List | 1964/2207 | 1927/2239 | 2127/2156 | 2141.5 |
| Post detail | 2018/1859 | 2250/2060 | 2046/2211 | 2053 |
| Notification detail | 2253/2164 | 2104/2070 | 2191/2293 | 2177.5 |
| History | 1592/1684 | 2580/2203 | 1561/1918 | 1801 |
| Search Latest | 1672/1386 | 1516/1686 | 1593/1457 | 1554.5 |

The combined median was 1,977 ms. The first visible Home rows on five warm returns from the launcher were present by 1,309, 1,183, 1,214, 1,156 and 1,140 ms, measured by accessibility snapshots. A fresh installation still had no rows at 8,912 ms. The first sample at 1,643 ms lacked the expected markers. This sampling cannot exclude a blank frame.

Six Explore topics yielded six distinct visible Top sets. Five had visible term matches. Both typed searches showed Top rows, with a literal match on one and related subject matter seen on the other during the earlier pass. Back from Followers restored the profile header and Posts on the first sample. Back from detail showed Top with two visible authors in one repeat, but the leading authors changed. Immediate identical rows remain unproven.

Revision 217 loaded the own profile from search. Back returned to Settings from Account, Security and access, Privacy and safety, Notifications, Direct Messages, Explore settings, Spaces, Accessibility, Languages and Data usage. The AI and integrations tap did not establish that the page opened. Five old journal entries remained after read-only Check on revision 216, three sends, a Like and a Bookmark. No old entry was replayed or erased. Earlier bookmark tests may have left local Keep copies. Response-only pagination, all Settings leaves, lost-receipt recovery, account changes and signed-out Gecko remain unverified.

**Additional phone checks.** Airplane mode cancelled Like in 55 ms and left the control off. After a separate offline refresh, reconnecting and pressing Retry restored three profile controls, two Like controls and no Retry within 16 seconds. Airplane mode was turned back off. Two Likes 1,254 ms apart produced one confirmation at 2,040 ms and one failure at 11,614 ms. The second locate had no corresponding activation in the log. The first Like was undone and both controls were off. This concurrent case remains a failure.

Nineteen Following scrolls produced 539 measured frames, 24 over 50 ms and a peak of 117 ms. Updating the virtual window every half viewport did not meet the sustained frame budget. The timing samples alone do not isolate a rendering cause.

**Composer on revision 217.** A post, a quote of that post and a reply to it each opened in post detail without manual Check. The initial post needed Retry before the editor was ready. All three were deleted. Three independent fresh reads confirmed absence after the website control ran. The profile menu did not expose Delete for the original, so cleanup used its detail page.

**Relationships on revision 217.** One Follow and one Unfollow switched to their respective inverse controls without Check. The public profile ended in its original unfollowed state. No known live test write from this pass remains.

### Secondary document readiness · WebView revision 219

A permalink and its controls could mount before X finished attaching handlers. Revision 218 reached activation in the second document and timed out after 7,503 ms. A manual read found the Like off. For secondary preparation, wait for the document's own successful startup response and verify the account and control again. Open a new editor in the warm document when possible. No activation is repeated.

Phone. Two Home Likes 1,411 ms apart confirmed in 1,734 and 4,091 ms, each with one targeted response and inverse control. Undo took 2,023 and 2,054 ms. Both ended off. The first composer opening produced one verified field without Retry. No post was sent. The secondary Like still exceeds the individual latency target.

### Local dismissal · WebView revision 220

Settings → Unconfirmed actions offers Check and Dismiss separately. Check reads X. Dismiss removes that inactive record from the current account's journal and drops its unknown overlay. It cannot undo a remote action. On the phone, five manual dismissals reduced five visible records to four, three, two, one and then the empty state. No X action was requested.

### Return and rendering · WebView revisions 219 and 220

Keep six search result snapshots per account lease, keyed by navigation entry and search scope. Back restores the ordered results until refresh or pagination. Remove the delayed skeleton fade and coalesce scroll work.

Phone. Before the change only the first of three visible author positions matched after Back. On 220 both sampled authors matched on return and three seconds later. On 219 Android Back returned from AI and integrations after scrolling its row fully into view. Parent controls returned in 20 nested checks across Account, Security, Notifications, Accessibility, Privacy, Mute and block and Explore. These checks concern navigation only.

Fresh launches exceeded six seconds. On 219 HomeTimeline arrived near three seconds and account binding near eight seconds. On 220 the first row sample arrived about twelve seconds after the launcher command began. A blank frame before the web UI starts remains possible. Following on 217 had 9 of 308 frames over 50 ms, peak 84 ms. On 220 the 19 down gestures and one reversal yielded 11 of 511 over 50 ms, peak 84 ms. The two longest matching long-frame events had zero scripts and at most 1 ms layout. The remaining bottleneck is unresolved.

### Video · WebView revision 221

Revision 220 showed “No playable MP4” for a Search result. The document reader could replace response variants with a poster. Preserve response media during document updates and combine variants across the supported media shapes. Keep HTTPS media on the validated video host. Select a mid-rate inline file, respect connection hints in the viewer, and allow native HLS playback when available. A tap mounts the player synchronously. Keep play, time, seek and sound visible. GIFs loop muted.

Static. Typecheck, check and build passed. Phone. Two different durations, 2:09 and 0:14, advanced inline and full screen. The longer sample advanced from 0:02 to 0:05, paused at 0:17 and switched from Unmute to Mute. No audio recording. A repeated 0:14 sample could not establish a third distinct video. No usable GIF result appeared. Seek, offscreen resume, Quiet variants, native HLS and the full five-video and two-GIF matrix remain unverified.

### Outside links · WebView revision 222

Post text, cards and profile links can hand off HTTP and HTTPS to the browser. Keep site routes in the applet and reject credentials. A failed handoff offers Copy and Share. On the phone Help Center showed a copy sheet before the shell change and a Chrome Custom Tab with Close tab afterward. The first Back remained in Chrome. A subsequent Back restored the source Settings row. The default browser setting was left untouched. This checks the API only. Post, card, profile, HTTP and shortened links still need individual return and position checks.

### Android layout comparison · WebView revisions 223–224

Compared Light on the same 1080 by 2340 phone. Home now aligns a 48 px portrait with the byline at a 64 px text gutter. Actions begin at the text column. The reference has pinned tabs and a people shortcut. Detail now stacks name and handle and uses full-width text, a views-free strip and a reply pill. The Follow pill and bottom navigation still differ. Profile has the banner, overlapping avatar and tabs but fewer controls. The composer has a smaller Post button and no underline. Its toolbar remains limited. Notifications have a type gutter and actor portraits where present. The observed website supplied fewer items than the reference. Search uses the compact cells, with fewer tab icons. The sheet has inset corners and no Cancel button. Its menu inventory still differs. The drawer now opens by swipe past the overlay and has the reference row spacing, but lacks counts and several destinations. Dim and Lights out have no matching official captures. The first detail screenshot revealed a clipped name, addressed in 224. A reply GIF advanced inline and full screen at 0:02 of 0:04.

Static. Typecheck, applet check and build passed. No pixel parity claim.

### Menus and people · WebView revisions 225–231

The primary page now looks up one account or post menu and reads its available actions. Profile options include Share and Lists. Post options include profile navigation and engagements. Keep Delete and Pin behind the website's own menu and confirmation. People rows with an established relationship expose Follow or Following. An ambiguous result stays in the journal. The share sheet offers Copy link, Android Share, Bookmark and Keep.

Phone. On 225, Mute and Unmute confirmed in 901 and 1,215 ms and Block and Unblock in 1,264 and 1,964 ms. Both returned to the prior state. A post menu missing website options on 225 showed Follow, Mute and Block on 226. Revision 230 selected a report category and pressed Next. X showed Submitted, despite the applet incorrectly saying no report was submitted. The completion screen showed no withdrawal control. The report was not undone. Revision 231 removed Report and the page commands. See decision 0030.

Still open. Live inline Follow, own post actions, profile Lists and Android sharing were not verified in this pass. Suggestions, notifications for an account, Message, Not interested, list membership, conversation mute, reply permissions, Edit and Highlight remain outside the exposed menu where unsupported.

### Final regression sample · WebView revision 231

Static. Typecheck, applet check, build and developer install passed. Gzip bytes were 170,834 foreground JS, 9,509 CSS, 247 HTML and 53,047 page JS. No new synthetic checks.

Phone. One Home and one detail cycle on the same post. Times in milliseconds, on then off.

| Surface | Like | Bookmark | Repost |
| --- | --- | --- | --- |
| Home | 2226 / 1927 | 2070 / 2159 | 1995 / 1593 |
| Detail | 1525 / 1693 | 1751 / 1673 | 2008 / 1227 |

All twelve had one targeted acknowledgement, the inverse control and no rejection. Home's floating composer covered Bookmark at one scroll position and opened a blank composer. Back and a short scroll exposed the action. The launch helper took about twelve seconds from snapshot preparation to visible rows. Twelve Following scrolls yielded 312 frames, three above 50 ms, peak 67 ms. Startup and scroll still fail. Dim restored. Earlier checks were not all repeated on 231. The unintended report recorded above remains outstanding.

### Report sheet · 🦉 Owl · x-applet-rebuild

Revision 231 showed no Report in Post options. The intended path is More → Report → X’s categories in a sheet. Close or Back exits without selecting anything. Only the person's explicit Submit report can advance a step. See decision 0031.

Phone. Revision 232 opened the report route but missed the categories. Revision 234 found 12 labels and 24 radio matches. X pairs the visible label with a native input and accessible radio within a list item. On revision 236 the post sheet showed ten visible choices and the profile sheet eleven. Both showed Submit report disabled and Android Back returned to the source. No category or advancement was touched. The structural probe was removed after this check.

Synthetic. An isolated DOM exercised the page command guards for wrong target, changed categories, wrong owner, unselected radio and duplicate activation, then recognized Submitted. No live submission evidence. Only single-choice steps with an initially disabled advance button are supported. Other shapes stop without automatic advancement. Typecheck, applet check and build passed after removing the probe. UI JavaScript 171,884 bytes, CSS 9,509 bytes and page JavaScript 53,743 bytes gzip.

### Overlap startup · 2026-12-15

The Home document supplied no usable numeric viewer field in the sampled notification badge response or account menu. On revision 235 Account menu finished 3,719 ms from applet open and identity finished at 8,686 ms. Reading the settings index in the secondary context during Home startup allowed same-document navigation to the verified handle's own profile. Verification came at 7,003 ms on 240. Revision 241 adds a fresh-read fallback and draws the Home strip alongside placeholders. Account menu finished at 3,221 ms, account verification at 5,932 ms and the first Home rows effect at 6,397 ms from open. This misses six seconds. The observed lower bound is the slower of Home content and account proof. There is no fixed site latency. No evidence of the pre-WebView frame. Typecheck, check and build passed.

### Navigation and people · 2026-12-15

On the device the official Home had Find people to follow. The applet showed Settings. On revision 242 the new shortcut opened search and submitting a term selected People with eleven visible Follow pills. Lists now opens from Home. The drawer reads relationship counts when supplied by the owner profile. The selected result tab has an icon. The top-left utility intercepted a player close and composer cancel on 241, so both controls now have extra clearance. No claim of theme or geometric parity. Revision 242 Home rows took 8,259 ms. Follow and undo on People took 7,002 and 7,001 ms and both required Check. The final control read Follow. No outstanding change.

Revision 243 binds numeric user ids from search People and relationship placements into the same bounded page map as profile reads. Typecheck, check and build passed. On the phone the two People commands took 499 and 644 ms. First locate to read spanned 824 and 908 ms. Follow and Unfollow confirmed without Check and the control returned to Follow. Followers and Following lists were not separately exercised. Home rows took 7,631 ms.

### Composer · 2026-12-16

The website toolbar on 244 exposed poll, GIF, schedule, location, reply and emoji controls. X did not expose a separate audience control in that sample. The applet now offers the system GIF picker, a two-choice poll with X’s default duration, and a two-part thread through one Post all action. Local drafts retain both parts and poll options. The first two poll attempts stopped before send because the toolbar was inaccessible. Opening the poll before typing worked on 248, after an editor timeout on 247. The live poll confirmed in 2,255 ms. A fresh read proved deletion after the initial 6,515 ms timeout.

Revision 248 posted both thread parts once. The applet timed out at 9,501 ms and reported unknown. Both parts were identified individually in the profile, deleted and independently confirmed absent by two permalink checks. The local pending row was dismissed. Profile copies remained stale. Recovery now matches both part digests, owner, time window and parent link in a single profile read. Typecheck, check, build and synthetic poll, thread, wrong-parent and successful linked receipt checks passed. Updated thread recovery has no live proof. No image or GIF was published. Reply permissions, mention suggestions, scheduling and location remain open.

Fresh applet open to first Home rows effect on revisions 241–247 was 6,397, 8,259, 7,631, 6,459, 5,762, 6,239 and 6,050 ms. Median 6,397 ms, above budget.

After verified deletion, a bounded set of deleted ids belongs to the live account lease. Profile and timeline renders filter those ids even when X retains the previous feed. A matching DeleteTweet request and successful deletion result can settle the attempt. The independent permalink check remains the fallback. Typecheck, applet check and build passed. This change has no new live deletion evidence.

### Settings and account entry

Mute and block pages use account-scoped document rows. Settings filters out unfinished rows. Log out asks before continuing to X, which owns the final account action. Account switching opens the X menu and returns through account verification.

### Chat hand-off and memory-only rows

The explicit Unlock on X visit keeps the same verified lease on return while the URL stays in X Chat. Other visits still clear and reload. The reader observes the embedded open shadow root, scopes rows to an account and route, and requires separate request and conversation evidence. Profile Message and post sharing start recipient selection. Message text and shared links stay in memory. A write needs a current owner, route, control and receipt. An uncertain action blocks another attempt on the same target.

Revision 252 returned from the website to the same document. Revision 256 showed one inbox row. Revision 257 opened the new message screen, but opening an inbox row timed out after 4,005 ms. No passcode prompt was present in this inbox. The updated opener, requests, recipient selection, sending and reactions remain synthetic only. No message sent. Request management and message deletion are unfinished.

Edit profile reads and saves name, bio, location and website where X offers the corresponding controls. The recovery action retains its earlier bio key for compatibility. Birthday and media editing remain unfinished.

Composer suggests matching handles from the current account’s loaded Home authors and reply target. Selecting a suggestion only changes the draft.

A poster-only video can resolve through a read of the same post in the secondary context on Play. No match within 9.5 seconds offers Retry. The same poster may have different image format suffixes.

### Mute and block settings

The settings list reads X’s empty text and account rows. Muted words reads both the edit-link and button layouts, adds a phrase using the website’s default choices and confirms removal from that phrase’s row. It times out to Retry instead of showing a permanent skeleton. A missing verified lease sends the editor back to account verification.

Phone revision 265 showed the muted accounts and muted words empty states. A temporary keyword appeared after 963 ms. X removed it after confirmation, but the command timed out after 5506 ms. A new list read and a separate website read confirmed no muted words. No retry. Blocked accounts was empty on revision 261. Log out stopped at Cancel in the applet dialog on revision 259. Neither account switching nor signing out was exercised.

### Phone verification at revision 265

Home and detail confirmed every Like, Bookmark and Repost change and reversal. Follow and its reversal and the test account’s reply and deletion were observed. The fresh launch took 8017 ms from applet open to Home rows, including 7572 ms to verify the account. The full run logged 67 frames above 50 ms, maximum 162 ms. The applet remains over the startup and frame budgets. The complete media, links, themes, remaining menu choices, image posting, composer controls, profile editing, lists, communities and messaging workflows still need work. See the change record for the earlier revision checks and their limits.

### Home frame pacing · 2026-12-16 · Android 11 WebView

Journey. Open Home, fling For you six times in alternating directions, choose Following, then fling forward twelve times. Gestures used the same 1,040-pixel distance and 500 ms pauses. The SDK splits a run at idle gaps. Counts below sum its scroll windows, with the largest rounded maximum. Each row represents one run on changing live content.

| Dev revision | Source or experiment | For you over 50 / frames, peak ms | Following over 50 / frames, peak ms |
| --- | --- | --- | --- |
| 265 | Installed baseline | 6/280, 234 | 33/209, 134 |
| 266 | Earlier source e716b9c | 1/284, 67 | 25/236, 67 |
| 267 | Flow layout with spacers | 4/272, 67 | 23/224, 84 |
| 268 | Prepare rows while still | 5/284, 84 | 25/219, 100 |
| 269 | Small inline posters | 1/304, 50 | 27/218, 84 |
| 270 | Smaller window steps and spacers | 5/295, 67 | 30/236, 67 |
| 271 | Synchronous window update | 0/319, 34 | 23/236, 251 |
| 272 | Small posters and cached estimates | 1/307, 51 | 20/244, 84 |

The earlier 67 slow frames covered a wider run. Both endpoints failed this workload, so a binary search for the first failing commit lacks a passing baseline. The profiler recorded forced layouts of up to 14 ms during the initial Following run. Revision 271 also had a 246 ms frame with 1 ms rendering and no attributed script. The cause of that stall is unknown. Only decision-0034 remains in the build. The zero-miss target still fails on both timelines. The first Home row effect on 272 logged 11,261 ms. A tab switch logs another elapsed time from the same page origin and cannot count as a fresh launch.

Static. Typecheck, applet check and production build passed without warnings. Gzip bytes for UI JavaScript, CSS and page module were 177000, 9661 and 58089 respectively. Synthetic. Thirteen inline assertions checked small, original and query-bearing URLs across four poster paths and rejected a foreign host. These checks do not prove a CDN response or playback. No live account writes.

Phone repeat. After returning to the top of the loaded Following feed on 272, the same twelve forward flings produced 22/205 over 50 ms, peak 67 ms. No evidence of a repeatable pass. Back restoration, startup, engagement, other screens and themes were not reverified in this pass.

## Daily use verification · 2026-12-16 · dev revisions 272–285

The installed build is 285. This pass covers nine journeys under decision-0035. It does not establish full parity.

| Journey | Phone evidence | Remaining work |
| --- | --- | --- |
| Messages | 272 failed to open a row. 285 opened the same journey through the site link with a separate watch id. Requests showed no message requests. A conversation shell and composer appeared and Android Back restored the inbox. | X exposed no readable message nodes in that panel. No live bubbles, times, sends, reactions or new conversations verified. The shell alone cannot authorize writes. |
| Composer | 279 opened the two Android pickers, cancelled both and returned. | No designated shareable fixture. Reply options were not visible. No image, GIF or limited-replies post or deletion. Audience, scheduling and location unverified. |
| Profile | 280 needed one Retry. Both preview pickers opened and cancelled. | Images are local previews only. No live four-field save or restoration. |
| Lists and communities | 281 reached the X list editor and one community from eight choices. | Site management is an explicit handoff. Privacy state and recovery were not established. No list or membership writes. |
| Muted words | 282 observed add in 1,445 ms and removal in 1,229 ms. Rechecked absence. | Passed for a single temporary phrase. |
| Menus | 283 opened engagement tabs, dismissed Copy and cancelled Share. 285 showed Delete and Pin on the owner menu. | No clipboard inspection, pin cycle or exhaustive menu test. Not interested, list assignment, conversation mute and reply changes remain hidden. No report action. |
| Playback | 284 played one 29-second video inline and full screen. Mute state changed. Time advanced from 17 to 25 seconds. Back restored inline controls. | Pause inconclusive. No scrub, audible output, Quiet matrix, remaining four videos or two GIFs verified. |
| Links | 284 opened one shortened body link in Chrome. Back restored the same controls and link references. | Pixel position, card and profile paths were not measured. |
| Appearance | Compared the live official Home, Explore and Chat controls in the active theme. 285 showed the Chat controls and Home shortcut. | No three-theme or pixel comparison. Pinned Home lists, detail Follow availability, profile notifications, drawer numbers and remaining screens need verification. |

Menu audit. Removed GIF library and Create a Space from quick compose and retired the gap route. Replaced the list editing stub, unsupported search, section, community, activity and settings screens, generic X fallback and truncated detail notice with explicit website visits or navigation. Copy failure no longer starts Share.

Final phone regression on 285. Times are website command durations in ms, ordered on/off. All twelve activations were observed and returned to off. Follow and Unfollow in People were observed at 906 and 1,174 ms. Automatic approval review rejected the reply submission. The local text was discarded without sending. No outstanding remote change from this run. The earlier report incident remains unchanged.

| Surface | Like | Bookmark | Repost |
| --- | --- | --- | --- |
| Home | 1487 / 1344 | 1187 / 1421 | 1649 / 1360 |
| Detail | 779 / 965 | 1342 / 1103 | 947 / 976 |

Static. Typecheck, check and production build passed. Gzip bytes were 178519 for UI JavaScript, 9888 for CSS and 59064 for the page module. Schema 6 unchanged.

Synthetic. Nine inline assertions covered timestamp and sender projection, mismatched owners on three chat commands and a word change, and HTTP, unsafe scheme and credential-bearing card URLs. No new test files. No new synthetic proof of successful message sending or reaction.

### Providers and local tools · 2026-12-16

Demo produces canned streamed answers locally. It requires neither network nor a key. Real calls not verified: needs the owner's key.

#### Provider and local feature handoff · revision 291

- OpenAI, OpenRouter and custom destinations use Chat Completions. Anthropic uses Messages. Grok uses Responses with storage disabled. Bedrock accepts a bearer API key for one of eight regions and a model ID or suggested model. Its JSON Converse answer arrives all at once. No SigV4. Native key entry binds the secret to the current account and outbound destination.
- Missing credentials open the same provider settings inside the current sheet. Ask retains the question and selected posts. A reviewed request can run on key save only after explicit consent. A refused answer offers key repair or another provider for one send. The host exposes HTTP status without error bodies, so rate limits and exhausted quota may both appear as 429, and a 403 can also indicate missing model access.
- Keep can copy a matching handle library by request. It skips duplicates, keeps notes and folder names, and never alters the original library. Import can stop after one new copy. Image export renders one themed PNG at a time with up to 30 lines and the link. It omits notes and media.
- Settings offers the earlier display palettes, a plain-text backup restricted to appearance, media preferences and two AI switches, and local diagnostics. Android alerts are off initially. They use new activity in loaded lists while the applet runs, with a silent first snapshot. No polling, message previews or guarantee of delivery while suspended.

**Static.** TypeScript, applet check, build and diff whitespace checks passed. Gzip sizes on revision 291 were 187115 bytes for UI JavaScript, 11356 for CSS and 58964 for the page module. No platform, schema or version changes.

**Synthetic.** In-memory fixtures exercised split streams, token totals, Bedrock JSON, Demo cancellation and completion, model routes, early events, status handling, unexpected endpoint rejection, legacy folder and note copying with duplicate suppression, and backup filtering and validation. They do not establish provider acceptance.

**Phone.** Development revisions 287–291 exercised no-key Chat, Ask, Check, the post menu, Brief, suggested questions, native key entry cancelled, provider Back, Bedrock region selection, Demo streaming, aside, Stop, Regenerate and chat export preparation. Keep checks included bookmark and undo, long press, folder lifecycle and order, note search, importing one new copy, batch Add, Move and Remove with one selected copy, and file preparation including PNG. Temporary folders, copies and Demo chats were removed. Stats opened. Display changed to Dusk and back. Video mode changed and was restored. One media download reported saved to gallery. A same-settings restore and all three self-tests passed. Mentions were enabled, a local test was accepted, then Mentions were disabled. Android 11 did not prompt.

**Limits.** Real calls not verified: needs the owner's key. No phone proof of real refusal, post-save transmission, the old library copy, every palette, multi-item batch changes, a full import, final export delivery, a live notification or Android 13 permission prompt. No new startup, frame or idle measurements.

### Review fixes · 2026-12-16 · revisions 292–295

The current build is 295. A website return, including Messages unlock, revokes the old lease and waits for page-cache clearing before a fresh primary load. Account data needs a new viewer proof. Missing timing cannot confirm an engagement from a response. Check can independently verify the state. Report dismissal clears the page attempt, while an unknown report still requires explicit journal dismissal. A failed message fill can only be cleared from the same unsubmitted editor. No automated write retries.

Home retains a rolling window of 120 posts per timeline. The last post ID drives pagination. Eviction adjusts the scroll position and removes obsolete measurements. No feeds are saved to disk. The viewer shares the appearance bar map. Media text stays white. The restored palettes use matching fills for buttons and toasts.

AI history includes completed pairs only. Truncation preserves subsequent usage events. Limits apply to recorded monthly spend at the configured rate. A single request can cross the threshold and unreported usage remains unknown. Bedrock uses documented geographic profiles for the suggested Nova models and recognized Claude models. Explicit profile IDs pass through. A 403 prompts a permissions and region check because the host provides no error body. Model lists take priority when loaded. Reasoning models use the provider’s default output allowance. Alerts require structural type evidence and a new prefix before a known head. PNG cards use a UTC date, first-letter text direction and an optional recently loaded, non-sensitive poster from this lease. Archived copies contain no image URL.

**Static.** TypeScript, applet check, production build and diff checks passed. Gzip bytes on 295 were 190156 for UI JavaScript, 11379 for CSS and 59659 for the page module. Schema 6. The 12 restored palettes passed 4.5:1 checks for primary ink on canvas, secondary ink on surface, accent text on canvas, and both button foregrounds on their fills. The composer preparation queue has one screen caller and no nested serial job.

**Synthetic.** In-memory checks covered a late engagement response, current target matching, 1000 rolling items, equal object retention, stopped and orphan history, token totals after truncation and Bedrock JSON, regional profile selection, 403 handling, an 80% warning, blocked dispatch at the limit and reasoning payload shape. No paid provider calls.

**Phone.** Physical Android 11, developer APK, WebView. Revision 292 observed matching bodies and inverse controls for Like, Bookmark and Repost. Repost removal matched directly. Like and Bookmark removal required an explicit Check and were confirmed off. A separate earlier Like was unknown and checked off. On 294, Follow and Unfollow both matched with inverse controls. Editor preparation twice encountered a replaced control. On 295, the reply to an owner post matched the request body, deletion observed both steps, and the fixture was absent from the visible Replies rows. No outstanding test write known.

| Workload | Run 1 | Run 2 | Run 3 |
| --- | --- | --- | --- |
| For you, 292, six alternating flings | 3/308, 117 ms | 1/318, 50 ms | 1/313, 50 ms |
| Following, 294, twelve forward flings | 48/364, 100 ms | 40/435, 84 ms | 36/387, 150 ms |

SDK frames over 50 ms / frames, rounded peak. Each run used 1040-pixel swipes with 500 ms pauses. The sustained runs include all scroll windows between gesture batches. Both fail the zero-miss budget. On 294 five process relaunches took 17374, 7946, 7327, 7587 and 16454 ms from applet.open to first Home rows, median 7946 ms. Viewer proof took 17053, 7598, 7138, 7243 and 16038 ms. The six-second goal remains unmet. Performance was not repeated after the budget and composer fixes in 295.

**Unverified.** No live account switch or unlock, message send, report step, full theme walkthrough, long-window position audit, live notification, PNG image check, paid provider, Gecko session, idle measurement or comprehensive navigation budget check.

### Flow review · 2026-12-16

Previously an unresolved read could leave only a skeleton. Pending screens now show Retry after ten seconds or offline and retry on reconnect. Premium and Subscription entries are omitted while plan reading is unreliable. Back should restore the same Home rows and settings position. See decision-0037.
Revision 300 displayed a conversation bubble on Android 11. Read-only panels retain the Send guard.
Startup profiling on 304 reached menu at 3280 ms, handle 3457, navigation 3479, profile 5333, verified 5428 and Home 5609 after open. Earlier drawer activation on 305 failed verification and was discarded.
Following, twelve swipes with 500 ms pauses. WebView long animation frames on 307 showed React scheduler callbacks with up to 50 ms forced layout and a scroll listener with 19 ms. SDK recorded 46/374 over 50 ms, peak 100 ms. Removing the synchronous scroll read and reading viewport height lazily gave 37/368, peak 117 ms on 308. Sharing the scroll position with the bars on 309 gave 47/369, peak 117 ms, so that experiment was removed. The budget remains unmet. No tracing code retained.

**Static verification.** The revision 314 source passed TypeScript, applet check, build and whitespace checks. Gzip bytes were 194249 for foreground JavaScript, 12388 for CSS and 61915 for the page module. No compatibility or storage migration. This pass also changed post metadata and sheets, profile and people rows, the media grid and controls, notifications, Explore, Keep, AI, icons, theme details and column width. Visual parity across these surfaces remains unverified.

**Synthetic verification.** Checked ticker matching with price and ticker examples. No new automated tests. Compilation alone does not establish browser interaction or write confirmation.

**Phone verification.** Android 11 development installs. A scrolled Home returned to matching post action rows after Back on 301. Pixel offsets and repeated reorderings remain unverified. Account controls appeared on 302 and 314. On 314 the menu also offered feedback, Lists, Community Note and hidden replies. The Lists handoff opened the website, but the final editor contents were not verified. Settings returned to the same visible range after Stats on 313. A pending read showed a timeout reason and Retry on 312. Reconnect, a stalled search and the menu failure path remain unverified.

Observed engagement elapsed times in milliseconds, add then remove. Home like 4116/3693 and bookmark 2163/2206 on 303. Following repost initially failed in 1504 on 309. After targeting the permalink, Home repost succeeded in 3434/4071 on 311. Detail like 2106/1612, bookmark 2177/1996 and repost 1941/1874 on 309. All successful pairs finished off without manual Check. No outstanding test writes. No reports, messages or publication.

Opened X’s poll editor, displayed four choices and duration controls, then discarded. Displayed three thread parts without submitting on 310. An empty editor opened X’s GIF search with results on 312. Done initially exposed a profile timeout. On 313 the Drafts handoff returned to Home through the corrected context selection. No draft content or attachment submission was tested. The regular Android picker remains device dependent.

Startup varied. On 311 the menu signal took 14195 ms and the first rows metric was 16596 ms. On 312 it was 6326 ms to rows. On 314 the menu, handle, navigation, profile and verification arrived 3551, 3736, 3757, 5728 and 5883 ms after host open. The applet reported 5952 ms to rows, 6061 ms from host open. The six-second target is not reliable. The retained scroll change has no final-build trace.

**Outstanding.** Site editors and settings switches require matching live controls. No list or community write, profile mutation, report interaction, notification audit or offline transition was tested. Profile image picking locally remains preview only. Audience, scheduling, location and X drafts use a clean editor handoff where available. No native GIF catalog, direct message attachments, creator automation, full recipient list, full Explore story header or reply sorting. Calls, Spaces and security remain site flows.

## Phone comparison follow-up

Retry a failed search on its own URL after reconnect. Media results use the post list, including its loading state. Back from a saved post should restore Keep. Preserve the verified account boundary and any saved playback choice.

### Comparison checks on Android 11

Static checks cover compilation and package validation only. No new tests. Phone checks used the development application on a physical Samsung handset. No account writes or credentials were needed.

- 315 and 316. A filtered GIF search timed out even after Retry. A real offline transition was not repeated.
- 317. More on a post detail offered account actions and report entry. No report action was selected.
- 318. All, Verified and Mentions appeared in order with the settings control. Notification content parity remains unconfirmed.
- 319 and 320. A landscape capture measured 2340 by 1080. Portrait playback and the new-posts indicator were not verified together. A saved copy opened detail and Back restored Keep. Older snapshots have no image URLs. They can show an image only if a matching live post is still available.
- 321 and 322. Inline autoplay now selects a smaller offered rendition. No autoplay timing was verified. The inbox opened and a read-only conversation had a disabled Send. Inbox startup still depends on the site's chat document.
- 323 through 325. Bottom navigation appeared on detail and Settings. Checked More and Share separately. Share offered private tools, copy and system sharing. No destructive confirmation was exercised.
- 326 through 329. Own profile showed its tabs, compose and Home. Opened a full-screen video and captured it after idle. Ordinary search returned posts on Top, full posts with playback on Media and Follow controls on People. Explore offered a menu per trend. The composer showed media, poll and more tools but could not verify a reply audience. Chat opened after cancellation.

- 330 through 333. Captured drawer, Settings, both timelines, detail and the player. After idle, Show controls restored Back, Download, Pause and Unmute. A filtered GIF search returned two cursor entries, zero posts and an empty page on Top and Media. The applet now shows the empty result and offers a separate broader search. That search showed two playable GIF controls. Online pull refresh returned posts again. No GIF autoplay or recovery across an outage was timed.

### Performance sample

On 331, twelve separated scroll gestures per tab produced 8 of 281 frames above 50 ms on Home and 5 of 289 on Following. Both peaked near 67 ms. Home held 36 rows including 7 with media and 10 quotes. Following grew from 30 to 115 before scrolling, with 32 media and 49 quotes. Neither list received a new batch during the sampled gestures. Both used the same window. This did not reproduce the earlier 37–46 slow frames in roughly 370. The later change removes repeated width reads and budgets height for quoted media. It still needs a continuous-scroll trace.

Eight first-row samples after development installs ranged from 5736 to 13275 ms. These measure applet start, not force-stopped launches or the Reload X command. The slow run included a warm profile timeout and another profile load. The frame shows connection progress and the observed handle during verification. No feed or unverified identity is persisted. Navigation, sustained scrolling, data delivery and idle budgets are not certified.

### Remaining differences

Missing website fields can leave photos, profile metadata, reply audience, story art, drawer totals and conversation times unavailable. There is no sports feed, suggested-chat list, recipient picker, video dock, native gallery, camera, live broadcast, undo or redo. The player retains Download and quality controls. The assistant, Keep, applet settings and chat filters remain available. Reply sorting covers loaded groups only. The private assistant had no configured provider. No account mutation, destructive dialog submission or report flow was tested.


### Final follow-up

Phone. On 334, the site showed two activity articles and the reader returned one bare row. On 343, two rows had previews and times. One had an avatar. The digest supplied none. The page returned ISO timestamps even though its field name suggests milliseconds. Activity links can sit beside the article or inside a digest. The reader now joins those links by status ID within the verified viewer and selected tab. Diagnostic counters were removed before installing 344.

Static. Type checking, applet validation and build passed for 344. Gzip sizes were 197485 bytes of UI script, 13828 bytes of CSS and 63934 bytes of page code. The schema remains 6. Search Retry reconstructs the requested query and tab, and a reconnect can retry while the first read is still pending. The audience control must belong to the editor dialog.

Synthetic. Twenty query and tab combinations produced distinct scopes and round-tripped. A synthetic media check rejected an unrelated host and resized an allowed CDN URL. These checks do not measure site behaviour.

Phone on 344. The notifications screen showed All, Verified and Mentions. After a pull on Media, the same tab stayed selected with two Play video controls, Compose post and Home. The empty composer exposed a disabled audience control. Cancel returned without posting. One Reload X sample reported 6860 ms from applet script start to rows. This excludes any preceding host work. Returned to the development launcher in portrait.
