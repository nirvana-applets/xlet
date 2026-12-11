import { useEffect, useMemo, useRef, useState } from "react";
import { useHacklet, useRouter, useStore, type CurrentScreen, type WatchValue } from "@nirvanacp/sdk/react";
import { actions, libraryMessage, useLibrary } from "../store";
import { useToast } from "../ui/feedback";
import type { FeedItem } from "../model";
import { FeedList } from "../components/lists";
import { BookmarkSegments } from "../components/bookmarks";
import { EmptyNotice, SignInNotice } from "../components/states";
import { PageScroller, RefreshButton, TopBar } from "../ui/frame";
import { FeedSkeleton, NotificationsSkeleton } from "../ui/skeletons";
import { LateError, LoadError, useLate, useRefreshFailed, useSawLoading } from "../ui/states";
import { useRoute } from "../screen";
import type { Store } from "../data/index.ts";
import type { NotificationsSnapshot } from "../data/notifications.ts";
import type { SavedSnapshot } from "../data/saved.ts";
import { COPY, useAppData } from "../view/renderer.ts";
import { ORIGIN } from "../shared/links.ts";
import { bridgeRows, watchOf } from "../view/rows.ts";
import { ListEnd } from "./post";

type Kind = "notifications" | "bookmarks" | "likes" | "other-likes";
type ListKind = Exclude<Kind, "other-likes">;

const TITLES: Record<Kind, string> = { notifications: "Notifications", bookmarks: "Bookmarks", likes: "Bookmarks", "other-likes": "Likes" };
const SIGN_IN: Record<Kind, string> = {
  notifications: "Sign in to see your notifications.",
  bookmarks: "Sign in to see your bookmarks.",
  likes: "Sign in to see your likes.",
  "other-likes": "Sign in to see these likes.",
};
const EMPTY: Record<ListKind, string> = {
  notifications: "Likes, replies and follows show up here.",
  bookmarks: "Bookmark posts to find them here later.",
  likes: "Posts you like show up here.",
};

/** Which list a URL shows. Another account's likes use this screen without the Bookmarks segments. */
function kindOf(path: string, account: string | null): { kind: Kind; handle: string | null } {
  if (path === "/notifications" || path.startsWith("/notifications/")) return { kind: "notifications", handle: null };
  if (path === "/i/history/likes") return { kind: "likes", handle: null };
  const likes = /^\/([A-Za-z0-9_]{1,15})\/likes$/.exec(path)?.[1] ?? null;
  if (likes) return account && likes.toLowerCase() === account.toLowerCase() ? { kind: "likes", handle: null } : { kind: "other-likes", handle: likes };
  return { kind: "bookmarks", handle: null };
}

type ListSnap = NotificationsSnapshot | SavedSnapshot;

/**
 * Notifications, and X's own Bookmarks or Likes under the Bookmarks tab, from the data layer. The
 * kept copy paints at once and X's fresh copy replaces it. Notifications fills only while this
 * screen shows X's page there: visiting it marks notifications seen, so it is never opened ahead.
 */
export function TimelineScreen(_: { screen: CurrentScreen }) {
  const router = useRouter();
  const route = useRoute();
  const data = useAppData();
  const session = useStore(data.session.state);
  const path = route.url ? new URL(route.url).pathname : "/i/history";
  const { kind, handle } = kindOf(path, session.viewer?.handle ?? null);
  // Notifications opens from Home's bell; Back returns to Home even when nothing is behind it.
  const backHome = () => router.state.contexts.primary?.canGoBack ? router.back() : router.navigate({ url: `${ORIGIN}/home`, context: "primary" });
  const saved = kind === "bookmarks" || kind === "likes";
  const title = kind === "other-likes" ? `@${handle}'s likes` : TITLES[kind];
  const signedOut = router.status("primary").signedIn === false || session.signedIn === false;

  return <>
    <TopBar title={title} large={saved} back={kind === "other-likes" || kind === "notifications"} onBack={kind === "notifications" ? backHome : undefined}
      actions={!signedOut && kind !== "other-likes" && <Refresh kind={kind} />} />
    {saved && <BookmarkSegments active={kind === "likes" ? "likes" : "x"} />}
    {signedOut ? <SignInNotice reason={SIGN_IN[kind]} />
      : kind === "other-likes" ? <PageScroller busy={false}>
        <EmptyNotice title="Likes are private"><p>Only the account itself can see what it liked.</p></EmptyNotice>
      </PageScroller>
      : <List key={kind} kind={kind} />}
  </>;
}

function useList(kind: ListKind): { store: Store<ListSnap>; load(): void; refresh(): void } {
  const data = useAppData();
  return kind === "notifications"
    ? { store: data.notifications.list, load: data.notifications.loadMore, refresh: data.notifications.refresh }
    : { store: data.saved.list(kind), load: () => data.saved.loadMore(kind), refresh: data.saved.refresh };
}

function Refresh({ kind }: { kind: ListKind }) {
  const { store, refresh } = useList(kind);
  const snap = useStore(store);
  return <RefreshButton busy={snap.refreshing} onRefresh={refresh} />;
}

function List({ kind }: { kind: ListKind }) {
  const hacklet = useHacklet();
  const { store, load, refresh } = useList(kind);
  bridgeRows(hacklet, store);
  const snap = useStore(store);
  const items = useMemo(() => watchOf(snap), [snap.items, snap.status, snap.complete, snap.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const fadeIn = useSawLoading(snap.items.length === 0);
  const notifications = kind === "notifications";
  const empty = snap.status === "ready" && snap.complete && snap.items.length === 0;
  const late = useLate(snap.status !== "error" && snap.items.length === 0 && !empty, kind);
  useRefreshFailed(snap.refreshFailed, COPY.refreshFailed);

  if (snap.status === "error" && snap.items.length === 0) return <LoadError error={null} site="X" />;
  if (late.late) return <LateError onRetry={late.retry} />;
  if (snap.status === "ready" && snap.complete && snap.items.length === 0) return <PageScroller busy={snap.refreshing} onRefresh={refresh}>
    <EmptyNotice title="Nothing here yet"><p>{EMPTY[kind]}</p></EmptyNotice>
  </PageScroller>;
  if (snap.items.length === 0) return notifications ? <NotificationsSkeleton /> : <FeedSkeleton label={`Loading ${TITLES[kind]}`} />;
  return <PageScroller busy={snap.refreshing} onRefresh={refresh}>
    {kind === "bookmarks" && snap.status === "ready" && <AddLoaded items={items} />}
    <div className={fadeIn ? "reveal" : undefined}>
      <FeedList items={items} actionable={snap.status === "ready"} list={notifications ? "/notifications" : kind === "likes" ? "/i/history/likes" : "/i/history"}
        persist pill={notifications} exact={!notifications} />
      <ListEnd status={snap.status} complete={snap.complete} loadingMore={snap.loadingMore} failed={snap.moreFailed} count={snap.items.length}
        load={load} label="Loading more" end={COPY.end} />
    </div>
  </PageScroller>;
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
