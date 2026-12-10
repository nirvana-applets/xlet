/**
 * X's own bookmarks (`x-bookmarks`, from `Bookmarks`, lately `BookmarkTimeline`) and the account's
 * likes (`x-likes`, from `Likes`, lately `likesQuery`), both kept across starts. X redirects `/i/bookmarks` to `/i/history` and
 * `/<handle>/likes` to `/i/history/likes`; either location counts. Likes are read only for the
 * account itself: another account's likes page is not the `x-likes` list.
 */
import { FEEDS } from "../shared/feeds.ts";
import { locationOf } from "../shared/links.ts";
import type { Row } from "../shared/types.ts";
import { readTimeline, requestOf } from "./normalize.ts";
import { defineSurface } from "./registry.ts";
import { viewerHandle } from "./session.ts";

const rowKey = (row: Row) => row.post.id;

export const saved = defineSurface({
  name: "saved",
  feeds: [
    { name: FEEDS.bookmarks, persist: true },
    { name: FEEDS.likes, persist: true },
  ],
  operations: ["Bookmarks", "BookmarkTimeline", "Likes", "likesQuery"],
  receive(op, response, json, ctx) {
    const likes = op === "Likes" || op === "likesQuery";
    if (json === null) return ctx.failed(likes ? FEEDS.likes : FEEDS.bookmarks);
    if (likes) {
      const shown = locationOf(ctx.location.href);
      if (shown?.kind === "likes" && shown.handle && shown.handle.toLowerCase() !== viewerHandle()) { ctx.count("dropped.likes"); return; }
    }
    const feed = likes ? FEEDS.likes : FEEDS.bookmarks;
    const page = readTimeline(json);
    // Every post on these lists is bookmarked, or liked, by the account, also where X's newer
    // responses leave the viewer's state out.
    for (const row of page.items) {
      if (likes) row.post.liked = true;
      else row.post.bookmarked = true;
    }
    ctx.count(`skipped.${feed}`, page.skipped);
    const way = ctx.lists.accept(feed, undefined, page, requestOf(response.url), rowKey);
    // A first page with nothing for an empty list: nothing saved.
    const list = ctx.lists.get(feed);
    if (way !== "append" && page.items.length === 0 && list.items.length === 0 && !list.ended) {
      list.ended = true;
      ctx.feed(feed).publish([], { complete: true });
    }
  },
});
