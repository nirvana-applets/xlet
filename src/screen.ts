import { useEffect, useMemo, useRef } from "react";
import { useEntity, useHacklet, useRouter, useScreen, useWatch, type RouteStatus } from "@nirvanacp/sdk/react";
import { forgetHeldLists } from "./feed-hold";
import { forgetSeenMedia } from "./components/lists";
import { authorPersonOf, authorPostOf, forgetAuthors, forgetVideos, type FeedItem, type PostView, type ProfileHeader } from "./model";
import { whenScreen } from "./routes";
import { appDataOf } from "./view/renderer.ts";

/**
 * A page module reader watched for one screen, on that screen's pages only. With `persist`,
 * Hacklet keeps its last value on the phone to show on the next start.
 */
export function useScreenWatch<V = unknown, R = unknown>(screen: string, reader: string, options: { persist?: boolean } = {}) {
  return useWatch<V, R>(`${screen}:${reader}`, { reader }, { when: whenScreen(screen), ...options });
}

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
 * What the applet already read of an account: its profile header, else the name and picture of the
 * person row or the post of theirs a row opened the profile from. A header read without the name or
 * picture (X's page named only the handle) takes them from that row. Entities go with the account,
 * so this does too.
 */
export function useKnownAuthor(handle: string): ProfileHeader | undefined {
  const header = useEntity<ProfileHeader | null>("profile", handle || undefined);
  const post = useKnownPost(authorPostOf(handle) ?? "");
  const person = authorPersonOf(handle);
  return useMemo(() => {
    const from = person ?? (post && post.handle.toLowerCase() === handle.toLowerCase() ? post : undefined);
    const seed: ProfileHeader | undefined = from && { handle: from.handle, name: from.name, verified: from.verified, avatar: from.avatar,
      banner: null, description: person?.description ?? "", details: "", links: [], own: false };
    if (!header || !seed) return header ?? seed;
    const named = header.name !== "" && header.name !== header.handle;
    if (named && header.avatar) return header;
    return { ...header, name: named ? header.name : seed.name, avatar: header.avatar ?? seed.avatar, verified: header.verified || seed.verified };
  }, [header, post, person, handle]);
}

/**
 * The route status of the screen's own page, without a late flag: the router fails a page past
 * its budget. The stack keeps a screen mounted under the ones opened from it, and its context's
 * page then shows another route; such a screen keeps the status it last had as the shown entry.
 */
export function useRoute(): RouteStatus {
  const { status, screen: front } = useRouter();
  const screen = useScreen();
  const own = useRef<RouteStatus | null>(null);
  const contextId = screen && !screen.overlay ? screen.context : undefined;
  const live = status(contextId);
  const shown = !screen || front?.key === screen.key;
  if (shown || !own.current) own.current = shown ? live : { ...live, params: screen!.params };
  return own.current;
}

const SIGNED_OUT_KEY = "x-bookmarks.signedOut";

/** The applet's own in-memory copies: held list positions, avatars and media per post, the authors rows opened, and the videos opened. */
function forgetInMemory() {
  forgetHeldLists();
  forgetSeenMedia();
  forgetAuthors();
  forgetVideos();
}

/**
 * Forgets the pages Hacklet kept, in memory and on the phone, and every entity, when X shows no
 * account and the applet last saw one (or never saw either), so a signed-out start never shows the
 * last account's timeline, Home's saved first screen included. Only the sign-in state is
 * remembered here, never website data.
 */
export function useForgetOnSignOut(signedIn: boolean | undefined) {
  const hacklet = useHacklet();
  // Another account without a sign-out between: the data layer forgets the contexts' copies and
  // its post table; the applet's own in-memory copies of the first account go here.
  useEffect(() => appDataOf(hacklet).onAccountChange(forgetInMemory), [hacklet]);
  useEffect(() => {
    if (signedIn === undefined) return;
    const now = signedIn ? "no" : "yes";
    let last: string | null = null;
    try { last = localStorage.getItem(SIGNED_OUT_KEY); } catch { /* storage unavailable */ }
    if (last === now) return;
    try { localStorage.setItem(SIGNED_OUT_KEY, now); } catch { /* storage unavailable */ }
    if (signedIn) return;
    forgetInMemory();
    appDataOf(hacklet).posts.clear();
    // Each context forgets its watches' copies, the entities they filed, and Hacklet's copies on
    // the phone (`store.forget`), among them Home's persisted first screen.
    for (const id of hacklet.contextIds) hacklet.context(id).forget({ current: true });
  }, [hacklet, signedIn]);
}
