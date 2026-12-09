/**
 * Notifications (feed `notifications`): notices and posts in X's order, load more and refresh.
 * The feed fills only while X's page shows `/notifications`: visiting it marks notifications
 * seen, so nothing opens it ahead of the screen and nothing polls it.
 */
import { derived } from "@nirvanacp/sdk/data";
import { FEEDS } from "../shared/feeds.ts";
import type { NotificationItem, Row } from "../shared/types.ts";
import { createRefresh } from "./saved.ts";
import { createAccumulator, rowRefresher } from "./accumulate.ts";
import { withFailure } from "./failures.ts";
import type { Deps, ListSnapshot } from "./types.ts";

export interface NotificationsSnapshot extends ListSnapshot<NotificationItem> {
  refreshing: boolean;
  /** Counts the refreshes that ended without a fresh copy. */
  refreshFailed: number;
}

export function createNotifications(deps: Deps) {
  const { scheduler, posts, more } = deps;
  const feed = deps.feed<NotificationItem>(FEEDS.notifications, { persist: true });
  const refresh = createRefresh(deps, [feed]);
  let source: readonly NotificationItem[] = [];
  let rows: readonly Row[] = [];
  let items: readonly NotificationItem[] = [];
  const refreshRow = rowRefresher(posts);
  const carried = new WeakMap<NotificationItem, NotificationItem>();
  const held = createAccumulator<NotificationItem>({
    keyOf: item => (item.kind === "post" ? `p:${item.row.post.id}` : `n:${item.notice.id}`),
    refresh(item) {
      if (item.kind !== "post") return item;
      const row = refreshRow(item.row);
      if (row === item.row) return item;
      const hit = carried.get(item);
      if (hit && hit.kind === "post" && hit.row === row) return hit;
      const next: NotificationItem = { kind: "post", row };
      carried.set(item, next);
      return next;
    },
  });
  const shown = deps.display.filter<NotificationItem>("timeline", item => (item.kind === "post" ? item.row.post : null));

  // Each post item's post is the post table's, overlay applied; the array keeps its identity
  // while nothing in it changed.
  const withPosts = (next: readonly NotificationItem[]): readonly NotificationItem[] => {
    const before = rows;
    rows = posts.rows(next.flatMap(item => (item.kind === "post" ? [item.row] : [])), rows);
    if (next === source && rows === before) return items;
    source = next;
    let i = 0;
    items = next.map(item => (item.kind === "post" ? { kind: "post", row: rows[i++] } : item));
    return items;
  };

  const list = derived<NotificationsSnapshot>(scheduler, () => {
    const snap = feed.getSnapshot();
    const items = shown(held(withPosts(snap.items)));
    const failed = withFailure(deps.failure(FEEDS.notifications), snap.status, snap.updatedAt, items.length);
    return {
      status: failed.status,
      items,
      complete: snap.complete,
      loadingMore: more.running(FEEDS.notifications),
      moreFailed: failed.moreFailed,
      updatedAt: snap.updatedAt,
      refreshing: refresh.running(),
      refreshFailed: refresh.failed(),
    };
  }, (a, b) => a.status === b.status && a.items === b.items && a.complete === b.complete && a.loadingMore === b.loadingMore
    && a.moreFailed === b.moreFailed && a.updatedAt === b.updatedAt && a.refreshing === b.refreshing && a.refreshFailed === b.refreshFailed);

  return {
    list,
    loadMore() {
      if (feed.getSnapshot().complete) return;
      more.run(FEEDS.notifications);
    },
    refresh: refresh.start,
  };
}

export type Notifications = ReturnType<typeof createNotifications>;
