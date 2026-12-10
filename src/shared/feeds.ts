/**
 * The feeds' names and the keys both sides compute: the page module from X's request, the data
 * layer from the screen's route. Pure, no UI framework.
 */
import type { SearchProduct } from "./types.ts";

export const FEEDS = {
  foryou: "home-foryou",
  following: "home-following",
  active: "home-active",
  thread: "thread",
  profile: "profile",
  profilePosts: "profile-posts",
  profileReplies: "profile-replies",
  profileMedia: "profile-media",
  notifications: "notifications",
  bookmarks: "x-bookmarks",
  likes: "x-likes",
  search: "search",
  searchPeople: "search-people",
  trends: "trends",
  session: "session",
  mutations: "mutations",
  loadErrors: "load-errors",
  activity: "activity",
} as const;
export type FeedName = (typeof FEEDS)[keyof typeof FEEDS];

/** Rows a page feed keeps (the SDK's cap), and rows the data layer accumulates per list. */
export const PAGE_ROWS_MAX = 150;
export const DATA_ROWS_MAX = 400;
export const MUTATIONS_MAX = 20;
/** Failed reads the `load-errors` value keeps, newest last. */
export const LOAD_ERRORS_MAX = 20;

/** A search query as a key: trimmed, white space collapsed, lower case. */
export const normQuery = (query: string) => query.trim().replace(/\s+/g, " ").toLowerCase();

/** The `search` feed key of a search route; a hashtag route searches `Top` for `#<tag>`. */
export function searchKey(route: { query: string; product?: SearchProduct | null } | { hashtag: string }): string {
  if ("hashtag" in route) return `Top:#${normQuery(route.hashtag.replace(/^#/, ""))}`;
  return `${route.product ?? "Top"}:${normQuery(route.query)}`;
}

/** The product of X's search URL parameter `f`. */
export function productOf(f: string | null | undefined): SearchProduct {
  return f === "live" ? "Latest" : f === "media" ? "Media" : f === "user" ? "People" : "Top";
}

/** A profile feed key: the handle, lower case. */
export const profileKey = (handle: string) => handle.toLowerCase();

const WATCH_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$/;

/** A watch id for a feed and key: `name:key` when the SDK accepts it, else `name:h<hash of key>`. */
export function watchId(name: string, key?: string): string {
  if (key === undefined) return name;
  const plain = `${name}:${key}`;
  return WATCH_ID.test(plain) ? plain : `${name}:h${hash(key)}`;
}

/** FNV-1a, 32 bits, base 36. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}
