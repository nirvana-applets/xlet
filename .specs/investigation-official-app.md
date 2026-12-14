# Investigation: the official X Android app, screen by screen

| Field | Value |
| --- | --- |
| Problem ID | x-applet-rebuild |
| Problem | Rebuild the X applet from scratch with official-app parity plus the AI-native PRD |
| Spirit animal | 🦉 Owl |
| Subject | Official X for Android, `com.twitter.android` 12.50.0 (`12.50.0-prod.01`, the app shows "New version available") |
| Device | Samsung SM-M307F, Android 11, 1080 × 2340 px, density about 2.6 px per dp |
| Kind | Read-only UI inventory for parity. No code changed. |
| Evidence | 149 PNG screenshots in `workspace01-x-applet-rebuild/.evidence/official-x/` (local only, never committed: they contain account and third-party data) |

How to read this brief:
- Screenshot names are given in brackets, such as [100]. They are the filename prefix in the evidence folder. `-light` / `-night` in the filename gives the theme.
- Sizes are estimated in dp from 1080 px wide screenshots (1 dp ≈ 2.6 px), so treat them as close, not exact. Hex colours are **sampled** from screenshot pixels unless marked *assumed*.
- Strings in "quotes" are the exact UI text. Account names, handles, post text and DM contents are left out on purpose: this brief describes structure only.

---

## 1. Method and limits

**Method.** I drove the phone through the T3 `agent-device` CLI, using accessibility snapshots, taps on element refs, scrolls and screenshots. Many Compose screens, such as notification settings, expose no labels, so I tapped those by coordinates. I covered the app breadth first: every bottom tab and every drawer item. Then I went deeper into the composer, post detail, media, profile, search, notifications, messages and settings. I captured themes by switching Appearance → Theme and sampled colours from the PNGs with a small pure-Python PNG decoder.

**Rules I kept.** Read-only. Every composer was closed with **Delete**, or closed while empty. Drafts were empty at the end. I sent no likes, reposts, follows, bookmarks, votes or reports, and I toggled no setting except the theme. On the Grok link gate I chose "Not now". The only changed value was Appearance → Theme: System → Night → back to **System**, verified afterwards. The app was left on the Home tab.

**Side effects to know about.**
- A search for a public keyword was submitted, so it may now appear in recent searches.
- Opening the conversation probably marked one DM as read.
- Video playback speed was changed by accident and cycled back to 1x.
- **Not my action:** while I had paused, someone using the phone by hand finished the X Chat passcode setup and sent one DM. That opened the Messages inbox, which I then captured read-only. I never typed in Messages and never pressed "Create Passcode".

**Account context, which shapes what was visible.** This is a new, non-Premium account with few follows and no followers, Bookmark folders, communities or lists of its own. Because of that, many surfaces only appeared in their empty or upsell state (see §12).

---

## 2. Navigation map

```
App launch → Home (tab 1)
├── Top bar: avatar → Drawer | X logo → scroll to top | person+ → Find people to follow
├── Timeline tabs (horizontal, scrollable)
│   ├── For you ▾   (tap again → "Snooze topics" sheet)
│   ├── Following   (tap again → "Sort by" sheet → Manage timelines screen)
│   ├── Add +       (empty "Add Timelines" state)
│   └── pinned topics/lists/communities (e.g. a topic tab)
├── Post cell → Post detail → (Quotes / Reposted by) · media viewer · immersive video · profile
│   ├── ⋮ → post overflow sheet
│   ├── reply icon → reply composer
│   ├── repost icon → Repost / Quote sheet → quote composer
│   ├── share icon → share sheet
│   └── Grok icon → Grok ("Explain this post")
└── FAB  tap → New post composer · long-press → speed dial (Drafts, GIF library, Create a Space)

Explore (tab 2)
├── search pill → Search (typeahead) → Results (Top, Latest, People, Media, Lists) → Filters sheet
├── gear → Explore settings
└── tabs: Explore, Trending, News, Sports, Entertainment … → trend ⋮ sheet

Grok (tab 3) → first-visit link gate → Grok chat shell (history, new conversation)

Notifications (tab 4) → All / Mentions / Verified · gear → Filters, Preferences → Push / Email

Messages (tab 5) → X Chat onboarding gate ("Create Passcode") → Chat inbox
├── "All ▾" filter menu → Requests, Settings, Mark all as read
├── conversation → "+" attachments · "•••" → Conversation info → More menu
└── FAB → New message

Drawer (avatar, or swipe from the left edge)
├── header: avatar, ⋮ → account switcher; name, handle; Following / Followers → follow lists
├── Profile → own profile → Edit profile, follow lists, Posts▾ / Replies / Reposts
├── Premium → paywall
├── Calls → Schedule / Calls
├── Communities → Home / Explore
├── History → Bookmarks / Likes
├── Lists → list timeline, members, Create list
├── Spaces → Happening now
├── Creator Studio → Analytics (gated), programs
├── Automate work (New) → "Grok Bot" sign-in cover
├── Settings and privacy → (tree in §10)
├── Help Center (external, not opened)
└── sun icon → Display settings sheet (Dark mode Off / On / Use device settings)
```

**Bottom navigation.** Five icon-only tabs in this order: Home, Explore, Grok, Notifications, Messages. The bar is about 56 dp tall with a 1 dp hairline on top (#CFD9DE light, #2F3336 night). A selected tab uses the filled glyph; the selected Grok tab is a white glyph on a black rounded square. Badges are a small blue dot (Home, for new posts) and a blue circle with a white count (Notifications). The bar stays visible on pushed screens such as Post detail, Lists and Settings. It hides while scrolling down on feeds, profile and long settings pages, and comes back on scroll up. It is absent on full-screen modals: composer, paywall, Creator Studio, media viewer and immersive video.

---

## 3. Screens

### 3.1 Launch [001]
White screen with the X logo centred, then Home. There is no skeleton: the timeline appears when it is loaded.

### 3.2 Home [010–029, 950]

**Top bar** (about 56 dp, under the status bar):
- Left: own avatar, 32 dp circle, labelled "Show navigation drawer".
- Centre: X logo, labelled "Scroll to top".
- Right: person+ icon, "Find people to follow".

**Timeline tabs** sit below the top bar. They are scrollable and left-packed with equal-ish widths:
- "For you ▾" (selected: bold label, chevron, black indicator about 3 dp tall, rounded, the width of the label).
- "Following".
- "Add +" (a blue dot marks it as new).
- Pinned timelines, such as a topic.
- A hairline divider runs under the tab row. Unselected labels are #666666 in light and #9A9A9A in night.

**Tab behaviours:**
- Tapping "For you" again opens the **Snooze topics** sheet [011]: "Select topics to hide for 1 day". The rows are icon, label and switch: Politics, Sports, Business & Finance, Science & Technology, Entertainment & Arts, Artificial Intelligence, Gaming, Crypto, Videos. Below them is a full-width "Reset" pill, grey while disabled.
- Tapping "Following" again opens the **Sort by** sheet [013]: Latest (star icon) and Trending (rocket icon) with radios, a divider, then "Manage timelines" (gear).
- **Manage timelines** [014, 015] is a pushed screen titled "Timelines" with:
  - A search pill.
  - A "Pinned" section with "Edit". Pinned rows are a 40 dp rounded-square icon tile, a name, a "Topic" subtitle and a 6-dot drag handle.
  - A "Topics" section that collapses with a chevron. Its rows end in a green circular "+", labelled "Pin". Examples: Soccer, Stocks & Economy, Politics, Sports, Business & Finance, Science, Technology, Art, Movies & TV, Artificial Intelligence, Gaming, Cryptocurrency, NFL, College Football, Anime, Travel.
- **Add +** [016]: empty state "Explore your interests" / "Add Timelines".
- **Pinned topic tab** [017]: a normal post timeline filtered to the topic.

**Feed** [021–028]: a vertical list of post cells (§4.1) separated by full-width hairlines.
- The top bar, the tab row and the bottom nav hide on scroll down and come back on scroll up.
- When new posts arrive, a **"New posts" pill** shows: blue #1D9BF0, centred under the status bar, with a white ↑ and 3 overlapping 20 dp avatars. Tapping it scrolls to the top and loads the posts.
- Inline video autoplays muted. A mute toggle, a 28 dp dark translucent circle, sits bottom-right of the media [028].
- Re-tapping the Home tab or the X logo scrolls to the top and refreshes [029].
- The **FAB** is a 56 dp blue circle with a white "+", 16 dp from the right edge and above the bottom nav.

### 3.3 FAB speed dial and Drafts [041, 042]
- **Tap** the FAB to open the New post composer.
- **Long-press** it to open the speed dial [041]:
  - A white scrim at about 70% covers the content, and the bottom nav is dimmed.
  - The main FAB turns white with a black ✕ ("Close").
  - Above it, a vertical stack of 48 dp white mini-FABs with shadows: Drafts (pencil in a square), GIF library ("GIF"), and Create a Space (purple filled circle, mic with sparkle). The mini-FABs have no text labels.
- **Drafts** [042]:
  - Top bar: back, "Drafts", and "Edit" (blue, faded when there is nothing to edit).
  - Tabs: "Saved" (pencil icon when selected) | "Scheduled".
  - Empty state: document icon, "No Drafts", "Your drafts will appear here".

### 3.4 Composer [050–062]

**New post** [050] is a full-screen modal with no bottom nav:
- Top bar: ✕ on the left; on the right, a blue "Post" pill (about 32 dp tall) shown at about 50% opacity while disabled.
- Body: a 40 dp avatar, labelled "Switch accounts", and the placeholder "What's happening?" (about 18 sp, grey). The keyboard opens straight away.
- First-run coach mark: a blue rounded tooltip with a pointer, "Schedule your post for later".
- Above the keyboard: a divider, then "🌐 Everyone can reply" in blue on the left and Undo / Redo arrows on the right (disabled until there is input).
- **Toolbar** (blue icons, horizontally scrollable, in this order): Photos, Camera, Enhance post (Grok glyph, disabled when empty), Live, GIF, Schedule post, Poll, character-count ring, and "Add a post" (+ in a circle).

**Controls:**
- "Everyone can reply" opens **Who can reply?** [051], an inset sheet with ✕ and radio rows with icons:
  - Everyone
  - Verified accounts
  - Accounts you follow
  - Only accounts you mention
  - Accounts you follow and who they follow

  Then a black full-width "Apply" pill.
- **Schedule** opens a two-step sheet:
  - Calendar step [052]: "Schedule post", a month header "December 2026 >" (tap for a month/year picker), prev/next chevrons, an S M T W T F S grid, past days greyed, the selected day as a black filled circle, and a "Next" pill.
  - **Pick a time** step [053]: "Your post will be sent on …", an hour : minute AM/PM wheel with a selection band, a timezone caption, and a "Set schedule" pill.
- **Poll** [054, 055]:
  - The placeholder becomes "Ask a question…".
  - A bordered card with 16 dp radius and a ✕ "Remove poll".
  - Each choice row is an outlined square "Add image for choice N" button plus an outlined rounded input "Choice N". A blue "+" adds choices, up to 4.
  - A divider, then "Poll length" with a blue "1 day" value that opens a days/hours/minutes picker dialog.
  - While a poll is attached, Photos, GIF, Live, Schedule and Poll are disabled.
- **GIF** [056, 057]:
  - A pushed screen with a back arrow and a "Search for GIFs" field.
  - A 2-column masonry grid with 8 dp gaps and rounded tiles.
  - While loading, the grid shows grey #CFD9DE rounded skeleton rectangles.
- **Typing** [058]:
  - "Post" turns solid blue.
  - The ring fills clockwise in blue as characters are used. It is *assumed* to turn yellow, then red, near the limit.
- **Thread** [059], via "Add a post":
  - The earlier post dims: avatar at 50%, grey text.
  - A 2 dp grey vertical connector joins the avatars.
  - The new row has the placeholder "Add another post" and a ✕ ("Delete post 2 of 2").
  - The button becomes "Post all".

**Quote composer** [060], from Repost → Quote:
- Placeholder "Add a comment…".
- The quoted post is shown as a bordered card, which keeps any nested quote.
- Schedule and Poll are disabled.
- "Post" is enabled even when the comment is empty.

**Reply composer** [062], from a cell's reply icon:
- The parent post shows in compact form at the top, with a vertical thread line down to the user's avatar.
- "Replying to @handle" (the handle in blue).
- Placeholder "Post your reply"; the button reads "Reply".
- The toolbar also has Location (pin).

**Discard** [061]: closing with content shows a centred dialog:
- Rounded about 28 dp, surface #EFF3F4-ish.
- Title "Save post?", body "You can save this to send later from your Drafts."
- Text buttons "Delete" and "Save", right-aligned and bold.

Closing an empty composer exits with no dialog.

### 3.5 Post detail [100–103, 912]
- **Top bar:** back arrow, "Post" (bold, about 20 sp), and the Grok icon on the right ("Explain this post with Grok").
- **Focal post:**
  - A 48 dp avatar. Organisation accounts use a rounded-square avatar instead of a circle.
  - Name and badges, with the @handle on its own line below.
  - On the right, a black "Follow" pill, or "Subscribe" for creators with subscriptions [912], then ⋮.
  - Text larger than in the feed (about 17 sp), and media the full content width with 16 dp radius.
- **Meta line:** "7:31 PM • 14 Dec 26 • **679K** Views" — grey, with the number bold.
- **Action row**, between two dividers:
  - Reply, Repost, Like and Bookmark, each with a count. Bookmark shows a count only here.
  - Then Share.
  - There are no Views in this row.
- **Reply controls:**
  - "Relevant ▾" on the left (grey, bold). It opens a **Sort replies** sheet [101]: Most recent / Most relevant (the default) / Most liked.
  - "View quotes >" on the right. It opens **Post Engagements** [102, 103]: a back arrow, a sort icon on the right, and the tabs "Quotes N" | "Reposted by N".
    - In the Quotes tab, each cell shows the quoted post in its compact form: an 88 dp thumbnail and the text clipped.
    - The Reposted by tab is a list of user cells (§4.6).
- **Replies** are standard post cells.
- **Sticky reply bar** above the bottom nav:
  - A pill (#F2F2F2 light, #141414 night) holding a 32 dp avatar and "Post your reply".
  - On the right: Photos, GIF, and "Open full composer" (diagonal expand arrows).

### 3.6 Media viewer and video [110–114]
- **Image viewer** [110]:
  - Black background.
  - Top-left: a 40 dp dark translucent circular back button. Top-right: ⋮, which opens a sheet with a single row, "Save" [111].
  - Bottom overlay:
    - Author row: avatar, name and badge, @handle, and an outlined "Follow" pill drawn for the dark background.
    - The caption, truncated with "…".
    - Separate dark-grey rounded pills for reply, repost, like, bookmark and share, with counts.
    - The reply pill bar.
  - *Assumed* standard gestures: tap to toggle the chrome, pinch to zoom, swipe down to dismiss.
- **Immersive video** [112, 114] is a full-screen vertical player, reached by tapping an inline video:
  - Overlay: the same author row and action pills, and a thin full-width scrubber (white for played, grey for remaining).
  - Controls: Pause, remaining time "-0:46", a speed button, Mute, and "Dock video player".
  - The speed button cycles 1x → 1.25x → 1.5x → 2x → 1x with no sheet.
  - Swiping up moves to the next video, as a vertical feed.
- **Video ⋮** [113] opens an inset sheet:
  - A segmented speed pill: 0.5x, 1x, 1.25x, 1.5x, 2x. The selected segment is black with white text, on a light grey track.
  - Quality — "Auto (1080p)" >
  - Auto-advance — blue switch
  - Go to Post
  - Add to Offline
  - Not interested in this
  - Report post

### 3.7 Drawer and account switcher [200, 201, 913, 914]
- **Shape.** The drawer slides in from the left and is about 85% of the screen width. It has a square edge and a scrim over the content.
- **Header:**
  - A 40 dp avatar, with an outlined ⋮ circle on the right ("More options", which opens the account switcher).
  - The name in bold (about 20 sp), then the @handle in grey.
  - "N Following  N Followers": counts bold, labels grey, both tappable. They open the follow lists.
- **Primary items** (about 20 sp bold, 24 dp outline icons, 56 dp rows): Profile, Premium, Calls, Communities, History (bookmark icon; this is where Bookmarks lives), Lists, Spaces, Creator Studio.
- A divider, then **secondary items** (about 16 sp, medium): Automate work (with a blue "New" pill), Settings and privacy, Help Center.
- **Footer:** a sun icon labelled "Display settings". It opens a **legacy full-width sheet** with a drag handle: "Dark mode" with radios Off / On / Use device settings [914].
- **Account switcher** [201]: an inset sheet "Accounts" with ✕. The account row has a green check on the active account; below is a grey pill, "Add an account".

### 3.8 Premium [210, 211, 840]
A full-screen paywall that looks like a webview:
- **Loading** [210]: only a ✕ and a grey spinner.
- **Header:** a grey circle ✕, a row of product glyphs (X, Grok, a cube, a dark circle), and the title "The Ultimate AI Subscription".
- **Plan card** with a segmented Plus | Premium | Super control (white pill on a grey track), then "Our introductory plan:".
- **"X Benefits"** — rows of icon, label and an ⓘ info button: Fewer timeline ads, Premium checkmark, Get paid to post, Edit posts, Customize your experience, Create longer posts, Write Articles, Media Studio, 1080p video uploads, Post longer videos, Higher posting limits, Advanced Analytics, Bookmark folders, Download videos, Higher DM limits.
- **"AI Benefits"** — Grok usage, Chat/Voice/Imagine/Build, API, partner tools.
- **Sticky footer:**
  - Two price cards. The selected (monthly) card has a 2 dp blue border and a light-blue fill. The yearly card shows a per-month price and a blue "Save 17%".
  - A black "Upgrade to Plus" pill.
  - A consent line and small print with underlined links.

### 3.9 Calls [220]
- **Top bar:** back, tabs "Schedule" | "Calls", and a calendar icon ("Jump to date").
- **Body:**
  - A "Today" header with a red current-time line (dot plus rule).
  - An empty card: calendar icon in a grey circle, "No upcoming calls", body text, a grey "Schedule" pill and a black "Meet now" pill.
  - "No more scheduled calls".
- **FAB:** "+", labelled "New call".

### 3.10 Communities [230–232]
- **Top bar:** avatar, "Communities", and a search icon.
- **Tabs:** Home | Explore.
- **Explore tab:**
  - A row of outlined category chips: Sports, Technology, Art, Entertainment, and more.
  - Posts carry a community header above them (small grey bold "👥 Community name") and a role label under the name.
- **Home tab:** empty state "It's quiet around here — for now".
- **First visit:** a "Welcome to Communities" sheet with 3 feature rows and a black "Check it out" pill.

### 3.11 History (Bookmarks and Likes) [240, 241]
- **Top bar:** back, "History", and a search icon ("Search Bookmarks").
- **Tabs:** "🔖 Bookmarks" | ♡ Likes. The selected tab shows icon and label; the other shows the icon only.
- On the Likes tab, the top-right icon becomes ⓘ (likes privacy info).
- Bookmarked posts show a filled blue bookmark, labelled "Delete Bookmark". Liked posts show a filled pink heart and a pink count, #F91880.
- No folders UI (folders are Premium).

### 3.12 Lists [250–255]
- **Top bar:** back, a centred "Search for Lists" pill, and ⋮. The ⋮ opens a sheet with "Lists you're on" [255].
- **"Discover new Lists":**
  - Each row has a 56 dp rounded pastel list tile, "Name · N members", 3 tiny overlapping avatars with "N followers including @handle", and a black circular "+" on the right (follow list).
  - A blue "Show more" closes the section.
- **"Your Lists":** empty text.
- **FAB:** blue with a list-plus glyph (Create list).
- **List timeline** [251]:
  - A banner of about 150 dp (a generated light-blue pattern by default), with overlay circles for back, share and ⋮.
  - Centred below it: the name (bold, about 24 sp), the description, an owner row, "N Members  N Followers" and a black "Follow" pill.
  - Then posts.
- **Members** [252]: a list of user cells.
- **List ⋮** [253]: a **legacy full-width sheet** with "Report List" and "Block @owner", plus helper text.
- **Create list** [254]:
  - "Create your List" / "Step 1 of 2".
  - A grey banner area with a camera+ button.
  - Underlined text fields Name and Description.
  - A "Private" switch with helper text.
  - A "Create" pill, disabled until there is a name.

### 3.13 Spaces [260]
- **Top bar:** avatar and a "Search for a Space" pill.
- **"Happening Now"** (bold, about 22 sp) / "Spaces going on right now":
  - **Live cards** are 16 dp rounded with a violet gradient (about #6D55FC → #9A5CF5):
    - A "LIVE" label with bars.
    - The title in bold caps.
    - An avatar stack with "N listening", and ⋮.
    - A darker lower band: host avatar, name, a "Host" chip and a description.
- **"Get these in your calendar"** — scheduled rows with a purple tile, a title, a purple time, "0 going" and "Set reminder" (bell+).
- **FAB:** purple ("Create a Space").

### 3.14 Creator Studio and Analytics [270, 271]
- **Top bar:** back and a centred title. There is no bottom nav.
- **Sections:**
  - **Programs:** Original Content Rewards ("Earn from your posts", grey "Ineligible" chip) and Subscriptions (Ineligible).
  - **Tools:** Analytics, Inspiration ("Top posts by engagement") and Creator Academy (blue "New" chip).
  - **Support:** Contact support and Learn more.
- **Rows:** a 24 dp outline icon, a title, a grey subtitle, and a chevron.
- **Analytics** [271] for non-Premium accounts: an upsell — "Analytics", "Advanced analytics with X Premium", and an "Upgrade" button.

### 3.15 Automate work [275]
A presented webview, "Grok Bot": colourful mascot blobs, "Your team of always-on Bots that finish the work", and a black "Log in or sign up" pill. It needs a sign-in, so I did not go further.

### 3.16 Profile — own [300–307, 915]
- **Header:**
  - A banner of about 150 dp, a default grey gradient, under a translucent status bar.
  - Dark translucent overlay circles: back on the left; on the right "…", Grok ("Ask Grok about @handle") and search ("Search posts").
  - An 80 dp avatar with a 4 dp ring in the background colour, overlapping the banner on the left.
- **Identity:**
  - Name (bold, about 24 sp) and @handle (grey).
  - The bio.
  - A meta row in grey with icons: the profession category, "Born …", and "Joined Month Year >".
  - A dashed outlined pill, "+ Work experience".
  - "N Following  N Followers".
- **Buttons:** two equal outlined pills, "Share" | "Edit profile".
- **Verification upsell card** (mint #DBF8EB in light, dark green #00251A in night):
  - "You aren't verified yet ✓"
  - "Subscribe to get a verified checkmark and boost your reply reach."
  - A black "Get Verified" pill, which is a white-ish pill in night.
  - A ✕ to dismiss.
- **Tabs (icon tabs):**
  - "▤ Posts ▾": the selected tab shows its label and a chevron.
  - Replies and Reposts show as icons only.
  - "Posts ▾" opens an anchored frosted popup [301] with "Posts ✓" and "Highlights".
  - Own profiles have no Media or Likes tab: Likes moved to History.
  - The Reposts tab [303] shows a "You reposted" header on each cell.
- **"…" menu** [304]: an anchored popup with Drafts and "Lists you're on".
- **Edit profile** [305]:
  - "Cancel" on the left, "Edit profile" centred, "Done" on the right (grey until something changes).
  - A banner and avatar, each with a camera overlay.
  - A two-column form split by hairlines: bold labels on the left and accent-blue values on the right.
  - Fields: Name, Bio (multiline), Location ("Add your location" ▾), Website, Birth date (▾ opens an editor with visibility settings), Work.
- **Follow lists** [306, 307], from the counts:
  - Top bar: back, the profile name in bold, and "Connect" (person+) on the right.
  - Scrollable tabs: Verified followers, Followers you know, Followers, Following, Subscribers, Subscribed to. The selected tab shows icon and label.
  - Empty state: a huge bold left-aligned title, "Looking for followers?", with a grey body.
  - In Following, the button is a white outlined "Following" pill; elsewhere it is a black "Follow" pill.

### 3.17 Profile — someone else's [310–314]
- **Header:** as on the own profile. Under the banner, to the right of the avatar, are outlined circle buttons: "Turn on post notifications" (bell+) and Share.
- **Meta row:** the category, a blue link with a link icon, and "Joined …".
- **Buttons:** "Message" | "Follow" or "Following", equal widths.
- **Upsell card** (#F7F9F9):
  - The viewer's avatar with a badge overlay.
  - "Verified looks good on you".
  - A grey "Maybe Later" pill and a black "Get Verified" pill.
- **Tabs:** Posts ▾ | Replies | Reposts | Videos (and other media tabs, depending on the account).
- **Pinned posts** carry a "📌 Pinned" header.
- **"…" menu** [311]: Turn off reposts, Add/remove from Lists, View Lists, Lists they're on, Mute, Block, Report.
- **Videos tab** [313]: rows with a 16:9 thumbnail about 170 dp wide (8 dp radius, duration badge bottom-left), a bold title of 2–3 lines, and "8.4K views · 5d".
- **Collapsed header** [314]: on scroll, the banner collapses into a 56 dp bar with a darkened banner image, the white bold name and badge, a "N posts" subtitle, and "…" and search. The tab row sticks under it.

### 3.18 Explore [400–404, 916]
- **Top bar:** avatar, a "Search" pill (#EFF3F4 fill with a magnifier), and a gear ("Explore Settings", blue dot for new).
- **Tabs:** Explore, Trending, News, Sports, Entertainment, and more (scrollable).
- **Explore tab:**
  - A "Sports" header, a red filled "Live" chip, and league chips.
  - Horizontally scrolling **score cards**: about 170 dp wide, bordered, rounded, with a red "• LIVE", the match clock, and team logo/abbreviation/score rows.
  - A **"Today's news"** section: rows with a bold 2-line title, an 80 dp rounded thumbnail on the right, and an avatar stack with "10 hours ago · News · N posts".
  - **Trend rows:** "Category · Trending" (grey, small), the name in bold, "N posts", and ⋮.
  - **"Who to follow":** a social-context line, user cells, and "Show more".
- **On scroll** [401], the search row hides and the tab row sticks.
- **Trend ⋮** [402] sheet:
  - This trend is spam
  - This trend is abusive or harmful
  - Not interested in this
  - This trend is a duplicate
  - This trend is harmful or spammy
- **Trending tab** [403]:
  - A hero card (dark image, 16 dp radius): "Global Trending" / "The most popular posts", with a white outlined "Explore" pill.
  - Numbered rows, "1 • Category · Trending".
- **News tab** [404]: news rows, then numbered trends.

### 3.19 Search [410–419]
- **Search screen** [410, 411], from the Explore pill:
  - A focused pill with ⊗ "Clear search", a sliders icon ("Filters"), and "Cancel".
  - Empty hint: "Try searching for people, topics or keywords". Recent searches would also show here.
  - **Typeahead:**
    - Query suggestions in bold, each with a blue ↖ "Fill search with …".
    - A divider.
    - User suggestions: a 40 dp avatar, name and badges, @handle.
- **Results** [412–416]:
  - A grey circle back button, the query pill, and Filters.
  - Tabs: "✧ Top" | Latest | People | Media | Lists. The selected tab shows icon and label.
  - Media results are a list of media posts, not a grid. GIFs carry a "GIF" badge.
  - Lists results use list rows.
  - A **relevance prompt** under some results: a grey #F7F9F9 band reading "Is this post relevant to your search?", with outlined pills "No ✕" (red) and "Yes ✓" (green).
- **Filters sheet** [417–419], inset:
  - Value rows: From (Anyone), Date posted (All time), Language (Any), Post activity (Any), Contains (Any).
  - Switches: Exclude replies, and Hide blocked and muted accounts (on).
  - Buttons: a grey "Reset" pill and a black "Search" pill.
  - **Sub-pages** slide in inside the same sheet, with back ‹, ✕ and Search:
    - Date posted: All time, Past hour, Past 24 hours, Past week, Past month, Past year.
    - Post activity: numeric fields for Minimum Likes, Replies and Reposts.
    - Contains: Any, Videos, Images, Links, Broadcasts, Spaces.
    - From: Anyone, People you follow, Verified accounts, Custom.
    - Language: "Search languages" and a long radio list.

### 3.20 Grok tab [500, 501]
- **First visit** [500] is a link gate:
  - The avatar top-left, the Grok logo, "One Grok, everywhere", and "Link your account to keep your chats in sync across X and Grok."
  - An underlined link, "I already use Grok".
  - A black "Agree and continue" pill and a grey "Not now", then small print.
- **After "Not now"** [501]:
  - Top bar: avatar, "Grok" centred, "Conversation history" (clock icon) and "New conversation" (pencil-square).
  - The body never left its spinner. The chat UI was not reached (§12).

### 3.21 Notifications [600–609, 917]
- **Top bar:** avatar, a centred bold "Notifications", and a gear.
- **Tabs:** All | Mentions | Verified. The selected tab shows an icon (bell, @, check-badge) before its label and has a black underline.
- **Row layout:**
  - A 56 dp left column holding a type glyph: a purple #794BC4 sparkle for recommended posts, blue people for Community Notes.
  - To its right: a 32 dp avatar row, "Name · 1d" in bold, grey body text, and ⋮.
  - **Unread** rows are tinted #E8F5FD.
  - The row ⋮ opens a sheet with "See less often" [601].
- **Empty states** (huge extra-bold title, grey body):
  - Mentions: "Join the conversation" [602].
  - Verified: "Nothing to see here — yet", plus "Learn more" and a black "Subscribe" pill [603].
- **FAB** "+" on this tab too.
- **Settings:**
  - The gear opens Notifications settings [604]: Filters, Preferences.
  - **Filters** [605]: "Quality filter" (switch, description, Learn more) and "Muted notifications" >.
  - **Preferences** [606]: Push notifications, Email notifications.
  - **Push notifications** [607–609] has grey section headers:
    - Posts from people you follow
    - Related to you and your posts
    - Followers and contacts
    - Direct Messages
    - Recommendations from X
    - News from X
    - Emergency alerts
    - X for Professionals

    The full row list is in §10.

### 3.22 Messages / X Chat [700–710]
- **Gate** [700]:
  - No top bar.
  - "Welcome to the new X Chat" (extra-bold, about 30 sp, 2 lines).
  - Three outline-icon feature rows: End-to-end encryption, State-of-the-art privacy, Set passcode ("…4-digit passcode").
  - A black full-width "Create Passcode" pill.
  - The share sheet's "X Chat Required / Set up" block is the same gate.
- **Inbox, "Chat"** [701]:
  - Top bar: avatar, centred "Chat", and an outlined "All ▾" pill on the right.
  - A full-width "Search" pill with a centred magnifier.
  - **Conversation rows:** a 56 dp avatar, name and badge in bold, a grey preview line, and the time on the right ("Now", "2m").
  - **"Suggested"** section with a "Snooze" action:
    - "Find friends on X" row with a black "Sync" pill.
    - Followed-account rows with a grey "Chat" pill.
  - **FAB:** blue with a chat-plus glyph ("New message").
- **"All ▾" menu** [702]: a floating frosted card (#EBEBEB-ish, 16 dp radius) in three groups:
  - All ✓, Unread, Direct, Groups
  - Requests, Settings
  - Mark all as read
- **Message Requests** [703, 704]:
  - Back, title, and an "Other" text action.
  - A grey banner, "Choose who can send you message requests. ⚙ Change Settings".
  - Empty state: an icon in a grey circle and "No message requests".
  - First visit: an inset info sheet with "Learn more" and "Got it".
- **Conversation** [705]:
  - No solid app bar.
  - A floating white circular back button, and a floating "•••" pill.
  - Centred: a 40 dp avatar over a floating pill "Name ✓ / 🔓 Unencrypted".
  - Thread header: "Joined …", "N Followers", and a grey "View profile" pill.
  - A centred grey timestamp separator.
  - Outgoing bubble: #1D9BF0, about 20 dp radius, white text, right-aligned. Incoming bubbles were not seen; they are *assumed* grey and left-aligned.
  - **Composer:**
    - A round "+" button.
    - The pill field "Unencrypted Message".
    - **"+"** [706]: a floating vertical card of circular grey icon buttons — Meet, Files, GIFs, Camera, Photos.
    - **"•••"** [707]: Video, Call (both disabled), Conversation info, Search.
- **Conversation info** [708]:
  - Back, and a pencil on the right.
  - An 80 dp avatar, name, and @handle.
  - Four round 56 dp grey action buttons with captions: Call, Video, Profile, More.
  - A grouped rounded card (#ECEEF0): "Media, Links, Docs" >, "Disappearing messages" Off, "Block screenshots" Off (the last two disabled).
  - **More** [709], a floating menu:
    - Mute conversation
    - Search
    - Archive conversation
    - Block messages
    - Report conversation (red #F4212E)
    - Report user (red)
    - Delete conversation (red)
- **New message** [710]:
  - "Cancel" text, a centred "New message", and a "To: Name, handle, or number" pill.
  - A "Create a group" row, then contact rows.

### 3.23 Settings and privacy [800–872, 900–902]
The full tree is in §10.
- **Root** [800]:
  - Back, and a "Search settings" pill.
  - Rows of a 24 dp outline icon, a 15 sp medium label, an optional grey value and a chevron.
  - Footer: the version, "New version available Update" (underlined).
- **Sub-screen patterns:**
  - Pushed pages with a back arrow and a bold left-aligned title. The Explore settings page centres its title instead.
  - **Switch rows:** a bold title, a grey 13 sp description with an optional blue "Learn more", and a switch on the right (blue #1D9BF0 track with white thumb when on; grey outline when off).
  - **Value rows:** a label, a grey value, and ⋮ (opens an anchored selector).
  - **Navigation rows:** a chevron.
  - Grey section headers, and dividers inset by 16 dp.
- **Appearance** [870, 871]:
  - Theme: System / Day / Night, in an inset sheet.
  - Color: Blue. It is gated by a Premium sheet [901], "Customize your app color".

---

## 4. Shared components

### 4.1 Post cell (timeline)
- **Layout:** a 48 dp avatar column with 16 dp side padding, a content column, and about 12 dp vertical padding. A full-width hairline runs between cells.
- **Header line:**
  - Display name: bold, 15 sp, ellipsised.
  - Badges:
    - Verified individual: a blue #1D9BF0 rosette.
    - Verified organisation: a gold rosette, and the avatar becomes a rounded square.
    - Affiliate: a small square organisation logo after the check.
  - "@handle · 19h" in grey.
  - On the right, the Grok icon ("Explain this post with Grok") and ⋮ ("Post options").
- **Context lines above the header:**
  - "<Name> reposted" with a repost icon (grey, 13 sp, bold).
  - "📌 Pinned".
  - A community name.
  - "Replying to @handle" sits *under* the name row.
- **Body:**
  - 15 sp text in #0F1419.
  - Mentions, hashtags and links in #1D9BF0; URLs are shortened with "…".
  - Long text truncates with an inline blue "Show more".
  - A translation row: "⟲ Translated from <language>  Show original".
- **Media:** 16 dp radius with a 1 dp border.
  - 1–4 image grids.
  - Video: autoplay muted, mute toggle, and a duration badge.
  - A "GIF" badge.
  - Link card: an image with the title on a dark translucent overlay pill at the bottom-left, and "From domain.com" in grey underneath.
- **Quote:** a bordered card with 16 dp radius.
  - A 20 dp avatar, name, badge, @handle and time.
  - The text clipped.
  - Its media.
  - A nested quote collapses to a small thumbnail plus 2 lines of text.
- **Embedded carousel:** a horizontally scrolling row of compact post cards, each with its own mini action row.
- **Action row**, evenly spread over the content width with 18 dp icons and grey counts:
  - Reply, Repost, Like, Views ("Impressions"), Bookmark, Share.
  - A count of zero shows the icon only.
  - Counts use compact format: 53, 1.7K, 402K, 15M, 311M.
  - Active states: like is a filled pink heart with a pink count (#F91880); bookmark is filled blue; repost is green (*assumed* #00BA7C, not observed).
- **Ad variant:**
  - "Ad" replaces the time.
  - A gold business badge.
  - Creative types: single image, multi-image strip, horizontal carousel, and an app-install card (name, stars, "N reviews", black "Install" pill).
  - Disclaimer text.

### 4.2 Bottom sheets (two styles)
- **Inset floating card**, the newer style:
  - 16 dp side and bottom margins, with all corners rounded at about 28 dp.
  - Surface #FFFFFF (light) or #141414 (night).
  - An optional title with ✕ and a divider, then rows of a 24 dp outline icon and a 15 sp label, in groups split by inset dividers.
  - Over a scrim (about 32% black in light; near-black in night).
  - Used by: post overflow, share, repost, Who can reply, Sort, Filters, Theme, account switcher, notification ⋮, video ⋮.
- **Legacy full-width sheet:**
  - Rounded top corners and a drag handle.
  - Used by: List ⋮, Display settings (Dark mode), Snooze topics.

### 4.3 Anchored popups and menus
Frosted light-grey (#EBEBEB-ish) cards with a 16–20 dp radius and a shadow, anchored to their trigger. Rows are an icon plus a label; destructive rows are red. Used by: profile Posts ▾, profile "…", the Chat "All ▾" filter, conversation "•••", "+" attachments, and the conversation info More menu.

### 4.4 Buttons
- **Primary:** a black pill with white text — "Follow", "Apply", "Upgrade", "Subscribe", "Get Verified", "Create Passcode". In night it inverts to a white pill with black text, for example #EFF3F4 in the night verification card.
- **Accent:** the blue pills "Post" and "Reply" (50% opacity when disabled) and the FAB.
- **Secondary:** an outlined pill with a grey border — "Following", "Share", "Edit profile", "Message".
- **Tertiary:** a grey filled pill — "Reset", "Maybe Later", "Chat", "View profile".
- **Text buttons:** "Cancel", "Done", "Edit", "Show more" (blue).
- **Height:** about 36 dp in rows and about 44–48 dp at full width.

### 4.5 Tabs
- Text tabs (Home, Explore, Notifications): a bold selected label with a black, rounded indicator about 3 dp tall, the width of the label. Unselected labels are grey.
- Icon tabs (Profile, History, Search results, follow lists): the selected tab shows icon and label; the others show only the icon.

### 4.6 User cell
- A 40–48 dp avatar, name and badges in bold, @handle in grey.
- An optional social-context line above it.
- A bio of up to 2 lines.
- A Follow / Following pill on the right.

### 4.7 Other shared parts
- **Search pill:** #EFF3F4 (light) or #202327-ish (night), fully rounded, with a magnifier and a grey placeholder.
- **Empty state:** a huge extra-bold title (about 30 sp), left-aligned, with a grey body and an optional black pill.
- **Upsell card:** rounded 16 dp, tinted mint, grey or dark green, with ✕ to dismiss.
- **Loading:**
  - A centred circular spinner: blue in feeds, grey in webview modals.
  - Grey masonry skeletons in the GIF picker.
  - Grey avatar placeholder circles.
- **Badges:** a blue dot (new), a blue "New" pill, a grey "Ineligible" chip, a red "LIVE" chip.
- **Switch:** a Material 3 shape. On: blue #1D9BF0 track with a white thumb. Off: grey outline track with a grey thumb. Disabled-on: light blue.
- **Radio:** black filled ring in the newer sheets, blue in the legacy sheets.
- **Coach-mark tooltip:** a blue rounded rectangle with white text and a pointer.

---

## 5. Theme palettes, typography and spacing

The app offers **System / Day / Night** in Appearance and **Off / On / Use device settings** in Display settings. In 12.50 there is **no "Dim"**: Night is pure black ("Lights out"). The original value was **System**, which rendered Day, and it has been restored.

| Token | Day (light) | Night | Evidence |
| --- | --- | --- | --- |
| Background | #FFFFFF | #030303 (≈ #000) | 010, 910 |
| Elevated surface (sheets, reply bar) | #FFFFFF (sheet), #F2F2F2 (reply bar) | #141414 | 030, 100, 911, 912 |
| Primary text | #0F1419 (large headings #000000) | #FFFFFF | 021, 910 |
| Secondary text | #536471 | #7C838A | 021, 910 |
| Inactive tab label | #666666 | #9A9A9A | 010, 910 |
| Bottom nav icons | #0F1419 | #D9D9D9 | 910 |
| Divider: nav top border, hairlines | #CFD9DE | #2F3336 | 010, 910 |
| Divider: feed and tab underline | ≈ #E7ECEE / #EFF3F4 | #191B1C | 021, 910 |
| Scrim (result over the background) | #ADADAD on white (≈ 32% black) | ≈ #020202 | 030, 911 |
| Accent (links, FAB, switches, badges) | #1D9BF0 | #1D9BF0 | all |
| Like (active) | #F91880 | #F91880 | 241 |
| Repost (active) | *assumed* #00BA7C | same | not observed |
| Destructive | #F4212E | same | 709 |
| Unread notification tint | #E8F5FD | not sampled | 600 |
| Grok / recommendation sparkle | #794BC4 | same | 600 |
| Spaces purple | ≈ #6D55FC–#7357FC | same | 260 |
| Grey fill (search, chips) | #EFF3F4 / #F2F2F2 | not sampled | 701, 800 |
| Grouped card (DM info) | #ECEEF0 | not sampled | 708 |
| Verification upsell card | #DBF8EB | #00251A | 300, 915 |
| Floating popup | ≈ #EBEBEB (frosted) | not sampled | 709 |

**Typography.** The face is X's Chirp-like grotesque. Approximate sizes:

| Use | Size and weight |
| --- | --- |
| Timeline body | 15 sp, regular |
| Display name | 15 sp, bold |
| Handle, time, counts | 15 / 13 sp |
| Focal post body | 17 sp |
| Screen title | 20 sp, bold |
| Drawer primary items | 20 sp, bold |
| Profile name | 24 sp, extra-bold |
| Empty-state title | 30 sp, extra-bold |
| Settings label | 15 sp, medium |
| Settings description and section header | 13 sp, grey |

**Spacing.**
- 16 dp screen gutters.
- 12 dp between the avatar and content.
- 48 dp feed avatar, 40 dp composer and header avatar, 32 dp top-bar avatar.
- 56 dp top bar, bottom nav and FAB.
- 16 dp media radius, about 28 dp sheet radius, fully rounded pills.

---

## 6. Interaction inventory

| Gesture or action | Where | Result |
| --- | --- | --- |
| Tap avatar / swipe from the left edge | Tab roots | Drawer |
| Tap X logo / re-tap Home tab | Home | Scroll to top and refresh [029] |
| Re-tap the selected timeline tab | For you / Following | Snooze topics / Sort by sheet |
| Scroll down / up | Feeds, profile, settings | Top bar, tabs and bottom nav hide / show; FAB stays |
| "New posts" pill | Home | Jump to top, insert posts |
| Pull down at the top | Feeds | Refresh (spinner too quick to capture) |
| Tap a cell | Feed | Post detail |
| Tap an avatar or name | Cell | Profile |
| Tap media | Cell | Image viewer / immersive video |
| Tap reply / repost / like / bookmark / share | Action row | Reply composer / Repost-Quote sheet / toggle / toggle / share sheet |
| Tap views | Action row | Post analytics (not opened) |
| ⋮ | Cell, trend, notification, list | Context sheet |
| Long-press FAB | Home, Notifications | Speed dial |
| Tap FAB | Home | Composer; Lists → Create list; Spaces → Create Space; Chat → New message |
| Swipe up | Immersive video | Next video |
| Speed button | Video | Cycles 1x → 1.25x → 1.5x → 2x |
| Tap a link | Post | In-app browser (Timeline setting "Open external links: In-app browser", "With context" on); not opened |
| Back | Anywhere | Pops a sheet, then the screen; tab roots return to Home |
| Close composer with content | Composer | "Save post?" Delete / Save |
| Long-press a post | Feed | No special menu seen; actions go through ⋮ |

---

## 7. Settings tree

```
Settings and privacy  [800]
├── Account (shows @handle)  [810]
│   ├── Account information >
│   ├── Change your password ⋮
│   ├── Download an archive of your data >
│   └── Deactivate your account >
├── Security and access  [820]
│   └── Security · Apps and sessions · Connected accounts · Delegate · Parental Controls
├── Privacy and safety  [830]
│   ├── Audience and tagging  [831]: Protect your posts (sw) · Protect your videos (sw) · Photo tagging "Anyone" ⋮
│   ├── Your posts  [832]: Mark media you post as containing material that may be sensitive (sw)
│   ├── Content you see  [833]: Sensitive media > · Explore Settings >
│   ├── Mute and block  [834]: Blocked accounts · Muted accounts · Muted words · Muted notifications
│   ├── Discoverability and contacts  [835]: find by email (sw) · find by phone (sw, disabled) · Sync address book contacts (sw) · "Remove all contacts" (red)
│   ├── About your account >
│   ├── Data sharing and personalization  [836]: Ads preferences ⋮ · Inferred identity ⋮ · Location information ⋮ · Data sharing with business partners ⋮ · Grok & Third-party Collaborators ⋮ · Link sharing ⋮ · Your X data >
│   └── (no icons) Privacy center · Privacy policy · Contact us
├── Notifications  [604]
│   ├── Filters  [605]: Quality filter (sw) · Muted notifications >
│   └── Preferences  [606]
│       ├── Push notifications  [607–609]
│       │   ├── Posts from people you follow: Posts >
│       │   ├── Related to you and your posts: Mentions and replies (On ⋮) · Reposts (On ⋮) · Likes (On ⋮) · Photo tags (sw)
│       │   ├── Followers and contacts: New followers (sw) · Contact joins X (sw)
│       │   ├── Direct Messages: Direct Messages (sw) · Message reactions (On ⋮)
│       │   ├── Recommendations from X: Recommendations · Broadcasts & Spaces · Other live broadcasts (sw)
│       │   ├── News from X: News · Sports · First look at new features (sw)
│       │   ├── Emergency alerts: Crisis and emergency alerts (sw)
│       │   └── X for Professionals: Ads campaigns (sw)
│       └── Email notifications > (not opened)
├── Subscription  [840] → Premium paywall
├── Timeline  [845]: Open external links "In-app browser" ⋮ · With context (sw) "Show the post alongside the linked page."
├── Chat  [850]: Notifications · Message requests · Audio and video calls · Change passcode ⋮ · Data usage · Storage · Chat history · Privacy Features · Home screen widget · Troubleshooting
├── Explore  [855]: Show me funny Grok stories (sw) · Show me local content (sw) · Explore Locations "Select" (disabled) · Sports > · Add X News Highlights widget >
├── Spaces  [860]: Show Spaces to followers (sw) · Manage scheduled Spaces >
├── Accessibility  [865]: Font size (preview post + 5-step Aa slider) · Reduce motion (sw) · Video autoplay "Mobile data & Wi-Fi" ⋮ · Sound effects in Spaces (sw) · Accessibility at X >
└── Appearance  [870]: Theme (System / Day / Night) [871] · Color "Blue" (Premium-gated) [901]
Footer: version · "New version available Update"
Drawer shortcut: Display settings → Dark mode Off / On / Use device settings [914]
```

Third-level pages I did not open: Account information (it shows the account's email and phone), Security, Apps and sessions, Connected accounts, Delegate, Parental Controls, Sensitive media, Blocked/Muted lists, Muted words, About your account, the Chat sub-pages, and Email notifications. They follow the same row patterns.

---

## 8. Unreachable or partial items and why

| Item | Status | Reason |
| --- | --- | --- |
| Grok chat UI (conversation, composer, history) | Shell only [501] | Taking the link gate would change account data sharing, so I chose "Not now"; the body then kept spinning |
| Bookmark folders | Not present | Premium-only; there is a Premium benefit row "Bookmark folders" |
| Analytics, app colour, Subscriptions, creator programs | Upsell only | Not Premium or not eligible |
| Incoming DM bubbles, group chats, reactions, media messages | Not seen | Only one outgoing message existed, and sending is forbidden |
| DM inbox before passcode setup | Gated [700] | Setting up the passcode is an account change and a code. It was later done by hand on the device, not by me |
| Share sheet recipient grid | Gated [031] | It needed X Chat at the time of capture |
| Spaces room, Create a Space, Live, Calls in progress | Not opened | Joining or starting is forbidden |
| Communities detail, join flow | Only Explore/Home | Joining is forbidden; the account has no communities |
| List step 2 (add members), list follow | Not done | It creates or changes data |
| Edit profile sub-editors (location, birth date) | Not opened | Avoid changing account data |
| Undo-repost, liked/reposted states on own actions | Not produced | Liking or reposting is forbidden; liked state was seen in History > Likes |
| Pull-to-refresh spinner | Not captured | The spinner finished before the screenshot was taken |
| Toasts / snackbars ("Copied to clipboard", "Post sent") | Not captured | No allowed action triggers them |
| In-app browser | Not opened | It is enabled in Timeline settings; I avoided leaving the app |
| Help Center, Privacy center, Learn more links | Not opened | External web |
| Jobs | Not found | There is no Jobs entry in the drawer or Explore of 12.50 on this account |
| Dim theme | Does not exist | The app has only Day and Night (black) |
| Post analytics (views tap), View Post Interactions, View Hidden Replies | Not opened | Time budget; the menu rows are recorded |
| Photos picker, camera | Not opened | They hand over to system UI |
| Account information, Security sub-pages | Not opened | They show private account data |
| Character-ring warning colours, the 280 limit | Not verified | That needed long typed input |

---

## 9. Screenshot index

| Range | Area |
| --- | --- |
| 001 | Launch |
| 010–029 | Home tabs, Snooze topics, Sort, Manage timelines, feed variants, repost header, inline video, re-tap |
| 030–033 | Post overflow, share sheet, Lists picker, repost sheet |
| 041–042 | FAB speed dial, Drafts |
| 050–062 | Composer, reply settings, schedule, poll, GIF, thread, quote, discard, reply composer |
| 100–103 | Post detail, reply sort, Quotes, Reposted by |
| 110–114 | Image viewer, video player and options, immersive next |
| 200–201 | Drawer, account switcher |
| 210–275 | Premium, Calls, Communities, History, Lists, Spaces, Creator Studio, Analytics, Automate work |
| 300–314 | Own profile, tabs, menus, Edit profile, follow lists, other profile, collapsed header |
| 400–419 | Explore tabs, trend sheet, search typeahead, results tabs, filters |
| 500–501 | Grok gate and shell |
| 600–609 | Notifications and notification settings |
| 700–710 | X Chat gate, inbox, filter menu, requests, conversation, attachments, info, new message |
| 800–872 | Settings root and sections (light) |
| 900–917 | Night theme: settings, colour gate, Home, overflow sheet, post detail, drawer, Display settings, profile, Explore, Notifications |
| 950 | Home after restoring the theme |
