/** X's URLs: what the page module accepts and the UI may open. Pure, shared by both sides. */

export const ORIGIN = "https://x.com";

const HANDLE = /^[A-Za-z0-9_]{1,15}$/;
const ID = /^[0-9]{1,25}$/;
/** First path segments that are X's own pages, never an account. */
const RESERVED = new Set(["i", "home", "explore", "search", "notifications", "messages", "settings", "compose", "login", "logout", "signup", "tos", "privacy", "account", "intent", "share", "hashtag", "jobs", "lists", "communities", "premium"]);

export const validHandle = (value: unknown): value is string => typeof value === "string" && HANDLE.test(value);
export const validId = (value: unknown): value is string => typeof value === "string" && ID.test(value);

/** The page X's document shows, as the page module routes a response by it. */
export type Location =
  | { kind: "home" }
  | { kind: "post"; id: string; handle: string | null }
  | { kind: "profile"; handle: string; tab: "posts" | "replies" | "media" | "likes" }
  | { kind: "search"; query: string; product: string | null }
  | { kind: "hashtag"; tag: string }
  | { kind: "explore" }
  | { kind: "notifications" }
  | { kind: "bookmarks" }
  | { kind: "likes"; handle: string | null };

function parse(url: string): URL | null {
  try {
    const parsed = new URL(url, ORIGIN);
    if (parsed.protocol !== "https:") return null;
    if (!["x.com", "twitter.com", "mobile.x.com", "www.x.com"].includes(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** What an X URL shows, or null for a page the applet does not read. */
export function locationOf(url: string): Location | null {
  const parsed = parse(url);
  if (!parsed) return null;
  const s = parsed.pathname.split("/").filter(Boolean);
  if (s.length === 0 || (s.length === 1 && s[0] === "home")) return { kind: "home" };
  if (s[0] === "i" && s[1] === "web" && s[2] === "status" && validId(s[3])) return { kind: "post", id: s[3], handle: null };
  if (s[0] === "i" && (s[1] === "bookmarks" || (s[1] === "history" && s.length === 2))) return { kind: "bookmarks" };
  if (s[0] === "i" && s[1] === "history" && s[2] === "likes") return { kind: "likes", handle: null };
  if (s[0] === "explore") return { kind: "explore" };
  if (s[0] === "notifications") return { kind: "notifications" };
  if (s[0] === "search") {
    const query = parsed.searchParams.get("q");
    return query ? { kind: "search", query, product: parsed.searchParams.get("f") } : { kind: "explore" };
  }
  if (s[0] === "hashtag" && s[1]) return { kind: "hashtag", tag: decodeURIComponent(s[1]) };
  const [handle, part, id] = s;
  if (!validHandle(handle) || RESERVED.has(handle.toLowerCase())) return null;
  if (part === "status" && validId(id)) return { kind: "post", id, handle };
  if (part === "likes") return { kind: "likes", handle };
  if (!part) return { kind: "profile", handle, tab: "posts" };
  if (part === "with_replies") return { kind: "profile", handle, tab: "replies" };
  if (part === "media") return { kind: "profile", handle, tab: "media" };
  return null;
}

/** Compares two numeric ids, such as X's post or event ids, without losing digits. */
export function compareIds(a: string, b: string): number {
  if (a.length !== b.length) return a.length - b.length;
  return a < b ? -1 : a > b ? 1 : 0;
}

export const postUrlOf = (id: string, handle: string | null) => `${ORIGIN}/${handle ?? "i/web"}/status/${id}`;
export const profileUrlOf = (handle: string) => `${ORIGIN}/${handle}`;

/**
 * X's sign-in and sign-out pages. The bare root is not one: a signed-in page passes through it
 * on its way to /home, so it says nothing about the session.
 */
export function isSignInUrl(url: string): boolean {
  const parsed = parse(url);
  if (!parsed) return false;
  const path = parsed.pathname.replace(/\/+$/, "");
  return path === "/login" || path === "/logout" || path.startsWith("/i/flow/") || path.startsWith("/account/access");
}

/** An image on X's image hosts over https, or null. */
export function imageUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    if (url.hostname !== "pbs.twimg.com" && url.hostname !== "abs.twimg.com") return null;
    return url.href;
  } catch {
    return null;
  }
}

/** A file on X's video host over https, or null. */
export function videoFileUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "video.twimg.com" ? url.href : null;
  } catch {
    return null;
  }
}

/** A link a post may open: http or https only, or null. */
export function safeLink(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value, ORIGIN);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}
