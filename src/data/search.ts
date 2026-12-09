/**
 * Search: Top, Latest and Media results (feed `search`, key `<product>:<normQuery>`) and People
 * (feed `search-people`, key the normalised query), load more, refresh, and the load fallback.
 *
 * A search moves X's page inside its document. When no `SearchTimeline` for the key has arrived
 * 4 s later, the screen loads the URL once (`takeFallback`): X answers a new query reliably to a
 * loaded page.
 */
import { derived, type Store } from "@nirvanacp/sdk/data";
import { FEEDS } from "../shared/feeds.ts";
import type { Person, Row } from "../shared/types.ts";
import { createAccumulator, postKey, rowRefresher } from "./accumulate.ts";
import { withFailure } from "./failures.ts";
import type { Deps, ListSnapshot } from "./types.ts";

export interface SearchSnapshot<T> extends ListSnapshot<T> {
  /** A pull to refresh runs. */
  refreshing: boolean;
  /** Counts the refreshes that ended without a fresh copy. */
  refreshFailed: number;
}

export type SearchFeed = typeof FEEDS.search | typeof FEEDS.searchPeople;

const REFRESH_MS = 10_000;
/** Keyed lists kept at once; older ones are rebuilt on demand. */
const STORES_MAX = 24;

const same = <T>(a: SearchSnapshot<T>, b: SearchSnapshot<T>) => a.status === b.status && a.items === b.items && a.complete === b.complete
  && a.loadingMore === b.loadingMore && a.moreFailed === b.moreFailed && a.updatedAt === b.updatedAt && a.refreshing === b.refreshing
  && a.refreshFailed === b.refreshFailed;

export function createSearch(deps: Deps) {
  const { context, scheduler, posts, more } = deps;
  let refreshing = false;
  let refreshFailed = 0;
  let refreshFrom = 0;
  let refreshTimer: ReturnType<typeof setTimeout> | undefined;
  const fellBack = new Set<string>();
  const feeds = new Set<{ getSnapshot(): { status: string; updatedAt: number | null } }>();

  const stores = new Map<string, Store<SearchSnapshot<unknown>>>();
  const remember = <T>(id: string, make: () => Store<SearchSnapshot<T>>): Store<SearchSnapshot<T>> => {
    let store = stores.get(id) as Store<SearchSnapshot<T>> | undefined;
    if (!store) {
      store = make();
      stores.set(id, store as Store<SearchSnapshot<unknown>>);
      if (stores.size > STORES_MAX) stores.delete(stores.keys().next().value!);
    }
    return store;
  };

  const endRefresh = (failed = false) => {
    clearTimeout(refreshTimer);
    if (!refreshing) return;
    refreshing = false;
    if (failed) refreshFailed++;
    scheduler.schedule();
  };

  // A refresh ends at the first live copy of a search after it started, or after 10 s.
  scheduler.listen(() => {
    if (!refreshing) return;
    for (const feed of feeds) {
      const snap = feed.getSnapshot();
      if (snap.status === "ready" && (snap.updatedAt ?? 0) > refreshFrom) return endRefresh();
    }
  });

  /** Top, Latest or Media results; each row's post is the post table's, overlay applied. */
  const results = (key: string) => remember<Row>(`r:${key}`, () => {
    const feed = deps.feed<Row>(FEEDS.search, { key });
    feeds.add(feed);
    let read: readonly Row[] = [];
    const held = createAccumulator<Row>({ keyOf: postKey, refresh: rowRefresher(posts) });
    return derived<SearchSnapshot<Row>>(scheduler, () => {
      const snap = feed.getSnapshot();
      read = posts.rows(snap.items, read);
      const rows = held(read);
      const failed = withFailure(deps.failure(FEEDS.search, key), snap.status, snap.updatedAt, rows.length);
      return { status: failed.status, items: rows, complete: snap.complete, loadingMore: more.running(FEEDS.search, key), moreFailed: failed.moreFailed, updatedAt: snap.updatedAt, refreshing, refreshFailed };
    }, same);
  });

  const people = (key: string) => remember<Person>(`p:${key}`, () => {
    const feed = deps.feed<Person>(FEEDS.searchPeople, { key });
    feeds.add(feed);
    const held = createAccumulator<Person>({ keyOf: person => person.handle.toLowerCase() });
    return derived<SearchSnapshot<Person>>(scheduler, () => {
      const snap = feed.getSnapshot();
      const items = held(snap.items);
      const failed = withFailure(deps.failure(FEEDS.searchPeople, key), snap.status, snap.updatedAt, items.length);
      return { status: failed.status, items, complete: snap.complete, loadingMore: more.running(FEEDS.searchPeople, key), moreFailed: failed.moreFailed, updatedAt: snap.updatedAt, refreshing, refreshFailed };
    }, same);
  });

  return {
    results,
    people,
    loadMore(feed: SearchFeed, key: string) {
      if (deps.feed(feed, { key }).getSnapshot().complete) return;
      more.run(feed, key);
    },
    /**
     * True once per key when nothing arrived for it: the caller then loads the search's URL. A
     * key that has data, or that already fell back, never does.
     */
    takeFallback(feed: SearchFeed, key: string): boolean {
      const id = `${feed}:${key}`;
      if (fellBack.has(id)) return false;
      const snap = deps.feed(feed, { key }).getSnapshot();
      if (snap.status !== "loading" || snap.items.length > 0) return false;
      fellBack.add(id);
      return true;
    },
    refresh() {
      if (refreshing) return;
      refreshing = true;
      refreshFrom = Date.now();
      scheduler.schedule();
      refreshTimer = setTimeout(endRefresh, REFRESH_MS);
      context.reload().catch(endRefresh);
    },
  };
}

export type Search = ReturnType<typeof createSearch>;
