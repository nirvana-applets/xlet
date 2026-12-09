import { useEffect, useRef, useState } from "react";
import { useRouter, useScreenData, type CurrentScreen, type WatchValue } from "@nirvanacp/sdk/react";
import { actions, libraryMessage, useAccount, useLibrary } from "../store";
import { useToast } from "../ui/feedback";
import { ORIGIN, type FeedItem } from "../model";
import { FeedList, lastKey, NO_ROWS, ShowMore } from "../components/lists";
import { heldRows } from "../feed-hold";
import { BookmarkSegments } from "../components/bookmarks";
import { EmptyNotice, InlineError, SignInNotice } from "../components/states";
import { PageScroller, RefreshButton, TopBar } from "../ui/frame";
import { FeedSkeleton, NotificationsSkeleton } from "../ui/skeletons";
import { LoadError, useSawLoading } from "../ui/states";
import { busyOf, keptAfterError, readFrom, screenWatch, useRoute, useScreenWatch } from "../screen";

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

const WATCHES = {
  notifications: {
    timeline: screenWatch("notifications", "timeline", { entity: { kind: "item" } }),
    empty: screenWatch("notifications", "empty", { required: false }),
  },
  saved: {
    timeline: screenWatch("saved", "timeline", { entity: { kind: "item" } }),
    empty: screenWatch("saved", "empty", { required: false }),
  },
} as const;

/** Notifications, and X's own Bookmarks or Likes under the Bookmarks tab. Home is `home.tsx`. */
export function TimelineScreen({ screen: current }: { screen: CurrentScreen }) {
  const router = useRouter();
  const route = useRoute();
  // Notifications opens from Home's bell; Back returns to Home even when nothing is behind it.
  const backHome = () => router.state.contexts.primary?.canGoBack ? router.back() : router.navigate({ url: `${ORIGIN}/home`, context: "primary" });
  const screenId = current.id as keyof typeof WATCHES;
  const persist = false;
  const empty = useScreenWatch<string | null>(screenId, "empty", { persist });
  const account = useAccount().account?.handle ?? null;
  const path = route.url ? new URL(route.url).pathname : "/home";
  const { kind, handle } = kindOf(path, account);
  // Home and Notifications share X's page, so each keeps its list by its tab while X loads the other.
  const list = kind === "home" ? "/home" : kind === "notifications" ? "/notifications" : path;
  const screen = useScreenData({
    watches: WATCHES[screenId] ?? WATCHES.notifications,
    // This page's rows, kept or read now; a list the reader saw before draws its held rows meanwhile.
    select: ({ timeline }) => {
      const items = readFrom(timeline, route.url) && timeline.order.length > 0 ? timeline as WatchValue<unknown, FeedItem | null> : null;
      return items || heldRows("feed:" + list) > 0 ? { items } : undefined;
    },
    // Nothing here only when X says so with its own empty state.
    emptyWhen: ({ timeline, empty }) => timeline.order.length === 0 && empty.value != null,
  });
  const { phase, data } = screen;
  const busy = busyOf(screen, route);
  const fadeIn = useSawLoading(phase === "loading");
  const fresh = phase === "fresh";
  const kept = keptAfterError(screen, route);
  const items = data?.items ?? null;
  const saved = kind === "bookmarks" || kind === "likes";
  const title = kind === "other-likes" && handle ? `@${handle}'s likes` : TITLES[kind];

  return <>
    <TopBar title={title} large={saved} back={kind === "other-likes" || kind === "notifications"} onBack={kind === "notifications" ? backHome : undefined}
      actions={phase !== "auth" && <RefreshButton busy={busy} />} />
    {saved && <BookmarkSegments active={kind === "likes" ? "likes" : "x"} />}
    {phase === "auth" ? <SignInNotice reason={SIGN_IN[kind]} />
      : phase === "error" && !data ? <LoadError error={screen.error} site="X" />
      : phase === "empty" ? <PageScroller busy={busy}>
        <EmptyNotice title={empty.value ?? "Nothing here yet"}><p>{EMPTY[kind]}</p></EmptyNotice>
      </PageScroller>
      : !data ? (kind === "notifications" ? <NotificationsSkeleton /> : <FeedSkeleton label={`Loading ${title}`} />)
      : <PageScroller busy={busy}>
        {kept && <InlineError>{route.status === "error" ? "Couldn't refresh. Showing the last copy." : "Some posts couldn't be read."}</InlineError>}
        {kind === "bookmarks" && fresh && items && <AddLoaded items={items} />}
        <div className={fadeIn ? "reveal" : undefined}>
          <FeedList items={items ?? NO_ROWS} actionable={fresh && route.signedIn === true} list={list}
            persist={persist} pill={kind === "home" || kind === "notifications"} exact={kind !== "home" && kind !== "notifications"} kind={kind === "home" || kind === "notifications" ? "timeline" : "saved"} />
          {fresh && <ShowMore busy={busy} after={lastKey(fresh, items?.order)} />}
        </div>
      </PageScroller>}
  </>;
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
