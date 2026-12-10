/**
 * A list's rows beyond the page's window. The page module publishes at most its last 150 rows of a
 * list (`PAGE_ROWS_MAX`); the data layer keeps the rows the page dropped, up to `DATA_ROWS_MAX`, so
 * a screen does not lose its top rows on each load more.
 *
 * Each new copy of the list is merged by key: the rows held before the first row it shares with the
 * held list stay above it, the rows held after the last shared row stay below it, and the copy
 * itself replaces everything in between. A copy that shares no row starts the list again. Over the
 * cap, rows below go first, then rows above. The rows carried from earlier copies are refreshed
 * through `refresh`, so a carried post shows the post table's latest state.
 */
import { DATA_ROWS_MAX } from "../shared/feeds.ts";
import type { Post, Row } from "../shared/types.ts";

/** A copy of an exact list (Saved) at least this long is the page's trimmed window: rows past it are carried. */
const EXACT_WINDOW_MIN = 100;

export interface AccumulateOptions<T> {
  keyOf(item: T): string;
  /** The current version of a carried item; the same object when nothing changed. */
  refresh?(item: T): T;
  max?: number;
  /** The page's copy is the whole list unless it is as long as its window (Saved: a removed row goes). */
  exact?: boolean;
}

/** Returns a function that merges each copy of one list into the rows it holds. */
export function createAccumulator<T>(options: AccumulateOptions<T>) {
  const { keyOf, refresh = (item: T) => item, max = DATA_ROWS_MAX, exact = false } = options;
  let held: readonly T[] = [];
  let out: readonly T[] = [];

  return (copy: readonly T[]): readonly T[] => {
    // A post shows once in a list, at its first place, however the copy came to hold it twice.
    const next = unique(copy, keyOf);
    const carry = !exact || next.length >= EXACT_WINDOW_MIN;
    let merged: T[];
    if (!carry || held.length === 0 || next.length === 0) {
      merged = next.slice(0, max);
    } else {
      const keys = new Set(next.map(keyOf));
      let first = -1;
      let last = -1;
      held.forEach((item, index) => {
        if (!keys.has(keyOf(item))) return;
        if (first < 0) first = index;
        last = index;
      });
      if (first < 0) {
        merged = next.slice(0, max);
      } else {
        let above = held.slice(0, first).filter(item => !keys.has(keyOf(item)));
        let below = held.slice(last + 1).filter(item => !keys.has(keyOf(item)));
        const room = Math.max(0, max - next.length);
        if (below.length > room) below = below.slice(0, room);
        if (above.length + below.length > room) above = above.slice(above.length - (room - below.length));
        merged = [...above.map(refresh), ...next.slice(0, max), ...below.map(refresh)];
      }
    }
    held = merged;
    // The same rows in the same order keep the previous array, so the screen does not draw again.
    if (out.length === merged.length && merged.every((item, i) => item === out[i])) return out;
    out = merged;
    return out;
  };
}

/** `items` without the repeats of a key, the first kept; `items` itself when it has none. */
export function unique<T>(items: readonly T[], keyOf: (item: T) => string): readonly T[] {
  const seen = new Set<string>();
  let out: T[] | null = null;
  items.forEach((item, index) => {
    const key = keyOf(item);
    if (!seen.has(key)) { seen.add(key); out?.push(item); return; }
    out ??= items.slice(0, index);
  });
  return out ?? items;
}

/** A carried row with the post table's latest post, one object per row and post. */
export function rowRefresher(posts: { get(id: string): Post | null }) {
  const cache = new WeakMap<Row, Row>();
  return (row: Row): Row => {
    const post = posts.get(row.post.id);
    if (!post || post === row.post) return row;
    const hit = cache.get(row);
    if (hit && hit.post === post) return hit;
    const next = { ...row, post };
    cache.set(row, next);
    return next;
  };
}

export const postKey = (row: Row) => row.post.id;
