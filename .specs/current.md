# Current X specification

Problem ID: applet-revamp
Problem: Revamp every applet with the native-feel guidance
Spirit animal: 🦉 Owl

## Identity

- Name X, applet id `x-bookmarks`, origin `https://x.com`. The UI was rebuilt on 2026-11-15 from the factory guidance (decision-0012); the page module, adapter, routes and backend are the earlier ones.
- Contexts, each with its own website history:
  - `primary` (`/home`): Home, Notifications, On X and Likes (screen `saved`), profiles opened from the side menu, and the composer.
  - `explore` (`/explore`).
  - `act` (`/home`, `start: "lazy"`): X's own controls for a like, repost, bookmark or quote on a post the primary page does not show (decision-0076).
  - The `account` context is gone (decision-0076): the Profile tab and the side menu open the account route in `primary`, which replaces itself with the profile.
- Tabs: Home, Search, Chat, Bookmarks and Profile, as the redesign draws them (decision-0045). Notifications opens from a bell in Home's header.
- Route screens: `home`, `notifications`, `saved`, `explore`, `post`, `profile`, `media`, `compose` and `account`. Every screen route needs the account (`requiresAccount`).
- Overlay screens: `library` (the Bookmarks tab's root), `chat`, `conversation` and `settings`.
- Sheets (overlay screens drawn as sheets): `folders` (Add to folder), `folder` (a folder's menu), `bookmark` (a library row's menu), `repost`, `menu` (the side menu, from the start edge), `download`, `export`, `provider`, `ask`, `answer` and `chatmenu`.
- Service: `library`, the shared `bookmarks` servelet from the repository `nirvana-applets/bookmark-servelet`, which runs on the phone (decision-0033). Every request goes under the namespace `x:<handle in lower case>` (decision-0034). The applet has no servelet code and no `servelets/` directory. The database is in Hacklet's private storage for this applet; the old `bookmarks` service's database is not read or imported.
- Published release: 0.5.0 in `published/`, built with the earlier SDK and tools 0.4.0 (protocol 2). The source now builds with `hacklet` 0.0.1; the next release raises the version and runs `hacklet applet publish` once `hacklet` 0.0.1 is installed from npm.
- Installed for development with `dev install`; it is not bundled into the APK.
- Storage collections: `settings`, `providers`, `chats`, `messages` and `notify` (see Data).
- Capabilities include `notifications`: the applet posts Android notifications for new X activity it sees in responses the page already loads (decision-0097). The earlier `preferences` and `operations` are no longer written; their documents are left alone.
- The [manifest](../applet.json) is the authority for origins and contexts, and [src/routes.ts](../src/routes.ts) for routes.

| Compatibility | Value |
| --- | --- |
| Manifest schema | 6 |
| Bundle format | 3 |
| Protocol | 3 (a bundle built before it shows "Needs update" until rebuilt) |
| Page control API (`adapterApi`) | 1 |
| Applet version | 0.5.0 |
| SDK and tools | `hacklet` 0.0.1 (not on npm yet: built against the local Hacklet with `link-framework.mjs`) |
| Kit | `hacklet` 0.0.1 (see `hacklet/kit.json`) |

## Product scope

The UI was first written as a separate applet, X2, to compare it with the earlier X UI. The developer preferred it, so it replaced the earlier UI here and X2 was removed (decision-0012).

- **Tabs:** Home, Search, Chat (a dot while an answer is ready), Bookmarks and Profile. Profile carries a Settings button. Home's top bar has the avatar, which opens a side menu with Profile, Bookmarks and Settings, and a bell for Notifications.
- **Timelines:** the Home and Notifications timelines.
- **Posts and profiles:** post detail with its conversation, and profiles with Posts, Replies and Media.
- **Media:** a media viewer with Save photo and Share.
- **Post actions:** like, bookmark (one control: a tap saves to the Library, a long press opens Add to folder), repost, quote and Show more.
- **Private row** on the opened post only, above the public actions under an "Only you see these" label: Ask, Check (off, see Known gaps), Save and File (decisions 0043, 0046).
- **Explore:** search with Top, Latest, People and Media.
- **Bookmarks:** segments Library, On X and Likes. Library is a grid of folder tiles (All saved, the folders, Unfiled) in their colours' themes; a tile opens the folder's own screen with Export and Ask this folder (Not yet). Library search has All folders, With media, Saved this year, Unfiled and folder chips and marks the words. A saved post opens on its own screen with its note, folders, Ask and Open on X. File it is a sheet of folder tiles with the note. Rows are drawn from snapshots, with selection for Add to folder, Remove from folder, Export and Remove. On X can add its loaded posts to the Library (decisions 0040, 0047).
- **Quiet:** videos play only on a tap; "Autoplay GIFs" off stills GIFs; "Hide posts that are only a video" filters Home, Notifications and profile posts (decision-0042).
- **Download:** photos at their original size and a GIF's MP4, one save per tap, named `x-<handle>-<postId>-<n>.<ext>`. Videos cannot be saved (decision-0035).
- **Export:** format cards for links as text, Markdown or CSV, Data as JSON, PNG image cards (with likes and views as saved, behind a switch) and a Markdown document, by Share or Save to Downloads in parts (decisions 0036, 0047). Chats export as Markdown or JSON.
- **Ask:** questions about a post or general chats to Anthropic, OpenAI, xAI, OpenRouter, any OpenAI-compatible `https` address or the Demo provider, with the user's own key; answers stream in the background behind a pill and are kept in Chat (decisions 0038, 0039). A stored provider opens on its detail (key, last test on this run, models, uses, Remove key). A refused key opens a sheet with Fix the key and another provider for this time (decision-0047).
- **Settings:** This build (Quiet, Appearance, Downloads, Mute), Your services (AI providers, Writing check, Bookmark store, Library), You (Your stats, Backup and restore) and About (Self-test, About). Pages without data or capability say Not yet (decision-0046). Notifications sits in its own group: one switch that asks Android, and Mentions and replies, Likes and reposts, New followers and Messages (decision-0097).
- **First run:** welcome, Connect your AI and a self-test, shown once and skippable; stored as `introDone` (decision-0046).
- **Composer:** new posts with up to four photos, and quotes.

Data authority:
- X owns accounts, posts, likes and its own bookmarks.
- The `library` service owns this applet's bookmarks, folders, notes and the post snapshots, one namespace per X handle (`x:<handle>`). The library, not X, decides whether a post's bookmark icon is filled. It never uses website cookies.
- Saving also bookmarks the post on X while "Also bookmark on X" is on (default off for new installs; a stored choice is kept); that write runs only after the Library save succeeds, is best effort and never undoes the save.
- AI requests go from the app page straight to the provider the user chose, after a tap on that post or chat. Nothing passes through a servelet or a server of ours.

Excluded:
- importing bookmarks from the old `x-bookmarks` servelet;
- paging through X's bookmarks automatically (On X adds what is loaded);
- an offline write queue;
- a media archive;
- PDF, archives and background export;
- sub-folders, spend limits, image attachments, editable prompt chips and a notification when an answer is ready.

Known gaps (platform or repository work, not this applet's):
- The servelet repository `nirvana-applets/bookmark-servelet` is private and has no default branch; the servelets the applet builds with are its commit `c12e729` on a feature branch. CI needs it public or a token, and the workflows pin the full sha. Until then their `with:` blocks stay commented and CI does not build the servelet.
- No secure secret storage in the SDK: API keys sit in the applet's document storage, masked in the UI and left out of every export and debug line (decision-0038).
- No clipboard API in the SDK: Copy uses `navigator.clipboard` and falls back to "Use Share".
- No network call for an applet that a server's CORS answer cannot block: Pangram refuses the app page, so Check is drawn disabled with the reason (decision-0037).
- No way to save a media stream the website's player holds, so videos cannot be downloaded (decision-0035).
- `hacklet.share` carries text and a link, not files: image cards are saved to Downloads, not shared.

## Defaults and overrides

| Rule id | Current choice | Origin and reason | Decision |
| --- | --- | --- | --- |
| default-platform-menu | Shell menu button, accent `#1d9bf0`, icon `assets/icon.png`. Every top bar leaves the button's corner clear (`--menu-corner`) | Factory default | |
| default-primary-navigation | Bottom tab bar of five icon-only tabs with labels for screen readers. Shown on tab roots only. Reselecting a tab returns to its root, or scrolls to the top when already there. Hidden in the media viewer, the composer and sheets | Factory default, with icons as in X | decision-0014 |
| default-pending-skeletons | One skeleton per destination: feed, notifications, post with thread, profile with banner, media grid, trends, people, saved posts, category choices and a photo frame | Factory default | |
| default-website-cue | The kit's external-link cue on every button that opens X: Edit profile, video tiles, profile links, Reply and the error states' View on X | Factory default | |
| default-theme-and-layout | Three main themes in Settings › Appearance: Solarized (Auto follows the phone, or fixed Light or Dark), White and Black; Solarized Auto is the default (decision-0096). The eight earlier themes (Dusk, Harbor, Moss, Lagoon, Ember, Cherry, Porcelain, Mist) stay under More themes, and an own light and dark pair can follow the system. Space Grotesk for titles, system font at 15px for text, 22px cards, pill buttons, round Back, grouped inset settings lists | Developer choice from the redesign | decision-0045, decision-0096 |
| default-attachment-preview | The composer shows photo thumbnails, each with a Remove button, plus a count out of 4 and a character count | Factory default | |
| Library editors | Add to folder, a folder's menu, a bookmark's menu, Export, Ask and the provider editor are sheets over the screen that opened them, with a grab handle; Android Back closes them first. The side menu is a sheet from the start edge | Agent choice; the earlier UI used full screens | decision-0015, decision-0041 |
| Discard draft | An in-app dialog "Discard post?" (Discard or Keep editing) through `onConfirmLeave` | Agent choice | decision-0016 |

## Routes

The router table and its order are in [src/routes.ts](../src/routes.ts). It lists `home`, `root`, `notifications`, `bookmarks`, `own-likes`, `bookmarks-alias`, `post-web` (`/i/web/status/:id`), `explore`, `search`, `hashtag`, `website-reply`, `compose`, `account`, `photo`, `post`, `likes`, `replies`, `profile-media`, the `website-*` paths in `X_PAGES`, then `profile`. Any URL without a route shows X's page in its context.

| Route id | Screen | Loading, empty, sign-in and error | Back | Status | Evidence |
| --- | --- | --- | --- | --- | --- |
| home, root, notifications | `home`, `notifications` | Feed or notification skeleton, X's empty text, sign-in prompt, error with Try again and View on X, stale notice | Context start or history | implemented | static |
| bookmarks, own-likes, bookmarks-alias, likes | `saved`: the On X and Likes segments of the Bookmarks tab, beside the Library (decision-0040) | As above | Context history | implemented | static |
| explore, search, hashtag | `explore` | Trends, people or feed skeleton, "No results" empty state, error | Context history; Back leaves a search | implemented | static |
| compose | `compose` | Progress bar while X's composer opens; sign-in prompt; error line | A draft asks "Discard post?" first | implemented | static |
| account | `account`, then replaced by the profile | Profile skeleton; sign-in prompt; an error with Try again and View on X when the page shows no handle | Context start | implemented | static |
| photo | `media` | Photo frame skeleton; a message with View on X when the page fails or shows no photo | Context history | implemented | static |
| post | `post` | Post skeleton with a thread line; while X counts replies and none are read, the page is held awake for them (at most 10 s per post) with a "Loading replies" spinner; "No replies yet." once X's thread is read (`fresh`), X counts no replies, none are read, and that has held for 1.5 s; more replies load as the end comes near | Context history | implemented | static |
| replies, profile-media, profile | `profile` | Banner and header skeleton, then a feed or grid skeleton; the header stays while a section loads; empty text only from X's own empty state (decision-0049); a missing or suspended account shows X's empty text with View on X; error | Context history | implemented | static |

When the website shows is the router's `decide` in `src/routes.ts` (decision-0077):

| Situation | What the person sees |
| --- | --- |
| Signed in, a routed screen, page loading, ready or failed | The applet's screen, with its own skeleton or error view |
| Account not known yet (cold start, no evidence) | The applet's screen in its loading state; never the website |
| Signed out (X's responses or X's page say so) on a screen route | X's sign-in page, as the website, until a page reports an account; then the screen comes back |
| A website route (`X_PAGES`: Messages `/i/chat`, lists, settings and the rest; the reply composer) or a URL with no route | X's page, as the website, on purpose |
| A handle route whose first segment is not an account (such as `/verified-choose`) | X's page |
| "Open on X", View website, Edit profile, Follow (decision-0086), Following and Followers | X's page (pinned until Done), with the website cue on the control |
| The page reports `auth` or `unsupported` | X's page |

No timer reveals the website. The hidden page loads no images, media or fonts (`src/page/block.ts`); Hacklet lifts the block while the website shows, and the applet lifts it while X's player plays a video full screen from the hidden page.

Every route keeps its applet screen while its page is late or failed (decision-0049): `src/main.tsx` sets no `onError`, and the router's default is `"applet"`. A page still loading past its readiness deadline draws the screen's error view ("X did not answer in time.", Try again, View website) when there is nothing to show, and "Couldn't refresh. Showing the last copy." over kept content; the composer shows its error line and the photo viewer its message. Links open with `sameDocument: true`, which asks X to route inside the current page; a Hacklet or a page that cannot loads the URL instead.

## Page module

[src/page.ts](../src/page.ts) builds the page module from X's own responses (decisions 0076, 0078):

- **Activity** (`src/page/activity.ts`, decision-0097): a passive surface that reads X's unread counts (`badge_count` and its GraphQL forms) and DM inbox updates (`dm/user_updates`, `dm/inbox_initial_state`) into the `activity` feed: two counts and up to 20 recent messages, each cut to 200 characters. Not persisted. Messages (sender and text) are read and published only while the applet asks with the `activityMessages` command, which it does only while message notifications are on; otherwise the inbox answers are not even parsed, and a new document publishes `listening: false` so the applet asks again. The detector takes its message baseline from the first value that carries an inbox answer (`inbox`), never from a badge answer, drops messages sent more than two minutes before it started, takes a message as the account's own by X's user id (an unknown sender counts as own) and never notifies a notice without a time. The tap reads only `dm/user_updates` and `dm/inbox_initial_state`. The response shapes are probes not yet seen on a device.

- **Surfaces** (`src/page/surfaces.ts`): each surface declares its feeds, the X operations its tap receives, its commands and its values. One network tap reads X's `/i/api/graphql` responses and hands each to the surfaces that name its operation; `src/page/normalize.ts` turns a timeline response into rows. Home, thread, profile, search, explore, notifications, saved and session publish feeds; `homeTab`, `more`, `act`, `actResult` and `tapCounts` are the surfaces' commands. The page itself never sends a request to X: it navigates, and X's page asks.
- **What still reads X's page**, each because there is nothing in X's responses for it:
  - `account`: whether X's page shows an account, the router's sign-in evidence until X's first response says (`src/page/account.ts`);
  - `ready.compose`, `composer`, `composer.text`, `composer.media` and `discardComposer`: the applet's composer writes into X's own;
  - `playVideo`: a video plays full screen in X's own player on the hidden page.

The data layer (`src/data`) reads the feeds as stores; the UI reaches it through `src/view/renderer.ts`, and every list draws through `src/view/rows.ts`, which files each row as the `item` entity the shipped row reads (`src/legacy.ts` `toView`). Display rules (`src/customize.ts`) are applied in the data layer (`src/data/display.ts`) to Home, Notifications and a profile's Posts and Replies; Saved and Media are never filtered.

Each screen opens its watches through `whenScreen(screen)`, so a watch reads only on its own screen's pages.

Rules the page module and data layer keep (decisions 0079 to 0083):

- **X's API hosts**: the tap reads X's API on `api.x.com` and on `x.com/i/api`, in both the `/graphql/<id>/<Operation>` and `/i/api/graphql/<id>/<Operation>` forms, and only on X's own hosts, through one helper (`xApiOf`, `src/page/normalize.ts`). `tapCounts` reports every response seen, the X API responses, the foreign ones and the unread ones; the Self-test says "No X responses seen" when none arrived.
- **Failures**: a list request X answers with a status other than 200 files an entry in the `load-errors` value (`src/page/errors.ts`, at most 20), cleared when the list merges again. The data layer (`src/data/failures.ts`) turns it into the list's `error` state when it has no rows, or `moreFailed` when it has rows; the list end then shows "Try again" and loads nothing by itself. A refresh that fails or times out shows a toast. A screen still loading after 12 s (`LOAD_DEADLINE_MS`, `src/ui/states.tsx`) shows a late notice with Retry.
- **Rows kept**: the page trims a list to 190 000 UTF-8 bytes; a thread's focal post and the posts above it are never trimmed. The data layer accumulates up to 400 rows per list (`src/data/accumulate.ts`), so rows the page trimmed stay drawn; a row's actions are enabled only while its post is in the post table.
- **Writes**: `act` reports `busy` while X's menu is open; the data layer closes it (`dismissMenu`, Escape) and tries once more. A repost whose outcome is unknown after its menu opened closes the menu. Each expected write is answered by the oldest unanswered match within 20 s; a response that names no post answers only a sole pending write (decision-0088). `act` finds a control only when its label and its place in the proven article agree, and clicks only a control still in the state the write turns away from, through a mark it always removes (decision-0087). Once a write is seen, a late or failed `actResult` is "unknown", never "failed"; X's errors 139 and 327 (already liked, already reposted) count as done.
- **Session**: a 401 or 403 does not sign out while X's page shows an account.
- **Lists**: the page keeps at most 80 lists, evicting keyed lists least recently used first; a request without variables appends only while a `more` is pending, and it ends the list only for a known request.

## Interactions

| Screen and control | Result | Input or command, navigation, website or store | Pending, failure and unknown | Status | Evidence |
| --- | --- | --- | --- | --- | --- |
| Tabs | Select the tab's context or URL | `select`, `navigate` | | implemented | static |
| Scrolling a tab root | The top bar and tab bar move away on a scroll down and return on a scroll up or near the top (decision-0023) | | | implemented | device |
| Home avatar | Open the side menu: Profile, Bookmarks, Settings; each row closes it and goes there (decision-0041) | `navigate({ screen: "menu" })` | | implemented | static |
| Post body, avatar, quote | Open the post or profile at once with its skeleton. A quote opens the quoted post from the id in X's response; a saved row without the address keeps it disabled | `navigate({ url })` | | implemented | static |
| Notification row | Open the post it names; the headline is bold, the post's text grey, with X's own type icon (decision-0026) | `navigate({ url })` | | implemented | device |
| Like | Toggle on X; a post X dropped from its page is scrolled back to first (decision-0025) | `act` (`like`) | Optimistic state with a pop animation; a failure or unconfirmed result reverts and says so in a toast | implemented | static |
| Bookmark (tap) | Save to or remove from the Library; also bookmark or un-bookmark on X while "Also bookmark on X" is on (decisions 0034, 0040) | `library` service `PUT`/`DELETE bookmarks/{postId}`; `act` (`bookmark`) best effort | The icon changes in the same frame; X is written only after the store write succeeds; "Saved" with Add to folder, or "Removed from Bookmarks" with Undo, which restores the Library only; a failed store write rolls back with a toast and leaves X alone; an X failure logs its code only | implemented | static |
| Bookmark (long press, 450 ms), private row File | Save if needed, then open Add to folder | `folders` sheet | | implemented | static |
| Add to folder sheet | New folder, then folders (recent first) with colour, count and a tick; a tap toggles at once; several posts get the folder in one batch | `library` service | "You already have a folder with that name"; "You have reached 200 folders"; a conflict rereads once, then "This changed elsewhere. Try again." | implemented | static |
| Library: search, folder rail, rows, selection | Search the store after 200 ms; filter by All, Unfiled or a folder; open a post; a row's long press opens its sheet (folders, note of 280 characters, Select, Remove with Undo); a chip's long press opens Rename, Colour, Move left, Move right, Export, Delete; selection offers Add to folder, Remove from folder, Export, Remove (decision-0040) | `library` service, pages of 30 | Skeleton rows; distinct empty texts for the library, a folder and a search; a retry row; sign-in state with no handle | implemented | static |
| On X: Add loaded posts to Library | Saves the loaded posts not yet saved, one at a time, oldest first; leaving the screen stops it | `library` service | "Added n" | implemented | static |
| Private row: Ask | Open the Ask sheet; with chats on the post, a badge and a choice of New question or a chat (decision-0039) | `ask` sheet | Without a provider, "Add a provider to ask" with Settings | implemented | static |
| Private row: Check | Drawn dimmed; a tap explains that Pangram refuses the app page, with Settings (decision-0037) | | | blocked | static |
| Private row: Download | One file saves at once; several open the Download sheet with one Save per file; a video shows "Video can't be saved yet" (decisions 0035, 0043) | `hacklet.downloads.save` first in the tap | A toast with the reason; the button stays ready | implemented | static |
| Ask sheet, pill, answer sheet, conversation, Chat | Send closes the sheet with "Asked. The answer will be in Chat." (or streams in place with "Keep Ask open while it answers"); the pill shows thinking, ready or failed; the conversation streams with Stop, Copy, Share, Regenerate, Try again and follow-ups; Chat lists chats with search, All/Posts/General and Rename, Pin, Export, Delete (decision-0039) | `fetch` to the provider; `chats`, `messages` storage | At most three requests at once, the rest wait; an answer cut by a background stop is asked again once on resume | implemented | static; the Demo provider's stream checked off-device |
| Export sheet | Choose a format, load the source in pages of 100 with Cancel, then Share (up to 100 000 characters) or Save part n of m; image cards one at a time in any of the eight themes (decisions 0036, 0046) | `hacklet.share`, `hacklet.downloads.save` first in the tap | "Loading n of total"; "Images could not be included" | implemented | static |
| Settings | Library (Also bookmark on X, Export everything, Clear library with a typed "clear"), Media (Autoplay GIFs, Hide posts that are only a video, Autoplay on x.com), Assistant (providers, Add provider, Keep Ask open), Detection (Pangram, disabled), Data (Export settings without keys, What this app cannot do yet) (decision-0041) | `settings`, `providers` storage; `library` service only on Export or Clear | | implemented | static |
| Provider sheet | Preset, label, key (masked as `••••` and the last four), base URL for Custom, model with Fetch models, Test, instructions, Save, Remove (decision-0038) | `providers` storage; `fetch` to the provider | "Works, n ms" or the plain error | implemented | static |
| Repost button | Open the `repost` sheet: Repost or Undo repost, and Quote, which opens the composer holding the post (decision-0025) | `act` (`repost`, `quote`) | The row shows the requested state until X confirms; failure and unconfirmed toasts; "Couldn't open the quote" | implemented | device |
| Reply bar | Pinned under a post's conversation when signed in: the account's picture and "Post your reply", which opens X's reply composer for the focus post, with the cue (decision-0027) | `navigate({ url })` | | implemented | device |
| Like motion | A like made here pops the heart and opens a pink ring around it; the count takes the action's color (decision-0028) | `act` (`like`) | | implemented | device |
| End of a list | X loads more rows, by itself when the end comes within 1600 px of the screen and the current page has delivered rows (decisions 0022, 0049) | `more` | Spinner; "You're all caught up for now." at once when X's page shows its end; a failure note with Try again, which stops autoloading. A load that runs to its 10 s deadline shows no note and does not retry by itself; the list loads again only once its last row changes or the screen is refreshed (decision-0050, limit) | implemented | device (before decision-0049) |
| Pull to refresh, Refresh button | Reload the page; Refresh goes to the top, where the newest arrive; the list merges, never drops rows (decision-0031) | `reload` | Pull indicator; progress bar | implemented | device |
| Video in a row | Plays full screen with sound in X's player over the applet; Back pauses it and returns to the same place; a row X dropped opens its post (decision-0030) | `useGrant("fullscreen")`, `playVideo` | "Couldn't play the video." toast with Play on X | implemented | device |
| New posts pill, go-up button | The pill shows newer rows waiting above on Home and Notifications; go-up shows on the reader's scroll up three screens down; both go to the top (decision-0032) | | | implemented | device |
| Photo, media tile | Open the media viewer; swipe, Previous and Next move through the post's photos in the viewer, or replace the entry for a photo opened from a link (decision-0017) | `navigate` | "Photo N of M" | implemented | static |
| Media viewer: Save photo, Share | Downloads, Android share sheet | `hacklet.downloads.save`, `hacklet.share`, the first await of the tap | "Saving to Downloads"; a toast on errors; without `limits.userActions`, View on X | implemented | static |
| New post button | Open the composer | `navigate` to `/compose/post` | Lifts above a toast | implemented | static |
| Compose: photo, Remove, Post | Pick up to four photos; post | `useFilePicker`, then `read`/`type`/`attachFiles`/`click` on X's composer | Progress bar and Post spinner; refuses when X's composer holds other content; "Your post was sent" toast. With a quote, the card shows and Discard goes through X's own (decision-0025) | implemented | device |
| Edit profile, profile links, Reply, Sign in | X's page in the context | `navigate({ url })` or `viewWebsite`, with the cue | | implemented | static |

## Website features

| Feature and where the site offers it | Handling | Status | Evidence |
| --- | --- | --- | --- |
| Post with photos, `/compose/post` | The applet's composer: `useFilePicker`, then `attachFiles` on X's file input | implemented | static |
| Repost and Quote, the repost menu | The `repost` sheet; Quote uses X's composer with the applet's over it (decision-0025) | implemented | device |
| Save photo | `hacklet.downloads.save` of the `name=orig` URL | implemented | static |
| Share post | `hacklet.share({ url })` | implemented | static |
| Video playback | The feed draws each video at its shape with its length; a tap plays it full screen in X's player over the applet, with no page change (decision-0030). GIFs play inline, silent, while "Autoplay GIFs" is on, and on a tap otherwise (decisions 0021, 0042) | implemented | device |
| Save a post's photos and GIF | The private row's Download: photos at `name=orig`, a GIF's MP4 from `video.twimg.com` (decision-0043) | implemented | static |
| Save a video | Not possible: X streams videos to its own player from `blob:` sources (decision-0035) | blocked | static |
| Bookmark on X | `act` (`bookmark`), best effort beside the Library save while "Also bookmark on X" is on | implemented | static |
| Autoplay setting, `/settings/autoplay` | X's page, opened from Settings → Media; the applet never writes X's settings | implemented | static |
| Reply composer, `/compose/post?in_reply_to=` | X's page (website on purpose) | implemented | static |
| Sign-in, `/i/flow/login` | X's page through `signInUrl` | implemented | static |

## Data

| Collection or service path | Owner | Key | Shape version | Notes |
| --- | --- | --- | --- | --- |
| `library` service, `/v1/namespaces/x:<handle>/bookmarks/{postId}` | Shared `bookmarks` servelet, local | Post id | Snapshot `v: 2`, `kind: "x.post"` | Snapshot (author, text up to 4 000 characters, rich parts while under 24 KiB, photos, poster, media, quote, `protected`, optional `likes` and `views` as shown when saved), `searchText`, note (280 characters), folder ids, `savedAtMs`, revision. A snapshot that fails `validSnapshot` shows as a plain row with its link |
| `library` service, `/v1/namespaces/x:<handle>/folders/{id}` | Shared `bookmarks` servelet, local | Random UUID | Store's | Name unique in the namespace, colour, position, count; at most 200; deleting keeps the posts |
| Local storage `x:saved-ids:v1:<namespace>` | Applet | Namespace | 1 | Every saved post id, for the feeds' bookmark icons, so the servelet does not start at launch (decision-0034) |
| `settings` | Applet document storage | `app` | 1 | `mirrorToX`, `autoplayGifs`, `hideVideoOnly`, `defaultProviderId`, `recentFolderIds`, `privateRowHintLeft`, `askStay`; stored values merge over the defaults |
| `notify` | Applet document storage | `marks` | 1 | High-water marks only: `{ account, notice, message, ids }`, the newest notice time, the newest message id and up to 200 seen ids; no content. Cleared on an account change (decision-0097) |
| `providers` | Applet document storage | Provider id (UUID) | 1 | `{ id, kind, label, baseUrl, model, apiKey, systemPrompt, createdAtMs }`; the key is never shown, logged or exported (decision-0038) |
| `chats` | Applet document storage | Chat id (UUID) | 1 | `{ id, title, providerId, model, post, messageCount, pinned, createdAtMs, updatedAtMs, lastAnswer }`; at most 200, the oldest unpinned goes first |
| `messages` | Applet document storage | `<chatId>:<seq, five digits>` | 1 | `{ chatId, seq, role, text, state, error, model, atMs, usage }`, the first user message with `context`; an answer is cut at 24 000 characters and 26 000 bytes (decision-0039) |
| `preferences`, `operations` | Applet document storage | | 1 | No longer written; earlier documents are left alone |
| Persisted feeds (`home-foryou`, `home-following`, `home-active`, `session`, `notifications` and the saved lists), `persist: true` | Hacklet's watch store for the applet, on the phone | Feed id | Feed's | The rows as X's responses gave them, drawn stale at the next start until X's fresh copy arrives (decision-0076). Sign-out calls `forget({ current: true })` on every context, which clears the watches' copies, the entities and Hacklet's copies, and the applet's in-memory avatars, media and authors. An account change forgets the same, so no list, post or count of one account shows under another (decision-0089) |

The namespace is created with `PUT /v1/namespaces/x:<handle>` once per run before its first other request. The servelet starts only when Bookmarks, the folder picker, an export or Clear library opens, or on a write. The store's routes and limits are in the servelet repository's `bookmarks/README.md`. The plan's `checks` collection for Pangram results is not created, since Check is off.

## Native feel

Nothing here has been checked on a device. The brief forbids devices and emulators, so every item stays not checked.

- [ ] Cold start signed in and signed out: not checked. `root` and `home` require the account, and the app opens on the Home feed skeleton.
- [ ] Landing URLs routed or listed as website pages: not checked on a device. These pages show the website on purpose:
  - the `X_PAGES` paths (messages, settings, lists, communities, premium and the rest);
  - the reply composer;
  - X's full-screen video viewer;
  - Edit profile;
  - the following and followers lists;
  - sign-in.
- [ ] Skeleton, error, empty and stale state on every routed screen: implemented for each screen, not checked.
- [ ] Details open at once: implemented (each push shows its skeleton), not checked.
- [ ] Pressed state, busy, outcome and Undo on every control: implemented, not checked.
- [ ] Back, overlays and scroll restoration: implemented (sheets close first; ScrollMemory on lists), not checked.
- [ ] Screen motion, no leftover copy after rapid Back: implemented with the kit's Stage and GhostLayer, not checked.
- [ ] Refresh: pull to refresh, plus a Refresh icon button with an aria-label. Not checked.
- [ ] Themes, 200% text, narrow width, reduced motion: eight theme token sets and a reduced-motion block are written. None checked on a device.
- [ ] Website cue on every control that shows the website: implemented, not checked.

## Current work and verification

- Notification fixes, 2026-12-11 (branch `feat/applet-notifications`): no backlog notification when a badge answer arrives before the inbox; no direct message text leaves X's page while message notifications are off; own messages told by user id. `check`, `build`, typecheck and `npm test` (54 tests) pass. Not checked on the phone.
- Notifications, 2026-12-10 (decision-0097, branch `feat/applet-notifications`): version 0.5.0; Settings › Notifications with an on/off switch that asks Android from the tap and a switch per kind; new mentions and replies, likes and reposts, followers and messages, detected only from responses the page already loads, never on the first copy, for the user's own actions or for the screen in view, deduplicated by id and collapsed to at most one post per minute and twelve per hour per channel. `check`, `build`, typecheck and `npm test` (49 tests, 14 new) pass. Not checked on the phone.
- Reload and account change fixes, 2026-12-10 (branch `feat/native-feel-architecture`), one commit per fix: during a full-screen video, X's Reload control and the applet's own Reload click reach X instead of toggling play; an account change also resets every list's held rows and Home's New posts anchors. `check`, `build`, `typecheck` and `npm test` (30 tests) pass. Not checked on the phone.
- Version 0.4.0, 2026-12-10 (branch `feat/native-feel-architecture`): the applet moves to 0.4.0 with the Hacklet SDK and tools 0.4.0, the release of the feed architecture it was rebuilt on; the About page shows 0.4.0, and the kit copy in `let/` is exported from the 0.4.0 tools. `build`, `check` (no warnings) and `npm test` (29 tests) pass with the local 0.4.0 framework linked. Not published and not run on a device.
- Performance and stability pass, 2026-12-10 (decisions 0093 and 0094, branch `feat/native-feel-architecture`): Following stays in time order when new posts or a reload meet rows held from a load more; the replies area says when replies take longer, with Try again; another account's profile draws a late first answer without a change. `check`, `build` and `npm test` (29 tests) pass and revision 128 is installed on the phone. With Hacklet's own changes of the same pass, the applet idle on Home costs 25 to 36 ms of CPU a second (about 1.2 cores before), and cached rows log 1.7 s after the applet opens. Still open: the list can show a blank area for about a second on the first upward fling after a long scroll down; a load more takes 1 to 10 s because X's hidden page is busy while it loads; For you stops without an end note at about 800 held rows; a tap on a list video usually opens the post, where the player is.
- Engineering and phone fixes, 2026-12-10 (decisions 0087 to 0092, branch `feat/native-feel-architecture`), one commit per fix: a control found by label and place only, clicked only in its pre-state through a mark removed in `finally`; a response without a post id credited to a sole pending write; every kept list and post forgotten on an account change; `node --test` tests (`npm test`); decision-0083 corrected; the six empty style files deleted. From the phone pass: a video's play button stays under the sticky header and tabs; your own profile shows no Follow and the name uses the text face; the Profile tab keeps your profile its root across Posts, Replies and Media; the full-screen video has a close button clear of the status bar, and the photo viewer's Close clears the menu corner; the New posts pill sits below the tab strip; Home keeps its rows when X's page reloads the timeline, and that copy waits under the pill; an image shown this session shows again with no fade; a search result tab moves inside X's page, also during the skeleton; the play tap taken from the window; the Locate check polling until located, with the round mark; the replies spinner centred; the selected Search lens drawn bolder; the player gets a bounded wait, and a failure offers Retry and Open on X; a list shows each post once. Kept, because they are still imported (decision-0082): `src/feed-hold.ts`, `src/screen.ts`, `src/legacy.ts` and `src/model.ts`. `check`, `build` and `npm test` (26 tests) pass. Checked on the phone at revision 118 in light and dark: Locate dry run 24 of 24, the phone-pass fixes, Explore Latest during the skeleton, videos, cold starts and a regression sweep. Open: a runtime crash when X navigates during a full-screen video; a New posts pill after a load-more can order older Following posts first; a brief blank list after fast flings; replies blank after the wait on a slow X; another profile's first load can time out.
- UI review fixes, 2026-12-10 (decisions 0085 and 0086, branch `feat/native-feel-architecture`), one commit per fix, checked on a physical phone in light and dark unless noted: the theme follows the system until one is chosen; the first frame of a cold start has the tab bar and media placeholders; the tab strip runs full width and keeps clear of the menu corner; another account's profile shows Follow or Following, opening it on X; the action bar on a fixed grid with five skeleton actions; the compose button leaves with the bars; an opened post shows its clock time and date, the reply bar and an end of conversation; long posts clamp at ten lines with Show more; the profile header title fades in once the name scrolls under it, bold counts, a round skeleton avatar and a tighter name; a list's conversation is joined by a line (seen in light only); one title size for pushed screens; your picture in the composer; no "not yet" controls. Not seen on the phone: the trend skeleton (Explore came from its kept list) and the search field and empty state (they need typing). Not done: the notifications' unread state (X's unread mark is not read, and Notifications was not opened); the "More posts" heading (no marker to read). The website cue stays on reply and the Following and Followers counts, and the private row stays above the public actions (decision-0046); the Refresh button stays (this spec's native feel list). Virtual lists now render one and a half view heights past each edge, painted in full (Hacklet SDK); a fling on Home showed no blank rows after it, against blank screens before.
- Fix round F1, 2026-12-10 (decisions 0079 to 0083, branch `feat/native-feel-architecture`), one commit per fix: X's API on `api.x.com` and `x.com/i/api`; UTF-8 trim and pinned thread rows; load failures, `moreFailed` and the late notice; 400-row accumulation and post-table actionability; menu dismissal and retry; expected writes answered in order; late results as unknown and errors 139 and 327 as done; no sign-out on 401 or 403 while an account shows; LRU lists and appends only while pending. Deferred (decision-0082): deleting `src/feed-hold.ts`, `src/model.ts`, `src/screen.ts`, `src/legacy.ts` and the older style files, and the second new-posts path. `check` and `build` pass. Not run on a device.
- Presentation, integration and the old path removed, 2026-12-10 (decisions 0077 and 0078, branch `feat/native-feel-architecture`): every screen route needs the account and the router's `decide` shows the website only signed out, on purpose or by Hacklet's controls; `/i/web/status/:id` opens the post screen; the hidden page blocks images, media and fonts. Display rules moved to the data layer, the lists share one bridge, Home's picture comes from the session, and a quote opens from its id. The DOM list and value readers (`timeline`, `dom.thread`, `header`, `posts`, `dom.trends`, `people`, `results`, `tiles`, `empty`, `photos`, `handle`, `selfAvatar`, the `ready.*` readers but `ready.compose`) and the commands `setLiked`, `setBookmarked`, `setReposted`, `quote`, `openQuote` and `loadMore` are deleted with `src/adapter/read.ts`, `src/adapter/pages.ts`, `src/pending.ts`, `ShowMore` and the unused screen helpers. `check` passes with no warnings and `build` passes. Not run on a device.
- Data layer foundation and Home, 2026-12-10 (decision-0076, branch `feat/native-feel-architecture`): SDK and tools 0.3.1; context `account` removed and lazy context `act` added; the page surfaces, the timeline normaliser and the list engine; the data layer with the post table and its overlay; Home reads For you and Following from the data layer with the remembered tab, the New posts pill, load more and refresh, and paints the kept copy at once. Notifications, X's bookmarks and likes, posts, profiles, Explore, search and the composer still read the DOM readers. `check` and `build` pass. Not run on a device: whether X asks for newer Home posts while the page is hidden, which the pill needs, is not known; Refresh is the path when it does not.

- UI performance, stage 2, 2026-12-06 (decisions 0053 to 0070, branch `feat/ui-performance`), one commit per item so each is measured and reverted alone: the tab bar has no backdrop blur; skeletons breathe in opacity; list changes wait while a finger is down or a fling runs and show at scroll idle, 220 ms (bug 17); the floating pills drop their shadows while their list scrolls; a held list's row renderer stays the same and only changed rows hear of a change; the row being read is found among the rows an observer saw, the browser's scroll anchoring holds it with the manual pin as the fallback, and its restore stops once settled; a pull moves its indicator without a render; the go-up button follows the scroll only far down; the People skeleton has no follow buttons (bug 21); a scroll to the top turns scroll anchoring off until it settles (bug 12); screen changes take 200 ms and none plays over a fling; a tap's pressed look shows at pointerdown; the progress bar runs on a full-width track (F); a search match has no side padding (bug 11); the Bookmarks header keeps its title (bug 15). Every virtual list recycles its rows, with a post's video and pop counts kept per post (decision-0070). `typecheck`, `check` and `build` pass with no warnings after every commit. Not run on a device: each item's keep or revert waits for the plan's gate 2 on the phone.
- UI performance, stage 3, 2026-12-06 (decisions 0071 and 0072, branch `feat/ui-performance`), one commit per item: a list row that opens its post tells Hacklet whether X's page holds the post's link (decision-0071). A tap wakes X's page at pointerdown and still opens on the lift; a scroll or fling takes no hold (decision-0072). `typecheck`, `check` and `build` pass with no warnings after every commit. Not run on a device.
- UI performance, code review fixes, 2026-12-06 (branch `feat/ui-performance`): a press takes no wake hold before the primary page's first live value (decision-0072, revised). On resume the account is read again from the page X holds, with no reload; a session X ended while away shows when the primary page loads again or a shown page says there is no account (decision-0075). A held list's anchor is a row on screen at read time, and a reselect settles at the top only the shown list. Go-up follows the scroll only when the list's top is above the screen. A touch ends on its target's own end events too, or after 3 s without one. A recycled row's long press is dropped when the row shows another key. `check` and `build` pass with no warnings after every commit. Not run on a device.
- UI performance, final review reverts, 2026-12-06 (branch `feat/ui-performance`): the lead's final review reverted three items that failed their rule on the phone. The `account` context starts eagerly again (decision-0052 withdrawn: first Profile open 4 s to 9 s against under 6 s). Every reader reads rendered text again, with no layout-free `textOf` (decision-0073 withdrawn: publish p90 140 ms cold and 115 ms in the journey against under 40 ms). The UI is one `foreground.js` again, with no split, lazy screens or chunk retry (decision-0074 withdrawn: first frame 1.34 to 1.38 s against 300 ms better asked). `check` and `build` pass with no warnings against the reverted Hacklet. Not run on a device; the re-measure waits for the developer.
- TODO, from the final review (finding X-A), not fixed on this branch: the post link step is still wasted. In the journey both post opens sent `linkHint` `"present"` (decision-0071), Hacklet did not find the link, and the step cost 464 ms and 808 ms. The lookup made the miss cheaper (p50 1.05 s to 464 ms), but the hint is wrong when it says present: find why a row `HeldList` counts as on X's page has no link Hacklet can find, in xlet and the runtime together.
- Applet load performance, phone verification, 2026-12-04: runs A to E on a physical phone, through xlet `c77336a`; see [the verification](verification-performance-architecture.md) for the before and after table, every bug found with its fix or reason, and the named misses (cold start floor, replies over 2.5 s, scroll blocks over 50 ms, trim levels 40 and 60, N-c, N-e, D/N-g and the deferred sweep bugs).
- Applet load performance, final review fixes, 2026-12-04: list rows take their text from their own list, never from the post page, deep held rows included (X1); a list row's text-only quote opens its post when X dropped the cell (X2); Home puts its row back again when X's first order arrives after Back (X3); a post cell without an avatar reads as nothing and rows keep the post as last shown (X4, cause not proven).
- Applet load performance, stage 3, 2026-12-04 (decision-0050): the applet moved to the SDK's screen model. The router asks for in-page navigation (`navigation: "inPage"`; the search route loads); every routed screen draws through `useScreenData`, with entity seeds for posts and profiles; rows read their own record (`useEntity`) and use the stable router actions, a per-post pending call and stable toast functions; Show more is `useLoadMore` after the list's last key; thread replies, search results and both media grids are virtual lists; display rules are data in `src/customize.ts`; rows open on the finger's lift; Home's first screen is kept on the phone and sign-out forgets it with `forget()`. `check` and `build` pass with no warnings against the worktree's SDK. Not run on a device. The SDK range in `package.json` stays at 0.3.0 until the SDK is published.
- Applet load performance, sweep triage fixes, 2026-12-04: profile Media and post pages are held awake for content X still owes (`waitWhen`), the replies spinner and a settled "No replies yet.", `openQuote` for text-only quotes, Library rows open their keep through `PostRow`'s `onOpen`, Library search state per screen, list rows draw the short time from `dateTime`, tab taps follow the shown primary URL, and the stray-click guard acts only after an open. `typecheck`, `check` and `build` pass with no warnings. Not run on a device.
- Applet load performance, gate 3 fixes, 2026-12-04 (decision-0050): the input-budget toast wording; a profile or post opened in the page takes no rows of the previous page; rows take their note and place on X's page from their own list; an empty profile section stops holding its page; sign-out forgets the in-memory media and authors; People results are virtual. `check` and `build` pass with no warnings. Not run on a device.

- Applet load performance, gate 1, 2026-12-04 (decision-0049): late and failed pages keep the applet screen, links ask X to route inside the page, every routed screen draws a late page's error view, `loadMore` reports X's end at once and nothing loads by itself after an empty list, and the profile's empty text comes only from X. `check` and `build` pass with no warnings. Not run on a device after the fixes. Kept for after the SDK work: the search query still loads as a full page (an in-page spike comes first), and screens move to the SDK's screen data and load-more hooks.

- Redesign phase C, 2026-12-03 ([plan](plan-redesign.md), decision-0047): the Library folder grid, the folder screen, File it tiles, the saved-post screen, Library search chips, provider detail, the Key refused sheet, export format cards and likes and views on image cards. `tsc` and `build` pass with no warnings. Not run on a device.

- Redesign phase B, 2026-12-03 ([plan](plan-redesign.md), decision-0046): the Settings pages of the redesign (Downloads, Mute, Your stats, Bookmark store, Backup and restore, Self-test, About, Quiet with video modes), the first run, the private row above the public actions, the Save media grid, Edit folder, themed image cards and the photo viewer's action bar. `tsc` and `build` pass with no warnings. Not run on a device.

- Redesign phase A, 2026-12-03 ([plan](plan-redesign.md), decision-0045): eight themes with the Appearance screen, Space Grotesk, themed components (`src/ui/list.tsx`, round Back, large titles, the full-width answer pill), the five tabs and grouped Settings. `typecheck`, `check` and `build` pass with no warnings. Not run on a device.
- Shared bookmarks and AI, 2026-12-03 ([plan](plan-shared-bookmarks-and-ai.md), decisions 0033 to 0043, branch `feat/shared-bookmarks-and-ai`): the Library in the shared bookmark store, the Chat tab, the side menu and Settings, quiet feeds, the private row with Download, export, and Ask with the user's own key. Implemented; `typecheck`, `check` and `build` pass with no warnings, and the build installs on emulator-5554 with status `current`. The emulator is signed out of X, and signed out the applet shows X's login page, so every journey that needs an applet screen is blocked until X is signed in there; see [the verification](verification-shared-bookmarks-and-ai.md). Live AI providers need a key. Check is off (decision-0037) and video download is blocked (decision-0035).
- Video and feed position, 2026-11-19 ([plan](plan-video-and-feed-position.md), decisions 0030 to 0032): videos play full screen in X's player over the applet, feed lists hold the reading position, and Home and Notifications have the New posts pill and the go-up button. [The design](design-video-and-feed.md) maps each finding; [the verification](verification-video-and-feed.md) holds the phone checks and [the review](review-video-and-feed.md) the code review. Hacklet keeps a suspended applet through the background memory trim (F-01) and keeps a page awake while its video shows.
- Official app parity, 2026-11-19 (decisions 0021 to 0029): implemented and checked on a physical phone against the official app; see [the verification](verification-official-app-parity.md). Left: autoplay of non-GIF feed videos (needs a developer decision or platform work), For you and Following, side-by-side recordings of every journey, most native-feel items, and G-010 to G-012.
- Runtime speed upgrade, 2026-11-18 (decision-0020): implemented, not checked on a device. Rebuilt for Hacklet's protocol 2, where Hacklet keeps each watch's last value and shows it at once as stale; screens already draw content over loading, and `delivered` now reads the watch's data state (`watchStatus`). Home's timeline watches are kept on the phone for the next start. When X shows no account and the applet last saw one, the applet forgets the kept pages. The feed list (Home, Notifications, Saved, Likes and profile posts) draws only the rows near the screen with `VirtualList`. Timeline images keep `referrerPolicy="no-referrer"`. `typecheck`, `check` and `build` pass with no warnings. To check on a device: a cold start shows the last Home timeline before X loads; Back to Home lands on the same post; Show more several times, then scroll up and down; dividers between rows; sign out, restart, and no earlier timeline shows.

- Local servelet, 2026-11-16 (decision-0018): superseded by decision-0033; the `x-bookmarks` servelet is deleted. The `bookmarks` service is the `x-bookmarks` servelet; the Node backend moved to `legacy/`. The servelet passes its 32 contract checks and installs on the emulator; the on-device journey is blocked because X answers the Google sign-in with "An unexpected error occurred", so the claim, a category write and a restart remain unverified on a device.
- 2026-11-15, static: `npm run check`, `npm run typecheck` and `npm run build` pass.
- Not run:
  - device installation;
  - the backend;
  - all native-feel scenarios;
  - posting, liking and bookmarking on a real account.
- Known risk: the sheets hold text inputs, and the Android keyboard over a bottom sheet is unverified. The earlier UI used full screens for this reason (decision-0015).

## Interaction migration, 2026-12-14

The current development source uses the shared React tap and pull bindings. Existing routes and refresh callbacks remain screen-owned. Type checks, existing tests and local builds pass. Physical interaction checks remain pending. The previous release record uses protocol 3 and SDK 0.0.1.

## Partial windows

2026-12-14. Keep unseen rows when X moves a pinned post. Anchor on a longest increasing series of shared rows, then reinsert unseen rows near those anchors. Preserve the existing separate policy for exact lists.

## Write receipts

2026-12-14. Require live account evidence, a durable decision and a fresh target check before a toggle. Keep uncertain results separate from confirmed state. Local saves report the local outcome independently of the website mirror.

Reread account-specific timelines on cold start. Keep unnamed replies unconfirmed. Ask the user to check uncertain actions before releasing the affected control. Use actual trimming and end-of-list evidence to distinguish a partial Saved window from a complete replacement.

## Account changes during actions

2026-12-14. Discard timeline rows and retire active pages when the viewer changes. Require a single live profile handle for actions. Invalidate queued taps and fallback attempts even if the original account returns.

## Menu ownership

2026-12-14. Recheck the menu’s relationship to the exact triggering control before confirming a repost or opening a quote. Unsupported menus stop without a second click.

## Conflicting triggers

2026-12-14. Reject menus shared by multiple controls, mismatched labels and controls moved outside their post.

## Ordered feeds and action recovery

Share current post objects across previously seen rows. Coalesce rapid taps for 200 ms and recover each action under its account and post. Clear account feedback on switch and keep alerts in memory.

The Profile tab waits at most 12 seconds for an account before showing retry and website controls. A signed-out state suppresses pending redirects.

Confirmed post changes update the shared base immediately. A failed reversal restores the last confirmed field and count before any new page read. Account replacement clears this state.

## Visible data and idle work

Home reads from a newer document can reconcile confirmed fields. Other surfaces and older documents cannot reverse them. Covered readers can rest after 12 quiet seconds. Alerts hold the reader while enabled.
