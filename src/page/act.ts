import { actionAccount } from "./account.ts";
/**
 * The write command `act({ postId, handle, action, on, dryRun? })`: like, repost, bookmark or
 * quote one post by clicking X's own control in this document, never by a request of its own. The
 * data layer (`src/data/actions.ts`) picks the context: `primary` when it shows the post, else the
 * lazy context `act` navigated to the post; quote always runs in `primary`.
 *
 * It fails closed. The control is clicked only when exactly one article proves, by its own
 * links, that it is `postId`, when a selector built from the id resolves to that article alone,
 * and when exactly one control of that article matches; the click then selects that control by a
 * mark set on it alone. A write then waits for X's tapped response
 * (`mutations.ts`); `actResult` hands that record to the caller.
 *
 * A menu X left open (a repost menu that opened late) would take the next click: `act` then
 * answers `busy` and clicks nothing, and `dismissMenu` closes it with Escape.
 *
 * `dryRun: true` locates the control and reports what it would click and the state it shows, and
 * clicks nothing. Its report holds ids, selectors, counts and states, never page text.
 */
import type { CommandSteps } from "hacklet/sdk/page";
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
  /** How the control was told apart (`like:label`, `like:testid:like`) and how many labels matched. */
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

/** How long the repost menu may take to open. */
const MENU_MS = 3000;
/** How long a write waits for X's response; past it the outcome is unknown. */
export const WRITE_MS = 8000;
const QUOTE_MS = 6000;
const COMPOSE = "/compose/post";
/** Set on the one control a write clicks, so the click reaches the element that was proven. */
const MARK = "data-hacklet-act";

/**
 * How a control is told apart, in X's newer web app and its earlier one. The newer app has no
 * test ids: each control is a button whose label ends with the action ("12 Likes. Like",
 * "Liked", "Remove bookmark") and whose `aria-pressed` holds the state. The earlier app's test
 * ids (`like` shown while off, `unlike` while on) are still read. `index` is the control's place
 * among the article's pressable buttons (Repost, Like, Bookmark). The label and the place must both
 * name the control: a label that is not recognised, as in another interface language, or a bar in
 * another order finds no control, so the write answers `no-control` and clicks nothing.
 */
interface Control { index: number; label: RegExp; on: string; off: string }
const CONTROLS: Record<Exclude<ActAction, "quote">, Control> = {
  repost: { index: 0, label: /^(repost|reposted|undo repost|retweet|retweeted|undo retweet)$/, on: "retweet", off: "unretweet" },
  like: { index: 1, label: /^(like|liked|unlike)$/, on: "like", off: "unlike" },
  bookmark: { index: 2, label: /^(bookmark|bookmarked|remove bookmark|remove from bookmarks)$/, on: "bookmark", off: "removeBookmark" },
};
const PRESSABLE = 3;
/** The repost menu's items: the newer app's by their text, the earlier one's test ids hold the same text. */
const MENU_ITEM = '[role="menu"] [role="menuitem"]';
const CONFIRM = { on: "Repost", off: "Undo repost" };
const QUOTE_TEXT = "Quote";
const MENU = '[role="menu"]';
/** How long Escape may take to close an open menu. */
const DISMISS_MS = 1500;

/**
 * An element belongs to the article itself: no other article (a quoted post) and no link box
 * (the earlier app's quote box) lies between them. The newer app wraps each timeline post in a
 * link box outside its article, which does not count.
 */
function own(element: Element, article: Element): boolean {
  for (let node = element.parentElement; node && node !== article; node = node.parentElement) {
    if (node.tagName === "ARTICLE" || node.getAttribute("role") === "link") return false;
  }
  return element.closest("article") === article;
}
const owned = (article: Element, selector: string) => [...article.querySelectorAll(selector)].filter(element => own(element, article));

/** The post id of a link `/<handle>/status/<id>`, or of its analytics, quotes or media page; else null. */
function permalinkId(href: string | null): string | null {
  if (!href) return null;
  try {
    const match = /^\/[A-Za-z0-9_]{1,15}\/status\/([0-9]{1,25})(?:\/(?:analytics|quotes|photo\/\d|video\/\d))?$/.exec(new URL(href, "https://x.com").pathname);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

/** The link box the newer app wraps a timeline post in, outside its article and any other. */
const wrapperOf = (article: Element) => {
  const box = article.parentElement?.closest('[role="link"][data-href]') ?? null;
  return box && !box.closest("article") ? box : null;
};

/**
 * The id an article proves it shows: its link box's address, and its own links to the post's
 * page, its analytics or its media (the earlier app: its permalinks around a time). Every one
 * must name the same post; with none, it proves nothing.
 */
function identityOf(article: Element): string | null {
  const wrapper = wrapperOf(article);
  const ids = [
    ...(wrapper ? [permalinkId(wrapper.getAttribute("data-href"))] : []),
    ...owned(article, 'a[href*="/status/"]').map(link => permalinkId(link.getAttribute("href"))),
  ];
  const first = ids[0];
  return first && ids.every(id => id === first) ? first : null;
}

/** The one article in `doc` that proves it shows post `id`, or null when none or several do. */
export function articleOf(doc: Document, id: string): Element | null {
  const proven = [...doc.querySelectorAll("article")].filter(article => identityOf(article) === id);
  return proven.length === 1 ? proven[0] : null;
}

/** The elements inside `article` that belong to it, not to a post it quotes. */
export const ownOf = owned;

/**
 * A selector that reaches the article of post `id` and not one quoting it: the newer app's
 * timeline post by its link box, or a post outside any link box (a post's own page) by its own
 * permalink. Checked against the proven article before anything is clicked.
 */
export function postSelector(id: string): string {
  const link = `:is(a[href$="/status/${id}"], a[href$="/status/${id}/analytics"])`;
  const box = `[role="link"]:is([data-href$="/status/${id}"], [data-href*="/status/${id}?"]):not(article *)`;
  return `${box} article:not(article article), article:not([role="link"] article):has(${link}:not([role="link"] a))`;
}

/** The last sentence of a control's label, in lower case: "12 Likes. Like" gives "like". */
const actionOf = (element: Element) => (element.getAttribute("aria-label") ?? "").split(".").map(part => part.trim()).filter(Boolean).pop()?.toLowerCase() ?? "";

interface Found { element: Element | null; state: ActState; how: string; count: number }

/**
 * The article's own control for `action`, and the state it shows. Exported for the tests.
 * `element` is null unless one control is proven: one test id of the earlier app, or one
 * pressable button whose label names the action and which sits at the action's place.
 */
export function controlOf(article: Element, action: Exclude<ActAction, "quote">): Found {
  const spec = CONTROLS[action];
  // The earlier app: a test id per state.
  const shownOff = owned(article, `[data-testid="${spec.on}"]`);
  const shownOn = owned(article, `[data-testid="${spec.off}"]`);
  if (shownOff.length + shownOn.length > 0) {
    const all = [...shownOff, ...shownOn];
    const state: ActState = shownOn.length && !shownOff.length ? "on" : shownOff.length && !shownOn.length ? "off" : "unknown";
    return { element: all.length === 1 ? all[0] : null, state, how: `testid:${state === "on" ? spec.off : spec.on}`, count: all.length };
  }
  // The newer app: a pressable button, by its label, at its place among the pressable buttons.
  // Both must agree; a place alone says nothing about what the button does.
  const pressable = owned(article, "button[aria-pressed], [role=\"button\"][aria-pressed]");
  const labelled = pressable.filter(element => spec.label.test(actionOf(element)));
  const placed = pressable.length === PRESSABLE ? pressable[spec.index] : null;
  const element = labelled.length === 1 && placed === labelled[0] ? labelled[0] : null;
  const pressed = element?.getAttribute("aria-pressed");
  const state: ActState = pressed === "true" ? "on" : pressed === "false" ? "off" : "unknown";
  return { element, state, how: "label", count: labelled.length };
}

/**
 * What the control must still show when the click runs: the state the write turns away from. A
 * control that changed between the proof and the click (X's own late update) is then not clicked.
 */
function preState(control: Element, action: Exclude<ActAction, "quote">, on: boolean): string {
  if (control.hasAttribute("aria-pressed")) return `[aria-pressed="${on ? "false" : "true"}"]`;
  const spec = CONTROLS[action];
  return `[data-testid="${on ? spec.on : spec.off}"]`;
}

/** Removes the click mark from `doc`, or only the mark `mark` when given. */
function clearMark(doc: Document, mark?: string) {
  const selector = mark ? `[${MARK}="${mark}"]` : `[${MARK}]`;
  for (const marked of doc.querySelectorAll(selector)) marked.removeAttribute(MARK);
}

interface Located {
  report: ActReport;
  article: Element | null;
  control: Element | null;
}

/** Finds the post and proves it, without changing anything. */
function locate(doc: Document, postId: string, action: ActAction, on: boolean, dryRun: boolean): Located {
  const articles = [...doc.querySelectorAll("article")];
  const proven = articles.filter(article => identityOf(article) === postId);
  const selector = postSelector(postId);
  let candidates: Element[] = [];
  try { candidates = [...doc.querySelectorAll(selector)]; } catch { /* `:has` unsupported: candidates stay empty and the proof fails. */ }
  const report: ActReport = {
    dryRun, status: "not-found", postId, action, on, path: doc.location?.pathname ?? "",
    found: proven.length > 0, matched: false, articles: articles.length, proven: proven.length, candidates: candidates.length,
    selector, control: null, controls: 0, state: "unknown", actionable: false, wouldClick: [],
  };
  const none = { article: null, control: null };
  if (!proven.length) return { report: { ...report, reason: "no article here proves it is this post" }, ...none };
  if (proven.length > 1) return { report: { ...report, status: "ambiguous", reason: "several articles prove they are this post" }, ...none };
  const article = proven[0];
  if (candidates.length !== 1 || candidates[0] !== article) {
    const status: ActStatus = candidates.length > 1 ? "ambiguous" : "unproven";
    return { report: { ...report, status, reason: "the click selector does not resolve to the proven article alone" }, ...none };
  }
  report.matched = true;
  const found = controlOf(article, action === "quote" ? "repost" : action);
  report.state = found.state;
  report.control = `${action === "quote" ? "repost" : action}:${found.how}`;
  report.controls = found.count;
  if (action !== "quote" && found.element && report.state === (on ? "on" : "off")) {
    return { report: { ...report, status: "satisfied" }, article, control: null };
  }
  if (!found.element || found.state === "unknown") {
    return { report: { ...report, status: "no-control", reason: found.count > 1 ? "the control is not unique to this post" : "the post shows no control for this here" }, ...none };
  }
  const menu = action === "quote" ? QUOTE_TEXT : action === "repost" ? (on ? CONFIRM.on : CONFIRM.off) : null;
  const wanted = action === "quote" ? "" : preState(found.element, action, on);
  report.wouldClick = [`[${MARK}]${wanted}`, ...(menu ? [`${MENU_ITEM} "${menu}"`] : [])];
  report.actionable = true;
  report.status = "would-click";
  return { report, article, control: found.element };
}

let tokens = 0;

interface ActArgs { account?: unknown; postId?: unknown; handle?: unknown; action?: unknown; on?: unknown; dryRun?: unknown; token?: unknown }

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
     * control and wait for X's response. The submission identifies the attempt and `actResult` reads it back.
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
      const sameAccount = () => typeof args.account === "string" && actionAccount(doc) === args.account;
      if (!dryRun && !sameAccount()) throw new Error("Account is unavailable or changed");
      if (!dryRun && doc.querySelector(MENU)) {
        return {
          dryRun, status: "busy", postId, action, on, path: doc.location?.pathname ?? "", found: false, matched: false,
          articles: 0, proven: 0, candidates: 0, selector: null, control: null, controls: 0, state: "unknown", actionable: false, wouldClick: [],
          reason: "a menu is open",
        } satisfies ActReport;
      }
      const { report, control, article } = locate(doc, postId, action, on, dryRun);
      if (dryRun || report.status !== "would-click" || !control) return report;
      // The one proven control, and nothing else, carries the mark the click selects. The click
      // also needs the state the write turns away from, so a control X changed since is not clicked.
      clearMark(doc);
      const mark = `act.${tokens + 1}`;
      control.setAttribute(MARK, mark);
      const wanted = action === "quote" ? "" : preState(control, action, on);
      const first = { css: `[${MARK}="${mark}"]${wanted}`, strict: true };
      const menuItem = (text: string) => ({ css: MENU_ITEM, text, exact: true, strict: true });
      // The mark leaves X's page once the write ends, whichever way: the evidence below removes it
      // in a `finally`, `actResult` and the next write remove it too, and a timer past the
      // deadline removes it when the agent stopped asking.
      const settled = (done: (now: Document) => boolean) => (now: Document) => {
        let ended = true;
        try {
          ended = done(now);
          return ended;
        } finally {
          if (ended) clearMark(now, mark);
        }
      };
      const guard = (target: Element | null, completed: number) => {
        if (!sameAccount() || !article || articleOf(doc, postId) !== article || !control.isConnected) return false;
        if (!completed) return target === control && locate(doc, postId, action, on, true).control === control;
        const menu = target?.closest(MENU);
        if (!menu || !target?.matches(MENU_ITEM) || doc.querySelectorAll(MENU).length !== 1 ||
            control.getAttribute(MARK) !== mark || control.getAttribute("aria-expanded") === "false") return false;
        // A portal can be replaced by another post's identical menu while the click waits.
        // Require an explicit ownership relation or a menu inside the proven trigger.
        if (!article.contains(control) || control.closest("article") !== article) return false;
        const ids = (element: Element, attr: string) => (element.getAttribute(attr) ?? "").split(/\s+/).filter(Boolean);
        const labels = ids(menu, "aria-labelledby");
        const controls = ids(control, "aria-controls");
        if (labels.length && (labels.length !== 1 || labels[0] !== control.id)) return false;
        if (controls.length && (controls.length !== 1 || controls[0] !== menu.id)) return false;
        if (menu.id) {
          const owners = [...doc.querySelectorAll("[aria-controls]")].filter(el => ids(el, "aria-controls").includes(menu.id));
          if (owners.some(el => el !== control)) return false;
        }
        if (menu.id || control.id) {
          const named = [...doc.querySelectorAll("[id]")];
          if (menu.id && named.filter(el => el.id === menu.id).length !== 1) return false;
          if (control.id && named.filter(el => el.id === control.id).length !== 1) return false;
        }
        return control.contains(menu) || labels.length === 1 ||
          (controls.length === 1 && control.getAttribute("aria-expanded") === "true");
      };
      const deadline = action === "quote" ? QUOTE_MS : WRITE_MS;
      setTimeout(() => clearMark(doc, mark), deadline + MENU_MS);
      if (action === "quote") {
        // The quote takes a number too, so its timer never removes a later write's mark.
        tokens += 1;
        return {
          steps: [
            { op: "click", target: first },
            { op: "click", target: menuItem(QUOTE_TEXT), timeoutMs: MENU_MS },
          ],
          guard,
          until: settled(now => now.location?.pathname === COMPOSE),
          deadlineMs: QUOTE_MS,
        } satisfies CommandSteps;
      }
      tokens++;
      if (typeof args.token !== "string" || !args.token) throw new Error("Missing submission");
      const token = args.token;
      return {
        steps: [
          { op: "click", target: first },
          ...(action === "repost" ? [{ op: "click" as const, target: menuItem(on ? CONFIRM.on : CONFIRM.off), timeoutMs: MENU_MS }] : []),
        ],
        guard: (target, completed) => {
          if (!guard(target, completed)) return false;
          // An unrelated reply while waiting for a menu cannot settle its confirm.
          if (action !== "repost" || completed === 1) {
            expect({ token, postId, action: action as MutationAction, on });
          }
          return true;
        },
        until: settled(() => sameAccount() && resultOf(token) !== null),
        deadlineMs: WRITE_MS,
      } satisfies CommandSteps;
    },
    /**
     * Dry-runs every action on the first `limit` posts this document shows (not the posts they
     * quote), or on the post `id` alone, and clicks nothing:
     * how Self-test checks that writes would find their controls. Returns statuses, never text.
     */
    locateFirst(context, args: { limit?: number; id?: string }) {
      const doc = context.document;
      const limit = Math.min(Math.max(Number(args?.limit) || 5, 1), 20);
      const ids = validId(args?.id) ? [args.id] : [...new Set([...doc.querySelectorAll("article")].filter(article => !article.parentElement?.closest("article")).map(identityOf).filter((id): id is string => id !== null))].slice(0, limit);
      return {
        path: doc.location?.pathname ?? "",
        ids,
        posts: ids.map(postId => Object.fromEntries(ACTIONS.map(action => {
          const { report } = locate(doc, postId, action, true, true);
          return [action, { status: report.status, state: report.state, control: report.control, proven: report.proven, candidates: report.candidates }];
        }))),
      };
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
    actResult(context, args: ActArgs) {
      const token = typeof args.token === "string" ? args.token : "";
      if (!token || actionAccount(context.document) !== args.account) return { mutation: null };
      return { token, mutation: resultOf(token) };
    },
  },
});
