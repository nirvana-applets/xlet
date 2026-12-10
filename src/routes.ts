import type { UrlGuard } from "@nirvanacp/sdk/page";
import type { RouterRoute } from "@nirvanacp/sdk/react";
import type { Presentation, RouterContextState, TableRoute } from "@nirvanacp/sdk/router";
import { locationOf } from "./shared/links.ts";

/**
 * Every screen needs the account: X shows almost nothing to signed-out people. Signed out, the
 * router sends the page to X's sign-in and shows the website; signed in again, the screen comes
 * back. No screen waits for X to draw anything: the screens read X's responses, so a bound page
 * is ready, and a page still loading shows the screen's own loading state.
 */
const SCREEN = { requiresAccount: true };
const SEARCH = { screen: "explore", context: "primary", ...SCREEN };
const PROFILE = { screen: "profile", ...SCREEN };

/**
 * One-segment paths that `/:handle` would match but that are X's own pages, not profiles. They
 * show the website on purpose (see the current spec's coverage list), as does every path no
 * route matches, such as Messages (`/i/chat`), Lists (`/i/lists`) and Settings (`/settings/*`).
 */
const X_PAGES = [
  "messages", "settings", "i", "login", "logout", "signup", "tos", "privacy", "about", "download", "compose", "search",
  "jobs", "communities", "premium", "lists", "bookmarks", "account",
];

/**
 * The route table in match order. Every landing URL of the core journeys has a route here,
 * including x.com's root, which X serves to signed-out people as a landing page. `/:handle`
 * matches any one-segment path, so it stays last. Every route moves inside X's document; a search
 * that brings nothing within 4 s loads its URL once (`src/screens/explore.tsx`).
 */
export const ROUTES: RouterRoute[] = [
  { id: "home", pattern: "/home", screen: "home", context: "primary", ...SCREEN },
  { id: "root", pattern: "/", screen: "home", context: "primary", ...SCREEN },
  { id: "notifications", pattern: "/notifications", screen: "notifications", context: "primary", ...SCREEN },
  { id: "bookmarks", pattern: "/i/history", screen: "saved", context: "primary", ...SCREEN },
  { id: "own-likes", pattern: "/i/history/likes", screen: "saved", context: "primary", ...SCREEN },
  { id: "bookmarks-alias", pattern: "/i/bookmarks", screen: "saved", context: "primary", ...SCREEN },
  { id: "post-web", pattern: "/i/web/status/:id", screen: "post", ...SCREEN },
  { id: "explore", pattern: "/explore/*", ...SEARCH },
  { id: "search", pattern: "/search", query: ["q"], ...SEARCH },
  { id: "hashtag", pattern: "/hashtag/:tag", ...SEARCH },
  // A reply keeps X's own composer, which shows the post it answers; a new post uses the applet's.
  { id: "website-reply", pattern: "/compose/post", query: ["in_reply_to"], website: true },
  // The applet's composer drives X's own, so it waits for X to draw it.
  { id: "compose", pattern: "/compose/post", screen: "compose", context: "primary", ready: { reader: "ready.compose" }, ...SCREEN },
  // The Profile tab's way to the viewer's handle while the session does not know it yet.
  { id: "account", pattern: "/settings/account", screen: "account", context: "primary", ...SCREEN },
  { id: "photo", pattern: "/:handle/status/:id/photo/:index", screen: "media", ...SCREEN },
  { id: "post", pattern: "/:handle/status/:id", screen: "post", ...SCREEN },
  { id: "likes", pattern: "/:handle/likes", screen: "saved", ...SCREEN },
  { id: "replies", pattern: "/:handle/with_replies", ...PROFILE },
  { id: "profile-media", pattern: "/:handle/media", ...PROFILE },
  ...X_PAGES.map(path => ({ id: `website-${path}`, pattern: `/${path}`, website: true })),
  { id: "profile", pattern: "/:handle", ...PROFILE },
];

/** Routes whose first segment is an account's handle. */
const BY_HANDLE = new Set(ROUTES.filter(route => route.pattern.startsWith("/:handle")).map(route => route.id));

/**
 * When the website shows (the router's `decide`): the SDK's default rule, explicit only, plus
 * one case. The website shows while
 * - the context is pinned to it: the person chose "Open on X" or View website (until Done), or
 *   the account is needed and X's sign-in shows (until a page reports an account);
 * - the URL has no route or a website route: X's own pages, shown on purpose;
 * - a handle route's first segment is not an account, such as `/verified-choose`;
 * - the page reports `auth` or `unsupported`.
 * Loading, ready and error show the screen, which draws its own loading and error states. No
 * deadline reveals the website.
 */
export function decide(context: RouterContextState, route: TableRoute | null): Presentation {
  if (context.pin !== "none") return "website";
  if (context.url === null) return "custom";
  if (!route || route.website) return "website";
  if (BY_HANDLE.has(route.id) && locationOf(context.url) === null) return "website";
  const { status } = context.page;
  return status === "ready" || status === "loading" || status === "error" ? "custom" : "website";
}

/**
 * Applet-only screens. The Library is the Bookmarks tab, which pushes a folder (`shelf`), its search
 * (`libsearch`) and a saved post (`keep`), and Chat is the Chat tab, which pushes a conversation; Settings opens over any screen. Ask, an answer, a provider, a chat's options and
 * a refused key are sheets too. The folder pickers, the row and folder sheets, Repost, the side menu and
 * Download draw as sheets over the screen that opened them. The video player (`video`) shows a row's
 * video full screen from the file X's response named, so X's page does not move.
 */
export const OVERLAY_SCREENS = [
  "library", "shelf", "libsearch", "keep", "chat", "conversation", "settings", "folders", "folder", "bookmark", "repost", "menu", "download", "export",
  "provider", "ask", "answer", "chatmenu", "keyrefused", "video",
];
export const SHEETS = new Set(["folders", "folder", "bookmark", "repost", "menu", "download", "export", "provider", "ask", "answer", "chatmenu", "keyrefused"]);

/** X's sign-in. X returns to the page that asked for it afterwards. */
export const signInUrl = () => "/i/flow/login";

const guards = new Map<string, UrlGuard[]>();

/** The URLs a screen's routes match, so a screen's watches read only on its own pages. Stable per screen. */
export function whenScreen(screen: string): UrlGuard[] {
  let found = guards.get(screen);
  if (!found) {
    found = ROUTES.filter(route => !route.website && (route.screen ?? route.id) === screen)
      .map(route => (route.query ? { pattern: route.pattern, query: route.query } : { pattern: route.pattern }));
    guards.set(screen, found);
  }
  return found;
}
