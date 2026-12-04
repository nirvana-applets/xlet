import { useEffect } from "react";
import { useEntity, useGenesis, useRouter, useWatch, type RouteStatus, type ScreenData, type ScreenWatch, type WatchValue } from "@nirvanacp/sdk/react";
import { forgetHeldLists } from "./feed-hold";
import { forgetSeenMedia } from "./components/lists";
import { authorPostOf, forgetAuthors, type FeedItem, type PostView, type ProfileHeader } from "./model";
import { whenScreen } from "./routes";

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

const SIGNED_OUT_KEY = "x-bookmarks.signedOut";

/**
 * Forgets the pages Genesis kept, in memory and on the phone, and every entity, when X shows no
 * account and the applet last saw one (or never saw either), so a signed-out start never shows the
 * last account's timeline, Home's saved first screen included. Only the sign-in state is
 * remembered here, never website data.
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
    if (signedIn) return;
    forgetHeldLists();
    // The applet's own in-memory copies: avatars and media per post, and the authors rows opened.
    forgetSeenMedia();
    forgetAuthors();
    // Each context forgets its watches' copies, the entities they filed, and Genesis's copies on
    // the phone (`store.forget`), among them Home's persisted first screen.
    for (const id of genesis.contextIds) genesis.context(id).forget({ current: true });
  }, [genesis, signedIn]);
}
