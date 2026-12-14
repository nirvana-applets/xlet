/**
 * The list engine every list surface shares: it merges a tapped page into the list it belongs to,
 * keeps X's order across responses and publishes the list. A response for X's bottom cursor
 * appends, one for the top cursor (or a first page) goes on top, `TimelineClearCache` replaces.
 * Items are deduplicated by key (the first wins) and capped at the feed's `max`.
 */
import type { FeedHandle } from "hacklet/sdk/page";
import { PAGE_ROWS_MAX } from "../shared/feeds.ts";
import type { Page } from "./normalize.ts";

/** A response this soon after `more` is that list's bottom. */
const MORE_MS = 12_000;
/**
 * The bytes a published list may hold, measured as the SDK measures a publish (UTF-8 of each
 * `{ key, data }` record plus one, plus two), kept under the SDK's cap so the SDK never cuts the tail
 * of a list this engine already trimmed.
 */
const BYTES_MAX = 190_000;
const encoder = new TextEncoder();
/** Each item's published size, by item object: a list is not encoded again on each page. */
const sizes = new WeakMap<object, { key: string; bytes: number }>();

/** An item's size as the SDK counts it in a publish. */
function bytesOf(key: string, item: unknown): number {
  const cached = item !== null && typeof item === "object" ? sizes.get(item) : undefined;
  if (cached && cached.key === key) return cached.bytes;
  const bytes = encoder.encode(JSON.stringify({ key, data: item ?? null })).length + 1;
  if (item !== null && typeof item === "object") sizes.set(item, { key, bytes });
  return bytes;
}

export type Way = "append" | "top" | "replace";

export interface ListState<T = unknown> {
  items: T[];
  top: string | null;
  bottom: string | null;
  ended: boolean;
  trimmed?: boolean;
  /** Bottom responses merged: `more` waits for this to grow. */
  appended: number;
  /** Responses merged of any kind. */
  merged: number;
}

/** The request a page answered: its cursor, and whether its variables could be read at all. */
export interface Request {
  cursor: string | null;
  known: boolean;
}

export interface Lists {
  /** The list of a feed (and key), created empty on first use. */
  get<T = unknown>(feed: string, key?: string): ListState<T>;
  /** The list of a feed and key if it exists. */
  peek<T = unknown>(feed: string, key?: string): ListState<T> | undefined;
  /** Which way a page goes into a list (the direction rule). */
  direction(feed: string, key: string | undefined, request: Request): Way;
  /**
   * Merges `page` into the list, `way` defaulting to `direction()` (`page.clear` replaces), and
   * publishes it. Returns the way taken. `pinned` marks items the trim never drops (see `Pinned`).
   */
  accept<T>(feed: string, key: string | undefined, page: Page<T>, request: Request, keyOf: (item: T) => string, way?: Way, pinned?: Pinned<T>): Way;
  /** `more` started for this list: the next page without a known cursor appends. */
  expectMore(feed: string, key?: string): void;
  /** Forgets a list, such as a keyed list the page no longer shows. */
  reset(feed: string, key?: string): void;
}

/**
 * Items a trim keeps whatever the caps say, such as a thread's focal post and the posts above it.
 * Asked once per item of the merged list before anything is dropped. When only pinned items are
 * left the trim stops; the SDK then cuts from the end of the published list, after them.
 */
export type Pinned<T> = (item: T, index: number, items: readonly T[]) => boolean;

/** Lists kept at once; past it the least recently used keyed list goes. */
const LISTS_MAX = 80;

const id = (feed: string, key?: string) => (key === undefined ? feed : `${feed}\u0000${key}`);
const empty = <T>(): ListState<T> => ({ items: [], top: null, bottom: null, ended: false, appended: 0, merged: 0 });

export function createLists(
  handle: (feed: string, key?: string) => FeedHandle,
  maxOf: (feed: string) => number = () => PAGE_ROWS_MAX,
  /** Told after each page merged into a list. */
  merged: (feed: string, key?: string) => void = () => undefined,
): Lists {
  const lists = new Map<string, ListState<unknown>>();
  const more = new Map<string, number>();

  const get = <T>(feed: string, key?: string): ListState<T> => {
    const k = id(feed, key);
    let state = lists.get(k);
    if (state && key !== undefined) {
      // A keyed list used again moves to the end: the least recently used one goes first.
      lists.delete(k);
      lists.set(k, state);
    }
    if (!state) {
      state = empty();
      lists.set(k, state);
      // Only keyed lists go, least recently used first: Home and the other fixed lists stay.
      if (lists.size > LISTS_MAX) {
        for (const other of lists.keys()) {
          if (other.includes("\u0000") && other !== k) { lists.delete(other); break; }
        }
      }
    }
    return state as ListState<T>;
  };

  function direction(feed: string, key: string | undefined, request: Request): Way {
    const state = get(feed, key);
    const pending = (more.get(id(feed, key)) ?? 0) > Date.now() - MORE_MS;
    const { cursor, known } = request;
    if (cursor && cursor === state.bottom) return "append";
    if (cursor && cursor === state.top) return "top";
    if (cursor) return pending || state.items.length > 0 ? "append" : "top";
    if (known) return "top";
    // Without the request's variables (a POST), only a `more` in flight appends: X's page stays
    // scrolled after one, and a later poll of its first page is a top page.
    return pending ? "append" : "top";
  }

  function accept<T>(feed: string, key: string | undefined, page: Page<T>, request: Request, keyOf: (item: T) => string, forced?: Way, pinned?: Pinned<T>): Way {
    const state = get<T>(feed, key);
    const way: Way = page.clear ? "replace" : forced ?? direction(feed, key, request);
    const incoming = page.items;
    if (way === "replace") {
      state.items = incoming.slice();
      state.trimmed = false;
      state.top = page.top;
      state.bottom = page.bottom;
      state.ended = page.ended;
    } else if (way === "append") {
      const have = new Set(state.items.map(keyOf));
      const added = incoming.filter(item => !have.has(keyOf(item)));
      const before = state.bottom;
      state.items = state.items.concat(added);
      if (page.bottom) state.bottom = page.bottom;
      // X says so, or a bottom page brought nothing new: no new rows and no new bottom cursor. A
      // request whose variables are unknown may not be a bottom page at all: only X ends it.
      state.ended = page.ended || (request.known && added.length === 0 && (!page.bottom || page.bottom === before));
      state.appended++;
      more.delete(id(feed, key));
    } else {
      const fresh = new Set(incoming.map(keyOf));
      state.items = incoming.concat(state.items.filter(item => !fresh.has(keyOf(item))));
      if (page.top) state.top = page.top;
      if (!state.bottom || state.items.length === incoming.length) state.bottom = page.bottom;
      // A first page starts the list again: whether it ends is X's to say.
      if (state.items.length === incoming.length) state.ended = page.ended;
    }
    state.merged++;
    const beforeTrim = state.items.length;
    trim(state, maxOf(feed), way === "append" ? "start" : "end", keyOf, pinned);
    if (state.items.length < beforeTrim) state.trimmed = true;
    handle(feed, key).publish(state.items.map(item => ({ key: keyOf(item), value: item })), { complete: state.ended, ...(state.trimmed ? { truncated: true } : {}) });
    merged(feed, key);
    return way;
  }

  /**
   * Caps a list by count and by the SDK's byte measure: drops from the end after a top merge, from
   * the start after an append, skipping pinned items.
   */
  function trim<T>(state: ListState<T>, max: number, from: "start" | "end", keyOf: (item: T) => string, pinned?: Pinned<T>) {
    const items = state.items;
    const keep = items.map((item, index) => pinned?.(item, index, items) === true);
    const each = items.map(item => bytesOf(keyOf(item), item));
    const dropped = new Array<boolean>(items.length).fill(false);
    let count = items.length;
    let size = each.reduce((sum, bytes) => sum + bytes, 2);
    // The next item to drop from `from`, skipping pinned ones; -1 when only pinned ones are left.
    let cursor = from === "end" ? items.length - 1 : 0;
    const next = () => {
      while (cursor >= 0 && cursor < items.length && (keep[cursor] || dropped[cursor])) cursor += from === "end" ? -1 : 1;
      return cursor >= 0 && cursor < items.length ? cursor : -1;
    };
    while ((count > max || size > BYTES_MAX) && count > 1) {
      const at = next();
      if (at < 0) break;
      dropped[at] = true;
      count--;
      size -= each[at];
    }
    if (count < items.length) state.items = items.filter((_, index) => !dropped[index]);
  }

  return {
    get,
    peek: <T>(feed: string, key?: string) => lists.get(id(feed, key)) as ListState<T> | undefined,
    direction,
    accept,
    expectMore(feed, key) { more.set(id(feed, key), Date.now()); },
    reset(feed, key) { lists.delete(id(feed, key)); more.delete(id(feed, key)); },
  };
}
