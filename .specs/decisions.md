# X decisions

## decision-0001: Adopt current applet baseline

- Date and origin: 2026-11-01T19:24:48+05:30, agent adoption of existing code, README and recorded user choices. This is the record creation date, not a claimed date for every inherited decision.
- Choice and rationale: Preserve one stable `x-bookmarks` app, Home, Explore, Notifications, Saved, Profile, top-right native options, hidden sources and owned UI. The user requested durable local records and a shared menu default; existing UI/data decisions are preserved, not newly inferred approval.
- Evidence and supersession: [manifest](../applet.json), [current spec](current.md) and its historical evidence. Supersedes stale README version and blanket provider-action assertions, not historical records.

## decision-0002: Preserve product-specific choices

- Date and origin: 2026-11-01T19:24:48+05:30, inherited user design direction and agent implementation as described in previous README/code.
- Choice and rationale: Native mobile X design is the inherited user choice, with authenticated mobile website as fallback where native reference is unavailable. Preserve neutral palette, compact shared 15px/20px post text, 40px feed avatars, hairline separators, inline author/handle/time and icon actions. Saved has one Bookmarks/Likes/Categories row. Black media viewer keeps observed image identity and bounded Next/Previous controls. Preserve keyboard-safe category sheets, opaque themes, independent stores, at most 50 categories and 10 memberships per post, and rejection of deleting nonempty categories. The user requested native X identity and the five-section footer; exact token values, account-validation technique and action receipt implementation are inherited engineering choices.
- Evidence and supersession: [current spec](current.md), applet source and historical records linked there. Supersedes none. Future changed decisions append here and update current.md.

## decision-0003: Rebuild on SDK 0.0 with typed sources and screens

- Date and origin: 2026-11-06, the Genesis repository revamp requested by the user; implementation choices by the agent.
- Choice and rationale: The applet moves to manifest schema 5. Three sources publish typed data: `primary` for timelines, notifications, bookmarks, likes, posts, profiles and media, `explore` for trends and search, and `account` for the signed-in handle. One React foreground renders twelve screens. Like and bookmark run as declared intents instead of page scripts. The old separate alerts and saved sources are folded into `primary`. The account is observed from its own source at `/settings/account`, and the Categories library opens only when that handle matches the handle the service was created for. X now serves bookmarks at `/i/history` and own likes at `/i/history/likes`, so both routes, and the `/i/bookmarks` alias, open the Saved screen. Every screen leaves the shell menu button's corner clear. Product choices from decision-0002 stay in force.
- Evidence and supersession: [manifest](../applet.json), [sources](../src/sources) and the 2026-11-06 device check in [current](current.md). Supersedes the schema 3 page and source structure described in decision-0001; the five sections and the service data stay.

## decision-0004: Edit categories on screens

- Date and origin: 2026-11-06, agent choice during the SDK 0.0 rewrite.
- Choice and rationale: Filing a post and managing categories push the `save` and `manage` screens instead of opening keyboard-safe sheets. A full screen keeps the name field clear of the keyboard, and Android Back closes it through the stack. The limits of 50 categories and 10 categories per post, conflict rereads, the delete confirmation and the refusal to delete a nonempty category are unchanged.
- Evidence and supersession: [save screen](../src/screens/save.tsx), [manage screen](../src/screens/manage.tsx). Supersedes the keyboard-safe category sheets in decision-0002.

## decision-0005: Shared post intents, account revalidation at the root and restored filters

- Date and origin: 2026-11-06, fixes from the revamp implementation review; implementation choices by the agent.
- Choice and rationale: Like and bookmark are declared on both `primary` and `explore`, and a post acts through the source of the screen it is shown on, so posts in search results act on the page that shows them. The account is read again with `reload("account")` from the app root on every resume instead of a custom adapter intent, so the Profile tab and the Categories handle check follow a sign-in or sign-out made elsewhere. Categories restores its search and category filter from `preferences` again, as before the SDK 0.0 rewrite.
- Evidence and supersession: [page helpers](../src/sources/page.ts), [app](../src/app.tsx), [categories screen](../src/screens/categories.tsx). Amends decision-0003 on where intents run.

## decision-0006: Adapter pages, regions and contexts

- Date and origin: 2026-11-08, step 9 of the session projection migration requested by the user; implementation choices by the agent.
- Choice and rationale: The applet moves to manifest schema 6 with an adapter instead of typed sources and intents. Home, Notifications and Saved share the `primary` context; Explore and Profile have their own, so each keeps its X history. Like and bookmark are desired-state `setLiked` and `setBookmarked` actions on the post rows, which click X's own controls. Show more is a `loadMore` page action that scrolls X's page, since X loads rows as the page scrolls. A post's thread is one region split at the post the URL names, because X shows the conversation as one column. Unrouted X pages show X itself, replacing the `website-*` routes and the `unsupported` screen; the `/:handle` profile route also matches one-segment X pages, which the profile page reports as an error.
- Evidence and supersession: [manifest](../applet.json), [adapter](../src/adapter.ts), [app](../src/app.tsx). Supersedes the sources and intents of decision-0003 and decision-0005; the account reload at the root and restored Categories filters of decision-0005 stay in force.


## decision-0007: Move to the open SDK

- Date and origin: 2026-11-12, step 11 of the developer's open SDK plan; the reader and command shapes are the agent's choices, following Hacker News.
- Choice and rationale: [src/page.ts](../src/page.ts) replaces the adapter with named readers (`ready.<page>`, `account`, `timeline`, `thread`, `header`, `posts`, `trends`, `people`, `results`, `empty`, `photos`, `handle`) and commands (`setLiked`, `setBookmarked`, `loadMore`); the read functions in `src/adapter/` stay. Like and bookmark take `{ id, liked }` and `{ id, bookmarked }` and answer at once when X already shows that state. The route table in [src/routes.ts](../src/routes.ts) keeps the 15 routes in order and adds `website: true` routes for the one-segment X paths that are not profiles, before `/:handle`, so those pages show X instead of a profile error. The account screen and the Categories library read the handle from an `account` watch, since the router reports only whether the person is signed in.
- Evidence and supersession: [page module](../src/page.ts), [routes](../src/routes.ts), [screen helpers](../src/screen.ts). Replaces the adapter runtime of decision-0006 and its one-segment profile error; screens, data and behavior are otherwise unchanged.

## decision-0008: Keep the account across pages and refuse non-handles in the profile reader

- Date and origin: 2026-11-12, the agent, fixing findings 1 and 3 of the [open SDK migration review](review-open-sdk-migration.md), so that decision-0007's "behavior unchanged" holds.
- Choice and rationale: `useAccount` in [src/library.ts](../src/library.ts) keeps the last handle the `account` watch read in the Profile tab's context, across that context's pages, as the old store's account did. It forgets the handle when the person is signed out, and on resume or Done, when the app root reads the account page again. While the handle is unknown, a `/<handle>/likes` page shows as "Likes" without the Saved row. `profileReady` in [src/adapter/pages.ts](../src/adapter/pages.ts) again throws for a first path segment that fails `^[A-Za-z0-9_]{1,15}$` or is a reserved name in any case; the router shows X's page for that error, so such paths no longer wait for the deadline. The `website-*` routes stay for the exact lowercase paths.
- Rules and journeys: Categories and Save to categories while the Profile tab shows X's own page; the Saved row's Likes; one-segment X paths.
- Evidence and supersession: static checks only. Refines decision-0007's account reading and restores the one-segment check it replaced, without the profile error screen.

## decision-0009: An app icon

- Date and origin: 2026-11-13. The developer asked to bring X up to date with the rest of the ecosystem; the artwork is the agent's, following Hacker News's icon.
- Choice and rationale: `shell.icon` is [assets/icon.png](../assets/icon.png), 512 px original artwork: a white speech bubble with a bookmark ribbon cut out of it, on a transparent background that the shell fills with the `#1d9bf0` accent. It shows the app's two jobs, reading posts and saving them, without copying X's logo. With the icon, the applet grid, the launch splash, the Recents card and pinned shortcuts show it instead of the letter X. X is not bundled into the APK, so it gets no app drawer entry.
- Evidence and supersession: [manifest](../applet.json), [icon](../assets/icon.png); device check on 2026-11-13 (see current work). Adds to decision-0003's accent; nothing is superseded.

## decision-0010: Post with photos, save a photo, share a post

- Date and origin: 2026-11-14. The user asked to write a post with up to four photos from the app, see the photos before posting and post it, to save a photo from a post and to share a post; the screen and selectors are the agent's choices, following the factory's website features recipes.
- Choice and rationale: `/compose/post` routes to a `compose` screen over X's composer, hidden in `primary`, ready when X's editor and file input are present. The person writes and picks photos in the applet (`useFilePicker`, up to four, thumbnails with Remove, default-attachment-preview); Post types the text (trusted typing when X's editor needs it), attaches the photos with `attachFiles` until X shows that many, and clicks X's Post with `navigates` and an `expect` that X did not move to a sign-in flow. The draft stays after a failure, and leaving with a draft asks first. A reply (`in_reply_to`) keeps X's own composer, since its context is the post above it. Save photo in the media viewer calls `genesis.downloads.save` with the original-size photo URL; Share in the post action bar calls `genesis.share` with the post URL. Without `limits.userActions` each falls back to revealing X.
- Rules and journeys: requirement-user-tap-actions, default-attachment-preview; Home's New post, the media viewer, every post's action bar.
- Evidence and supersession: [compose screen](../src/screens/compose.tsx), [composer readers](../src/adapter/compose.ts), [routes](../src/routes.ts), [media viewer](../src/screens/media.tsx), [post](../src/components/post.tsx). Static checks only; device verification is blocked by sign-in (see current work). Replaces "Compose opens X's page" from the interactions; nothing else is superseded.

## decision-0011: X's root is Home, and its landing page means signed out

- Date and origin: 2026-11-15. The developer asked for a UX pass over every applet; the route and reader change are the agent's.
- Choice and rationale: X sends a signed-out `/home` to `/`, which showed X's "Get the app" landing page as the website. A `root` route maps `/` to the Home screen with `requiresAccount`, so the router treats a signed-out root as a sign-in case and opens X's login. The account reader also counts a page with no `main` and the landing page's Sign in link (`a[href^="/i/jf/onboarding/web?mode=login"]`) as signed out, because that page has no `loginButton`; the `main` check keeps signed-in pages that link to sign-in from counting; without it the page stays on the skeleton until the readiness deadline.
- Rules and journeys: default sign-in handling; launch while signed out, Done from sign-in.
- Evidence and supersession: [routes](../src/routes.ts), [account reader](../src/adapter/read.ts); device check on 2026-11-15 (see current work). Nothing is superseded.

## decision-0012: Replace the UI with X2's

- Date and origin: 2026-11-15; a user instruction ("I don't need two X applets, I only wanted to compare the two. I like X2").
- Choice and rationale: X2 was a separate applet (`x2`) that kept this applet's page module, adapter, routes and backend and wrote every screen, component and style fresh from the factory's native-feel guide and UI kit. Its `src/` replaces this applet's `src/`; the id `x-bookmarks`, the name X, the icon, the `bookmarks` service on port 8788 and its state are kept, so stored categories and device storage carry over. The `x2` applet, its port and its records are removed; its backend state under `services/x2/` is left on disk untouched.
- Evidence and supersession: `check`, `typecheck` and `build` on 2026-11-15, and the phone check in the change record. Supersedes the screen and component structure of decision-0003 and the full-screen editors of decision-0004; the product choices of decision-0002 stay.

## decision-0013: Keep the page module, adapter and backend

- Date and origin: 2026-11-15; agent choice when X2 was built.
- Choice and rationale: only the UI changed. `src/page.ts`, `src/adapter/`, `src/model.ts`, `src/actions.ts`, the route table, `backend/` and `start.sh` keep their behavior, except reader fixes found on the phone (the empty-state reader and the photo reader picking the photo under the viewer's own box).
- Evidence and supersession: none superseded.

## decision-0014: X's look, with icon-only tabs

- Date and origin: 2026-11-15; agent choice.
- Choice and rationale: the palette follows X's mobile app, with its own colors for like and repost. The tabs show icons only, with labels for screen readers; the chosen tab fills its icon over a pill. The tab bar shows only on tab roots, as the factory's `motion.md` asks; X itself keeps it on pushed screens.
- Evidence and supersession: refines the look in decision-0002.

## decision-0015: Save and Manage as sheets

- Date and origin: 2026-11-15; agent choice.
- Choice and rationale: `save` and `manage` draw as bottom sheets in their own stage. The screen below stays in place and is inert, and the sheets rise in, swap and close as `motion.md` describes. The earlier UI used full screens because of the keyboard; the native-feel overlay guidance asks for sheets.
- Evidence and supersession: supersedes decision-0004. The keyboard over a sheet is checked on the phone (see the change record).

## decision-0016: An in-app Discard dialog

- Date and origin: 2026-11-15; agent choice.
- Choice and rationale: leaving a draft asks "Discard post?" in an in-app dialog through the router's `onConfirmLeave`, instead of the browser's `confirm()`, so it matches the app and its theme.
- Evidence and supersession: none superseded.

## decision-0017: The media viewer pages through known photos itself

- Date and origin: 2026-11-15; agent choice after a phone check.
- Choice and rationale: a `replace` navigation loads the URL as a new page, so moving X's page between photo URLs reloaded X, and Close then returned to a new Home feed. When a photo opens from a post or the profile Media grid, the applet keeps that post's photos and the viewer pages through them itself; X's page stays on the opened photo. A photo opened another way, such as a link, still pages through X's viewer by replacing the entry.
- Evidence and supersession: refines the viewer in decision-0002.

## decision-0018: Keep categories in a local servelet

- Date and origin: 2026-11-16, user request to move every applet's server-side feature to the serverless mechanism, after Hacker News moved its backend to a servelet.
- Choice and rationale: the `bookmarks` service runs as the `x-bookmarks` servelet, a Go port of the Node store compiled to wasm, with the same endpoints, limits, revision checks, receipts and error codes. Categories no longer need a computer, port 8788, a tunnel or a token. The Node server read the library's handle from `X_EXPECTED_HANDLE`; a phone has no operator to set it, so the library is now claimed by the first signed-in X account that opens it, through `POST /v1/library { expectedHandle }`, and the applet opens the library only once it knows the account. A different account still sees "Different account"; clearing the applet's data lets it claim a new library. Records in the old Node database are not copied to the phone. The Node backend is kept under `legacy/` for history, and `start.sh` stays because the collection launcher expects one.
- Evidence and supersession: [service.json](../service.json), [library](../src/library.ts) `open`, the servelet in the servelets collection (`x-bookmarks/`), [legacy](../legacy/README.md). Supersedes the computer-hosted backend on port 8788 kept by decision-0012; the service id and record shapes are unchanged.

## decision-0019: Keep the three contexts and the timeline reader

- Date and origin: 2026-11-17; agent choice after a phone measurement. Problem ID: `applet-performance` · Problem: Find what makes page switches, loads and like/save actions lag in the built applets · Spirit animal: 🐆 Leopard
- Finding: Genesis now starts an applet's pages one after another and rests each page the applet is not using. On a phone, X idle on Home cost 4 to 30 ms of processor time per second (it was about 3000 with every page running), the cold open took 8.5 to 11.2 s (15.4 s before), and the app and its pages used about 530 MB together (870 MB before).
- Choice and rationale: the `account` context stays. It is the Profile tab, with its own history, and it now starts last and rests. Reaching the profile through `primary` would put it in Home's history and reload Home's page for each visit. The timeline reader stays as it is: X's own page keeps only the rows near the screen, the list is `virtualized`, and rows are memoized by key. A page module list has no row limit to set, and windowing the applet's own feed would change scrolling for no measured gain.
- Rules and journeys: Home, Explore, Profile.
- Evidence and supersession: phone measurements, 2026-11-17. None superseded.

## decision-0020: Render from kept data, keep Home on the phone, window the feed

- Date and origin: 2026-11-18; agent choice while upgrading the applet to Genesis's runtime speed work. Problem ID: `applet-performance` · Problem: Find what makes page switches, loads and like/save actions lag in the built applets · Spirit animal: 🐆 Leopard
- Choice and rationale: Genesis now keeps each watch's last value and shows it at once, as stale, while the page reads again, and offers a virtual list. Screens keep drawing content whenever there is data, fresh or stale. Home's timeline watches use `persist`, because Home is the first screen; direct messages stay on X's own website and are never kept. When X shows no account and the applet last saw one, the applet calls `forgetCached`; it remembers only "signed in" or "signed out" in its own storage, so a signed-out start does not forget on every start. The feed list uses `VirtualList`, because the timeline reader keeps every row X has shown and grows with each Show more. The conversation stays a plain list, since it splits around the focused post. The photo viewer still waits for the current page's photo instead of showing a kept one, because paging replaces its history entry.
- Rules and journeys: Home, Notifications, Saved, profiles, cold start, sign out.
- Evidence and supersession: [screen helpers](../src/screen.ts), [lists](../src/components/lists.tsx), [timeline](../src/screens/timeline.tsx), [app](../src/app.tsx). Supersedes decision-0019's choice not to window the applet's feed; the rest of decision-0019 stands.

## decision-0021: Feed videos at their shape, played in X's own viewer

- Date and origin: 2026-11-19; agent choice while implementing the official-app parity plan (G-001, G-003). Problem ID: `x-official-app-parity` · Problem: Make the X applet look and feel like the official X Android app · Spirit animal: 🦜 Parrot
- Finding: X streams its videos from `blob:` sources. The page names the files only in its React props, which page modules may not read (`genesis-applet check` refuses `__reactFiber`). X's embed endpoint refuses requests from the applet. The DOM gives each video's shape (the player's padding box), its length (the Play button's label) and, for GIFs only, a direct MP4 on `video.twimg.com`. That host refuses requests that carry the applet's address as the referrer.
- Choice and rationale: feed rows draw each video at its own shape (tall ones stop at 4:5, as X's feed crops them) with its poster, X's round play button and the length. A tap opens `/status/<id>/video/1`, X's own full-screen viewer, in the same context: it plays with sound and its own controls, and Back returns to the feed where it was. GIFs play inline in the applet, silent and looping, only the one most on screen, and none while the applet is hidden or with reduced motion on. The applet page sends no referrer. Videos that are not GIFs do not autoplay in the feed: that needs either the file names, which the rules keep out of reach, or X's own player drawn in the applet, which Genesis does not offer.
- Rules and journeys: Home, Notifications, Saved, profiles, post detail.
- Evidence and supersession: [reader](../src/adapter/read.ts), [inline video](../src/components/video.tsx), [post row](../src/components/post.tsx). Phone check 2026-11-19: posters at their shape with lengths, X's viewer opens and plays, Back keeps the feed position. None superseded.

## decision-0022: Lists load their next page by themselves

- Date and origin: 2026-11-19; agent choice while implementing the official-app parity plan (G-002). Problem ID: `x-official-app-parity` · Problem: Make the X applet look and feel like the official X Android app · Spirit animal: 🦜 Parrot
- Choice and rationale: X's app has no Show more button; the next posts are there before the user reaches the end. The end of each list (Home, Notifications, Saved, profiles, search) now runs `loadMore` when it comes within 1600 px of the screen, and again while it stays that near, with a spinner while it runs. It stops at X's end, and after a failure or a rate limit it waits for Try again so it never loops against X. It does not run while the applet is hidden or the list is stale.
- Rules and journeys: Home, Notifications, Saved, profiles, search.
- Evidence and supersession: [lists](../src/components/lists.tsx). Phone check 2026-11-19: Home grew from 2.6k to 15.4k px over three rounds of flings with no tap. None superseded.

## decision-0023: Bars move away while scrolling; Home's header is X's

- Date and origin: 2026-11-19; agent choice while implementing the official-app parity plan (G-004, G-005). Problem ID: `x-official-app-parity` · Problem: Make the X applet look and feel like the official X Android app · Spirit animal: 🦜 Parrot
- Choice and rationale: in X's app the top bar and the tab bar slide away as the feed scrolls down and come back on the first scroll up, so posts fill the screen. On tab roots the applet does the same: a scroll of 12 px or more down hides both bars, one up shows them, and within 80 px of the top, or on a change of screen, they always show. The tab bar floats over the screen, whose end keeps room for it, and the new post button dims while the bars are away. Home's top bar is X's: the account's avatar on the left, which opens the Profile tab, X's mark in the middle, and Refresh on the right. The avatar is read from X's Home page (`selfAvatar`) and kept on the phone with the timeline.
- Rules and journeys: Home, Notifications, Saved, Explore, Profile.
- Evidence and supersession: [app](../src/app.tsx), [timeline](../src/screens/timeline.tsx), [pages](../src/adapter/pages.ts). Phone check 2026-11-19: both bars leave on a scroll down and return on a scroll up; the avatar opens Profile. None superseded. Amended 2026-11-19 by decision-0031: a scroll counts only within 1.5 s of the reader's touch, so a list putting its row back does not move the bars.

## decision-0024: A post keeps the avatar and media it was read with

- Date and origin: 2026-11-19; agent choice after a phone check of decision-0022. Problem ID: `x-official-app-parity` · Problem: Make the X applet look and feel like the official X Android app · Spirit animal: 🦜 Parrot
- Finding: with lists loading by themselves, X's page scrolls far past the posts at the top. X recycles their cells, and the last read of some of them found no avatar and no media. The timeline reader keeps the records of posts that left X's page, so those posts came back without their pictures when the user scrolled up.
- Choice and rationale: the feed remembers the richest avatar and media it has seen for each post, for up to 2000 posts, and a read without them keeps the earlier ones. A post on X never loses its avatar or media, so the earlier read is right.
- Rules and journeys: Home, Notifications, Saved, profiles.
- Evidence and supersession: [lists](../src/components/lists.tsx). Phone check 2026-11-19: after ten flings (X's page at about 310k px), the top posts still show their avatars and videos. None superseded.

## decision-0025: Repost and Quote from a sheet; commands reach posts X dropped

- Date and origin: 2026-11-19; agent choice while implementing the official-app parity plan (G-006). Problem ID: `x-official-app-parity` · Problem: Make the X applet look and feel like the official X Android app · Spirit animal: 🦜 Parrot
- Finding: X's repost control opens a menu with Repost (or Undo repost) and a Quote link to `/compose/post`, which opens X's composer holding the post. On mobile web that composer's editor is a `textarea`, so its text is in `value`, not `innerText`. The quoted post's media sits beside its card with a "Remove media" button of its own. Leaving the composer through X's Back with content raises X's "Save post?" sheet, which otherwise stays open on the hidden page. Once lists load ahead (decision-0022), X's page is far below the posts the user sees, so X has dropped their cells and a command found no post to press. A video's length counted down in the feed, because X's player text is the remaining time while it plays on the hidden page.
- Choice and rationale: the repost button opens a `repost` sheet, as X's app does, with Repost or Undo repost and Quote. Repost closes the sheet at once and shows the requested state from the pending command until X confirms it. Quote presses X's Quote link; the composer route then shows the applet's composer with the quoted card, the "Add a comment" placeholder and a shorter editor, and the post goes out through X's own composer. Cancel, Discard and Back while quoting go through X's Back and X's Discard (`discardComposer`), so X's draft never lingers. Media inside the quote's part of X's composer is not counted as attached files. Each post read keeps `at`, where X's list placed its cell; when the post is not in X's page, like, bookmark, repost and quote first scroll X's page there and wait up to 4 s for the post. The video length comes from the player's "N minutes M seconds long" label when X gives one.
- Rules and journeys: Home, Notifications, Saved, profiles, post detail; composer.
- Evidence and supersession: [repost sheet](../src/screens/repost.tsx), [pages](../src/adapter/pages.ts), [reader](../src/adapter/read.ts), [composer reader](../src/adapter/compose.ts), [composer](../src/screens/compose.tsx). Phone check 2026-11-19: Repost and Undo repost change X's control and count; a quote posted through the applet shows on the profile with its card; Cancel then Discard returns to Home with X's page on `/home` and no sheet left; a like on a post X had dropped (X at about 390k px) scrolled X back and liked it; the length stays put. Seen and not changed here: lists miss posts X never drew while loading ahead fast, which show up only after X's page returns to them. None superseded.

## decision-0026: Notification rows read as X's app draws them

- Date and origin: 2026-11-19; agent choice while implementing the official-app parity plan (G-007). Problem ID: `x-official-app-parity` · Problem: Make the X applet look and feel like the official X Android app · Spirit animal: 🦜 Parrot
- Finding: the row read X's notification as one run of `textContent`, which joins its lines without spaces ("Community NotesReaders added…19hThese photos…"). X's rendered lines keep the parts apart: a headline, an explanation that ends in X's short time, then the post's text.
- Choice and rationale: the reader splits the row's rendered lines. The first line is the bold headline, the lines up to X's time explain it, with the time in grey after them, and the lines after it are the post's text in grey, at most four lines, as X's app shows it. The type icon is X's own icon path from the row, so every notification type has X's glyph without a table of types. A headline with "liked" colors it pink and one with "reposted" green; any other stays blue.
- Rules and journeys: Notifications.
- Evidence and supersession: [reader](../src/adapter/read.ts), [lists](../src/components/lists.tsx). Phone check 2026-11-19 on a Community Notes notification: X's icon, bold headline, explanation with "· 19h", grey post text. The test account has no like, repost or follow notifications, so those tones are not checked. None superseded.

## decision-0027: A pinned reply bar on post detail

- Date and origin: 2026-11-19; agent choice while implementing the official-app parity plan (G-008). Problem ID: `x-official-app-parity` · Problem: Make the X applet look and feel like the official X Android app · Spirit animal: 🦜 Parrot
- Finding: X's app ends a post's conversation in a "Post your reply" bar that stays at the bottom while the replies scroll. The applet's post detail offered Reply only in the focus post's action row.
- Choice and rationale: post detail shows a bar under its scroller once the focus post is read and the person is signed in. Its pill opens X's reply composer for the focus post, the same `/compose/post?in_reply_to=` page as the Reply action, so it carries the website cue. Replies stay on X's composer as before; the bar only adds X's place for them. Like X's bar, it starts with the account's picture, the one Home last read from X's header, since X's post page has no header picture to read. X's photo, GIF and expand icons on the bar are left out: each would open the same composer.
- Rules and journeys: Post detail, Reply.
- Evidence and supersession: [post screen](../src/screens/post.tsx). Phone check 2026-11-19: the bar shows under a post's replies with the account's picture, opens X's reply composer naming the post, and Done returns to the post. Compared with X's app on the same phone. None superseded.

## decision-0028: X's like burst, with counts in the action's color

- Date and origin: 2026-11-19; agent choice while implementing the official-app parity plan (G-009). Problem ID: `x-official-app-parity` · Problem: Make the X applet look and feel like the official X Android app · Spirit animal: 🦜 Parrot
- Finding: the investigation listed counts without the action's color. On the phone, the count already inherits the button's color, so a liked post's count is pink and a reposted post's green. What the heart lacked against X's app was the burst around it.
- Choice and rationale: a like made in the applet adds a pink ring that grows out of the heart and fades in 0.45 s, alongside the existing pop. It shows only for a like made here, never for a post that loads already liked. Reduced motion skips it, since every animation there ends at once and the ring ends invisible. Bookmarks keep their pop in blue, as in X's app.
- Rules and journeys: Like.
- Evidence and supersession: [post row](../src/components/post.tsx), [theme](../src/theme.css). Phone check 2026-11-19: liking a test post shows the ring, which then ends at opacity 0; the count is rgb(249, 24, 128). None superseded.

## decision-0029: Read one count while X animates it

- Date and origin: 2026-11-19; agent finding during the official-app parity check on the phone. Problem ID: `x-official-app-parity` · Problem: Make the X applet look and feel like the official X Android app · Spirit animal: 🦜 Parrot
- Finding: a post's like count read "1920" on Home while X changed it from 19 to 20. X animates a count by showing the old and new values together for a moment, and the reader took the control's whole text, so a read in that moment joined them.
- Choice and rationale: when a count's control holds more than one non-empty text, the count is the one that equals the number in the control's label ("20 Likes. Like"), else the last one. A control at rest holds one text, so it reads as before. The label's number has no K or M shortening, so for large counts the last text is the answer, which is X's new value in the transition the phone showed.
- Rules and journeys: every post row.
- Evidence and supersession: [reader](../src/adapter/read.ts). Phone check 2026-11-19: the "1920" read on Home; after the fix, Home counts read as X shows them. The moment of the transition was not caught again, so the fix's behavior in that moment is checked only against the DOM shape. None superseded.

## decision-0030: Videos play full screen in X's own player, over the applet

- Date and origin: 2026-11-19; agent choice while implementing the video and feed position plan (steps 3 to 5, V-01 to V-05, V-10 to V-12, V-15). Problem ID: `x-official-app-parity` · Problem: Make the X applet look and feel like the official X Android app · Spirit animal: 🦜 Parrot
- Finding: the plan's first route, X's HLS playlist found through the page's resource timing, gave no playlist on the phone: no `video.twimg.com` entry showed up in the page's resource timing while X's player streamed. No reader the check allows names the files (decision-0021). X's own player plays with sound when the page gets a user activation. X replaces its player while it starts and again when the page resizes, so a player put in full screen leaves full screen within a second, with the tap's activation already spent. Root full screen scrolls the page to its top, where X's list drops the post's row.
- Choice and rationale: a tap on a video grants `fullscreen` to the page that holds the post, then `playVideo` lays a transparent overlay outside X's React root and taps it with trusted input. Its handler puts the page root in full screen, marks the post's own player (not a quoted post's) and shows only that player through a stylesheet; a player X replaces passes the mark to its new one. The page keeps its scroll position. Back, or X's exit, pauses and mutes the video. Nothing navigates and the history gains no entry. A row X's page no longer holds opens the post's screen, where its player is. A failure shows a toast with Play on X. Playing inside the row needs X's files, so it stays out of reach. Genesis keeps the page awake while its video shows (platform change, approved by the developer).
- Rules and journeys: every screen that draws posts.
- Evidence and supersession: [video](../src/adapter/video.ts), [post row](../src/components/post.tsx). Phone check 2026-11-19: see [the verification](verification-video-and-feed.md). Supersedes the tap rule of decision-0021 (X's `/video/1` viewer); its GIF and shape rules stay.

## decision-0031: Feeds hold the reading position

- Date and origin: 2026-11-19; agent choice while implementing the video and feed position plan (step 6, F-02 to F-05, F-08, F-11, F-13, C-05 to C-08, C-11, C-14). Problem ID: `x-official-app-parity` · Problem: Make the X applet look and feel like the official X Android app · Spirit animal: 🦜 Parrot
- Choice and rationale: each feed list (Home, Notifications, Saved, Likes, profile posts) keeps its own held list, named by its path, in memory for up to 16 lists, and Home keeps its reading anchor on the phone. A change from X merges with `holdOrder`: rows are never removed, rows new above the first shared row join at the front, rows after X's last shared row join at the end, and a snapshot that shares no row joins at the front, since X's page started again. The first row at least half on screen keeps its offset through each change, which waits while a finger is down or the list moves. Home and Notifications keep separate lists, so a tab switch finds each as it was. The Refresh button shows the newest at the top. The page module remembers where X's list placed each post and moves the undrawn rows below a drawn one that moved, so commands reach posts X has dropped. Show more forgets X's end after a reload.
- Review, 2026-11-19 ([the review](review-video-and-feed.md)): each list name gets its own held list instance, so Bookmarks and Likes never mix. Saved and Likes drop rows X no longer lists between two it does, as an unbookmarked post; rows keyed by their text go when X's page starts again. Rows X's page no longer holds are not actionable. Offsets count from the stage's top, and only the reader's own scrolls move the bars (decision-0023), so the bars sliding never shifts the row being read. A tab reselect stops the hold.
- Rules and journeys: Home, Notifications, Saved, Likes, profiles.
- Evidence and supersession: [feed hold](../src/feed-hold.ts), [lists](../src/components/lists.tsx), [reader](../src/adapter/read.ts). Phone check in [the verification](verification-video-and-feed.md). Supersedes the scroll-memory rule of decision-0020 for these lists.

## decision-0032: A New posts pill and a go-up button

- Date and origin: 2026-11-19; agent choice while implementing the video and feed position plan (step 7). Problem ID: `x-official-app-parity` · Problem: Make the X applet look and feel like the official X Android app · Spirit animal: 🦜 Parrot
- Choice and rationale: below the top of Home and Notifications, rows that join above the screen wait behind a blue "New posts" pill under the top bar, as in X's app; a tap scrolls to the top, and the pill goes once the reader reaches them. Three screens down a list, the reader's own scroll up shows a round go-up button above the new post button; a scroll down, or the list putting its row back, does not. Both stick inside the list and take no room, so showing them moves no row.
- Rules and journeys: Home, Notifications; every feed list for go-up.
- Evidence and supersession: [lists](../src/components/lists.tsx), [theme](../src/theme.css). None superseded.

## decision-0033: Keep bookmarks in the shared bookmark store, starting fresh

- Date and origin: 2026-12-03; plan choice confirmed by the developer (technical decisions 1 and 2), carried out by an agent while implementing the shared bookmarks and AI plan (phase 0.2). Problem ID: `shared-bookmarks-and-ai` · Problem: One folder-based bookmark store for every applet, and an X applet built around it · Spirit animal: 🦫 Beaver
- Choice and rationale: `service.json` is `{ "serviceId": "library", "runtime": "local", "servelet": "bookmarks" }` and `applet.json` declares the service `library`. The new service id gives the store an empty database: bookmarks and categories kept by the old `x-bookmarks` servelet are not imported, by the developer's choice, and the old `bookmarks` database stays on a device that had the old version until the applet's data is cleared. The applet has no servelet code of its own: `servelets/` is deleted, and the Let tools find the shared repository, cloned at `applets/servelets`, as the nearest ancestor `servelets/` directory (elsewhere, `LET_SERVELETS_DIR` or `--servelets`). The CI `with:` blocks name `nirvana-applets/bookmark-servelet` at a pinned commit and Go 1.26.2, still commented while that repository is private. The servelet still runs on the phone, so the store stays private and works offline. The old `operations` queue is gone: the new routes are idempotent or revision-checked, so a failed write is retried by the user's next tap.
- Rules and journeys: L1 to L9.
- Evidence and supersession: [service.json](../service.json), [store](../src/store.ts), [genesis-check](../.github/workflows/genesis-check.yml), [genesis-release](../.github/workflows/genesis-release.yml). Supersedes decision-0018 (the `x-bookmarks` servelet, its library claimed by the first account, its receipts and categories).

## decision-0034: One library per X account, keyed by post id, with a local copy of the saved ids

- Date and origin: 2026-12-03; plan choice (technical decisions 3 to 5), with the local copy an agent choice from the Hacker News measurement while implementing the shared bookmarks and AI plan (step 1.1). Problem ID: `shared-bookmarks-and-ai` · Problem: One folder-based bookmark store for every applet, and an X applet built around it · Spirit animal: 🦫 Beaver
- Finding: Hacker News filled its icons from the store at every launch, which started the servelet's WebAssembly runtime: native heap rose from 24 MB to 78 MB (its decision-0022). X's feeds would do the same.
- Choice and rationale: every request goes under `/v1/namespaces/x:<handle in lower case>/`, labeled `X (@<Handle>)`; the applet sends `PUT` for the namespace once per run before its first other request to it. The item id is the post id. The snapshot is `{ v: 2, kind: "x.post", … }` as the plan's section 4.1 gives it; a stored snapshot that fails `validSnapshot` shows as a plain row with its link. The library, not X, decides whether a post's bookmark icon is filled. The signed-in handle comes from one account watch in the shell (moved from `library.ts`). While the account is checked again after a resume, screens show the last namespace seen; writes wait for a confirmed account and otherwise say "Checking your X account". The saved ids of each namespace are kept in this applet's local storage under `x:saved-ids:v1:<namespace>`, rewritten whenever the set changes, every access in try/catch; feeds read that copy and read the store only when there is none. The servelet starts only when Bookmarks or the folder picker opens, or on a write. Only this applet writes its namespaces, so the copy stays current.
- Rules and journeys: L1, L4, L5, L9; every feed's bookmark icon.
- Evidence and supersession: [store](../src/store.ts) `namespaceOf`, `snapshotOf`, `IDS_KEY`, `useIsSaved`, `useAccountWatch`. None superseded.

## decision-0040: The Bookmarks tab opens the Library, with On X and Likes beside it

- Date and origin: 2026-12-03; agent choice while implementing the shared bookmarks and AI plan (steps 1.4 and 1.5), where the plan left the tab's shape, the row's long press and Export open or in conflict. Problem ID: `shared-bookmarks-and-ai` · Problem: One folder-based bookmark store for every applet, and an X applet built around it · Spirit animal: 🦫 Beaver
- Finding: the plan's step 1.4 makes a long press on a row start selection, while step 1.5 makes it open the row's sheet. This applet's profile has no Likes section, so dropping the old Likes segment would lose the only way to reach X's likes. Export needs the files work of phase 4.
- Choice and rationale: the Bookmarks tab opens `library`, an overlay screen of this applet that is the tab's root; its segments read Library, On X and Likes, and the last two stay X's pages (`/i/history`, `/i/history/likes`) in the primary context under screen id `saved`. The tab returns to whichever of Library or On X was open last. A long press on a row opens its sheet (folders, note, Select, Remove bookmark with Undo); Select there starts selection mode with that row chosen, and Back ends selection before it leaves the screen. A long press on a folder chip opens the folder's sheet; the + chip opens New folder. The Library's top bar shows a search icon that becomes the field. Export, in the selection bar and the folder sheet, is left out until phase 4. On X shows "Add loaded posts to Library (n)" while it has loaded posts, which saves the unsaved ones one at a time, oldest first, so the newest ends up first in the Library.
- Rules and journeys: L2, L3, L6, L7, L8.
- Evidence and supersession: [library](../src/screens/library.tsx), [bookmark sheet](../src/screens/bookmark.tsx), [folder sheet](../src/screens/folder.tsx), [segments](../src/components/bookmarks.tsx) `BookmarkSegments`, [timeline](../src/screens/timeline.tsx) `AddLoaded`. Supersedes the Categories and Manage screens.

## decision-0041: Chat takes Profile's tab; Profile, Bookmarks and Settings open from a side menu

- Date and origin: 2026-12-03; plan choice (phase 2, steps 2.1 to 2.3), with the Profile row, Back from Chat and the Settings sections for later phases agent choices while carrying it out. Problem ID: `shared-bookmarks-and-ai` · Problem: One folder-based bookmark store for every applet, and an X applet built around it · Spirit animal: 🦫 Beaver
- Choice and rationale: the tabs are Home, Explore, Chat, Notifications and Bookmarks, X's app's order with Chat where it has Grok. Chat is the overlay screen `chat`, with no website page; it opens as the only overlay screen, so Back closes it and shows the tab under it, except over the Library, where it stacks so Back returns to the Library. Until providers come it says "Add an AI provider in Settings to start a chat" and leads to Settings at its Assistant section. The avatar in Home's top bar opens the sheet `menu`, drawn from the start edge by `Sheet side="left"`: it slides in with a transform in 250 ms over the sheets' scrim, follows a sideways drag, and leaves with the motion `sheet-close-left`. Its rows leave the menu for their place: Profile opens the account's profile in the primary context, so Back returns to Home (before the account is known it selects the Profile context, which finds it; the tab bar marks no tab there); Bookmarks opens the Library as the root; Settings replaces the menu. Settings is the overlay screen `settings` with sections Library, Media, Assistant, Detection and Data; Assistant and Detection say their feature comes in a later version, so the private row's Ask and Check can open them now. Clear library asks for the word "clear" typed, then sends `DELETE /v1/namespaces/{ns}` with the namespace's revision (reading it once more on a conflict) and creates the namespace again; Settings never reads the library on opening, so it never starts the servelet itself. Autoplay on x.com opens X's own page as the website; the applet never writes X's settings. Export settings saves the settings document as JSON through Downloads, from the tap.
- Rules and journeys: N1, N2, Q3.
- Evidence and supersession: [shell](../src/app.tsx) `TABS`, `choose`, `useSheetMotion`; [routes](../src/routes.ts); [menu](../src/screens/menu.tsx); [settings](../src/screens/settings.tsx); [chat](../src/screens/chat.tsx); [sheet](../src/ui/sheet.tsx); [store](../src/store.ts) `clearLibrary`. Supersedes the Profile tab; the `account` context and its routes stay.

## decision-0042: Quiet feeds: still GIFs and hidden video-only posts

- Date and origin: 2026-12-03; plan choice (phase 2, step 2.4), with which lists and which posts count agent choices while carrying it out. Problem ID: `shared-bookmarks-and-ai` · Problem: One folder-based bookmark store for every applet, and an X applet built around it · Spirit animal: 🦫 Beaver
- Choice and rationale: with "Autoplay GIFs" off, a GIF is never watched by the shared autoplay observer; it shows its still, the GIF label and a play badge in the same box, so nothing moves, and a tap plays it in place, silent and looping, and another tap stops it. Turning the setting off stops a GIF that plays. With "Hide posts that are only a video" on, `FeedList` drops from the keys it gives `VirtualList` every post with a video (not a GIF), no photos, no quote and no text, so a hidden post takes no room; a post whose text could not be read stays. Home, Notifications and profile posts filter; On X, Likes and someone's likes keep every post (`keepAll`), since the person chose those, and the opened post and the Library never filter. Rows read one setting through `useSetting`, which follows the shell's single `useSettings` and redraws only on that setting's change.
- Rules and journeys: Q1, Q2.
- Evidence and supersession: [video](../src/components/video.tsx) `InlineVideo`; [lists](../src/components/lists.tsx) `videoOnly`, `keepAll`; [settings](../src/settings.ts) `useSetting`. Narrows decision-0030's GIF rule: GIFs autoplay only while the setting is on.

## decision-0035: Videos can't be downloaded yet

- Date and origin: 2026-12-03; plan choice (phase 3, step 3.3), recorded by an agent while implementing the shared bookmarks and AI plan. Problem ID: `shared-bookmarks-and-ai` · Problem: One folder-based bookmark store for every applet, and an X applet built around it · Spirit animal: 🦫 Beaver
- Finding: X names a direct MP4 on `video.twimg.com` only for GIFs. Every other video streams to X's own player from `blob:` sources that the page builds from segments (decision-0030), so the applet has no URL that `genesis.downloads.save` could fetch, and a `blob:` download from x.com is not one Genesis saves.
- Choice and rationale: Download saves photos at their original size and a GIF's MP4. A post with a video still offers its photos and GIF; the Download sheet then shows the disabled row "Video can't be saved yet". A post whose only media is a video shows no Download. Settings → Data lists video download under "What this app cannot do yet". The capability needed is a way for an applet to save a media stream that the website's player holds, such as Genesis assembling and saving the stream of a `<video>` element in a context after the person's tap. Until Genesis has it, this applet does not try other ways, such as recording the screen or showing X's page to save from.
- Rules and journeys: D4.
- Evidence and supersession: [private row](../src/components/private-row.tsx) `hasStreamedVideo`, [download](../src/screens/download.tsx), [settings](../src/screens/settings.tsx). None superseded.

## decision-0043: The private row and the Download sheet

- Date and origin: 2026-12-03; plan choice (phase 3, steps 3.1 and 3.2), with the details below agent choices while carrying it out. Problem ID: `shared-bookmarks-and-ai` · Problem: One folder-based bookmark store for every applet, and an X applet built around it · Spirit animal: 🦫 Beaver
- Choice and rationale: the opened post's focused row draws `PrivateRow` under its action bar through PostRow's `below`; feeds never pass it. Its buttons are Ask (`ask`, a bubble with a spark), Check (`shield`, since `check` is the tick already used by the checks), Download and File. The caption "Only you see these" is decided once per opening from the shell's copy of the settings, and that opening lowers `privateRowHintLeft` by one, so the first three opened posts show it. File is the bookmark's long press: it saves when needed (mirroring to X as the setting says) and opens the folder picker. Ask and Check open Settings at their sections until phases 5 and 6. Download lists the photos, then the GIF, numbered from 1 in that order in `x-<handle>-<postId>-<n>.<ext>`. When the post has exactly one file and no video, the tap saves it at once, a lone GIF too; otherwise the sheet `download` shows a row per file with its thumbnail and its own Save, since each save needs its own tap, and a saved row shows a check and can save again. Every save calls `genesis.downloads.save` first in the tap, with nothing awaited; a failure says why in a toast and the button stays ready. `photoDownload` moved to `src/actions.ts`, next to `gifDownload`, and the media viewer uses it from there. Settings' Export settings writes from its tap the same way. When `settings.update` runs from a screen whose own read is still loading, it merges over the shell's loaded copy, so it never writes the defaults back.
- Rules and journeys: P1 to P3, D1 to D3.
- Evidence and supersession: [private row](../src/components/private-row.tsx), [download](../src/screens/download.tsx), [actions](../src/actions.ts), [post](../src/components/post.tsx) `useBookmark`, `below`; [post screen](../src/screens/post.tsx); [settings](../src/settings.ts). None superseded.

## decision-0036: Export formats and delivery limits

- Date and origin: 2026-12-03; plan choice (phase 4, steps 4.1 to 4.4), with the details below agent choices while carrying it out. Problem ID: `shared-bookmarks-and-ai` · Problem: One folder-based bookmark store for every applet, and an X applet built around it · Spirit animal: 🦫 Beaver
- Finding: `genesis.downloads.save` takes a `data:` URL of at most 2 MiB and one save per tap; `genesis.share` carries text and a link, not files. No PDF or zip library fits the size budget.
- Choice and rationale: `src/export.ts` holds pure builders from saved posts, with folder names resolved, to text: links as text, Markdown and CSV, Data as JSON, and a Markdown document; `chatMarkdown` and `chatJson` are written against the plan's chat documents for phase 5. They read only the library (snapshot, note, folders), never the website, so a deleted post exports from its snapshot, and nothing they read holds a key. A post's link is its stored X link, or `https://x.com/i/status/<id>` when that is not one. Each builder returns its text as a head, records and a foot, so a part is cut only between records (a line, a CSV row, a post's section, a JSON bookmark) and is a whole file of its format: a CSV part repeats the header, a JSON part is a whole document with some of the bookmarks. CSV quotes every field, doubles the quotes in it and starts with `'` a field that begins with `=`, `+`, `-`, `@`, a tab or a carriage return, and begins with a UTF-8 byte order mark. JSON is `{ app: "x", kind: "bookmarks", version: 1, exportedAtMs, namespace, folders, bookmarks }`, each bookmark with its stored snapshot, note and folder ids; the `app`, `kind` and `version` fields, as in Export settings, let a later import know the file. Markdown escapes its marks in names and one-line text and `<` in quotes, so a viewer shows no HTML from a post. A part is at most 1 400 000 UTF-8 bytes, which fits the 2 MiB `data:` URL once in base64; files are named `x-bookmarks-<source>-<yyyymmdd>-<part>.<ext>`. Share is offered while the text is at most 100 000 characters.
- Rules and journeys: E1 to E5.
- Evidence and supersession: [export](../src/export.ts). None superseded.
