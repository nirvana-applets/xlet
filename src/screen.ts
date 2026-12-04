import { useEffect, useState } from "react";
import type { ErrorBody } from "@nirvanacp/sdk";
import { useEntity, useGenesis, useRouter, useWatch, watchStatus, type RouteStatus, type ScreenData, type ScreenWatch, type WatchValue } from "@nirvanacp/sdk/react";
import { forgetHeldLists } from "./feed-hold";
import { authorPostOf, type FeedItem, type PostView, type ProfileHeader } from "./model";
import { ROUTES, whenScreen } from "./routes";

const SCREEN_OF = new Map(ROUTES.map(route => [route.id, route.screen ?? route.id]));

/** True when the page the status describes renders `screen`, so its data belongs to that screen. */
export const onScreen = (status: RouteStatus, screen: string) =>
  status.routeId !== null && SCREEN_OF.get(status.routeId) === screen;

/**
 * True once a watch has read the current page: ready, not a kept copy and not idle. A screen
 * shows its confirmed empty state only then, since the route can be ready before its watch reads.
 */
export const delivered = (watch: WatchValue) => {
  if (watch.idle) return false;
  const status = watchStatus(watch);
  return status === "fresh" || status === "empty";
};

/**
 * A page module reader watched for one screen, on that screen's pages only. With `persist`,
 * Genesis keeps its last value on the phone to show on the next start.
 */
export function useScreenWatch<V = unknown, R = unknown>(screen: string, reader: string, options: { persist?: boolean } = {}) {
  return useWatch<V, R>(`${screen}:${reader}`, { reader }, { when: whenScreen(screen), ...options });
}

/**
 * A page module reader as one watch of a screen's `useScreenData`, on that screen's pages only.
 * The id is the one `useScreenWatch` gives, so both share one watch.
 */
export const screenWatch = (screen: string, reader: string, options: Omit<ScreenWatch, "id" | "spec" | "when"> = {}): ScreenWatch =>
  ({ id: `${screen}:${reader}`, spec: { reader }, when: whenScreen(screen), ...options });

/** The path and query of a URL, the part that names X's page. */
const pageOf = (url: string) => {
  try { const parsed = new URL(url); return parsed.pathname.replace(/\/$/, "") + parsed.search; } catch { return url; }
};

/**
 * True when a watch's value was read from the page at `url`, kept or current. A screen that keeps
 * its instance while its URL changes, as Explore and Saved do, draws only its own page's values.
 */
export const readFrom = (watch: WatchValue, url: string) => watch.view !== null && pageOf(watch.view.url) === pageOf(url);

/**
 * The newest record of a post any list delivered: a timeline or thread row (entity `item`) or a
 * search result (entity `post`), both keyed by the post id. A post screen draws it at once.
 */
export function useKnownPost(id: string): PostView | undefined {
  const item = useEntity<FeedItem | null>("item", id || undefined);
  const post = useEntity<PostView | null>("post", id || undefined);
  return (item?.kind === "post" ? item.post : null) ?? post ?? undefined;
}

/**
 * What the applet already read of an account: its profile header, else the name and picture of a
 * post of theirs a row opened the profile from. Entities go with the account, so this does too.
 */
export function useKnownAuthor(handle: string): ProfileHeader | undefined {
  const header = useEntity<ProfileHeader | null>("profile", handle || undefined);
  const post = useKnownPost(authorPostOf(handle) ?? "");
  if (header) return header;
  if (!post || post.handle.toLowerCase() !== handle.toLowerCase()) return undefined;
  return { handle: post.handle, name: post.name, verified: post.verified, avatar: post.avatar, banner: null, description: "", details: "", links: [], own: false };
}

/** The route status of the active page, without a late flag: the router fails a page past its budget. */
export function useRoute(): RouteStatus {
  const { status } = useRouter();
  return status();
}

/**
 * What a screen's progress bar and Refresh show: true while the page reads newer data than the
 * screen draws. A failed or late page is not refreshing any more, so Refresh can be tapped again.
 */
export const busyOf = (data: ScreenData<unknown>, route: RouteStatus) => data.refreshing && route.status !== "error";

/**
 * True when the screen draws kept data its page could not refresh: the page failed, or ran out of
 * its budget, after the data showed. The screen then says so above it.
 */
export const keptAfterError = (data: ScreenData<unknown>, route: RouteStatus) =>
  data.data !== undefined && (data.phase === "error" || (data.phase === "fresh" && route.status === "error"));

/** The route status of the active page, and whether it is late. */
export type PageView = RouteStatus & { late: boolean };

const LATE: ErrorBody = { code: "DEADLINE", message: "X did not answer in time." };

/**
 * The active page's route status. `late` is set while the page is still loading after its
 * readiness deadline: every route keeps its applet screen then (`onError: "applet"`), so the
 * screen draws the late state itself, with `error` saying X did not answer in time.
 */
export function usePage(): PageView {
  const { status, state } = useRouter();
  const page = status();
  const late = page.status === "loading" && state.contexts[state.active]?.page.expired === true;
  return late ? { ...page, late, error: page.error ?? LATE } : { ...page, late };
}

/** True when the page failed or is late while the screen shows content: the last copy stays, with a note. */
export const notRefreshed = (page: PageView) => page.status === "error" || page.late;

/** What a routed screen draws, in the native-feel order of precedence. */
export type View = "auth" | "error" | "empty" | "loading" | "content";

/**
 * Picks the state to draw. `has` is whether there is content to show, fresh or kept from an
 * earlier visit (`watchStatus` `stale`); `confirmedEmpty` whether the page said there is nothing.
 * Content always wins over loading, so a refresh or a start with kept data never shows a skeleton.
 * A late page with nothing to show draws the error view, with Try again and the website.
 */
export function viewOf(page: PageView, has: boolean, confirmedEmpty: boolean, failed = false): View {
  if (page.status === "auth") return "auth";
  if (has) return "content";
  if (page.status === "error" || page.late || failed) return "error";
  if (page.status === "ready" && !page.stale && confirmedEmpty) return "empty";
  return "loading";
}

/**
 * True while the page reloads or shows a kept copy: the progress bar shows and page actions wait.
 * A late page is not refreshing any more: the bar stops and Refresh can be tapped again.
 */
export const refreshing = (page: PageView) => !page.late && (page.status === "loading" || page.stale);

const SETTLE_MS = 5000;

/**
 * True once `key` has stayed the same, and not null, for SETTLE_MS. A list the page can fill after
 * it reads as ready shows its empty state only then, unless the page itself says it is empty.
 */
export function useSettled(key: string | null) {
  const [settled, setSettled] = useState<string | null>(null);
  useEffect(() => {
    if (key === null) return;
    const timer = setTimeout(() => setSettled(key), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [key]);
  return key !== null && settled === key;
}

const SIGNED_OUT_KEY = "x-bookmarks.signedOut";

/**
 * Forgets the pages Genesis kept, in memory and on the phone, when X shows no account and the
 * applet last saw one (or never saw either), so a signed-out start never shows the last account's
 * timeline. Only the sign-in state is remembered here, never website data.
 */
export function useForgetOnSignOut(signedIn: boolean | undefined) {
  const genesis = useGenesis();
  useEffect(() => {
    if (signedIn === undefined) return;
    const now = signedIn ? "no" : "yes";
    let last: string | null = null;
    try { last = localStorage.getItem(SIGNED_OUT_KEY); } catch { /* storage unavailable */ }
    if (last === now) return;
    try { localStorage.setItem(SIGNED_OUT_KEY, now); } catch { /* storage unavailable */ }
    if (!signedIn) forgetHeldLists();
    if (!signedIn) genesis.forgetCached().catch(error => console.error("Genesis could not forget kept pages", error));
  }, [genesis, signedIn]);
}
