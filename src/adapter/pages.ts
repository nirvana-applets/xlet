import { list, one } from "@nirvanacp/sdk/page";
import {
  clean, lines, hash, ITEMS, itemKey, personKey, POST, readItem, readPerson, readPhoto,
  MENU_MS, owned, postIdOf, postSelector, reachPost, readProfileHeader, readPost, readTile, readTrend, TILE, TILE_LINK, tileKey, toggle,
  type CommandResult,
} from "./read.ts";
import { imageUrl } from "../model.ts";
import { currentAccount } from "../page/account.ts";

/** X's pages as the remaining DOM readers and commands read them. */

const MAIN = "main";
const EMPTY = '[data-testid="emptyState"]';
const MEDIA = '[data-testid="swipe-to-dismiss"]';

/** The signed-in account's picture in X's own header, on Home and the other start pages. */
export const selfAvatar = (doc: Document): string | null =>
  imageUrl(doc.querySelector('[data-testid="DashButton_ProfileIcon_Link"] img')?.getAttribute("src"));

// ---- Data readers ---------------------------------------------------------------------------

/** A list of posts and notifications. X drops rows that scroll far away, so the list keeps them. */
const timeline = (items = ITEMS) => list({ root: MAIN, items, key: itemKey, read: readItem, virtualized: true });

export const posts = timeline();
export const thread = timeline(POST);

/**
 * X's empty-state heading, when it shows one: its header element, else the first rendered line.
 * Not the whole text, which runs the heading into the explanation under it.
 */
export const empty = one({
  root: EMPTY,
  read: root => clean(root.querySelector('[data-testid="empty_state_header_text"]')?.textContent, 200) || lines(root)[0] || null,
});

export const header = one({ root: MAIN, read: readProfileHeader });

/**
 * A trend's key: its link when it has one, else its name. Not its whole text, which includes the
 * post count X updates in place.
 */
function trendKey(element: Element): string {
  const link = element.querySelector("a[href]")?.getAttribute("href") ?? element.closest("a[href]")?.getAttribute("href");
  const name = readTrend(element)?.name ?? clean(element.textContent, 300);
  return `t:${hash(link ?? name)}`;
}

export const trends = list({ root: MAIN, items: '[data-testid="trend"]', key: trendKey, read: readTrend });
export const people = list({ root: MAIN, items: '[data-testid="UserCell"]', key: personKey, read: readPerson });
export const results = list({ root: MAIN, items: POST, key: itemKey, read: element => readPost(element), virtualized: true });

/** X's media grid, which search Media and profile Media show instead of posts. */
export const tiles = list({ root: MAIN, items: TILE, key: tileKey, read: readTile, virtualized: true });

/** The photo viewer. Swiping moves the photos, so their size and position are watched. */
export const photos = one({ root: MEDIA, read: readPhoto, measure: true });

/** The signed-in handle. It comes from the whole document, including X's bootstrap script in `<head>`. */
export const handle = one({ root: "html", read: root => currentAccount(root.ownerDocument) });

// ---- Commands -------------------------------------------------------------------------------

/** A post command's arguments: the post, where X's list placed it, and the requested state. */
type PostArgs = { id?: unknown; at?: unknown } & Record<string, unknown>;

export const setLiked = (doc: Document, args: PostArgs | undefined) =>
  toggle(doc, args?.id, args?.at, args?.liked, { on: "like", off: "unlike" });

export const setBookmarked = (doc: Document, args: PostArgs | undefined) =>
  toggle(doc, args?.id, args?.at, args?.bookmarked, { on: "bookmark", off: "removeBookmark" });

/** Repost and Undo repost: X's control opens a menu whose first item confirms. */
export const setReposted = (doc: Document, args: PostArgs | undefined) =>
  toggle(doc, args?.id, args?.at, args?.reposted, { on: "retweet", off: "unretweet", confirm: { on: "retweetConfirm", off: "unretweetConfirm" } });

/**
 * Quote: X's repost menu has a Quote link, which opens X's composer holding the post. The
 * composer's route shows the applet's composer over it, which reads the quote from X's.
 */
export function quote(doc: Document, args: PostArgs | undefined): CommandResult {
  const { article, steps, wait } = reachPost(doc, args?.id, args?.at);
  const control = article ? owned(article, '[data-testid="retweet"], [data-testid="unretweet"]')[0] : null;
  if (article && !control) throw new Error("X shows no control for this here");
  const testId = control?.getAttribute("data-testid");
  const press = testId ? `[data-testid="${testId}"]` : ':is([data-testid="retweet"], [data-testid="unretweet"])';
  return {
    steps: [
      ...steps,
      { op: "click", target: { css: `${postSelector(args!.id as string)} ${press}` }, ...(wait ? { timeoutMs: wait } : {}) },
      { op: "click", target: { css: '[role="menu"] a[role="menuitem"][href="/compose/post"]' }, timeoutMs: MENU_MS },
    ],
    until: now => now.location.pathname === "/compose/post",
  };
}

/** X's quote box inside a post: a link-role block holding the quoted author's name. */
const QUOTE_BOX = 'div[role="link"]:has([data-testid="User-Name"])';

/**
 * Opens the post a post quotes. X's quote box carries no link to the quoted post when it has no
 * media, so the command clicks the box, as a person would, and X navigates in page. Done once the
 * URL names another post.
 */
export function openQuote(doc: Document, args: PostArgs | undefined): CommandResult {
  const { article, steps, wait } = reachPost(doc, args?.id, args?.at);
  if (article && !article.querySelector(QUOTE_BOX)) throw new Error("X shows no quote here");
  const id = args!.id as string;
  return {
    steps: [...steps, { op: "click", target: { css: `${postSelector(id)} ${QUOTE_BOX}` }, ...(wait ? { timeoutMs: wait } : {}) }],
    until: now => {
      const named = /\/status\/([0-9]+)/.exec(now.location.pathname)?.[1];
      return named !== undefined && named !== id;
    },
  };
}

/** The key of the last item in the main column. */
const lastKey = (doc: Document) => {
  const items = doc.querySelectorAll(`${MAIN} :is(${ITEMS})`);
  if (items.length) return itemKey(items[items.length - 1]);
  const links = doc.querySelectorAll(`${MAIN} ${TILE_LINK}`);
  const tile = links.length ? links[links.length - 1].closest(TILE) : null;
  return tile ? tileKey(tile) : null;
};

/** X's spinner while it fetches more rows. */
const PROGRESS = `${MAIN} [role="progressbar"]`;

/** True when X's page is scrolled to its end, or fits on one screen. */
const atEnd = (doc: Document) => {
  const page = doc.scrollingElement ?? doc.documentElement;
  return page.scrollTop + page.clientHeight >= page.scrollHeight - 2;
};

/** How long X's page stays at its end with no spinner before the scroll counts as X's end. */
const SETTLED_MS = 1200;

/**
 * Scrolls X's page to the end, which makes X load the next rows. A new last row is the evidence;
 * a page that stays at its end with nothing loading for `SETTLED_MS` after the scroll has nothing
 * more to load right now, and the call ends then instead of at the deadline. It answers
 * `{ done: true }` at once, without scrolling, when there is no row to load after, or when X's page
 * already shows its end with nothing loading, so the call after a settled scroll ends the list.
 */
export function loadMore(doc: Document): CommandResult {
  const before = lastKey(doc);
  if (before === null || (atEnd(doc) && !doc.querySelector(PROGRESS))) return { done: true };
  let settledSince: number | null = null;
  const until = (now: Document) => {
    if (lastKey(now) !== before) return true;
    if (!atEnd(now) || now.querySelector(PROGRESS)) {
      settledSince = null;
      return false;
    }
    settledSince ??= Date.now();
    return Date.now() - settledSince >= SETTLED_MS;
  };
  return { steps: [{ op: "scroll", to: "end" }], until, deadlineMs: 10_000 };
}
