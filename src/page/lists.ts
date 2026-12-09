/**
 * The list engine every list surface shares: it merges a tapped page into the list it belongs to,
 * keeps X's order across responses and publishes the list. A response for X's bottom cursor
 * appends, one for the top cursor (or a first page) goes on top, `TimelineClearCache` replaces.
 * Items are deduplicated by key (the first wins) and capped at the feed's `max`.
 */
import type { FeedHandle } from "@nirvanacp/sdk/page";
import { PAGE_ROWS_MAX } from "../shared/feeds.ts";
import type { Page } from "./normalize.ts";

/** A response this soon after `more` is that list's bottom. */
const MORE_MS = 12_000;
/** A POST first page and a scrolled page are told apart by this scroll. */
const SCROLLED_PX = 200;
const BYTES_MAX = 200_000;

export type Way = "append" | "top" | "replace";

export interface ListState<T = unknown> {
  items: T[];
  top: string | null;
  bottom: string | null;
  ended: boolean;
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
   * publishes it. Returns the way taken.
   */
  accept<T>(feed: string, key: string | undefined, page: Page<T>, request: Request, keyOf: (item: T) => string, way?: Way): Way;
  /** `more` started for this list: the next page without a known cursor appends. */
  expectMore(feed: string, key?: string): void;
  /** Forgets a list, such as a keyed list the page no longer shows. */
  reset(feed: string, key?: string): void;
}

const id = (feed: string, key?: string) => (key === undefined ? feed : `${feed}\u0000${key}`);
const empty = <T>(): ListState<T> => ({ items: [], top: null, bottom: null, ended: false, appended: 0, merged: 0 });

export function createLists(
  handle: (feed: string, key?: string) => FeedHandle,
  scrolled: () => number,
  maxOf: (feed: string) => number = () => PAGE_ROWS_MAX,
): Lists {
  const lists = new Map<string, ListState<unknown>>();
  const more = new Map<string, number>();

  const get = <T>(feed: string, key?: string): ListState<T> => {
    const k = id(feed, key);
    let state = lists.get(k);
    if (!state) {
      state = empty();
      lists.set(k, state);
      // Keyed lists the page no longer shows are dropped first, as the SDK drops their feeds.
      if (lists.size > 80) lists.delete(lists.keys().next().value!);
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
    // Without the request's variables (a POST), the page's own scroll tells: it scrolls down only
    // when `more` scrolls it.
    return pending || scrolled() > SCROLLED_PX ? "append" : "top";
  }

  function accept<T>(feed: string, key: string | undefined, page: Page<T>, request: Request, keyOf: (item: T) => string, forced?: Way): Way {
    const state = get<T>(feed, key);
    const way: Way = page.clear ? "replace" : forced ?? direction(feed, key, request);
    const incoming = page.items;
    if (way === "replace") {
      state.items = incoming.slice();
      state.top = page.top;
      state.bottom = page.bottom;
      state.ended = page.ended;
    } else if (way === "append") {
      const have = new Set(state.items.map(keyOf));
      const added = incoming.filter(item => !have.has(keyOf(item)));
      const before = state.bottom;
      state.items = state.items.concat(added);
      if (page.bottom) state.bottom = page.bottom;
      // X says so, or a bottom page brought nothing new: no new rows and no new bottom cursor.
      state.ended = page.ended || (added.length === 0 && (!page.bottom || page.bottom === before));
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
    trim(state, maxOf(feed), way === "append" ? "start" : "end");
    handle(feed, key).publish(state.items.map(item => ({ key: keyOf(item), value: item })), { complete: state.ended });
    return way;
  }

  /** Caps a list: drops from the end after a top merge, from the start after an append. */
  function trim(state: ListState<unknown>, max: number, from: "start" | "end") {
    if (state.items.length > max) state.items = from === "end" ? state.items.slice(0, max) : state.items.slice(state.items.length - max);
    let size = JSON.stringify(state.items).length;
    while (size > BYTES_MAX && state.items.length > 1) {
      const dropped = from === "end" ? state.items.pop() : state.items.shift();
      size -= JSON.stringify(dropped).length + 1;
    }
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
