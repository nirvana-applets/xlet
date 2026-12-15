Applet revision: not visible (Hacklet list shows "Hacklet 0.6.0-dev", X applet "Dev build") · 2026-12-15 · 17 minutes on device (14:03–14:21), phone SM-M307F, Android 11

# X applet: phone exploration

Screenshots: `.evidence/exploration/01-…60-*.png`, in the workspace root.

## Coverage

Visited:
- Home: For you and Following (scroll, infinite load, pull to refresh, timeline limit).
- Post detail with replies, and Back from it.
- Video viewer: play, quality and speed menus.
- Like, bookmark and repost on one feed post.
- Reply flow up to the composer.
- The drawer.
- Cashtag feed.
- Own profile: Posts tab, Following list, the Edit bio screen (no changes saved).
- Explore: trends and category tabs.
- Search: suggestions, then the Top, Latest and People results tabs.
- Notifications.
- Messages: locked state only, Cancel pressed.
- Chat: list, and New chat with no provider set.
- Settings: list, Appearance and AI and integrations.
- Themes: Light, then Dim on Settings, Home and Explore, then Lights out on Notifications, Home, drawer, Keep, History and Lists, then System again.
- Keep, including the "X Bookmarks" history page.
- Lists, and one list timeline.

Not reached:
- Someone else's profile, and follow/unfollow.
- The main composer and the test post (none was made).
- The reply: it could not be sent, see Broken flows.
- Image zoom and swipe.
- Communities.
- Quiet. Guess: "Mute in Home" under AI and integrations may be Quiet; not opened.
- Settings sub-pages other than Appearance and AI and integrations.
- The provider-setup screens.
- Notifications Verified and Mentions tabs.
- Explore categories beyond the first.

## Broken flows

1. **High · Reply cannot be sent**
   - Screen: post detail → reply composer. Theme Light.
   - Steps:
     1. Open any post.
     2. Tap "Post your reply".
     3. A "Reply" sheet appears with only the quoted post and Reply/Cancel buttons; tap Reply.
     4. The composer shows "Opening X's editor…" and then "Couldn't open X's editor" with Retry.
     5. Type text and tap Retry.
   - What happened: Retry shows "Opening…" again and then fails again. The Reply button stays disabled even with text typed. Back offers "Save draft? / Discard / Keep editing".
   - Expected: tapping the reply field opens a composer you can type in at once, and Reply posts. There should be no intermediate sheet.
   - Evidence: 15–20.

2. **High · Like, bookmark and repost all revert silently**
   - Screen: Home feed, action bar. Theme Light.
   - Steps:
     1. Tap like on a feed post. It shows pending with the count +1, and about 6 s later reverts to off with the original count.
     2. Tap bookmark. Same pending-then-revert in about 6 s.
     3. Tap repost and choose Repost in the sheet. It stays pending for about 5–7 s, then reverts.
   - What happened: no error or toast appeared in any of the three cases. Whether the server applied any of them is unverified; the guess is it did not.
   - Expected: the state persists; or, if the write fails, the app shows an error and lets you retry.
   - Evidence: 22–25.

3. **Medium · Back leaves the applet from tab and sub-page roots**
   - Steps (case 1): Explore → search → People tab, then press system Back repeatedly.
   - What happened (case 1): Back first goes to the Top tab (see Bugs), then out of the applet to the Hacklet applet page. It does not go to Home.
   - Steps (case 2): drawer → Keep → "X Bookmarks" (opens a page titled "History"), then system Back twice.
   - What happened (case 2): the applet closed.
   - Expected: Back from a non-Home tab or a drawer page returns to Home, and only Back on Home leaves the app.
   - Note: the on-screen Back arrow from Lists did return to Home.

## Bugs

- **Medium · Following timeline stops early**
  - Screen: Home → Following. Steps: scroll down.
  - What happened: after about 30 posts the list ends with "Timeline limit reached. Refresh for newer posts." The text is unpadded, flush to the left edge.
  - Expected: endless scroll, as on For you.

- **Medium · Mentions and cashtags break text flow**
  - Screen: feed, post detail and replies, in all themes.
  - What happened: a leading @mention sits on its own line and the next line starts with a stray space. Cashtags split a sentence into separate blocks; the following text starts a new line with a leading space or a stray "." (see 40, 46).
  - Expected: inline links within one paragraph.

- **Medium · Lists rows run fields together**
  - Screen: drawer → Lists. Theme Lights out.
  - What happened: each row reads like "<name>115 members4.5K followers including @…". There are no separators, no list avatar or banner, and the icon is generic (54).
  - Expected: name on one line, then "· members · followers" as styled metadata.

- **Medium · List timeline is incomplete**
  - Screen: Lists → open a list.
  - What happened:
    - The title says "List" instead of the list's name.
    - Posts have an empty avatar column and no timestamps or counts.
    - An image stayed a blank grey box with only an "ALT" badge after waiting about 7 s (55, 56).

- **Medium · Messages and Home error after Cancel**
  - Steps: tap Messages. A skeleton shows for about 5–10 s, then the "Unlock Messages" screen. Tap Cancel.
  - What happened:
    - Cancel lands on Home → Following, not on the tab you came from.
    - The Home webview reports "Couldn't refresh posts" with Retry (seen in the accessibility tree).
    - A "Make X your own… Set up / Not now" banner is also present.
  - Expected: Cancel returns to the previous tab, and Home does not show an error.

- **Low · Link cards have no padding**
  - What happened: the title and domain sit flush against the card's left edge, and the "t.co" domain is clipped.

- **Low · Raw links in post text**
  - What happened: raw t.co URLs and long full URLs appear in post text.
  - Expected: hide t.co links and shorten long URLs.

- **Low · Missing space in the post-detail AI row**
  - What happened: "Check" and "Too short to check reliably" render with no space between them.

- **Low · Compose button covers Messages on Home**
  - What happened: on Home the compose button covers the 5th bottom tab (Messages). On Explore and Notifications it sits above the bar.

- **Low · Search tab switches add Back steps**
  - What happened: switching between search result tabs adds Back steps; Back from People goes to Top.

- **Low · Search and profile rows lack details**
  - What happened: rows in search Top/Latest results, own-profile posts, Bookmarks (History) and the list timeline show no timestamp, no counts and no verified badge. Feed rows show all three.

- **Low · Header and bottom bar stay hidden after returning to Home**
  - What happened: on returning to Home from another tab or page, the top header and the bottom bar are often hidden until you scroll up (46, 49, 58).
  - Also: the feed's scroll position changes between visits.

- **Low · Unclear item labels**
  - What happened:
    - The "X Bookmarks" button in Keep opens a page titled "History" (tabs Bookmarks, Likes, Keep).
    - The Chat "New chat" sheet says "Add a provider to ask about a post" although no post is involved.

- **Low · Accessibility tree exposes the hidden website**
  - What happened: the hidden x.com webview shows up in the accessibility tree. Items such as "Subscribe", "Account menu", "Grok" and "Discover new Lists… You haven't created or followed any Lists" briefly took focus during navigation, contradicting the lists shown on screen.
  - Why it matters: it would confuse screen-reader users.
  - Guess: this may relate to the editor and write failures above.

- **Low · Settings rows below the fold do not respond**
  - What happened: on Settings, a tap on "AI and integrations" at the very bottom edge did nothing. It worked after scrolling.

- **Low · Keep entries from today (unverified)**
  - What happened: Keep shows 2 "Saved copy · 12/15/2026 · Current status unknown" entries.
  - Guess: they may have been created during this session; source unverified.

## Slow or stuck UI

- **Medium · Reply editor never opens**: "Opening X's editor…" spins for several seconds and then fails (see Broken flows 1).
- **Low · Messages skeleton**: Messages shows a skeleton for about 5–10 s before the locked state appears.
- **Low · For you loading gap**: infinite load on For you leaves brief blank space at the bottom while the next page loads.
- **Low · Pending actions**: like, bookmark and repost sit in a pending state for 5–7 s before reverting.

## Looks unlike the official app

- Account avatar and drawer header:
  - The account avatar at top left is the Hacklet logo. Guess: the account's own picture may be the same.
  - The drawer header says "Accounts" with a generic icon: no avatar, name, handle or follow counts.
- The Hacklet menu button overlaps the right side of every header.
- Drawer contents:
  - It has a "Close" button and no Bookmarks entry (Keep instead).
  - Many items are marked "Not available in this app yet": Calls, Spaces, Creator Studio, Automate work and Grok.
- Own profile:
  - "Edit bio" instead of "Edit profile"; the edit screen has only Bio and Save.
  - No join date.
  - Tabs are only Posts, Replies and Media.
  - The title bar shows the handle, not the name.
- Following list:
  - The tab strip is cramped: tabs touch and the last one is cut off.
  - No Follow buttons and no bios; names are not bold.
- Search:
  - The People tab shows "View profile to follow" instead of a Follow button.
  - Suggestions have no avatars.
- Notifications:
  - The All tab showed one row with only a bell icon and an account name.
  - It has no avatar, no description of the event, no time and no post preview (37).
- Unstyled plain-text rows: "Catch me up · N loaded posts", "Ask about N loaded replies" and "Who is the author?".
- Video viewer:
  - In Light theme the status bar stays white above the black viewer.
  - The video does not autoplay.
- Messages lock screen:
  - The "Continue ↗ opens website" button renders the arrow as a colour emoji.
  - The bottom bar disappears on this screen.
- Settings:
  - Accessibility and Appearance share the same sun icon, and Languages uses an info icon.
  - Timeline is disabled but still shows a chevron.
- Appearance sheet: it opens with a "Media · Videos and downloads" link at the top, before the theme choices.
- Dark themes: a fundraiser card in a feed post stays white with black text in Dim and Lights out. Guess: it may be an image rather than a card.
- Chat: the filter chips (All, Posts, General) are indented compared with the search field above them.

## What worked well

- The feed loads quickly with a skeleton, and infinite load works on For you.
- The header and bottom bar hide on scroll, and pull to refresh brings new posts.
- Back from the viewer and from post detail keeps the scroll position.
- The video viewer plays, with quality and speed menus.
- Explore trends and category tabs, search suggestions and result tabs all load.
- The Following list loads with avatars.
- The theme switch applies instantly, including the status bar. Dim and Lights out look consistent on Settings, Home, Explore, Notifications, the drawer, Keep, History and Lists.
- The Messages locked state is clear and safe.
- Chat with no key shows a clear "add a provider" sheet, and AI and integrations lists providers without asking for anything.

## Live actions performed

| Action | Time | Undone? |
| --- | --- | --- |
| Like on one feed post | 14:10:10 | Reverted by the app after about 6 s; no unlike was needed. Server state unverified. |
| Bookmark on the same post | 14:10:53 | Reverted by the app by about 14:10:59. Server state unverified. |
| Repost (Repost confirmed in the sheet) | 14:11:23 | Reverted by the app after about 5–7 s. Server state unverified. |
| Reply "test reply, please ignore" | about 14:08–14:10 | Not sent: the editor failed to open and the draft was discarded. Nothing to delete. |
| Test post | none | Not made. |
| Follow/unfollow | none | Not done. |
| Theme changes: System → Dim → Lights out → System | 14:16–14:20 | Restored to System, the original value. |
