/**
 * A list's rows beyond the page's window. The page module publishes at most its last 150 rows of a
 * list (`PAGE_ROWS_MAX`); the data layer keeps the rows the page dropped, up to `DATA_ROWS_MAX`, so
 * a screen does not lose its top rows on each load more.
 *
 * Each new copy of the list is merged by key: the rows held before the first row it shares with the
 * held list stay above it, the rows held after the last shared row stay below it, and the copy
 * itself replaces everything in between. The copy's rows after its last shared row, which a load
 * more brought, go below the rows held below it, at the end of the list. The copy's own rows before its first shared row are newer
 * than every held row, so they go on top, above the rows held from before. A copy that shares no
 * row starts the list again, or, for a list that asks (`disjointAbove`), goes above the held rows;
 * X's continuation of that copy then joins after the held rows, or, in a list in time order
 * (`ordered`), right below the copy, where its posts belong. Over the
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
  /**
   * A copy that shares no row goes above the held rows instead of starting the list again, as
   * Home's does when X's page reloads the timeline: the reader keeps the rows being read.
   */
  disjointAbove?: boolean;
  /**
   * The list is in time order, newest first (Following). After a copy went above the held rows,
   * X's continuation of it is newer than they are, so it joins between the copy and the held rows.
   */
  ordered?: boolean;
}

/** Merges each copy of one list into the rows it holds; `reset()` forgets them (an account change). */
export interface Accumulator<T> {
  (copy: readonly T[]): readonly T[];
  reset(): void;
}

/** Returns a function that merges each copy of one list into the rows it holds. */
export function createAccumulator<T>(options: AccumulateOptions<T>): Accumulator<T> {
  const { keyOf, refresh = (item: T) => item, max = DATA_ROWS_MAX, exact = false, disjointAbove = false, ordered = false } = options;
  let held: readonly T[] = [];
  let out: readonly T[] = [];
  /** `disjointAbove`: the rows a copy that shared none went above, held as one block. */
  let carried = new Set<string>();

  /** The copy merged into `rows` by the rule above, without `disjointAbove`. */
  const mergeInto = (rows: readonly T[], next: readonly T[], keys: Set<string>): T[] => {
    let first = -1;
    let last = -1;
    rows.forEach((item, index) => {
      if (!keys.has(keyOf(item))) return;
      if (first < 0) first = index;
      last = index;
    });
    if (first < 0) return next.slice(0, max);
    let above = rows.slice(0, first).filter(item => !keys.has(keyOf(item)));
    let below = rows.slice(last + 1).filter(item => !keys.has(keyOf(item)));
    const room = Math.max(0, max - next.length);
    if (below.length > room) below = below.slice(0, room);
    if (above.length + below.length > room) above = above.slice(above.length - (room - below.length));
    // The page drops rows from its top as it loads more and later puts new posts on top of what
    // is left: those lead rows go above the dropped rows, which are older.
    const have = new Set(rows.map(keyOf));
    const copy = next.slice(0, max);
    const lead = above.length === 0 ? 0 : Math.max(0, copy.findIndex(item => have.has(keyOf(item))));
    // The rows held below are the ones the page dropped from its end when a newer page went on
    // top; X's page goes on loading after them, so the copy's rows past its last held row, which a
    // load more brought, go below them, at the end the reader is at, not above the reader.
    let tail = copy.length;
    if (below.length > 0) {
      while (tail > lead && !have.has(keyOf(copy[tail - 1]!))) tail--;
    }
    return [...copy.slice(0, lead), ...above.map(refresh), ...copy.slice(lead, tail), ...below.map(refresh), ...copy.slice(tail)];
  };

  const merge = (copy: readonly T[]): readonly T[] => {
    // A post shows once in a list, at its first place, however the copy came to hold it twice.
    const next = unique(copy, keyOf);
    const carry = !exact || next.length >= EXACT_WINDOW_MIN;
    let merged: T[];
    if (!carry || held.length === 0 || next.length === 0) {
      merged = next.slice(0, max);
      carried = new Set();
    } else {
      const keys = new Set(next.map(keyOf));
      const shares = held.some(item => keys.has(keyOf(item)));
      if (!shares && disjointAbove) {
        merged = [...next, ...held.map(refresh)].slice(0, max);
        carried = new Set(held.map(keyOf));
      } else if (!disjointAbove || carried.size === 0) {
        merged = mergeInto(held, next, keys);
      } else {
        // The copy merges with the rows around the block; the block keeps its place below the rows
        // that were above it, and X's continuation of its own rows joins after it, where the
        // reader reaches it, not between the rows being read. In a list in time order the
        // continuation is newer than the block, so the block goes below all of it.
        const block = held.filter(item => carried.has(keyOf(item)) && !keys.has(keyOf(item)));
        const top = held.findIndex(item => carried.has(keyOf(item)) && !keys.has(keyOf(item)));
        const around = mergeInto(held.filter(item => !carried.has(keyOf(item)) || keys.has(keyOf(item))), next, keys);
        const before = new Set(held.slice(0, Math.max(0, top)).map(keyOf));
        const split = ordered ? around.length : around.reduce((at, item, index) => (before.has(keyOf(item)) ? index + 1 : at), 0);
        merged = block.length === 0 ? around : [...around.slice(0, split), ...block.map(refresh), ...around.slice(split)].slice(0, max);
        const kept = new Set(merged.map(keyOf));
        carried = new Set(block.map(keyOf).filter(key => kept.has(key)));
      }
    }
    held = merged;
    // The same rows in the same order keep the previous array, so the screen does not draw again.
    if (out.length === merged.length && merged.every((item, i) => item === out[i])) return out;
    out = merged;
    return out;
  };
  const reset = () => {
    held = [];
    carried = new Set();
  };
  return Object.assign(merge, { reset });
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
