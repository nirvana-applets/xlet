/**
 * Home: X's For you (`HomeTimeline`) and Following (`HomeLatestTimeline`, lately `HomeLatestTimelineQuery`) timelines, as the lists
 * `home-foryou` and `home-following`, and which tab X's page shows as `home-active`. Signed in or
 * out is the session surface's (it receives the same operations).
 */
import { FEEDS } from "../shared/feeds.ts";
import type { HomeTab, Row } from "../shared/types.ts";
import { readTimeline, requestOf } from "./normalize.ts";
import { defineSurface } from "./registry.ts";

const rowKey = (row: Row) => row.post.id;

let active: HomeTab | null = null;

/** The command that picks X's home tab: 0 For you, 1 Following. */
const TABS = '[role="tablist"] [role="tab"]';

export const home = defineSurface({
  name: "home",
  feeds: [
    { name: FEEDS.foryou, persist: true },
    { name: FEEDS.following, persist: true },
    { name: FEEDS.active, shape: "value", persist: true },
  ],
  operations: ["HomeTimeline", "HomeLatestTimeline", "HomeLatestTimelineQuery"],
  receive(op, response, json, ctx) {
    const tab: HomeTab = op.startsWith("HomeLatestTimeline") ? "following" : "foryou";
    const feed = tab === "following" ? FEEDS.following : FEEDS.foryou;
    if (json === null) return ctx.failed(feed);
    const page = readTimeline(json);
    ctx.count(`skipped.${feed}`, page.skipped);
    const way = ctx.lists.accept(feed, undefined, page, requestOf(response.url), rowKey);
    if (way !== "append" && active !== tab) {
      active = tab;
      ctx.feed(FEEDS.active).set(tab);
    }
  },
  commands: {
    homeTab(context, args: { index?: number }) {
      const index = args?.index === 1 ? 1 : 0;
      const selected = (doc: Document) => doc.querySelectorAll(TABS)[index]?.getAttribute("aria-selected") === "true";
      if (selected(context.document)) return { satisfied: true };
      return { steps: [{ op: "click", target: { css: TABS, nth: index } }], until: selected, deadlineMs: 6000 };
    },
  },
});
