/**
 * Search: Top, Latest and Media results (`search`, keyed `<product>:<normQuery(rawQuery)>`) and
 * People (`search-people`, keyed by the normalised query), from X's `SearchTimeline`, lately
 * `SearchByRawQuery`. The key comes
 * from the request's `rawQuery` and `product`; when the request carries no variables, from the
 * page's own search or hashtag URL. A hashtag page's Top results always go under the hashtag key
 * the screen computes, whatever spelling of the tag X sends as `rawQuery`.
 */
import { FEEDS, normQuery, productOf, searchKey } from "../shared/feeds.ts";
import { locationOf } from "../shared/links.ts";
import type { Person, Row, SearchProduct } from "../shared/types.ts";
import { at, obj, readInstructions, readPerson, readTimeline, requestOf, str, type Json, type Page } from "./normalize.ts";
import { defineSurface, type SurfaceContext } from "./registry.ts";
import type { CommandSteps } from "@nirvanacp/sdk/page";

/** Set on the result tab `searchTab` clicks. */
const TAB_MARK = "data-hacklet-search-tab";
const TAB_MS = 3000;

const PRODUCTS = new Set<string>(["Top", "Latest", "Media", "People"]);

const rowKey = (row: Row) => row.post.id;
const personKey = (person: Person) => person.id || person.handle.toLowerCase();

/** The search a response answers: its product and feed key, or null when it cannot be told. */
function searchOf(vars: Json | null, ctx: SurfaceContext): { product: SearchProduct; key: string } | null {
  const shown = locationOf(ctx.location.href);
  let query = str(vars?.rawQuery);
  let product = str(vars?.product);
  if (query === null) {
    if (shown?.kind === "search") { query = shown.query; product = productOf(shown.product); }
    else if (shown?.kind === "hashtag") { query = `#${shown.tag}`; product = "Top"; }
    else return null;
  }
  // A request that names its query but not its product answers the shown search's product.
  if (product === null) product = shown?.kind === "search" ? productOf(shown.product) : "Top";
  if (!product || !PRODUCTS.has(product) || !normQuery(query)) return null;
  const p = product as SearchProduct;
  if (p === "People") return { product: p, key: normQuery(query) };
  if (shown?.kind === "hashtag" && p === "Top" && normQuery(query).replace(/^#/, "") === normQuery(shown.tag).replace(/^#/, "")) {
    return { product: p, key: searchKey({ hashtag: shown.tag }) };
  }
  return { product: p, key: searchKey({ query, product: p }) };
}

/** A `TimelineUser` item as a person. */
const readUserItem = (content: Json): Person | null => {
  const user = obj(at(content, "itemContent.user_results.result", "content.user_results.result", "user_results.result"));
  return user ? readPerson(user) : null;
};

/**
 * Merges a page into its list. A first page that brings nothing to an empty list is X's "no
 * results": the list is published complete, so the screen shows its empty state.
 */
function accept<T>(ctx: SurfaceContext, feed: string, key: string, page: Page<T>, url: string, keyOf: (item: T) => string) {
  ctx.count(`skipped.${feed}`, page.skipped);
  const way = ctx.lists.accept(feed, key, page, requestOf(url), keyOf);
  const list = ctx.lists.get(feed, key);
  if (way !== "append" && page.items.length === 0 && list.items.length === 0 && !list.ended) {
    list.ended = true;
    ctx.feed(feed, key).publish([], { complete: true });
  }
}

export const search = defineSurface({
  name: "search",
  feeds: [
    { name: FEEDS.search, keyed: true },
    { name: FEEDS.searchPeople, keyed: true },
  ],
  operations: ["SearchTimeline", "SearchByRawQuery"],
  commands: {
    /**
     * Shows the search `url` by clicking X's own result tab, inside the document, when X's page
     * shows the same query on another tab: X then asks for the results as it does for a person's
     * tap. Returns `{ clicked: false }` when there is no such tab to click, and the caller loads
     * the URL instead.
     */
    searchTab(context, args: { url?: string }) {
      const doc = context.document;
      let want: URL;
      try { want = new URL(String(args?.url)); } catch { return { clicked: false }; }
      const here = new URL(doc.location.href);
      const query = (url: URL) => normQuery(url.searchParams.get("q") ?? "");
      if (here.pathname !== "/search" || want.pathname !== "/search" || !query(want) || query(here) !== query(want)) return { clicked: false };
      const product = productOf(want.searchParams.get("f"));
      const tabs = [...doc.querySelectorAll<HTMLAnchorElement>('[role="tablist"] a[role="tab"][href^="/search?"]')]
        .filter(tab => productOf(new URL(tab.href, here).searchParams.get("f")) === product);
      if (tabs.length !== 1 || tabs[0].getAttribute("aria-selected") === "true") return { clicked: false };
      for (const marked of doc.querySelectorAll(`[${TAB_MARK}]`)) marked.removeAttribute(TAB_MARK);
      tabs[0].setAttribute(TAB_MARK, "");
      return {
        steps: [{ op: "click", target: { css: `[${TAB_MARK}]`, strict: true } }],
        until: (now: Document) => now.querySelector(`[${TAB_MARK}]`)?.getAttribute("aria-selected") === "true",
        deadlineMs: TAB_MS,
      } satisfies CommandSteps;
    },
  },
  receive(_op, response, json, ctx) {
    const found = searchOf(requestOf(response.url).vars, ctx);
    if (json === null) return found ? ctx.failed(found.product === "People" ? FEEDS.searchPeople : FEEDS.search, found.key) : undefined;
    if (!found) { ctx.count("dropped.search"); return; }
    if (found.product === "People") {
      accept(ctx, FEEDS.searchPeople, found.key, readInstructions(json, readUserItem, personKey), response.url, personKey);
    } else {
      accept(ctx, FEEDS.search, found.key, readTimeline(json), response.url, rowKey);
    }
  },
});
