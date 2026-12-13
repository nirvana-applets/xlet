/**
 * The session (`session`, a value kept across starts): signed in or out, and the viewer.
 *
 * Signed in or out comes from tapped statuses: a 200 on a home operation or on X's badge counts
 * means in, a 401 or 403 means out unless X's page still shows an account, and so does a sign-in
 * URL. After a 401 or 403 the viewer is read again. The viewer comes from X's own `viewerQuery`
 * when X asks it, and its handle and name also from X's own document (`currentAccount`), read in
 * `onDocument` and, while X has not rendered its controls yet, again on later responses until
 * found for that document. The avatar comes
 * from X's profile control or from a `UserByScreenName` of the viewer's own handle.
 */
import { currentAccount } from "./account.ts";
import { FEEDS } from "../shared/feeds.ts";
import { imageUrl, isSignInUrl } from "../shared/links.ts";
import type { Session } from "../shared/types.ts";
import { at, obj, readUser } from "./normalize.ts";
import { defineSurface, type SurfaceContext } from "./registry.ts";

let state: Session = { signedIn: null, viewer: null };
let published = "";
/** The document whose viewer was read; a later document is read again. */
let readFrom: Document | null = null;

/** The viewer's handle in lower case, or null until known. */
export const viewerHandle = (): string | null => state.viewer?.handle.toLowerCase() ?? null;

/** X answered the session's own requests with 401 or 403, or its page is at a sign-in URL. */
export const tappedSignedOut = (): boolean => state.signedIn === false;

function publish(ctx: SurfaceContext) {
  const text = JSON.stringify(state);
  if (text === published) return;
  published = text;
  ctx.feed(FEEDS.session).set(state);
}

function readViewer(doc: Document, ctx: SurfaceContext) {
  if (readFrom === doc) return;
  if (isSignInUrl(doc.location?.href ?? ctx.location.href)) {
    readFrom = doc;
    state = { signedIn: false, viewer: null };
    publish(ctx);
    return;
  }
  const account = currentAccount(doc);
  if (!account?.handle) return;
  readFrom = doc;
  const handle = account.handle.toLowerCase();
  const before = state.viewer?.handle.toLowerCase() === handle ? state.viewer : null;
  const avatar = imageUrl(doc.querySelector('[data-testid="DashButton_ProfileIcon_Link"] img, [data-testid="SideNav_AccountSwitcher_Button"] img, button[aria-label="Account menu"] img')?.getAttribute("src")) ?? before?.avatar ?? null;
  state = { signedIn: true, viewer: { handle, name: account.name ?? before?.name ?? null, avatar, id: before?.id ?? null } };
  publish(ctx);
}

export const session = defineSurface({
  name: "session",
  feeds: [
    { name: FEEDS.session, shape: "value", persist: true },
  ],
  operations: ["HomeTimeline", "HomeLatestTimeline", "HomeLatestTimelineQuery", "ViewerBadgeCounts", "fetchNotificationBadgeCountsQuery", "UserByScreenName", "viewerQuery"],
  receive(op, response, json, ctx) {
    if (op === "viewerQuery") {
      // X's own question for its signed-in account: the viewer whatever its page draws.
      const user = obj(at(json, "data.viewer.user_results.result"));
      const read = user ? readUser(user) : null;
      if (!read) return;
      const handle = read.handle.toLowerCase();
      const visible = currentAccount(ctx.document)?.handle;
      if (visible && visible !== handle) return;
      const before = state.viewer?.handle.toLowerCase() === handle ? state.viewer : null;
      state = { signedIn: true, viewer: { handle, name: read.name || before?.name || null, avatar: read.avatar ?? before?.avatar ?? null, id: read.id || before?.id || null } };
      publish(ctx);
      return;
    }
    if (op === "UserByScreenName") {
      // Only the viewer's own account adds its avatar and id; any other is the profile surface's.
      const user = obj(at(json, "data.user.result", "data.user_result_by_screen_name.result"));
      const read = user ? readUser(user) : null;
      const viewer = state.viewer;
      if (!read || !viewer || read.handle.toLowerCase() !== viewer.handle.toLowerCase()) return;
      state = { ...state, viewer: { ...viewer, name: viewer.name ?? read.name, avatar: read.avatar ?? viewer.avatar, id: read.id || viewer.id } };
      publish(ctx);
      return;
    }
    if (response.status === 200) {
      if (state.signedIn !== true) { state = { ...state, signedIn: true }; publish(ctx); }
      readViewer(ctx.document, ctx);
    } else if (response.status === 401 || response.status === 403) {
      // X's own controls still show an account: one refused request is not a sign-out.
      if (currentAccount(ctx.document)?.handle) return;
      state = { signedIn: false, viewer: null };
      // The next 200 reads the viewer of this same document again.
      readFrom = null;
      publish(ctx);
    }
  },
  onDocument(doc, ctx) {
    readFrom = null;
    readViewer(doc, ctx);
  },
});
