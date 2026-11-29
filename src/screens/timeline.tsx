import { useEffect, useMemo, useRef, useState } from "react";
import type { CurrentScreen, WatchValue } from "@nirvanacp/sdk/react";
import { useCommand, useRouter } from "@nirvanacp/sdk/react";
import { useAccount } from "../account";
import { ORIGIN, rememberOwnAvatar, type FeedItem } from "../model";
import { FeedList, NO_ROWS, ShowMore } from "../components/lists";
import { heldRows } from "../feed-hold";
import type { Feed } from "../adapter/pages";
import { EmptyNotice, InlineError, SignInNotice } from "../components/states";
import { Avatar, PageScroller, RefreshButton, Segments, TopBar, useOpenUrl } from "../ui/frame";
import { useToast } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { FeedSkeleton, NotificationsSkeleton } from "../ui/skeletons";
import { LoadError, useSawLoading } from "../ui/states";
import { delivered, onScreen, refreshing, useScreenWatch, viewOf } from "../screen";

type Kind = "home" | "notifications" | "bookmarks" | "likes" | "other-likes";

const TITLES: Record<Kind, string> = { home: "Home", notifications: "Notifications", bookmarks: "Bookmarks", likes: "Likes", "other-likes": "Likes" };
const SIGN_IN: Record<Kind, string> = {
  home: "Sign in to see your timeline.",
  notifications: "Sign in to see your notifications.",
  bookmarks: "Sign in to see your bookmarks.",
  likes: "Sign in to see your likes.",
  "other-likes": "Sign in to see these likes.",
};
const EMPTY: Record<Kind, string> = {
  home: "Follow people to fill your timeline.",
  notifications: "Likes, replies and follows show up here.",
  bookmarks: "Bookmark posts to find them here later.",
  likes: "Posts you like show up here.",
  "other-likes": "This account hasn't liked anything yet.",
};

/**
 * Which list a timeline URL shows. A likes page is the account's own once the account is known;
 * until then it shows as plain "Likes" rather than guess.
 */
function kindOf(path: string, account: string | null): { kind: Kind; handle: string | null } {
  if (path === "/home" || path === "/") return { kind: "home", handle: null };
  if (path === "/notifications") return { kind: "notifications", handle: null };
  if (path === "/i/history/likes") return { kind: "likes", handle: null };
  const likes = /^\/([A-Za-z0-9_]{1,15})\/likes$/.exec(path)?.[1] ?? null;
  if (likes) return account && likes.toLowerCase() === account.toLowerCase() ? { kind: "likes", handle: null } : { kind: "other-likes", handle: account ? likes : null };
  return { kind: "bookmarks", handle: null };
}

/** Home (For you or Following), Notifications, Bookmarks and Likes. */
export function TimelineScreen({ screen }: { screen: CurrentScreen }) {
  const page = useRouter().status();
  // Home is the first screen: Genesis keeps it on the phone, so a start shows the last timeline at once.
  const persist = screen.id === "home";
  const watched = useScreenWatch<unknown, FeedItem | null>(screen.id, "timeline", { persist });
  const empty = useScreenWatch<string | null>(screen.id, "empty", { persist });
  const account = useAccount().account?.handle ?? null;
  const path = page.url ? new URL(page.url).pathname : "/home";
  const { kind, handle } = kindOf(path, account);
  const here = onScreen(page, screen.id);
  const feed = useScreenWatch<Feed | null>("home", "feed", { persist: true });
  const shownFeed: Feed = feed.value ?? "for-you";
  const timeline = useFeedRows(watched, kind === "home" ? feed.value : null);
  // Home and Notifications share X's page, so each keeps its list by its tab while X loads the
  // other; Home keeps one list per feed, so For you rows never show under Following.
  // Rows of a tab the applet does not show, such as a pinned list, keep a list of their own.
  const list = kind === "home" ? `/home:${feed.value ?? "other"}` : kind === "notifications" ? "/notifications" : path;
  const shown = here ? timeline.order : [];
  const held = heldRows("feed:" + list) > 0;
  const busy = refreshing(page);
  const partial = here && timeline.status === "error";
  const view = viewOf(page, shown.length > 0 || held, here && delivered(timeline), partial);
  const fadeIn = useSawLoading(view === "loading");
  const title = kind === "other-likes" && handle ? `@${handle}'s likes` : TITLES[kind];

  return <>
    {kind === "home"
      ? <TopBar actions={view !== "auth" && <><BookmarksButton /><RefreshButton busy={busy} /></>}><HomeTitle /></TopBar>
      : <TopBar title={title} back={kind !== "notifications"} actions={view !== "auth" && <RefreshButton busy={busy} />} />}
    {kind === "home" && view !== "auth" && feed.value && <FeedSegments active={shownFeed} />}
    {view === "auth" ? <SignInNotice reason={SIGN_IN[kind]} />
      : view === "error" && !partial ? <LoadError error={page.error} site="X" />
      : view === "loading" ? (kind === "notifications" ? <NotificationsSkeleton /> : <FeedSkeleton label={`Loading ${title}`} />)
      : <PageScroller busy={busy}>
        {page.status === "error" && shown.length > 0 && <InlineError>Couldn't refresh. Showing the last copy.</InlineError>}
        {partial && <InlineError>Some posts couldn't be read.</InlineError>}
        {view === "empty" && <EmptyNotice title={empty.value ?? "Nothing here yet"}><p>{EMPTY[kind]}</p></EmptyNotice>}
        {(shown.length > 0 || held) && <div className={fadeIn ? "reveal" : undefined}>
          <FeedList items={here ? timeline : NO_ROWS} actionable={here && page.signedIn === true && !page.stale} list={list}
            persist={persist} pill={kind === "home" || kind === "notifications"} exact={kind !== "home" && kind !== "notifications"} />
          {here && <ShowMore stale={page.stale} busy={busy} />}
        </div>}
      </PageScroller>}
    {kind === "home" && view !== "auth" && <ComposeButton />}
  </>;
}

/**
 * Home's rows for the feed X shows. X marks the new feed's tab selected before it replaces the
 * timeline, so for a moment its page shows the last feed's rows under the new tab; nothing shows
 * until a row of the new feed arrives. Home stays one page for both feeds, so the watch keeps the
 * last feed's rows that left X's page (`present: false`); those rows are dropped.
 */
function useFeedRows(timeline: WatchValue<unknown, FeedItem | null>, feed: Feed | null) {
  const last = useRef<{ feed: Feed | null; left: ReadonlySet<string>; waiting: boolean }>({ feed, left: new Set(), waiting: false });
  if (last.current.feed !== feed) {
    const switched = last.current.feed !== null && feed !== null;
    last.current = { feed, left: switched ? new Set(timeline.order) : new Set(), waiting: switched };
  }
  const { left } = last.current;
  const rows = useMemo(() => {
    if (left.size === 0) return timeline;
    const gone = (key: string) => left.has(key) && (timeline.records[key] as { present?: boolean } | null)?.present === false;
    return { ...timeline, order: timeline.order.filter(key => !gone(key)) };
  }, [timeline, left]);
  if (last.current.waiting && rows.order.every(key => left.has(key))) return NO_ROWS;
  last.current.waiting = false;
  return rows;
}

/**
 * Home's header as X's app draws it: the account's picture, which opens the Profile tab, and the X
 * mark in the middle.
 */
function HomeTitle() {
  const { select } = useRouter();
  const avatar = useScreenWatch<string | null>("home", "selfAvatar", { persist: true });
  rememberOwnAvatar(avatar.value ?? null);
  return <div className="home-title">
    <button type="button" className="home-avatar" aria-label="Your profile" onClick={() => select("account")}>
      <Avatar src={avatar.value ?? null} size={32} name="" />
    </button>
    <h1 className="home-mark"><Icon name="logo" filled /><span className="visually-hidden">Home</span></h1>
  </div>;
}

/** Opens the account's bookmarks, which X keeps at its history page. */
function BookmarksButton() {
  const open = useOpenUrl();
  return <button type="button" className="icon-button" aria-label="Bookmarks" onClick={() => open(`${ORIGIN}/i/history`)}>
    <Icon name="bookmark" />
  </button>;
}

/** X's floating Post button. The composer is the applet's own, over X's hidden composer page. */
function ComposeButton() {
  const open = useOpenUrl();
  return <button type="button" className="fab" aria-label="New post" onClick={() => open(`${ORIGIN}/compose/post`)}>
    <Icon name="feather" />
  </button>;
}

const FEED_OPTIONS: { id: Feed; label: string }[] = [{ id: "for-you", label: "For you" }, { id: "following", label: "Following" }];

/**
 * Home's For you and Following tabs. The applet's segment moves at once; X's own tab is pressed
 * behind it, and the feed watch confirms the switch. A failure puts the segment back.
 */
function FeedSegments({ active }: { active: Feed }) {
  const select = useCommand<{ feed: Feed }>("selectFeed", "primary");
  const { show } = useToast();
  const [chosen, setChosen] = useState<Feed | null>(null);
  // The choice shows until X's page reports a feed again, so the segment never flicks back.
  useEffect(() => setChosen(null), [active]);
  const shown = chosen ?? active;
  const go = async (feed: Feed) => {
    setChosen(feed);
    const result = await select({ feed });
    if (result.outcome === "observed") return;
    setChosen(null);
    if (result.outcome === "failed") show({ text: "Couldn't switch feeds. Try again." });
  };
  return <Segments label="Feeds" active={shown} options={FEED_OPTIONS.map(option => ({ ...option, go: () => void go(option.id) }))} />;
}
