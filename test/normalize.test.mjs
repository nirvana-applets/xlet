// The readers of X's answers, run on hand-written responses: Home's timeline, a thread, a profile
// and a search. Every id, handle, name and text is made up.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readProfile, readTimeline, xApiOf } from "../src/page/normalize.ts";
import { createLists } from "../src/page/lists.ts";
import { search } from "../src/page/search.ts";
import { thread } from "../src/page/thread.ts";
import { FEEDS, searchKey } from "../src/shared/feeds.ts";
import { addEntries, AVATAR, conversation, cursor, entry, tweet, user } from "./fixtures.mjs";

const ann = user("21", "ann_example", "Ann Example");
const bo = user("22", "bo_example", "Bo Example");

/** A surface's context with a real list engine and what it published. */
function context(href) {
  const published = new Map();
  const feed = (name, key) => ({ publish: rows => published.set(`${name}:${key ?? ""}`, rows) });
  return { published, ctx: { lists: createLists(feed), feed, location: new URL(href), document: null, scrolled: () => 0, count() {}, failed() {} } };
}

const graphql = (op, variables) => ({ url: `https://x.com/i/api/graphql/abc123/${op}?variables=${encodeURIComponent(JSON.stringify(variables))}` });

test("xApiOf names X's own operations only", () => {
  assert.deepEqual(xApiOf("https://x.com/i/api/graphql/abc/HomeTimeline?variables=%7B%7D"), { kind: "graphql", op: "HomeTimeline" });
  assert.deepEqual(xApiOf("https://api.x.com/graphql/abc/SearchTimeline"), { kind: "graphql", op: "SearchTimeline" });
  assert.equal(xApiOf("https://example.com/graphql/abc/HomeTimeline"), null);
  assert.equal(xApiOf("http://x.com/i/api/graphql/abc/HomeTimeline"), null);
});

test("Home: posts, a repost, a conversation, cursors; promoted entries skipped", () => {
  const response = { data: { home: { home_timeline_urt: { instructions: [addEntries([
    entry("101", tweet("101", ann, "First &amp; plain")),
    { entryId: "promoted-tweet-102", content: { itemContent: { tweet_results: { result: tweet("102", bo) } } } },
    entry("103", tweet("103", bo, "RT", { retweeted_status_result: { result: tweet("104", ann, "Reposted text") } })),
    conversation("105", [tweet("105", ann), tweet("106", bo)]),
    entry("101", tweet("101", ann, "First again")),
    cursor("top", "t1"),
    cursor("bottom", "b1"),
  ])] } } } };
  const page = readTimeline(response);
  assert.deepEqual(page.items.map(row => row.post.id), ["101", "104", "105", "106"]);
  const [first, repost, upper, lower] = page.items;
  assert.equal(first.post.parts[0].text, "First & plain");
  assert.equal(first.post.author.handle, "ann_example");
  assert.equal(first.post.author.avatar, AVATAR);
  assert.deepEqual(first.post.counts, { reply: 1, repost: 2, like: 3, quote: 0, bookmark: 0, views: 40 });
  assert.equal(first.post.at, Date.parse("Wed Dec 09 10:00:00 +0000 2026"));
  assert.deepEqual(repost.repostBy, { name: "Bo Example", handle: "bo_example" });
  assert.equal(upper.linked, true);
  assert.equal(lower.linked, undefined);
  assert.equal(page.top, "t1");
  assert.equal(page.bottom, "b1");
  assert.equal(page.skipped, 1);
});

test("a post's links, mentions and hashtags become link parts", () => {
  const text = "Hi @bo_example see https://t.co/abc #tag";
  const post = tweet("110", ann, text, { entities: {
    user_mentions: [{ screen_name: "bo_example", indices: [3, 14] }],
    urls: [{ url: "https://t.co/abc", expanded_url: "https://example.com/page", display_url: "example.com/page", indices: [19, 35] }],
    hashtags: [{ text: "tag", indices: [36, 40] }],
  } });
  const [row] = readTimeline({ data: { instructions: [addEntries([entry("110", post)])] } }).items;
  assert.deepEqual(row.post.parts, [
    { text: "Hi " },
    { text: "@bo_example", href: "https://x.com/bo_example" },
    { text: " see " },
    { text: "example.com/page", href: "https://example.com/page" },
    { text: " " },
    { text: "#tag", href: "https://x.com/hashtag/tag" },
  ]);
});

test("a thread keeps the focal post's long text and replaces the focal-only list", () => {
  const { ctx, published } = context("https://x.com/ann_example/status/201");
  const long = "z".repeat(3000);
  const response = { data: { threaded_conversation_with_injections_v2: { instructions: [addEntries([
    entry("200", tweet("200", bo, "Above")),
    entry("201", tweet("201", ann, long)),
    conversation("202", [tweet("202", bo, "A reply"), tweet("203", ann, "Its answer")]),
  ])] } } };
  thread.receive("TweetDetail", graphql("TweetDetail", { focalTweetId: "201" }), response, ctx);
  const rows = published.get(`${FEEDS.thread}:201`);
  assert.deepEqual(rows.map(row => row.key), ["200", "201", "202", "203"]);
  const focal = rows[1].value.post;
  assert.equal(focal.parts[0].text.length, 3000);
  assert.equal(focal.cut, undefined);
  // A reply's text is cut at the row limit.
  const other = readTimeline({ data: { instructions: [addEntries([entry("204", tweet("204", bo, long))])] } }).items[0].post;
  assert.equal(other.cut, true);
});

test("a profile header from UserByScreenName", () => {
  const profile = readProfile({ data: { user: { result: {
    ...user("31", "cy_example", "Cy Example"),
    legacy: {
      description: "Bio text", followers_count: 12, friends_count: 34, statuses_count: 56,
      location: "Somewhere", created_at: "Mon Jan 01 00:00:00 +0000 2018",
      profile_banner_url: "https://pbs.twimg.com/profile_banners/31/1",
      entities: { url: { urls: [{ expanded_url: "https://example.org" }] } },
      following: false,
    },
  } } } });
  assert.equal(profile.handle, "cy_example");
  assert.equal(profile.name, "Cy Example");
  assert.deepEqual(profile.bio, [{ text: "Bio text" }]);
  assert.equal(profile.followers, 12);
  assert.equal(profile.following, 34);
  assert.equal(profile.posts, 56);
  assert.equal(profile.banner, "https://pbs.twimg.com/profile_banners/31/1");
  assert.equal(profile.url, "https://example.org/");
  assert.equal(profile.joinedAt, Date.parse("Mon Jan 01 00:00:00 +0000 2018"));
  assert.equal(profile.follows, false);
  assert.equal(readProfile({ data: { user: { result: { __typename: "UserUnavailable" } } } }), null);
});

test("search: Latest rows land in their keyed list once each, People in theirs", () => {
  const { ctx, published } = context("https://x.com/search?q=word&f=live");
  const timeline = entries => ({ data: { search_by_raw_query: { search_timeline: { timeline: { instructions: [addEntries(entries)] } } } } });
  const vars = { rawQuery: "word", product: "Latest" };
  search.receive("SearchTimeline", graphql("SearchTimeline", vars), timeline([
    entry("301", tweet("301", ann)), entry("302", tweet("302", bo)), entry("301", tweet("301", ann)), cursor("bottom", "s1"),
  ]), ctx);
  search.receive("SearchTimeline", graphql("SearchTimeline", { ...vars, cursor: "s1" }), timeline([
    entry("302", tweet("302", bo)), entry("303", tweet("303", ann)), cursor("bottom", "s2"),
  ]), ctx);
  const key = searchKey({ query: "word", product: "Latest" });
  assert.deepEqual(published.get(`${FEEDS.search}:${key}`).map(row => row.key), ["301", "302", "303"]);

  const peopleVars = { rawQuery: "word", product: "People" };
  search.receive("SearchTimeline", graphql("SearchTimeline", peopleVars), timeline([
    { entryId: "user-21", content: { itemContent: { itemType: "TimelineUser", user_results: { result: ann } } } },
    { entryId: "user-22", content: { itemContent: { itemType: "TimelineUser", user_results: { result: bo } } } },
  ]), ctx);
  assert.deepEqual(published.get(`${FEEDS.searchPeople}:word`).map(row => row.value.handle), ["ann_example", "bo_example"]);
});

test("search: a first page with no results publishes an empty, complete list", () => {
  const { ctx, published } = context("https://x.com/search?q=none&f=live");
  search.receive("SearchTimeline", graphql("SearchTimeline", { rawQuery: "none", product: "Latest" }), { data: { search_by_raw_query: { search_timeline: { timeline: { instructions: [] } } } } }, ctx);
  assert.deepEqual(published.get(`${FEEDS.search}:${searchKey({ query: "none", product: "Latest" })}`), []);
});
