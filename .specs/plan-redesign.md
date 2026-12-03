# Plan: the redesign

Problem ID: redesign
Problem: Bring the X applet to the attached redesign: a themed, calmer client with Quiet, Keep, Ask and Verify
Spirit animal: 🦉 Owl

Source: 38 iOS-styled mockups and a PRD, "PRD: An AI-native X app", attached on 2026-12-03. The PRD frames the work as a patch of X's official iOS app. Here it is an applet: Genesis renders x.com in a WebView or GeckoView, and our React UI is drawn from X's own page data. So "patch version", "self-test of the patch", "turn the patch off", iCloud, the keychain, Photos albums and the Files app are translated or dropped, as each row says.

Status: phase A built on 2026-12-03 (phases 1 and the tabs and settings home of phase 2; decision-0045). Phase B built on 2026-12-03 (decision-0046): the rest of phase 2 (settings subpages, About, Quiet, Downloads, first run), from phase 3 Edit folder and themed export cards, from phase 4 onboarding, from phase 6 the photo viewer bar, the opened post's private row and the Save media grid, and from phase 7 stats, backup to a file and the self-test. Phase C built on 2026-12-03 (decision-0047): from phase 3 the folder grid, folder screen, File it grid, saved-post page, export format cards and Library search chips; from phase 4 provider detail and the key-refused sheet; the likes and views line on image cards (18). Mute rules, the remote store and restore show Not yet. Ask this folder, the gist and tags of a saved post, best match in search, spend, Include toggles in export, and the Quiet video modes other than Tap to play are not built. The rest is plan only. Decisions 1 to 3 of section 4 are taken by decision-0045.

## 1. What the designs ask for

The four pillars of the PRD, with the screens that show them:

| Pillar | Screens | Where we are |
| --- | --- | --- |
| Quiet: no autoplay, no surprise data, mute in plain words | 05, 11, 15, 32, 35 | Videos are tap to play; GIF autoplay and hide video-only exist. No mute rules |
| Keep: bookmarks in your own store, folders, notes, export, media | 12, 19, 21, 25, 28, 29, 34, 36, 37, 39 | The shared library, folders, notes, export and photo download exist. No folder screen, tags, auto-file or remote store |
| Ask: your own AI key on posts, threads, folders, people | 01, 03, 04, 07, 08, 10, 14, 23, 27, 31, 38 | Ask on a post, chats, providers, the pill. No citations, folder ask, catch-up or person summary |
| Verify: AI-writing check | 24 | Blocked: Pangram refuses the app page's requests (CORS, decision-0037) |

And around them: a theme system (26, 33), a settings home (16), onboarding (02, 27), about and diagnostics (09, 13), backup (22), stats (30), the opened post (20) and the photo viewer (06).

## 2. Screen map

Size: S is a day or less, M a few days, L a week or more. Numbers are the order of the files in the attachment folder, sorted by name; 17 is the PRD.

| # | Screen | Exists | New | Blocked or translated | Size |
| --- | --- | --- | --- | --- | --- |
| 01 | Key refused sheet | `statusMessage` maps 401/403 (`src/ai/providers.ts`); Try again and the provider chooser (`src/components/conversation.tsx`); `regenerate(chatId, switchTo)` | A sheet naming the provider and status, the kept-question card, "Fix the key" to the provider screen, retry on another provider | | S |
| 02 | First-run "What this build adds" | Nothing | A one-time intro with a seen flag, linking to providers | Its copy promises video saving and Verify; reword | S |
| 03 | Chats list | `src/screens/chat.tsx`: search, All/Posts/General, pin, long-press menu | Date groups, a segmented control, per-chat Ready/Thinking badges (needs per-chat state, not the single pill), large title | | M |
| 04 | AI providers | Presets for Anthropic, OpenAI, xAI, OpenRouter, Custom, Demo; `src/screens/provider.tsx` | A full-screen list of every preset with its state and an inline key field with Test | "Device keychain": keys are in applet storage; secure storage is a platform gap | M |
| 05 | Home, For you | `timeline.tsx`, `post.tsx`, `pill.tsx`, tap-to-play `video.tsx` | For you / Following tabs, a Quiet pill in the header, the Catch-me-up banner, a full-width pill with Open, an unread dot on the Chat tab | | M |
| 06 | Photo viewer | `src/screens/media.tsx`: Share, Save, previous/next | Resolution chip, dot pager, caption strip, Ask, File and Card actions | Save on a video (decision-0035) | M |
| 07 | Ask about this post | `src/screens/ask.tsx`: suggestions, provider picker, replies switch, protected confirm | Context chips (+ thread, + images, + replies) in place of the switch, a model dropdown, a disclosure line | "+ images" needs image input (later work). Replies are only those loaded | S–M |
| 08 | Provider detail | Key, models, Test, default, Remove | Last test result, model descriptions, per-feature routing (Ask, Catch me up, Mute rules, Who is this), spend estimate from stored usage with a soft limit | | M |
| 09 | Patch self-test | Readers report `ready.*` (`src/adapter/`, `src/routes.ts`) | A diagnostics screen: per surface, whether its reader attached | No app version to pin; we render x.com | M |
| 10 | Catch-up brief | Nothing | Collect the loaded Following posts, ask with structured output, list items linking to posts | Only loaded posts; depends on the Following tab | L |
| 11 | Mute rules list | Only the `hideVideoOnly` filter | Stored rule groups with expiry, feed filtering, hide counters, "See what it hid" | Rules stay on the phone; X's mute list is untouched | L |
| 12 | File it sheet | Saved toast with Add to folder, the multi-check picker, recent folders, notes, `mirrorToX` | Folder tiles with counts, the note inline, Done with a count, toast at the top | | S–M |
| 13 | About | The settings Data section | Applet version, the data-flow table (X, provider, store, nobody else), licences | "Check for updates" and "Turn off" are Genesis's, not the applet's | S |
| 14 | Chat about a post | Conversation, Markdown, Copy, Share, Regenerate, Stop, tokens, follow-up, export | Citation chips (number the posts in `materialOf` and parse references), latency, suggested follow-ups, save an answer | Where an answer lives in a folder is undecided | M |
| 15 | Mute in plain words | Nothing | An ask that returns rules as JSON, a dry run on loaded posts, save, a thin "Muted" row in feeds | | L, with 11 |
| 16 | Settings home | `src/screens/settings.tsx`, flat sections | Grouped inset rows with value summaries and subpages | Writing check (CORS); iCloud (use file export) | M |
| 17 | The PRD | | | | |
| 18 | Image card export | Card view, light/dark, `src/cards.ts` | Gradient backgrounds, an optional likes and views line | "Save all" is one tap per file (a save must be its tap's first call); Share takes text only | M |
| 19 | Folder screen | Folder chips filter the Library; notes under rows; folder export | A pushed folder screen with header and counts, Ask this folder (asks take one post today) | | M |
| 20 | Opened post | `post.tsx`, `private-row.tsx` | The private row as a card above the public actions, "Save" label, media counter, Follow button | Check (CORS), Save on video | S |
| 21 | Bookmark store | Local library; Settings › Library | A store status screen with counts | A remote server and token need a remote servelet runtime, which does not exist. An auto-paging import of X bookmarks was rejected as automation risk; it needs a decision | L |
| 22 | Backup and restore | Export settings JSON without keys; chat export | One backup JSON (settings, chats, folder metadata, later mute and auto-file rules); restore from a file | iCloud is iOS; restore needs a file-open capability, which applets don't have | M |
| 23 | AI on a thread with sources | Conversation, follow-ups, replies included | Source lines under answers, a reading step, suggestion chips, "Save to Library" | Only loaded replies | M |
| 24 | Writing check result | A disabled Check and Detection row | The result screen; "Mute posts like this" needs mute rules | Pangram is blocked by CORS (decision-0037). An LLM guess is a different signal and is not offered as one | M, blocked |
| 25 | Edit folder | `src/screens/folder.tsx`: name, colours, move, export, delete | Cancel/Done header, icon tile, count in the delete label, an auto-file rule ranked by the AI in the picker | | M |
| 26 | Appearance | One X-styled light and dark pair in `src/theme.css` | Eight token sets, theme settings (one theme, or a light and a dark one following the system), the screen | Whether the Genesis shell's colours follow is a Genesis question | L |
| 27 | Onboarding, connect your AI | The provider screen | A three-step first run, a Paste button | Paste needs clipboard read (unclear); "iOS keychain" as in 04 | M |
| 28 | Save media | `src/screens/download.tsx`, one row per file | A grid with sizes where known | Video (decision-0035); "Save 3 items" in one tap (one save per tap); Photos albums are iOS: Downloads | S |
| 29 | Folder export | `src/screens/export.tsx`: Links, MD, CSV, Document, Data, cards | Format cards with one primary button, Include toggles (notes, AI chats) | PDF; media files (the applet holds no bytes); sharing a file | M |
| 30 | Your stats | Nothing | Local counters (asks, answers opened, posts filed) and a chart | "Data saved by Quiet" can't be measured; writing checks are blocked | M |
| 31 | Who is this | `profile.tsx`, asks | A sheet from the avatar with a summary from loaded profile data | "Last 40 posts" needs the profile timeline loaded; fetching it unseen is out | M |
| 32 | Home with the pill | As 05 | Full-width pill with View, Quiet pill, icon-only tabs with Profile in place of Notifications | The tab change is a decision | M |
| 33 | Theme board | `theme.css` tokens | Tokens ground, surface, raised, text, secondary, accent, second accent, gradient, glass, scrim; textured gradients | Fonts need a licence check | L, with 26 |
| 34 | Saved post detail | The bookmark sheet; snapshots outlive deleted posts | A full-screen page with gist, note, tags, Ask, Open on X | Tags need a servelet schema change; "whole thread saved" only covers loaded posts | L |
| 35 | Quiet settings | Autoplay GIFs, hide video-only, X's autoplay page | The screen, Hide view counts | "Still", "Wi-Fi only" and "No preloading" depend on what X's page fetches, which we don't control; the MB figure can't be measured | M |
| 36 | Library search | Search over text, authors, notes, folders | Filter chips, highlighted terms, an AI Best match card | "Searched on your server" is local | M |
| 37 | Downloads settings | `downloads.save` at the largest size | Ask every time, long-press an image to save | Photos and Files destinations are iOS; captions and quality need the bytes | S |
| 38 | New free chat | Chat, general asks | Starter cards, a model switcher, Ask my folders (library retrieval into the prompt) | Attachments are later work | M |
| 39 | Library as a folder grid | `library.tsx` rail, list, search, On X | A grid of folder cards with cover gradients and post, note and chat counts, opening the folder screen of 19 | "Synced" is local | M |

## 3. Blocked, and what would unblock it

| Item | Screens | Why | Unblock |
| --- | --- | --- | --- |
| Writing check | 16, 20, 24, 30 | Pangram's preflight gets 405 without CORS headers (decision-0037) | A Genesis network call outside the page's CORS, or a servelet proxy. Genesis change: ask first |
| Saving videos | 02, 06, 20, 28 | Platform gap (decision-0035) | Genesis support for streamed media |
| Remote bookmark store and sync | 21, 34, 36, 39 | The bookmark servelet runs locally | A remote servelet runtime |
| Keys in secure storage | 04, 27 | No platform key store for applets | A Genesis key store |
| Sharing files, PDF, media in exports | 18, 29 | `genesis.share` takes text; the applet holds no media bytes | A share-file capability |
| Several files in one tap | 18, 28 | A save must be the first call of its tap | A batched save in Genesis |
| Restore from a file | 22 | No file-open capability | A file picker in Genesis |
| `downloads.save` size | 18, 28, 29 | Saves take 2 MiB but a message carries 256 KiB | Raise the message limit or lower the claim |
| Data figures (MB saved, preloading) | 30, 35 | We don't see the engine's bytes or control X's fetches | Engine counters; maybe never |

Dropped as iOS or patch-only: iCloud backup, the keychain wording, Photos albums, "On My iPhone", patch version, update check and the patch off switch. Their Android or applet forms are in the table above.

## 4. Decisions to take before building

1. Tabs: the designs use Home, Search, Chat, Bookmarks, Profile. Ours have Notifications where they have Profile, and Profile in the side menu (plan section 1 of shared-bookmarks-and-ai). Keep Notifications, or follow the designs?
2. Themes: eight themes with one default (Dusk, dark), or X's look plus the themes as an option? The default decides every screenshot.
3. Display font: the designs use a geometric face like Space Grotesk. Use it with a licence that allows bundling, or keep the system stack?
4. Import of X bookmarks (21): it pages through X at "human speed". The earlier plan rejected automated paging; keep that, or allow it with pause, a slow rate and a stop on any 429?
5. New AI features (catch-up, mute rules, who is this, folder ask, auto-file): which ship first. The PRD marks folder ask P1 and the others P2.
6. Tags (34): they need a field in the shared servelet's schema, which the Hacker News applet shares.

## 5. Phases

Each phase ends installed on the phone and checked by its journeys. Every phase keeps the shared-bookmarks rules: no X writes from automation, a user tap for each save, nothing from X's API directly.

| Phase | Content | Screens | Size |
| --- | --- | --- | --- |
| 0 | Decisions above; the font licence | | S |
| 1 | Theme system: tokens, eight themes, Appearance, radii, sheets, header with a round Back, grouped settings lists, pill buttons | 26, 33, then every screen | L |
| 2 | Shell: tabs per decision 1, settings home and subpages, About, Quiet and Downloads settings, first run | 02, 13, 16, 32, 35, 37 | M |
| 3 | Keep: folder grid, folder screen, Edit folder, File it grid, saved-post page, export cards, Library search chips | 12, 19, 25, 29, 34, 36, 39 | L |
| 4 | Ask polish: providers list and detail, key-refused sheet, Ask chips, citations, follow-up chips, Chats list, free-chat start, onboarding | 01, 03, 04, 07, 08, 14, 23, 27, 38 | L |
| 5 | New AI features in the decided order: Ask this folder, Who is this, Catch me up, mute rules, auto-file | 10, 11, 15, 19, 25, 31 | L |
| 6 | Viewer and post: photo viewer actions, opened post card, Save media grid | 06, 20, 28 | M |
| 7 | Extras: stats, backup to a file, diagnostics | 09, 22, 30 | M |

Out of scope until unblocked: section 3.

## 6. Journeys to add

- T1: switch each theme, light and dark, and follow the system; every screen stays readable at 200 % text.
- K1: open a folder from the grid, edit it, export it, open a saved post from it and edit its note.
- C1: an answer about a thread cites its posts, and each citation opens the right post.
- M1: write a mute sentence, check the dry run, save, see a thin Muted row, and undo it.
- U1: Catch me up from loaded Following posts; each item opens its post; nothing new is fetched (debug log).
- W1: Who is this from an avatar, with only loaded profile data.
- O1: first run on a fresh install, skip and set up.
