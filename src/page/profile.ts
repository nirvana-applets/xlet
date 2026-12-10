/**
 * A profile: its header (`profile`, a value keyed by the lower-case handle) from `UserByScreenName`,
 * and its Posts, Replies and Media lists (`profile-posts`, `profile-replies`, `profile-media`, keyed
 * the same way). A timeline request names the account by id only: the users table, filled by each
 * header and post author read, turns the id into the handle; without it the page's own profile is
 * the key, and a response neither names is dropped and counted.
 */
import { recovered } from "./errors.ts";
import { FEEDS, profileKey } from "../shared/feeds.ts";
import { locationOf, validId } from "../shared/links.ts";
import type { Row } from "../shared/types.ts";
import { readProfile, readTimeline, requestOf, str } from "./normalize.ts";
import { defineSurface } from "./registry.ts";

const rowKey = (row: Row) => row.post.id;

const USERS_MAX = 400;

/** Account id to lower-case handle. */
const users = new Map<string, string>();

/** Files an account's id and handle in the users table. */
export function rememberUser(id: string, handle: string) {
  if (!validId(id) || !handle) return;
  users.delete(id);
  users.set(id, profileKey(handle));
  if (users.size > USERS_MAX) users.delete(users.keys().next().value!);
}

const FEED_OF: Record<string, string> = {
  UserOriginalsTimeline: FEEDS.profilePosts,
  UserTweets: FEEDS.profilePosts,
  UserRepliesTimeline: FEEDS.profileReplies,
  UserTweetsAndReplies: FEEDS.profileReplies,
  UserVideoTimeline: FEEDS.profileMedia,
  UserMedia: FEEDS.profileMedia,
};

export const profile = defineSurface({
  name: "profile",
  feeds: [
    { name: FEEDS.profile, shape: "value", keyed: true },
    { name: FEEDS.profilePosts, keyed: true },
    { name: FEEDS.profileReplies, keyed: true },
    { name: FEEDS.profileMedia, keyed: true },
  ],
  operations: ["UserByScreenName", "UserOriginalsTimeline", "UserTweets", "UserRepliesTimeline", "UserTweetsAndReplies", "UserVideoTimeline", "UserMedia"],
  receive(op, response, json, ctx) {
    if (json === null) {
      const shown = locationOf(ctx.location.href);
      const handle = shown?.kind === "profile" ? profileKey(shown.handle) : null;
      if (op === "UserByScreenName") return handle ? ctx.failed(FEEDS.profile, handle) : undefined;
      const failedFeed = FEED_OF[op];
      if (!failedFeed) return;
      const id = str(requestOf(response.url).vars?.userId);
      const failedKey = (id ? users.get(id) : undefined) ?? handle;
      return failedKey ? ctx.failed(failedFeed, failedKey) : undefined;
    }
    if (op === "UserByScreenName") {
      const header = readProfile(json);
      if (!header) { ctx.count("dropped.profile"); return; }
      rememberUser(header.id, header.handle);
      ctx.feed(FEEDS.profile, profileKey(header.handle)).set(header);
      recovered(FEEDS.profile, profileKey(header.handle));
      return;
    }
    const feed = FEED_OF[op];
    if (!feed) return;
    const request = requestOf(response.url);
    const userId = str(request.vars?.userId);
    const shown = locationOf(ctx.location.href);
    const key = (userId ? users.get(userId) : undefined) ?? (shown?.kind === "profile" ? profileKey(shown.handle) : null);
    if (!key) { ctx.count(`dropped.${feed}`); return; }
    const page = readTimeline(json);
    ctx.count(`skipped.${feed}`, page.skipped);
    // The account's own posts name it: the id is learnt for the next response.
    for (const row of page.items) {
      if (!row.repostBy && row.post.author.id && profileKey(row.post.author.handle) === key) { rememberUser(row.post.author.id, key); break; }
    }
    // Media is a grid: its rows are not one conversation.
    if (feed === FEEDS.profileMedia) for (const row of page.items) delete row.linked;
    ctx.lists.accept(feed, key, page, request, rowKey);
  },
});
