import { useEffect, useRef, useState } from "react";
import type { CurrentScreen, WatchValue } from "@nirvanacp/sdk/react";
import { useRouter } from "@nirvanacp/sdk/react";
import { actions, libraryMessage, useAccount, useLibrary } from "../store";
import { useToast } from "../ui/feedback";
import { ORIGIN, rememberOwnAvatar, type FeedItem } from "../model";
import { FeedList, NO_ROWS, ShowMore } from "../components/lists";
import { heldRows } from "../feed-hold";
import { BookmarkSegments } from "../components/bookmarks";
import { EmptyNotice, InlineError, SignInNotice } from "../components/states";
import { Avatar, PageScroller, RefreshButton, TopBar, useOpenUrl } from "../ui/frame";
import { Icon } from "../ui/icons";
import { rememberOpener } from "../ui/sheet";
import { FeedSkeleton, NotificationsSkeleton } from "../ui/skeletons";
import { LoadError, useSawLoading } from "../ui/states";
import { delivered, notRefreshed, onScreen, refreshing, usePage, useScreenWatch, viewOf } from "../screen";

type Kind = "home" | "notifications" | "bookmarks" | "likes" | "other-likes";

const TITLES: Record<Kind, string> = { home: "Home", notifications: "Notifications", bookmarks: "Bookmarks", likes: "Bookmarks", "other-likes": "Likes" };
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
 * Which list a timeline URL shows. Someone else's likes use this screen without the Bookmarks
 * segments; while the account is unknown, a likes page shows as plain "Likes" rather than guess.
 */
function kindOf(path: string, account: string | null): { kind: Kind; handle: string | null } {
  if (path === "/home" || path === "/") return { kind: "home", handle: null };
  if (path === "/notifications") return { kind: "notifications", handle: null };
  if (path === "/i/history/likes") return { kind: "likes", handle: null };
  const likes = /^\/([A-Za-z0-9_]{1,15})\/likes$/.exec(path)?.[1] ?? null;
  if (likes) return account && likes.toLowerCase() === account.toLowerCase() ? { kind: "likes", handle: null } : { kind: "other-likes", handle: account ? likes : null };
  return { kind: "bookmarks", handle: null };
}

/** Home, Notifications, and X's own Bookmarks or Likes under the Bookmarks tab. */
export function TimelineScreen({ screen }: { screen: CurrentScreen }) {
  const router = useRouter();
  const page = usePage();
  // Notifications opens from Home's bell; Back returns to Home even when nothing is behind it.
  const backHome = () => router.state.contexts.primary?.canGoBack ? router.back() : router.navigate({ url: `${ORIGIN}/home`, context: "primary" });
  // Home is the first screen: Genesis keeps it on the phone, so a start shows the last timeline at once.
  const persist = screen.id === "home";
  const timeline = useScreenWatch<unknown, FeedItem | null>(screen.id, "timeline", { persist });
  const empty = useScreenWatch<string | null>(screen.id, "empty", { persist });
  const account = useAccount().account?.handle ?? null;
  const path = page.url ? new URL(page.url).pathname : "/home";
  const { kind, handle } = kindOf(path, account);
  const here = onScreen(page, screen.id);
  // Home and Notifications share X's page, so each keeps its list by its tab while X loads the other.
  const list = kind === "home" ? "/home" : kind === "notifications" ? "/notifications" : path;
  const shown = here ? timeline.order : [];
  const held = heldRows("feed:" + list) > 0;
  const busy = refreshing(page);
  const partial = here && timeline.status === "error";
  const view = viewOf(page, shown.length > 0 || held, here && delivered(timeline), partial);
  const fadeIn = useSawLoading(view === "loading");
  const saved = kind === "bookmarks" || kind === "likes";
  const title = kind === "other-likes" && handle ? `@${handle}'s likes` : TITLES[kind];

  return <>
    {kind === "home"
      ? <TopBar actions={<><NotificationsButton />{view !== "auth" && <RefreshButton busy={busy} />}</>}><HomeTitle /></TopBar>
      : <TopBar title={title} large={saved} back={kind === "other-likes" || kind === "notifications"} onBack={kind === "notifications" ? backHome : undefined}
        actions={view !== "auth" && <RefreshButton busy={busy} />} />}
    {saved && <BookmarkSegments active={kind === "likes" ? "likes" : "x"} />}
    {view === "auth" ? <SignInNotice reason={SIGN_IN[kind]} />
      : view === "error" && !partial ? <LoadError error={page.error} site="X" />
      : view === "loading" ? (kind === "notifications" ? <NotificationsSkeleton /> : <FeedSkeleton label={`Loading ${title}`} />)
      : <PageScroller busy={busy}>
        {notRefreshed(page) && (shown.length > 0 || held) && <InlineError>Couldn't refresh. Showing the last copy.</InlineError>}
        {partial && <InlineError>Some posts couldn't be read.</InlineError>}
        {kind === "bookmarks" && here && shown.length > 0 && <AddLoaded items={timeline} />}
        {view === "empty" && <EmptyNotice title={empty.value ?? "Nothing here yet"}><p>{EMPTY[kind]}</p></EmptyNotice>}
        {(shown.length > 0 || held) && <div className={fadeIn ? "reveal" : undefined}>
          <FeedList items={here ? timeline : NO_ROWS} actionable={here && page.signedIn === true && !page.stale} list={list}
            persist={persist} pill={kind === "home" || kind === "notifications"} exact={kind !== "home" && kind !== "notifications"} keepAll={kind !== "home" && kind !== "notifications"} />
          {here && <ShowMore stale={page.stale} busy={busy} rows={delivered(timeline) ? timeline.order.length : 0} />}
        </div>}
      </PageScroller>}
    {kind === "home" && view !== "auth" && <ComposeButton />}
  </>;
}

/**
 * Home's header as X's app draws it: the account's picture, which opens the side menu, and the X
 * mark in the middle. X's tabs above the feed (For you, Following) are not drawn yet.
 */
function HomeTitle() {
  const { navigate } = useRouter();
  const avatar = useScreenWatch<string | null>("home", "selfAvatar", { persist: true });
  // Only a fresh read is remembered: a kept copy may be from before an account change.
  rememberOwnAvatar(avatar.stale ? null : avatar.value ?? null);
  return <div className="home-title">
    <button type="button" className="home-avatar" aria-label="Menu" aria-haspopup="dialog"
      onClick={() => { rememberOpener(); navigate({ screen: "menu" }); }}>
      <Avatar src={avatar.value ?? null} size={32} name="" />
    </button>
    <h1 className="home-mark display">Home</h1>
  </div>;
}

/** The bell in Home's header: Notifications left the tab bar for it. */
function NotificationsButton() {
  const { navigate } = useRouter();
  return <button type="button" className="icon-button" aria-label="Notifications"
    onClick={() => navigate({ url: `${ORIGIN}/notifications`, context: "primary" })}><Icon name="bell" /></button>;
}

/** X's floating Post button. The composer is the applet's own, over X's hidden composer page. */
function ComposeButton() {
  const open = useOpenUrl();
  return <button type="button" className="fab" aria-label="New post" onClick={() => open(`${ORIGIN}/compose/post`)}>
    <Icon name="feather" />
  </button>;
}

/**
 * On X: saves the posts X has loaded that the library does not hold yet, one after another, in
 * X's order. Leaving the screen stops it; what was saved stays saved.
 */
function AddLoaded({ items }: { items: WatchValue<unknown, FeedItem | null> }) {
  const library = useLibrary();
  const { show } = useToast();
  const [running, setRunning] = useState<number | null>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const missing = items.order.flatMap(key => {
    const item = items.records[key];
    return item?.kind === "post" && !library.isSaved(item.post.postId) ? [item.post] : [];
  });
  if (!library.namespace || (missing.length === 0 && running === null)) return null;

  const start = async () => {
    let added = 0;
    setRunning(0);
    try {
      // Oldest first, so the library keeps X's order, newest on top.
      for (const post of [...missing].reverse()) {
        if (!alive.current) return;
        await actions.save(post);
        added += 1;
        if (alive.current) setRunning(added);
      }
      if (alive.current) show({ text: added === 1 ? "Added 1 post" : `Added ${added} posts` });
    } catch (error) {
      if (alive.current) show({ text: `Added ${added}. ${libraryMessage(error)}` });
    } finally {
      if (alive.current) setRunning(null);
    }
  };

  return <div className="add-loaded">
    <button type="button" className="button secondary" disabled={running !== null} aria-busy={running !== null} onClick={() => void start()}>
      {running !== null ? <><span className="spinner" aria-hidden="true" /> Adding {running + 1} of {running + missing.length}…</>
        : `Add loaded posts to Library (${missing.length})`}
    </button>
  </div>;
}
