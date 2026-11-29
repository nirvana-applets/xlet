# Current Xlet specification

Problem ID: xlet-applet
Problem: Build the Xlet X.com applet
Spirit animal: 🦩 Flamingo

## Identity

- Name Xlet, applet id `xlet`, origin `https://x.com`. Created 2026-11-29 with `genesis-applet create` (template `react`), then rebuilt as a native X client on 2026-11-30 (decision-0002).
- Single-applet repository: `applet.json` at the root, release tags `v<version>`. Version 0.1.0, not published.
- Contexts, each with its own website history:
  - `primary` (`/home`): Home, Notifications, Messages, Bookmarks and the composer.
  - `explore` (`/explore`).
  - `account` (`/settings/account`): the Profile tab.
- Route screens: `home`, `notifications`, `collection` (Bookmarks and Likes), `explore`, `post`, `profile`, `media`, `compose` and `account`. Overlay screen: the `repost` sheet.
- No services, no storage collections and no capabilities.
- The [manifest](../applet.json) is the authority for origins and contexts, and [src/routes.ts](../src/routes.ts) for routes.

| Compatibility | Value |
| --- | --- |
| Manifest schema | 6 |
| Bundle format | 3 |
| Protocol | 2 |
| Page control API (`adapterApi`) | 1 |
| SDK and tools | 0.1.0-alpha.1 |
| Kit | 0.1.0-alpha.1 (see `let/kit.json`) |

## Product scope

The user asked for a new X.com applet named Xlet in its own repository, and chose a native X client (decision-0002). They then asked for Lens core from the workspace's X.com product notes: fact checks of posts by a backend that calls the Claude API (decision-0005). Murmur and the rest of Lens are out of scope.

- **Tabs:** Home, Explore, Notifications, Lens, Messages and Profile.
- **Lens:** a Verify button on every post; a check sheet with live steps, then a verdict, confidence, claims with their numbers, sources with stance filters and what Lens couldn't check; Helpful and Report an error; a Lens tab with this week's counts and the history of checks.
- **Home:** For you and Following, switched through X's own tabs.
- **Posts and profiles:** post detail with its conversation, and profiles with Posts, Replies and Media.
- **Bookmarks and Likes:** reached from Home's top bar and from profile links.
- **Post actions:** like, bookmark, repost, quote, share and Show more.
- **Explore:** search with Top, Latest, People and Media.
- **Media:** a media viewer with Save photo and Share; videos play full screen in X's player.
- **Composer:** new posts with up to four photos, and quotes.

Data authority: X owns accounts, posts, likes, bookmarks and messages. The Lens service owns checks and their feedback, in its own SQLite database. Genesis keeps Home's last timeline on the phone and forgets it on sign-out.

Excluded: Murmur, Lens features beyond the core (badges in the feed, auto-checks, sharing a check), an offline write queue, the applet's own messaging UI.

## Defaults and overrides

| Rule id | Current choice | Origin and reason | Decision |
| --- | --- | --- | --- |
| default-platform-menu | Shell menu button, accent `#1d9bf0`, icon `assets/icon.png`; top bars leave the button's corner clear | Factory default | |
| default-primary-navigation | Bottom tab bar of six icon-only tabs with screen-reader labels, on tab roots only. Messages opens X's page, which has Genesis's website bar instead | Factory default; Messages is the user's scope | decision-0003 |
| default-pending-skeletons | One skeleton per destination: feed, notifications, post with thread, profile, media grid, trends, people and photo | Factory default | |
| default-website-cue | The external-link cue on every button that opens X's page | Factory default | |
| default-theme-and-layout | X's palette, light and dark, system font at 15px | Agent choice from X's mobile app | decision-0002 |
| Home feeds | For you and Following segments under Home's top bar, one kept list per feed | Agent choice | decision-0004 |
| Lens depths | Quick 20 s, Balanced 45 s (a tap), Deep 90 s (from a long press or Try a Deep check). The product notes ask for 8, 30 and 90 s; Claude with web search can't finish a check in 8 s | Agent choice | decision-0005 |

## Routes

The router table and its order are in [src/routes.ts](../src/routes.ts). It lists `home`, `root`, `notifications`, `bookmarks`, `own-likes`, `bookmarks-alias`, `explore`, `search`, `hashtag`, `website-reply`, `compose`, `account`, `photo`, `post`, `likes`, `replies`, `profile-media`, the `website-*` paths in `X_PAGES` (messages, settings and other X pages), then `profile`. Any URL without a route shows X's page in its context.

| Route id | Screen | Loading, empty, sign-in and error | Back | Status | Evidence |
| --- | --- | --- | --- | --- | --- |
| home, root, notifications | `home`, `notifications` | Feed or notification skeleton, X's empty text, sign-in prompt, error with Try again, stale notice | Context start or history | implemented | static |
| bookmarks, own-likes, bookmarks-alias, likes | `collection` | As above, with a Back button | Context history | implemented | static |
| explore, search, hashtag | `explore` | Trends, people or feed skeleton, "No results", error | Context history | implemented | static |
| compose | `compose` | Progress bar while X's composer opens; sign-in prompt; error line | A draft asks "Discard post?" first | implemented | static |
| account | `account`, then replaced by the profile | Profile skeleton; sign-in prompt; error | Context start | implemented | static |
| photo | `media` | Photo skeleton; View on X when the page shows no photo | Context history | implemented | static |
| post | `post` | Post skeleton; "No replies yet." after 5 s empty | Context history | implemented | static |
| replies, profile-media, profile | `profile` | Header skeleton, then feed or grid skeleton; X's empty text; error | Context history | implemented | static |

## Page module

[src/page.ts](../src/page.ts), with the X adapter in `src/adapter/`:
- **Ready readers:** `ready.timeline`, `ready.post`, `ready.profile`, `ready.explore`, `ready.media`, `ready.account` and `ready.compose`.
- **Lists:** `timeline`, `posts`, `thread`, `trends`, `people`, `results` and `tiles`.
- **Values:** `header`, `empty`, `photos`, `handle`, `account`, `selfAvatar`, `feed`, `composer`, `composer.text` and `composer.media`.
- **Commands:**
  - `setLiked`, `setBookmarked` and `setReposted` wait for X's control to change state.
  - `quote` opens X's composer holding the post.
  - `selectFeed` presses X's For you or Following tab and waits for it to be selected.
  - `loadMore` waits for a new last row.
  - `discardComposer` and `playVideo`.

Readers read only the page they run in, never X's script objects, and never read or fill protected fields.

## Interactions

| Screen and control | Result | Input or command | Pending, failure and unknown | Status | Evidence |
| --- | --- | --- | --- | --- | --- |
| Tabs | Select the tab's context or URL; Messages opens X's `/messages` | `select`, `navigate` | | implemented | static |
| Home: For you, Following | Switch X's feed | `selectFeed` | The segment moves at once; a failure moves it back with a toast | implemented | static |
| Home: Bookmarks button | Open X's bookmarks | `navigate` to `/i/history` | | implemented | static |
| Post body, avatar, quote | Open the post or profile at once with its skeleton | `navigate({ url })` | | implemented | static |
| Like, Bookmark | Toggle on X | `setLiked`, `setBookmarked` | Optimistic, pop animation, Undo on bookmark removal, failure toast | implemented | static |
| Repost button | `repost` sheet: Repost or Undo repost, and Quote | `setReposted`, `quote` | Failure and unconfirmed toasts | implemented | static |
| Share | Android share sheet | `genesis.share` | Without `limits.userActions`, X's page | implemented | static |
| End of a list | X loads more rows, automatically near the end | `loadMore` | Spinner; "You're all caught up"; Try again | implemented | static |
| Pull to refresh, Refresh | Reload the page | `reload` | Pull indicator; progress bar | implemented | static |
| Video | Full screen in X's player | `useGrant("fullscreen")`, `playVideo` | Toast with Play on X | implemented | static |
| Media viewer | Swipe through photos; Save photo; Share | `genesis.downloads.save`, `genesis.share` | Toasts | implemented | static |
| New post button, Compose | Pick up to four photos and post | `useFilePicker`, `type`, `attachFiles`, `click` on X's composer | Progress and spinner; "Your post was sent" | implemented | static |
| Reply bar, Edit profile, Sign in | X's page, with the cue | `navigate({ url })` | | implemented | static |
| Verify on a post (tap) | `lens-check` sheet starts a Balanced check | `POST /v1/checks` on `lens` | Steps update about once a second; Stop keeps what Lens found; two failed reads show "Lens is unavailable right now" with Try again | implemented | static |
| Verify on a post (hold) | Depth picker: Quick, Balanced, Deep | as above | | implemented | static |
| Check sheet result | Verdict, summary, confidence, claims, sources (All, Supports, Contradicts, Primary), Couldn't check; a source opens its website | `GET /v1/checks/{id}` | Partial check after Stop or the deadline, with Try a Deep check; Can't verify and Opinion notes | implemented | static |
| Helpful, Report an error | Saved with the check | `POST /v1/checks/{id}/feedback` | Toast on success or failure | implemented | static |
| Lens tab | This week's counts and the history; a row opens its check | `GET /v1/checks` | Spinner, empty, Connect Lens, unavailable; reads again while a check runs | implemented | static |

## Services

`lens`, a remote service in [backend/](../backend/) (Node, `backend/service.json`, port 8796). It needs `ANTHROPIC_API_KEY` in the environment that starts it; without one `/health` reports `model: false` and new checks answer `MODEL_NOT_CONFIGURED`. A check runs two Claude calls: research with web search, then a verdict in a JSON schema. The service then sets a claim with fewer than two source domains to Can't verify and leaves opinions unrated. Checks run in the background because a Genesis service request ends after 15 s; the app reads them until they end. A running or recent (within the hour) Quick or Balanced check of the same post is reused.

## Website features

| Feature and where the site offers it | Handling | Status | Evidence |
| --- | --- | --- | --- |
| Messages, `/messages` | X's page in the primary context (website on purpose) | implemented | static |
| Reply composer, `/compose/post?in_reply_to=` | X's page (website on purpose) | implemented | static |
| Settings, lists, communities, premium and other `X_PAGES` | X's pages | implemented | static |
| Sign-in, `/i/flow/login` | X's page through `signInUrl` | implemented | static |

## Native feel

- [ ] Cold start signed in and signed out: not checked.
- [ ] Skeleton, error, empty and stale state on every routed screen: implemented, not checked.
- [ ] Details open at once; pressed, busy, outcome and Undo on controls: implemented, not checked.
- [ ] Back, sheets, scroll restoration and screen motion: implemented with the kit, not checked.
- [ ] Themes, 200% text, narrow width, reduced motion: tokens and a reduced-motion block written, not checked.
- [ ] Website cue on every control that shows the website: implemented, not checked.

## Current work and verification

- 2026-11-30, static: `genesis-applet check .`, `genesis-applet build .` and `tsc -p tsconfig.json` pass with no warnings.
- 2026-11-30, emulator: installs and shows X's sign-in page when signed out. Signing in with X's "Continue with Google" was blocked by X's "An unexpected error occurred" after Google returned, so no signed-in screen is checked on a device yet.
- 2026-11-30, static, Lens: `check`, `build` and `tsc` pass. The service was smoke-tested on the computer without a key (health, 503 on a new check) and with a rejected key (the check fails with MODEL_NOT_CONFIGURED); feedback and the list work. No check has run with a real key.
- 2026-11-30, phone (Samsung SM-M307F, the user's own phone, with their permission for this task): the Lens build installed (revision 6), but the screens were not looked at: the phone was locked and the device tool timed out.
- Not done: a committed `package-lock.json` and the GitHub workflows, which wait until the Let packages are on npm and the repository is ready to publish.
