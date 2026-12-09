/**
 * Home: For you and Following, the remembered tab, the new-posts pill, load more and refresh.
 *
 * The pill: the anchor is the first row of the last first page the screen accepted. Rows that a
 * later live copy puts above the anchor are held and counted; `showNew` releases them. A first page
 * that shares no row with the list is accepted whole. The anchor is taken only from live data,
 * never from the kept copy a start replays, and a start, a reload and a refresh reset it.
 */
import { derived, sameItems, type Store } from "@nirvanacp/sdk/data";
import { FEEDS } from "../shared/feeds.ts";
import type { HomeTab, Row } from "../shared/types.ts";
import type { Deps, ListSnapshot } from "./types.ts";

export interface HomeSnapshot extends ListSnapshot {
  /** Newer rows held above the list. */
  newCount: number;
  /** A pull to refresh runs. */
  refreshing: boolean;
}

const TAB_KEY = "x.homeTab";
const REFRESH_MS = 10_000;
const TAB_DEADLINE_MS = 8000;

const feedOf = (tab: HomeTab) => (tab === "following" ? FEEDS.following : FEEDS.foryou);

function readTab(): HomeTab {
  try { return localStorage.getItem(TAB_KEY) === "following" ? "following" : "foryou"; } catch { return "foryou"; }
}

interface Pill { anchor: string | null; release: boolean }

export function createHome(deps: Deps) {
  const { context, scheduler, posts, more } = deps;
  const feeds = {
    foryou: deps.feed<Row>(FEEDS.foryou, { persist: true }),
    following: deps.feed<Row>(FEEDS.following, { persist: true }),
  };
  const active = deps.feed<never, HomeTab>(FEEDS.active, { persist: true });
  const pills: Record<HomeTab, Pill> = { foryou: { anchor: null, release: false }, following: { anchor: null, release: false } };

  let tab = readTab();
  let refreshing = false;
  let refreshFrom = 0;
  let refreshTimer: ReturnType<typeof setTimeout> | undefined;

  const pickTab = (next: HomeTab) => {
    context.invoke("homeTab", { index: next === "following" ? 1 : 0 }, { deadlineMs: TAB_DEADLINE_MS, onNavigate: "retry" }).catch(() => undefined);
  };

  // X's own tab follows the remembered one, once X's page says which it shows.
  let synced = false;
  scheduler.listen(() => {
    if (synced) return;
    const shown = active.getSnapshot();
    if (shown.status !== "ready" || !shown.value) return;
    synced = true;
    if (shown.value !== tab) pickTab(tab);
  });

  const endRefresh = () => {
    clearTimeout(refreshTimer);
    if (!refreshing) return;
    refreshing = false;
    scheduler.schedule();
  };
  // A refresh ends at the first live copy of either list after it started, or after 10 s.
  scheduler.listen(() => {
    if (!refreshing) return;
    for (const store of [feeds.foryou, feeds.following]) {
      const snap = store.getSnapshot();
      if (snap.status === "ready" && (snap.updatedAt ?? 0) > refreshFrom) return endRefresh();
    }
  });

  const tabStore = derived<HomeTab>(scheduler, () => tab);

  const lists = new Map<HomeTab, Store<HomeSnapshot>>();
  const list = (which: HomeTab): Store<HomeSnapshot> => {
    let store = lists.get(which);
    if (store) return store;
    const feed = feeds[which];
    const pill = pills[which];
    let read: readonly Row[] = [];
    const shown = deps.display.filter<Row>("timeline", row => row.post);
    store = derived<HomeSnapshot>(scheduler, previous => {
      const snap = feed.getSnapshot();
      read = posts.rows(snap.items, read);
      // The pill counts and holds only the rows the display rules let the list show.
      const rows = shown(read);
      let items = rows;
      let newCount = 0;
      if (snap.status === "ready" && rows.length > 0) {
        const at = pill.anchor === null || pill.release ? -1 : rows.findIndex(row => row.post.id === pill.anchor);
        if (at > 0) {
          newCount = at;
          items = rows.slice(at);
          if (previous && sameItems(previous.items, items)) items = previous.items;
        } else if (at === -1) {
          pill.anchor = rows[0].post.id;
          pill.release = false;
        }
      }
      return {
        status: snap.status,
        items,
        complete: snap.complete,
        loadingMore: more.running(feedOf(which)),
        updatedAt: snap.updatedAt,
        newCount,
        refreshing,
      };
    }, (a, b) => a.status === b.status && a.items === b.items && a.complete === b.complete && a.loadingMore === b.loadingMore
      && a.updatedAt === b.updatedAt && a.newCount === b.newCount && a.refreshing === b.refreshing);
    lists.set(which, store);
    return store;
  };

  const resetPills = () => {
    for (const pill of Object.values(pills)) { pill.anchor = null; pill.release = false; }
  };

  return {
    /** The tab Home shows. */
    tab: tabStore,
    /** One tab's list. */
    list,
    setTab(next: HomeTab) {
      if (next === tab) return;
      tab = next;
      try { localStorage.setItem(TAB_KEY, next); } catch { /* the choice lasts this session */ }
      scheduler.schedule();
      pickTab(next);
    },
    loadMore(which: HomeTab) {
      if (feeds[which].getSnapshot().complete) return;
      more.run(feedOf(which));
    },
    /** The pill: shows the held rows, and makes the list's first row the anchor. */
    showNew(which: HomeTab) {
      pills[which].release = true;
      scheduler.schedule();
    },
    refresh() {
      if (refreshing) return;
      refreshing = true;
      refreshFrom = Date.now();
      resetPills();
      scheduler.schedule();
      refreshTimer = setTimeout(endRefresh, REFRESH_MS);
      context.reload().catch(endRefresh);
    },
  };
}

export type Home = ReturnType<typeof createHome>;
