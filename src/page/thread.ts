/**
 * A post's conversation (`thread`, keyed by the focal post id): the posts above the focal post, the
 * post and its replies, in X's order, from `TweetDetail`. `TweetResultByRestId`, which X sends first
 * when a post opens, publishes the focal row alone while the key has no rows, so the screen can show
 * the post before its replies arrive.
 *
 * `more` scrolls X's page to its end so X asks for the next replies itself. When X answered with a
 * show-more-replies cursor, X draws its own "Show more replies" control at the end of the column:
 * once that control is in the document, `more` taps it.
 */
import type { CommandSteps, Locator } from "@nirvanacp/sdk/page";
import { FEEDS } from "../shared/feeds.ts";
import { locationOf, validId } from "../shared/links.ts";
import type { Row } from "../shared/types.ts";
import type { Lists, Pinned } from "./lists.ts";
import { arr, at, FOCAL_TEXT_MAX, findInstructions, obj, readPost, readTimeline, requestOf, str, variablesOf, type Page } from "./normalize.ts";
import { defineSurface } from "./registry.ts";

const rowKey = (row: Row) => row.post.id;

const MORE_DEADLINE_MS = 10_000;
/** At the end with no spinner this long: X has nothing more to load right now. */
const SETTLED_MS = 1500;
/** X's cursor cells hold their control as a button. */
const CONTROL_CSS = ':is([data-testid="cellInnerDiv"], li[data-index]) :is([role="button"], button)';
/** X's label for the control when the response did not carry one. */
const SHOW_MORE_TEXT = "Show more replies";
const KEPT_MAX = 40;

/**
 * The thread's trim rule: the focal post and the posts above it are never dropped, so a long
 * conversation loses its oldest loaded replies instead of the post it is about.
 */
function pinnedTo(focal: string): Pinned<Row> {
  let of: readonly Row[] | null = null;
  let at = -1;
  return (_row, index, items) => {
    if (of !== items) { of = items; at = items.findIndex(row => row.post.id === focal); }
    return at >= 0 && index <= at;
  };
}

/** The list engine, kept from the first response so `more` can read the lists. */
let lists: Lists | null = null;
/** Per focal post: the label of X's show-more control, while X's last page offered one. */
const showMore = new Map<string, string>();

/** The label X gives a show-more-threads cursor, such as "Show more replies" or "Show probable spam". */
function showMoreLabel(json: unknown): string | null {
  for (const value of findInstructions(obj(json)?.data ?? json) ?? []) {
    for (const entry of arr(obj(value)?.entries)) {
      const id = str(obj(entry)?.entryId) ?? "";
      if (!id.startsWith("cursor-showmorethreads")) continue;
      const label = str(at(entry, "content.itemContent.displayTreatment.actionText", "content.displayTreatment.actionText"));
      return label?.trim() ? label.trim().slice(0, 80) : SHOW_MORE_TEXT;
    }
  }
  return null;
}

const collapse = (text: string) => text.replace(/\s+/g, " ").trim().toLowerCase();

/** X's show-more control in the document, as a locator, or null while X does not draw it. */
function controlOf(doc: Document, label: string): Locator | null {
  const want = collapse(label);
  const found = [...doc.querySelectorAll(CONTROL_CSS)].some(element => collapse(element.textContent ?? "").includes(want));
  return found ? { css: CONTROL_CSS, text: label, nth: -1 } : null;
}

const atEnd = (doc: Document) => {
  const root = doc.scrollingElement ?? doc.documentElement;
  return root.scrollTop + root.clientHeight >= root.scrollHeight - 2;
};

/** The focal post a response is for: the request's `focalTweetId`, else the page's post. */
function focalOf(url: string, href: string): string | null {
  const focal = variablesOf(url)?.focalTweetId;
  if (validId(focal)) return focal;
  const shown = locationOf(href);
  return shown?.kind === "post" ? shown.id : null;
}

export const thread = defineSurface({
  name: "thread",
  feeds: [
    { name: FEEDS.thread, keyed: true },
  ],
  operations: ["TweetDetail", "TweetResultByRestId"],
  receive(op, response, json, ctx) {
    lists = ctx.lists;
    // X's conversation is the thread's answer; a failed first read of the post alone is not.
    if (json === null) return op === "TweetDetail" ? ctx.failed(FEEDS.thread, focalOf(response.url, ctx.location.href)) : undefined;
    if (op === "TweetResultByRestId") {
      // Only the post X's page opens, and only before its conversation arrived.
      const shown = locationOf(ctx.location.href);
      const post = readPost(at(json, "data.tweetResult.result", "data.tweet_result.result"), FOCAL_TEXT_MAX, true);
      if (!post || shown?.kind !== "post" || shown.id !== post.id) return;
      if ((ctx.lists.peek(FEEDS.thread, post.id)?.items.length ?? 0) > 0) return;
      const page: Page<Row> = { items: [{ post }], top: null, bottom: null, ended: false, clear: false, showMore: null, skipped: 0 };
      ctx.lists.accept(FEEDS.thread, post.id, page, { cursor: null, known: true }, rowKey, "replace");
      return;
    }
    const focal = focalOf(response.url, ctx.location.href);
    if (!focal) { ctx.count("dropped.thread"); return; }
    const page = readTimeline(json, { focal });
    ctx.count("skipped.thread", page.skipped);
    const request = requestOf(response.url);
    // A first page replaces what the list held, such as the focal row alone.
    ctx.lists.accept(FEEDS.thread, focal, page, request, rowKey, request.cursor ? undefined : "replace", pinnedTo(focal));
    const label = showMoreLabel(json);
    if (label) showMore.set(focal, label);
    else showMore.delete(focal);
    if (showMore.size > KEPT_MAX) showMore.delete(showMore.keys().next().value!);
  },
  more(args, context) {
    const key = args.key;
    const list = key && lists ? lists.peek<Row>(FEEDS.thread, key) : undefined;
    if (!key || !lists || !list) return { satisfied: true };
    const label = showMore.get(key) ?? null;
    const control = label ? controlOf(context.document, label) : null;
    if (list.ended && !control) return { satisfied: true };
    const before = list.appended;
    lists.expectMore(FEEDS.thread, key);
    if (control) {
      const tap: CommandSteps = {
        steps: [{ op: "click", target: control, timeoutMs: 2000 }],
        until: () => list.appended > before,
        deadlineMs: MORE_DEADLINE_MS,
      };
      return tap;
    }
    let still = 0;
    const scroll: CommandSteps = {
      steps: [{ op: "scroll", to: "end" }],
      until: doc => {
        if (list.appended > before) return true;
        // X drew its show-more control: this `more` ends, and the next one taps it.
        if (label && controlOf(doc, label)) return true;
        const spinning = doc.querySelector('[role="progressbar"]') !== null;
        if (!atEnd(doc) || spinning) { still = 0; return false; }
        if (!still) still = Date.now();
        return Date.now() - still >= SETTLED_MS;
      },
      deadlineMs: MORE_DEADLINE_MS,
    };
    return scroll;
  },
});
