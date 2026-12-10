/**
 * Explore's trends (feed `trends`, kept across starts, always complete) and refresh. The kept copy
 * paints at once; X's page fetches fresh trends whenever it shows `/explore`.
 */
import { derived } from "@nirvanacp/sdk/data";
import { FEEDS } from "../shared/feeds.ts";
import { withFailure } from "./failures.ts";
import type { Trend } from "../shared/types.ts";
import type { Deps, Status } from "./types.ts";

export interface TrendsSnapshot {
  status: Status;
  items: readonly Trend[];
  updatedAt: number | null;
  /** A pull to refresh runs. */
  refreshing: boolean;
}

const REFRESH_MS = 10_000;

export function createExplore(deps: Deps) {
  const { context, scheduler } = deps;
  const feed = deps.feed<Trend>(FEEDS.trends, { persist: true });
  let refreshing = false;
  let refreshFrom = 0;
  let refreshTimer: ReturnType<typeof setTimeout> | undefined;

  const endRefresh = () => {
    clearTimeout(refreshTimer);
    if (!refreshing) return;
    refreshing = false;
    scheduler.schedule();
  };
  scheduler.listen(() => {
    if (!refreshing) return;
    const snap = feed.getSnapshot();
    if (snap.status === "ready" && (snap.updatedAt ?? 0) > refreshFrom) endRefresh();
  });

  const trends = derived<TrendsSnapshot>(scheduler, () => {
    const snap = feed.getSnapshot();
    return { status: withFailure(deps.failure(FEEDS.trends), snap.status, snap.updatedAt, snap.items.length).status, items: snap.items, updatedAt: snap.updatedAt, refreshing };
  }, (a, b) => a.status === b.status && a.items === b.items && a.updatedAt === b.updatedAt && a.refreshing === b.refreshing);

  return {
    trends,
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

export type Explore = ReturnType<typeof createExplore>;
