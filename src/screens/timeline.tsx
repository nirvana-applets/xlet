import { useEffect, useMemo, useRef, useState } from "react";
import type { Genesis } from "@nirvanacp/sdk";
import { useGenesis, useRouter, useStore, type CurrentScreen, type WatchValue } from "@nirvanacp/sdk/react";
import { actions, libraryMessage, useLibrary } from "../store";
import { useToast } from "../ui/feedback";
import { toView } from "../legacy";
import type { FeedItem, NoticeView } from "../model";
import { FeedList } from "../components/lists";
import { BookmarkSegments, shortTime } from "../components/bookmarks";
import { EmptyNotice, SignInNotice } from "../components/states";
import { PageScroller, RefreshButton, TopBar } from "../ui/frame";
import { FeedSkeleton, NotificationsSkeleton } from "../ui/skeletons";
import { LoadError, useSawLoading } from "../ui/states";
import { useRoute } from "../screen";
import type { Store } from "../data/index.ts";
import type { NotificationsSnapshot } from "../data/notifications.ts";
import type { SavedSnapshot } from "../data/saved.ts";
import { COPY, useAppData } from "../view/renderer.ts";
import { ORIGIN } from "../shared/links.ts";
import type { Notification, NotificationItem, Row } from "../shared/types.ts";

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

/** Load more starts this far before the end of the list. */
const AHEAD_PX = 1600;

/** Filled glyphs for a notice's type, drawn in its tone's color; other types show the bell. */
const GLYPHS: Partial<Record<Notification["kind"], string>> = {
  like: "M12 20.2s-8.2-4.7-8.2-10.6a4.6 4.6 0 0 1 8.2-2.9 4.6 4.6 0 0 1 8.2 2.9c0 5.9-8.2 10.6-8.2 10.6z",
  repost: "M4.5 3.9 1 7.4h2.5v8.1A3.5 3.5 0 0 0 7 19h6.5v-2H7a1.5 1.5 0 0 1-1.5-1.5V7.4H8zM19.5 20.1 23 16.6h-2.5V8.5A3.5 3.5 0 0 0 17 5h-6.5v2H17a1.5 1.5 0 0 1 1.5 1.5v8.1H16z",
  follow: "M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c.4-4.2 3.7-7 8-7s7.6 2.8 8 7z",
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
  const genesis = useGenesis();
  const { store, load, refresh } = useList(kind);
  bridgeItems(genesis, store);
  const snap = useStore(store);
  const items = useMemo(() => watchOf(snap), [snap.items, snap.status, snap.complete, snap.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const fadeIn = useSawLoading(snap.items.length === 0);
  const notifications = kind === "notifications";

  if (snap.status === "error" && snap.items.length === 0) return <LoadError error={null} site="X" />;
  if (snap.status === "ready" && snap.complete && snap.items.length === 0) return <PageScroller busy={snap.refreshing} onRefresh={refresh}>
    <EmptyNotice title="Nothing here yet"><p>{EMPTY[kind]}</p></EmptyNotice>
  </PageScroller>;
  if (snap.items.length === 0) return notifications ? <NotificationsSkeleton /> : <FeedSkeleton label={`Loading ${TITLES[kind]}`} />;
  return <PageScroller busy={snap.refreshing} onRefresh={refresh}>
    {kind === "bookmarks" && snap.status === "ready" && <AddLoaded items={items} />}
    <div className={fadeIn ? "reveal" : undefined}>
      <FeedList items={items} actionable={snap.status === "ready"} list={notifications ? "/notifications" : kind === "likes" ? "/i/history/likes" : "/i/history"}
        persist pill={notifications} exact={!notifications} kind={notifications ? "timeline" : "saved"} />
      <More snap={snap} load={load} />
    </div>
  </PageScroller>;
}

/** The end of the list: loads more as it nears the screen, says when X has no more. */
function More({ snap, load }: { snap: ListSnap; load(): void }) {
  const end = useRef<HTMLDivElement>(null);
  const latest = useRef({ snap, load });
  latest.current = { snap, load };
  useEffect(() => {
    const node = end.current;
    if (!node) return;
    const seen = new IntersectionObserver(([entry]) => {
      const { snap: now, load: run } = latest.current;
      if (entry.isIntersecting && now.status === "ready" && !now.complete && !now.loadingMore) run();
    }, { root: node.closest(".screen"), rootMargin: `0px 0px ${AHEAD_PX}px 0px` });
    seen.observe(node);
    return () => seen.disconnect();
  }, []);
  return <div className="more" ref={end}>
    {snap.loadingMore && <span className="spinner more-spinner" role="status" aria-label="Loading more" />}
    {snap.complete && snap.items.length > 0 && <p className="more-note" role="status">{COPY.end}</p>}
  </div>;
}

type Item = Row | NotificationItem;
const isRow = (item: Item): item is Row => !("kind" in item);
const keyOf = (item: Item) => (isRow(item) ? item.post.id : item.kind === "post" ? item.row.post.id : `n:${item.notice.id}`);

/** A notification as the shipped notice row reads it. */
function noticeView(notice: Notification): NoticeView {
  const title = notice.text.map(part => part.text).join("");
  const body = notice.post ? notice.post.parts.map(part => part.text).join("").slice(0, 280) : "";
  return {
    id: notice.id,
    text: [title, body].filter(Boolean).join(" "),
    title,
    summary: "",
    time: notice.at > 0 ? shortTime(new Date(notice.at).toISOString()) || null : null,
    body,
    icon: GLYPHS[notice.kind] ?? null,
    tone: notice.kind === "like" ? "like" : notice.kind === "repost" ? "repost" : "other",
    url: notice.url ?? (notice.post ? `${ORIGIN}/${notice.post.author.handle}/status/${notice.post.id}` : null),
    avatars: notice.users.flatMap(user => (user.avatar ? [user.avatar] : [])),
  };
}

const views = new WeakMap<object, FeedItem>();
/** The `item` entity an item shows as; one per item object, so an unchanged item keeps its view. */
function viewOf(item: Item): FeedItem {
  let view = views.get(item);
  if (!view) {
    view = isRow(item) ? { kind: "post", post: toView(item) }
      : item.kind === "post" ? { kind: "post", post: toView(item.row) }
      : { kind: "notice", notice: noticeView(item.notice) };
    views.set(item, view);
  }
  return view;
}

/** The items as the shipped list reads them: a watch value over the `item` entities. */
function watchOf(snap: ListSnap): WatchValue<unknown, FeedItem | null> {
  const records: Record<string, FeedItem> = {};
  const order: string[] = [];
  for (const item of snap.items as readonly Item[]) {
    const key = keyOf(item);
    order.push(key);
    records[key] = viewOf(item);
  }
  return {
    status: snap.status === "loading" ? "loading" : "ready", idle: false, stale: snap.status !== "ready", value: null,
    order, records, error: null, truncated: false, complete: snap.complete,
    view: null, updatedAt: snap.updatedAt, bound: snap.status === "ready",
  };
}

/**
 * Files each shown item as the `item` entity the shipped rows read, after every flush and before
 * React draws it. One subscription per store, for the life of the applet.
 */
const bridged = new WeakSet<object>();
function bridgeItems(genesis: Genesis, store: Store<ListSnap>) {
  if (bridged.has(store)) return;
  bridged.add(store);
  const put = new Map<string, FeedItem>();
  const sync = () => {
    for (const item of store.getSnapshot().items as readonly Item[]) {
      const key = keyOf(item);
      const view = viewOf(item);
      if (put.get(key) === view) continue;
      put.set(key, view);
      genesis.entities.put("item", key, view, Date.now());
    }
  };
  sync();
  store.subscribe(sync);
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
