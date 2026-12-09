/**
 * The write command `act({ postId, handle, action, on, dryRun? })`: like, repost, bookmark or
 * quote one post by clicking X's own control in this document, never by a request of its own. The
 * data layer (`src/data/actions.ts`) picks the context: `primary` when it shows the post, else the
 * lazy context `act` navigated to the post; quote always runs in `primary`.
 *
 * It fails closed. The control is clicked only when exactly one article proves, by its own
 * permalinks, that it is `postId`, when the selector the click uses resolves to that article alone,
 * and when exactly one control of that article matches. A write then waits for X's tapped response
 * (`mutations.ts`); `actResult` hands that record to the caller.
 *
 * A menu X left open (a repost menu that opened late) would take the next click: `act` then
 * answers `busy` and clicks nothing, and `dismissMenu` closes it with Escape.
 *
 * `dryRun: true` locates the control and reports what it would click and the state it shows, and
 * clicks nothing. Its report holds ids, selectors, counts and states, never page text.
 */
import type { CommandSteps } from "@nirvanacp/sdk/page";
import { validId } from "../shared/links.ts";
import type { MutationAction } from "../shared/types.ts";
import { expect, resultOf } from "./mutations.ts";
import { defineSurface } from "./registry.ts";

export type ActAction = "like" | "repost" | "bookmark" | "quote";

/** What a located control shows: `on` (liked, reposted, saved), `off`, or `unknown`. */
export type ActState = "on" | "off" | "unknown";

export type ActStatus =
  | "would-click" // dry run: every proof held
  | "satisfied" // the post already shows the wanted state; nothing to click
  | "not-found" // no article here proves it is the post
  | "ambiguous" // more than one article proves it, or the click selector reaches another one
  | "unproven" // the click selector does not resolve to the proven article
  | "no-control" // the article shows no control for this action
  | "busy" // a menu is open: `dismissMenu` closes it first
  | "bad-args";

/** What `act` returns as a value (it returns steps when it clicks). */
export interface ActReport {
  dryRun: boolean;
  status: ActStatus;
  postId: string | null;
  action: string | null;
  on: boolean | null;
  /** The document's path, to tell which page answered. */
  path: string;
  /** An article proves it is the post. */
  found: boolean;
  /** Exactly one article proves it and the click selector resolves to that one. */
  matched: boolean;
  /** Articles in the document, and how many prove they are the post. */
  articles: number;
  proven: number;
  /** Articles the click selector resolves to. */
  candidates: number;
  /** The article selector the clicks are scoped to. */
  selector: string | null;
  /** The control's test id and how many of the article's own controls match it. */
  control: string | null;
  controls: number;
  /** What the post shows now. */
  state: ActState;
  /** A click would change the state. */
  actionable: boolean;
  /** The selectors the clicks would use, in order. */
  wouldClick: string[];
  /** Why it would not click, for the failures. */
  reason?: string;
}

const POST = 'article[data-testid="tweet"]';
/** How long the repost menu may take to open. */
const MENU_MS = 3000;
/** How long a write waits for X's response; past it the outcome is unknown. */
export const WRITE_MS = 8000;
const QUOTE_MS = 6000;
const COMPOSE = "/compose/post";

interface Controls { on: string; off: string; confirm?: { on: string; off: string } }

/** X's test ids: `on` is the control that turns the state on, `off` the one shown while it is on. */
const CONTROLS: Record<Exclude<ActAction, "quote">, Controls> = {
  like: { on: "like", off: "unlike" },
  repost: { on: "retweet", off: "unretweet", confirm: { on: "retweetConfirm", off: "unretweetConfirm" } },
  bookmark: { on: "bookmark", off: "removeBookmark" },
};
const QUOTE_ITEM = '[role="menu"] a[role="menuitem"][href="/compose/post"]';
const MENU = '[role="menu"]';
/** How long Escape may take to close an open menu. */
const DISMISS_MS = 1500;

/** An element belongs to the article itself, not to a post it quotes. */
const own = (element: Element, article: Element) =>
  element.closest(POST) === article && !element.parentElement?.closest('div[role="link"]');
const owned = (article: Element, selector: string) => [...article.querySelectorAll(selector)].filter(element => own(element, article));

/** The post id of a permalink `/<handle>/status/<id>`, or null. */
function permalinkId(href: string | null): string | null {
  if (!href) return null;
  try {
    const match = /^\/[A-Za-z0-9_]{1,15}\/status\/([0-9]{1,25})$/.exec(new URL(href, "https://x.com").pathname);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

/** The id an article proves it shows: its own permalinks around a time, which must all agree. */
function identityOf(article: Element): string | null {
  const ids = owned(article, "a[href]").filter(link => link.querySelector("time")).map(link => permalinkId(link.getAttribute("href")));
  const first = ids[0];
  return first && ids.every(id => id === first) ? first : null;
}

/** The article that links the post `id` around its time and does not only quote it. */
export function postSelector(id: string): string {
  const permalink = `a[href$="/status/${id}"] time`;
  return `${POST}:has(${permalink}):not(:has(div[role="link"] ${permalink}))`;
}

interface Located {
  report: ActReport;
  article: Element | null;
}

/** Finds the post and proves it, without changing anything. */
function locate(doc: Document, postId: string, action: ActAction, on: boolean, dryRun: boolean): Located {
  const articles = [...doc.querySelectorAll(POST)];
  const proven = articles.filter(article => identityOf(article) === postId);
  const selector = postSelector(postId);
  let candidates: Element[] = [];
  try { candidates = [...doc.querySelectorAll(selector)]; } catch { /* `:has` unsupported: candidates stay empty and the proof fails. */ }
  const report: ActReport = {
    dryRun, status: "not-found", postId, action, on, path: doc.location?.pathname ?? "",
    found: proven.length > 0, matched: false, articles: articles.length, proven: proven.length, candidates: candidates.length,
    selector, control: null, controls: 0, state: "unknown", actionable: false, wouldClick: [],
  };
  if (!proven.length) return { report: { ...report, reason: "no article here proves it is this post" }, article: null };
  if (proven.length > 1) return { report: { ...report, status: "ambiguous", reason: "several articles prove they are this post" }, article: null };
  const article = proven[0];
  if (candidates.length !== 1 || candidates[0] !== article) {
    const status: ActStatus = candidates.length > 1 ? "ambiguous" : "unproven";
    return { report: { ...report, status, reason: "the click selector does not resolve to the proven article alone" }, article: null };
  }
  report.matched = true;
  const controls = CONTROLS[action === "quote" ? "repost" : action];
  const showsOn = owned(article, `[data-testid="${controls.off}"]`).length;
  const showsOff = owned(article, `[data-testid="${controls.on}"]`).length;
  report.state = showsOn && !showsOff ? "on" : showsOff && !showsOn ? "off" : "unknown";
  const testId = action === "quote" ? (report.state === "on" ? controls.off : controls.on) : on ? controls.on : controls.off;
  if (action !== "quote" && report.state === (on ? "on" : "off")) {
    return { report: { ...report, status: "satisfied", control: on ? controls.off : controls.on, controls: on ? showsOn : showsOff }, article };
  }
  const mine = owned(article, `[data-testid="${testId}"]`);
  const clickCss = `${selector} [data-testid="${testId}"]`;
  let reach: Element[] = [];
  try { reach = [...doc.querySelectorAll(clickCss)]; } catch { /* as above */ }
  report.control = testId;
  report.controls = mine.length;
  if (mine.length !== 1 || reach.length !== 1 || reach[0] !== mine[0]) {
    return { report: { ...report, status: "no-control", reason: mine.length ? "the control is not unique to this post" : "the post shows no control for this here" }, article: null };
  }
  const confirm = controls.confirm && action !== "quote" ? (on ? controls.confirm.on : controls.confirm.off) : null;
  report.wouldClick = [clickCss, ...(action === "quote" ? [QUOTE_ITEM] : confirm ? [`[role="menu"] [data-testid="${confirm}"]`] : [])];
  report.actionable = true;
  report.status = "would-click";
  return { report, article };
}

let tokens = 0;

interface ActArgs { postId?: unknown; handle?: unknown; action?: unknown; on?: unknown; dryRun?: unknown; token?: unknown }

const ACTIONS: readonly ActAction[] = ["like", "repost", "bookmark", "quote"];

export const act = defineSurface({
  name: "act",
  feeds: [],
  operations: [],
  receive() {
    // Publishes nothing: the confirming responses are the mutations surface's.
  },
  commands: {
    /**
     * Returns an `ActReport` (a dry run, a refusal, or `satisfied`), or the steps that click the
     * control and wait for X's response. The steps' token is `act.<n>`; `actResult` reads it back.
     */
    act(context, args: ActArgs) {
      const doc = context.document;
      const action = ACTIONS.find(candidate => candidate === args?.action) ?? null;
      const postId = validId(args?.postId) ? args.postId : null;
      const dryRun = args?.dryRun === true;
      const on = typeof args?.on === "boolean" ? args.on : action === "quote" ? true : null;
      if (!action || !postId || on === null) {
        return {
          dryRun, status: "bad-args", postId, action, on, path: doc.location?.pathname ?? "", found: false, matched: false,
          articles: 0, proven: 0, candidates: 0, selector: null, control: null, controls: 0, state: "unknown", actionable: false, wouldClick: [],
          reason: "needs a post id, an action and a boolean on",
        } satisfies ActReport;
      }
      if (!dryRun && doc.querySelector(MENU)) {
        return {
          dryRun, status: "busy", postId, action, on, path: doc.location?.pathname ?? "", found: false, matched: false,
          articles: 0, proven: 0, candidates: 0, selector: null, control: null, controls: 0, state: "unknown", actionable: false, wouldClick: [],
          reason: "a menu is open",
        } satisfies ActReport;
      }
      const { report } = locate(doc, postId, action, on, dryRun);
      if (dryRun || report.status !== "would-click") return report;
      const [first, second] = report.wouldClick;
      if (action === "quote") {
        return {
          steps: [
            { op: "click", target: { css: first, strict: true } },
            { op: "click", target: { css: second, strict: true }, timeoutMs: MENU_MS },
          ],
          until: (now: Document) => now.location?.pathname === COMPOSE,
          deadlineMs: QUOTE_MS,
        } satisfies CommandSteps;
      }
      const token = `act.${++tokens}`;
      expect({ token, postId, action: action as MutationAction, on });
      return {
        steps: [
          { op: "click", target: { css: first, strict: true } },
          ...(second ? [{ op: "click" as const, target: { css: second, strict: true }, timeoutMs: MENU_MS }] : []),
        ],
        until: () => resultOf(token) !== null,
        deadlineMs: WRITE_MS,
      } satisfies CommandSteps;
    },
    /** Closes a menu left open with Escape; satisfied when none is open. */
    dismissMenu(context) {
      if (!context.document.querySelector(MENU)) return { satisfied: true };
      return {
        steps: [{ op: "press", key: "Escape" }],
        until: (now: Document) => !now.querySelector(MENU),
        deadlineMs: DISMISS_MS,
      } satisfies CommandSteps;
    },
    /** The tapped response that answered the last write `act` started, or null. */
    actResult(_context, _args: ActArgs) {
      return { token: currentToken(), mutation: tokens ? resultOf(currentToken()) : null };
    },
  },
});

const currentToken = () => `act.${tokens}`;
