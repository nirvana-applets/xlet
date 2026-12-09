/**
 * Explore's trends (`trends`, keys `t:<name lower case>`, always complete) from X's `ExplorePage`,
 * and from `GenericTimelineById` only while the page's location is under `/explore`, where it
 * carries the trending tab; elsewhere that operation carries other timelines. Trends sit in
 * entries, modules and module additions alike, so every `TimelineTrend` item of a response is
 * read, in order. Each operation's last trends are kept, and the feed is their union, the
 * `ExplorePage` ones first. Stories, people and posts on Explore are not read.
 *
 * A trend's `query` is what a tap searches: the search parameter of the trend's own URL when it
 * parses, else its name. Trend rows carry no link on X's page, so the screen navigates to the
 * search itself.
 */
import { FEEDS } from "../shared/feeds.ts";
import type { Trend } from "../shared/types.ts";
import { arr, at, num, obj, str, type Json } from "./normalize.ts";
import { defineSurface } from "./registry.ts";

const TRENDS_MAX = 60;
const TEXT_MAX = 200;
const DEPTH_MAX = 40;

/** Each operation's last trends. */
const latest = new Map<string, Trend[]>();

/** Every `TimelineTrend` item in a response, in document order. */
function trendItems(node: unknown, out: Json[], depth = 0): Json[] {
  if (depth > DEPTH_MAX || out.length >= TRENDS_MAX * 2) return out;
  if (Array.isArray(node)) {
    for (const value of node) trendItems(value, out, depth + 1);
    return out;
  }
  const o = obj(node);
  if (!o) return out;
  if (str(o.itemType) === "TimelineTrend" || str(o.__typename) === "TimelineTrend") {
    out.push(o);
    return out;
  }
  for (const value of Object.values(o)) if (value !== null && typeof value === "object") trendItems(value, out, depth + 1);
  return out;
}

/** The search of a trend's URL (`twitter://search/?query=…` or `/search?q=…`), or null. */
function queryOf(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.replace(/^twitter:\/\//, "https://x.com/"), "https://x.com");
    const query = (parsed.searchParams.get("q") ?? parsed.searchParams.get("query"))?.trim();
    return query ? query.slice(0, 500) : null;
  } catch {
    return null;
  }
}

const clip = (value: unknown) => (str(value) ?? "").trim().slice(0, TEXT_MAX);

function readTrend(item: Json): Trend | null {
  const name = clip(item.name);
  if (!name) return null;
  const rank = num(item.rank);
  return {
    name,
    query: queryOf(str(at(item, "trend_url.url", "trend_metadata.url.url", "url.url"))) ?? name,
    context: clip(at(item, "trend_metadata.domain_context", "social_context.text", "domain_context")),
    meta: clip(at(item, "trend_metadata.meta_description", "meta_description")),
    rank: rank > 0 ? rank : null,
  };
}

const trendKey = (trend: Trend) => `t:${trend.name.toLowerCase()}`;

export const explore = defineSurface({
  name: "explore",
  feeds: [
    { name: FEEDS.trends, persist: true },
  ],
  // X's newer pages name the same requests `explorePageQuery` and `genericTimelineQuery`.
  operations: ["ExplorePage", "explorePageQuery", "GenericTimelineById", "genericTimelineQuery"],
  receive(name, _response, json, ctx) {
    const op = name === "explorePageQuery" ? "ExplorePage" : name === "genericTimelineQuery" ? "GenericTimelineById" : name;
    if (op === "GenericTimelineById" && !ctx.location.pathname.startsWith("/explore")) return;
    if (json === null) return op === "ExplorePage" ? ctx.failed(FEEDS.trends) : undefined;
    const items = trendItems(obj(json)?.data ?? json, []);
    const trends = items.map(readTrend).filter((trend): trend is Trend => trend !== null);
    ctx.count(`skipped.${FEEDS.trends}`, items.length - trends.length);
    // A generic timeline without trends is another of Explore's tabs.
    if (op === "GenericTimelineById" && trends.length === 0) return;
    latest.set(op, trends);
    const seen = new Set<string>();
    const records: { key: string; value: Trend }[] = [];
    for (const source of ["ExplorePage", "GenericTimelineById"]) {
      for (const trend of arr(latest.get(source)) as Trend[]) {
        const key = trendKey(trend);
        if (seen.has(key) || records.length >= TRENDS_MAX) continue;
        seen.add(key);
        records.push({ key, value: trend });
      }
    }
    ctx.feed(FEEDS.trends).publish(records, { complete: true });
  },
});
