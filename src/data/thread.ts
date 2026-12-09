/**
 * A post's conversation: the feed `thread` keyed by the post id, split at the focal post into the
 * posts above it and its replies. The focal post paints at once from the post table when a list
 * already showed it; the feed's own copy replaces it as soon as X's page publishes one. The last few
 * threads stay open, so Back to a thread paints from memory; older ones are closed.
 */
import { derived, feedStore, type FeedStore, type Store } from "@nirvanacp/sdk/data";
import { FEEDS, watchId } from "../shared/feeds.ts";
import type { Row } from "../shared/types.ts";
import { withFailure } from "./failures.ts";
import type { Deps, Status } from "./types.ts";

export interface ThreadSnapshot {
  status: Status;
  /** The focal post: the feed's row, else the post table's copy, else null. */
  focal: Row | null;
  /** The posts above the focal post, oldest first. */
  earlier: readonly Row[];
  replies: readonly Row[];
  /** The focal row came from X's page, not from the post table. */
  read: boolean;
  /** X's page published this thread and it does not hold the post: deleted, withheld or unreadable. */
  missing: boolean;
  complete: boolean;
  loadingMore: boolean;
  /** X refused the thread's last read while replies were shown. */
  moreFailed: boolean;
  updatedAt: number | null;
}

/** Threads kept open: the screens a Back can return to. */
const OPEN_MAX = 12;
const NONE: readonly Row[] = [];

interface Entry { feed: FeedStore<Row>; store: Store<ThreadSnapshot> }

const same = (a: ThreadSnapshot, b: ThreadSnapshot) => a.status === b.status && a.focal === b.focal && a.earlier === b.earlier
  && a.replies === b.replies && a.read === b.read && a.missing === b.missing && a.complete === b.complete
  && a.loadingMore === b.loadingMore && a.moreFailed === b.moreFailed && a.updatedAt === b.updatedAt;

/** The previous array when it holds the same rows. */
const keep = (previous: readonly Row[] | undefined, next: readonly Row[]) =>
  previous && previous.length === next.length && previous.every((row, i) => row === next[i]) ? previous : next.length ? next : NONE;

export function createThread(deps: Deps) {
  const { context, scheduler, posts, more } = deps;
  const open = new Map<string, Entry>();
  /** One row object per table post, so a seed row keeps its identity. */
  const seeds = new WeakMap<object, Row>();

  const create = (id: string): Entry => {
    const feed = feedStore<Row>(context, FEEDS.thread, { key: id, scheduler, id: watchId(FEEDS.thread, id) });
    let rows: readonly Row[] = [];
    const store = derived<ThreadSnapshot>(scheduler, previous => {
      const snap = feed.getSnapshot();
      rows = posts.rows(snap.items, rows);
      const at = rows.findIndex(row => row.post.id === id);
      let focal: Row | null = at >= 0 ? rows[at] : null;
      if (!focal) {
        const known = posts.get(id);
        if (known) {
          focal = seeds.get(known) ?? { post: known };
          seeds.set(known, focal);
        }
      }
      // Rows without the focal post (it should never be trimmed away, see `page/thread.ts`) keep
      // the conversation last shown rather than emptying it.
      const lost = at < 0 && rows.length > 0 && previous?.read === true;
      // A refused read with no conversation yet is an error, even when the post table seeds the focal post.
      const failed = withFailure(deps.failure(FEEDS.thread, id), snap.status, snap.updatedAt, rows.length);
      return {
        status: failed.status,
        focal: lost ? previous.focal : focal,
        earlier: lost ? previous.earlier : keep(previous?.earlier, at > 0 ? rows.slice(0, at) : NONE),
        replies: lost ? previous.replies : keep(previous?.replies, at >= 0 ? rows.slice(at + 1) : NONE),
        read: lost || at >= 0,
        missing: !lost && snap.status === "ready" && at < 0 && (rows.length > 0 || snap.complete),
        complete: snap.complete,
        loadingMore: more.running(FEEDS.thread, id),
        moreFailed: failed.moreFailed,
        updatedAt: snap.updatedAt,
      };
    }, same);
    return { feed, store };
  };

  const entry = (id: string): Entry => {
    let found = open.get(id);
    if (found) {
      open.delete(id);
    } else {
      found = create(id);
      while (open.size >= OPEN_MAX) {
        const [oldest, gone] = open.entries().next().value!;
        open.delete(oldest);
        gone.feed.close();
      }
    }
    open.set(id, found);
    return found;
  };

  return {
    /** The conversation of a post, by its id. */
    of(id: string): Store<ThreadSnapshot> {
      return entry(id).store;
    },
    loadMore(id: string) {
      const found = open.get(id);
      if (!found || found.feed.getSnapshot().complete) return;
      more.run(FEEDS.thread, id);
    },
    refresh() {
      context.reload().catch(() => undefined);
    },
  };
}

export type Thread = ReturnType<typeof createThread>;
