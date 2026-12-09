/**
 * X's own bookmarks and the account's likes (feeds `x-bookmarks` and `x-likes`), load more and
 * refresh. Each fills while X's page shows it.
 */
import { derived, type FeedStore, type Store } from "@nirvanacp/sdk/data";
import { FEEDS } from "../shared/feeds.ts";
import type { Row } from "../shared/types.ts";
import type { Deps, ListSnapshot } from "./types.ts";

export interface SavedSnapshot extends ListSnapshot {
  refreshing: boolean;
}

export type SavedKind = "bookmarks" | "likes";

const REFRESH_MS = 10_000;

/**
 * A pull to refresh: reloads X's page and runs until the first live copy of one of `feeds`
 * after it started, or 10 s.
 */
export function createRefresh(deps: Deps, feeds: FeedStore<unknown, unknown>[]) {
  const { context, scheduler } = deps;
  let running = false;
  let from = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const end = () => {
    clearTimeout(timer);
    if (!running) return;
    running = false;
    scheduler.schedule();
  };
  scheduler.listen(() => {
    if (!running) return;
    for (const feed of feeds) {
      const snap = feed.getSnapshot();
      if (snap.status === "ready" && (snap.updatedAt ?? 0) > from) return end();
    }
  });
  return {
    running: () => running,
    start() {
      if (running) return;
      running = true;
      from = Date.now();
      scheduler.schedule();
      timer = setTimeout(end, REFRESH_MS);
      context.reload().catch(end);
    },
  };
}

const feedOf = (kind: SavedKind) => (kind === "likes" ? FEEDS.likes : FEEDS.bookmarks);

export function createSaved(deps: Deps) {
  const { scheduler, posts, more } = deps;
  const feeds = {
    bookmarks: deps.feed<Row>(FEEDS.bookmarks, { persist: true }),
    likes: deps.feed<Row>(FEEDS.likes, { persist: true }),
  };
  const refresh = createRefresh(deps, [feeds.bookmarks, feeds.likes] as FeedStore<unknown, unknown>[]);

  const make = (kind: SavedKind): Store<SavedSnapshot> => {
    const feed = feeds[kind];
    let rows: readonly Row[] = [];
    return derived<SavedSnapshot>(scheduler, () => {
      const snap = feed.getSnapshot();
      rows = posts.rows(snap.items, rows);
      return {
        status: snap.status,
        items: rows,
        complete: snap.complete,
        loadingMore: more.running(feedOf(kind)),
        updatedAt: snap.updatedAt,
        refreshing: refresh.running(),
      };
    }, (a, b) => a.status === b.status && a.items === b.items && a.complete === b.complete && a.loadingMore === b.loadingMore
      && a.updatedAt === b.updatedAt && a.refreshing === b.refreshing);
  };
  const lists: Record<SavedKind, Store<SavedSnapshot>> = { bookmarks: make("bookmarks"), likes: make("likes") };

  return {
    list: (kind: SavedKind) => lists[kind],
    loadMore(kind: SavedKind) {
      if (feeds[kind].getSnapshot().complete) return;
      more.run(feedOf(kind));
    },
    refresh: refresh.start,
  };
}

export type Saved = ReturnType<typeof createSaved>;
