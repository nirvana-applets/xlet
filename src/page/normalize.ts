/**
 * X's GraphQL responses as records. One tolerant reader of timeline instructions serves every
 * timeline the applet taps: X renames and moves fields often, so each value is probed at the
 * paths X has used, and anything unexpected is skipped and counted rather than thrown. Pure: no
 * DOM and no globals, so it runs in Node against a fixture.
 *
 * Everything read here is website text and stays plain data.
 */
import { imageUrl, ORIGIN, safeLink, validHandle, validId, videoFileUrl } from "../shared/links.ts";
import type { Counts, Media, Person, Post, Profile, Row, TextPart, User } from "../shared/types.ts";

export type Json = Record<string, unknown>;

/** A row's text is cut past this many characters; a thread's focal post keeps more, a quote less. */
export const TEXT_MAX = 1000;
export const FOCAL_TEXT_MAX = 6000;
export const QUOTE_TEXT_MAX = 300;
const MEDIA_MAX = 4;
/** MP4 files kept per video: X lists about four sizes. */
const VARIANTS_MAX = 8;
/** X's epoch for post ids: an id's top bits are milliseconds since it. */
const SNOWFLAKE_EPOCH = 1288834974657n;
/** Entries that are never posts the reader asked for: ads, prompts, suggestions. */
const SKIPPED_ENTRY = /^(promoted|promoted-tweet|superhero|who-to-follow|who-to-subscribe|trends|messageprompt|bookmarks-prompt|pivot)/;

export const obj = (value: unknown): Json | null => (value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Json) : null);
export const arr = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
export const str = (value: unknown): string | null => (typeof value === "string" ? value : null);
export const num = (value: unknown): number => {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : 0;
};
const bool = (value: unknown): boolean => value === true;

/** The first of several dotted paths that holds a value; a number part indexes an array. */
export function at(root: unknown, ...paths: string[]): unknown {
  for (const path of paths) {
    let node: unknown = root;
    for (const part of path.split(".")) {
      node = Array.isArray(node) && /^[0-9]+$/.test(part) ? node[Number(part)] : obj(node)?.[part];
      if (node === undefined || node === null) break;
    }
    if (node !== undefined && node !== null) return node;
  }
  return undefined;
}

// ---- Requests ----------------------------------------------------------------------------------

/**
 * The tap's URL substrings for X's API. The tap matches plain substrings of the final URL, so these
 * are wide on purpose and `xApiOf` decides precisely. X has served its GraphQL API both at
 * `https://x.com/i/api/graphql/<id>/<Op>` and at `https://api.x.com/graphql/<id>/<Op>`; `/graphql/`
 * is in both. A surface that reads a REST answer adds its own substring, such as `/1.1/`.
 */
export const X_API_PATTERNS: readonly string[] = ["/graphql/"];

/** X's own hosts: x.com and twitter.com and their subdomains, such as api.x.com. */
const X_HOST = /^(?:[a-z0-9-]+\.)*(?:x|twitter)\.com$/;

/** A response of X's own API: a GraphQL operation by name, or a REST path as `rest:<version>/<path>`. */
export interface XApi {
  kind: "graphql" | "rest";
  op: string;
}

/**
 * The one test of "is this X's API, and which operation": an https URL on X's own hosts whose path
 * is `/graphql/<id>/<Op>` or REST `/1.1/…` or `/2/…`, each with or without X's older `/i/api`
 * prefix. Anything else, such as another site's `/graphql/`, is null. Every surface gets its
 * operation from here, never from the URL itself.
 */
export function xApiOf(url: string): XApi | null {
  let parsed: URL;
  try { parsed = new URL(url); } catch { return null; }
  if (parsed.protocol !== "https:" || !X_HOST.test(parsed.hostname.toLowerCase())) return null;
  const path = parsed.pathname.replace(/^\/i\/api(?=\/)/, "");
  const graphql = /^\/graphql\/[A-Za-z0-9_-]+\/([A-Za-z0-9_]+)\/?$/.exec(path);
  if (graphql) return { kind: "graphql", op: graphql[1] };
  const rest = /^\/(1\.1|2)\/([A-Za-z0-9_./-]+?)(?:\.json)?$/.exec(path);
  if (rest) return { kind: "rest", op: `rest:${rest[1]}/${rest[2]}` };
  return null;
}

/** The request's `variables` (a GET's query parameter), or null (a POST: the tap has no body). */
export function variablesOf(url: string): Json | null {
  try {
    const raw = new URL(url, ORIGIN).searchParams.get("variables");
    return raw ? obj(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/** The request's cursor and whether its variables could be read, for `direction()` in lists.ts. */
export function requestOf(url: string): { vars: Json | null; cursor: string | null; known: boolean } {
  const vars = variablesOf(url);
  return { vars, cursor: str(vars?.cursor), known: vars !== null };
}

// ---- Instructions ------------------------------------------------------------------------------

/** The first `instructions` array in a response, searched breadth-first a few levels deep. */
export function findInstructions(data: unknown): unknown[] | null {
  let level: unknown[] = [data];
  for (let depth = 0; depth < 8 && level.length; depth++) {
    const next: unknown[] = [];
    for (const node of level) {
      const o = obj(node);
      if (!o) continue;
      if (Array.isArray(o.instructions)) return o.instructions;
      for (const value of Object.values(o)) if (obj(value)) next.push(value);
    }
    level = next;
  }
  return null;
}

/** One page of a timeline, whatever its items are. */
export interface Page<T> {
  items: T[];
  /** Cursors X gave for newer (top) and older (bottom) items. */
  top: string | null;
  bottom: string | null;
  /** `TimelineTerminateTimeline` at the bottom: the list ends below. */
  ended: boolean;
  /** `TimelineClearCache`: the response replaces the list. */
  clear: boolean;
  /** A `cursor-showmorethreads-` entry: a thread has more replies behind X's own control. */
  showMore: string | null;
  /** Entries skipped: promoted, suggestions, unknown or unreadable. */
  skipped: number;
}

/**
 * Reads an item of a timeline: `content` is an entry's content or a module item's `item`,
 * `entryId` its id, `module` whether it sits in a module (a conversation or a grid).
 */
export type ItemReader<T> = (content: Json, entryId: string, module: boolean) => T | null;

/**
 * Reads timeline instructions into items with `read`, deduplicated by `keyOf` (the first wins).
 * `TimelineAddEntries` and `TimelinePinEntry` add, `TimelineAddToModule` appends to the page,
 * `TimelineReplaceEntry` updates cursors only, `TimelineClearCache` marks a replacement and
 * `TimelineTerminateTimeline` at the bottom ends the list. Promoted entries are skipped.
 * `onModule` sees each module's kept items, so a reader can join a conversation's rows.
 */
export function readInstructions<T>(response: unknown, read: ItemReader<T>, keyOf: (item: T) => string, options: {
  onModule?: (items: T[]) => void; onPinned?: (item: T) => void;
} = {}): Page<T> {
  const page: Page<T> = { items: [], top: null, bottom: null, ended: false, clear: false, showMore: null, skipped: 0 };
  const instructions = findInstructions(obj(response)?.data ?? response) ?? [];
  const seen = new Set<string>();
  const add = (item: T | null) => {
    if (item === null) { page.skipped++; return; }
    const key = keyOf(item);
    if (seen.has(key)) return;
    seen.add(key);
    page.items.push(item);
  };
  /** True when `content` was a cursor, which it then records. */
  const cursor = (content: Json, id: string): boolean => {
    const type = (str(content.cursorType) ?? str(content.cursor_type) ?? str(at(content, "itemContent.cursorType", "content.cursorType")) ?? "").toLowerCase();
    if (!type && !id.startsWith("cursor-")) return false;
    const value = str(content.value) ?? str(at(content, "itemContent.value", "content.value"));
    if (!value) return true;
    if (type === "top" || id.startsWith("cursor-top")) page.top = value;
    else if (type === "showmorethreads" || id.startsWith("cursor-showmorethreads")) { page.showMore = value; page.bottom ??= value; }
    else if (type === "bottom" || type === "showmore" || id.startsWith("cursor-bottom")) page.bottom = value;
    return true;
  };
  const moduleItems = (items: unknown[]) => {
    const kept: T[] = [];
    for (const value of items) {
      const holder = obj(value);
      const item = obj(holder?.item);
      const id = str(holder?.entryId) ?? str(holder?.entry_id) ?? "";
      if (!item) { page.skipped++; continue; }
      const content = obj(item.itemContent) ?? obj(item.content) ?? item;
      if (cursor(content, id)) continue;
      if (/promoted/.test(id)) { page.skipped++; continue; }
      const read1 = read(item, id, true);
      if (read1 === null) { page.skipped++; continue; }
      kept.push(read1);
    }
    if (kept.length) options.onModule?.(kept);
    for (const item of kept) add(item);
  };
  const entry = (value: unknown, pinned = false) => {
    const e = obj(value);
    if (!e) return;
    const id = str(e.entryId) ?? str(e.entry_id) ?? "";
    const content = obj(e.content);
    if (!content) { page.skipped++; return; }
    if (cursor(content, id)) return;
    if (SKIPPED_ENTRY.test(id)) { page.skipped++; return; }
    const items = arr(content.items);
    if (items.length) { moduleItems(items); return; }
    const item = read(content, id, false);
    if (item !== null && pinned) options.onPinned?.(item);
    add(item);
  };

  for (const value of instructions) {
    const instruction = obj(value);
    if (!instruction) continue;
    const type = str(instruction.type) ?? str(instruction.__typename) ?? "";
    if (type === "TimelineAddEntries") for (const e of arr(instruction.entries)) entry(e);
    else if (type === "TimelinePinEntry") entry(instruction.entry, true);
    else if (type === "TimelineReplaceEntry") {
      const e = obj(instruction.entry);
      const content = obj(e?.content);
      if (content) cursor(content, str(e?.entryId) ?? str(e?.entry_id) ?? "");
    } else if (type === "TimelineAddToModule") moduleItems(arr(instruction.moduleItems));
    else if (type === "TimelineClearCache") page.clear = true;
    else if (type === "TimelineTerminateTimeline" && str(instruction.direction) === "Bottom") page.ended = true;
  }
  return page;
}

/** A timeline of posts as rows; `focal` lets a thread's focal post keep its longer text. */
export function readTimeline(response: unknown, options: { focal?: string | null } = {}): Page<Row> {
  return readInstructions<Row>(response, (content, id) => itemRow(content, id, options.focal ?? null), row => row.post.id, {
    onModule: rows => rows.forEach((row, i) => { if (i < rows.length - 1) row.linked = true; }),
    onPinned: row => { row.pinned = true; },
  });
}

/** An entry's or module item's post as a row, or null for anything else (promoted, people, prompts). */
export function itemRow(container: unknown, entryId: string, focal: string | null): Row | null {
  if (/promoted/.test(entryId)) return null;
  const content = obj(at(container, "itemContent", "content")) ?? obj(container);
  if (!content) return null;
  if (content.promotedMetadata || obj(content.promoted_metadata)) return null;
  const result = at(content, "tweet_results.result", "tweetResult.result");
  if (!result) return null;
  const outer = tweetOf(result);
  if (!outer) return null;
  const retweeted = at(outer, "legacy.retweeted_status_result.result", "retweeted_status_result.result", "legacy.retweeted_status_results.result", "retweeted_status_results.result");
  if (retweeted) {
    const by = authorOf(outer);
    const post = readPost(retweeted, TEXT_MAX, true);
    if (!post) return null;
    return by ? { post, repostBy: { name: by.name, handle: by.handle } } : { post };
  }
  const id = str(outer.rest_id);
  const post = readPost(result, id && id === focal ? FOCAL_TEXT_MAX : TEXT_MAX, true);
  return post ? { post } : null;
}

/** The Tweet object inside a result: unwraps visibility wrappers; null for anything else. */
export function tweetOf(result: unknown): Json | null {
  const r = obj(result);
  if (!r) return null;
  const type = str(r.__typename);
  if (type === "TweetWithVisibilityResults" || (!type && obj(r.tweet))) return tweetOf(r.tweet);
  if (type === "Tweet" || (!type && r.rest_id && r.legacy)) return r;
  return null;
}

// ---- Posts -------------------------------------------------------------------------------------

/** A post from a `tweet_results.result`. Null when unreadable or a tombstone. */
export function readPost(result: unknown, textMax: number, withQuote: boolean): Post | null {
  const r = obj(result);
  if (!r || str(r.__typename) === "TweetTombstone") return null;
  const tweet = tweetOf(r);
  if (!tweet) return null;
  const legacy = legacyOf(tweet);
  const id = str(tweet.rest_id) ?? str(legacy.id_str);
  if (!validId(id)) return null;
  const author = authorOf(tweet);
  if (!author) return null;

  const note = obj(at(tweet, "note_tweet.note_tweet_results.result"));
  const noteText = str(note?.text);
  const { parts, cut } = noteText
    ? textParts(noteText, [], obj(note?.entity_set) ?? obj(note?.entities) ?? {}, [], textMax)
    : textParts(str(legacy.full_text) ?? str(legacy.text) ?? "", arr(legacy.display_text_range), obj(legacy.entities) ?? {}, arr(at(legacy, "entities.media")), textMax);

  const post: Post = {
    id, author, parts,
    media: mediaOf(legacy),
    counts: countsOf(tweet, legacy),
    liked: bool(legacy.favorited),
    reposted: bool(legacy.retweeted),
    bookmarked: bool(legacy.bookmarked),
    at: timeOf(str(legacy.created_at), id, num(at(tweet, "details.created_at_ms"))),
  };
  if (cut) post.cut = true;
  const replyTo = str(legacy.in_reply_to_screen_name) ?? str(at(tweet, "reply_to_user_results.result.core.screen_name"));
  if (validHandle(replyTo)) post.replyTo = { handle: replyTo };
  if (withQuote) {
    const quoted = obj(at(tweet, "quoted_status_result.result", "legacy.quoted_status_result.result", "quoted_tweet_results.result"));
    if (quoted) post.quoted = str(quoted.__typename) === "TweetTombstone" ? tombstone(quoted) : readPost(quoted, QUOTE_TEXT_MAX, false);
  }
  return post;
}

/**
 * A post's `legacy` fields wherever X puts them. X has moved them out of `legacy`: the text and its
 * range to `details`, the counts to `counts`, the viewer's like, repost and bookmark to
 * `perspective`, and the entities to `url_entities`, `mention_entities`, `media_entities2` and
 * `details.hashtag_entities`. A field still in `legacy` wins, except the entity lists: `legacy`
 * can keep a stub of them (only `expanded_url`), so a moved list that is not empty wins.
 */
export function legacyOf(tweet: Json): Json {
  const legacy = obj(tweet.legacy) ?? {};
  const details = obj(tweet.details) ?? {};
  const counts = obj(tweet.counts) ?? {};
  const perspective = obj(tweet.perspective) ?? {};
  const entities = obj(legacy.entities) ?? {};
  const list = (key: string, value: unknown) => (arr(value).length ? arr(value) : arr(entities[key]));
  const media = arr(tweet.media_entities2);
  return {
    full_text: details.full_text,
    display_text_range: details.display_text_range,
    ...counts,
    ...perspective,
    ...legacy,
    entities: {
      ...entities,
      urls: linkedStubs(list("urls", tweet.url_entities), str(legacy.full_text) ?? str(details.full_text) ?? "", arr(legacy.display_text_range ?? details.display_text_range)),
      user_mentions: list("user_mentions", tweet.mention_entities),
      hashtags: list("hashtags", details.hashtag_entities),
      media: list("media", media),
    },
    ...(obj(legacy.extended_entities) || !media.length ? {} : { extended_entities: { media } }),
  };
}

/**
 * Link entities that are stubs (an `expanded_url` without its `t.co` link or indices), paired in
 * order with the `t.co` links of the shown text when the counts agree; otherwise as they are.
 */
function linkedStubs(urls: unknown[], text: string, range: unknown[]): unknown[] {
  if (!urls.length || urls.some(u => str(obj(u)?.url))) return urls;
  const cps = Array.from(text);
  const to = range.length === 2 ? num(range[1]) : cps.length;
  const links: { url: string; start: number }[] = [];
  const pattern = /https:\/\/t\.co\/[A-Za-z0-9]+/g;
  for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
    links.push({ url: m[0], start: Array.from(text.slice(0, m.index)).length });
  }
  // A link past the shown text is either an entity's (a quoted post's address) or the media's,
  // which is not among the entities and comes last: those are dropped from the end until the
  // counts agree, so the links inside the shown text still pair.
  while (links.length > urls.length && links[links.length - 1].start >= to) links.pop();
  if (links.length !== urls.length) return urls;
  return urls.map((u, i) => {
    const expanded = str(obj(u)?.expanded_url);
    if (!expanded) return u;
    const bare = expanded.replace(/^https?:\/\/(www\.)?/, "");
    return { url: links[i].url, expanded_url: expanded, display_url: bare.length > 26 ? `${bare.slice(0, 26)}…` : bare,
      indices: [links[i].start, links[i].start + links[i].url.length] };
  });
}

function tombstone(result: Json): Post | null {
  const text = str(at(result, "tombstone.text.text", "tombstone.richText.text"));
  if (!text) return null;
  return {
    id: "0", author: { id: "", name: "", handle: "", avatar: null, verified: false, protected: false },
    parts: [{ text: text.slice(0, 200) }], media: [], counts: emptyCounts(), liked: false, reposted: false, bookmarked: false, at: 0,
    tombstone: text.slice(0, 200),
  };
}

const emptyCounts = (): Counts => ({ reply: 0, repost: 0, like: 0, quote: 0, bookmark: 0, views: null });

function countsOf(tweet: Json, legacy: Json): Counts {
  const views = at(tweet, "views.count", "ext_views.count");
  return {
    reply: num(legacy.reply_count),
    repost: num(legacy.retweet_count),
    like: num(legacy.favorite_count),
    quote: num(legacy.quote_count),
    bookmark: num(legacy.bookmark_count),
    views: views === undefined ? null : num(views),
  };
}

/** The post's time: X's `created_at`, else its `created_at_ms`, else the time in its snowflake id. */
export function timeOf(createdAt: string | null, id: string, createdAtMs = 0): number {
  const parsed = createdAt ? Date.parse(createdAt) : NaN;
  if (Number.isFinite(parsed)) return parsed;
  if (createdAtMs > 0) return createdAtMs;
  try {
    return Number((BigInt(id) >> 22n) + SNOWFLAKE_EPOCH);
  } catch {
    return 0;
  }
}

/** A post's author from `core.user_results.result`. */
export function authorOf(tweet: unknown): User | null {
  const user = obj(at(tweet, "core.user_results.result", "core.user_result.result", "author_results.result"));
  return user ? readUser(user) : null;
}

/** An account from a `User` result: name and handle sit in `legacy` or, lately, in `core`. */
export function readUser(user: Json): User | null {
  if (str(user.__typename) === "UserUnavailable") return null;
  const legacy = obj(user.legacy) ?? {};
  const handle = str(at(user, "core.screen_name", "legacy.screen_name"));
  if (!validHandle(handle)) return null;
  const id = str(user.rest_id) ?? str(legacy.id_str) ?? "";
  return {
    id: validId(id) ? id : "",
    name: (str(at(user, "core.name", "legacy.name")) ?? handle).slice(0, 60),
    handle,
    avatar: imageUrl(at(user, "avatar.image_url", "legacy.profile_image_url_https")),
    verified: bool(user.is_blue_verified) || bool(legacy.verified) || bool(at(user, "verification.verified")) || bool(at(user, "verification.is_blue_verified")),
    protected: bool(legacy.protected) || bool(at(user, "privacy.protected")),
  };
}

/** An account with its bio, as a list of people shows it. */
export function readPerson(user: Json): Person | null {
  const base = readUser(user);
  if (!base) return null;
  const bio = str(at(user, "profile_bio.description", "legacy.description")) ?? "";
  const entities = obj(at(user, "legacy.entities.description")) ?? {};
  return { ...base, bio: textParts(bio, [], entities, [], 400).parts };
}

const followsOf = (value: unknown): boolean | null => (typeof value === "boolean" ? value : null);

/** A profile's header from `UserByScreenName`: counts sit in `legacy` or, lately, elsewhere. */
export function readProfile(response: unknown): Profile | null {
  const user = obj(at(response, "data.user.result", "data.user_result.result", "data.user_results.result", "data.user_result_by_screen_name.result"));
  if (!user) return null;
  const person = readPerson(user);
  if (!person) return null;
  const joinedMs = num(at(user, "core.created_at_ms"));
  const joined = joinedMs > 0 ? joinedMs : Date.parse(str(at(user, "core.created_at", "legacy.created_at")) ?? "");
  const link = at(user, "legacy.entities.url.urls.0.expanded_url", "legacy.url");
  return {
    ...person,
    banner: imageUrl(at(user, "banner.image_url", "legacy.profile_banner_url")),
    followers: num(at(user, "relationship_counts.followers", "legacy.followers_count")),
    following: num(at(user, "relationship_counts.following", "legacy.friends_count")),
    posts: num(at(user, "tweet_counts.tweets", "legacy.statuses_count")),
    location: (str(at(user, "location.location", "legacy.location")) ?? "").slice(0, 100),
    url: safeLink(link),
    joinedAt: Number.isFinite(joined) ? joined : null,
    follows: followsOf(at(user, "relationship_perspectives.following", "legacy.following")),
  };
}

function mediaOf(legacy: Json): Media[] {
  const extended = arr(at(legacy, "extended_entities.media"));
  const list = extended.length ? extended : arr(at(legacy, "entities.media"));
  const media: Media[] = [];
  for (const value of list.slice(0, MEDIA_MAX)) {
    const m = obj(value);
    const url = imageUrl(m?.media_url_https);
    if (!m || !url) continue;
    const kind = str(m.type);
    const w = num(at(m, "original_info.width", "sizes.large.w")) || 1;
    const h = num(at(m, "original_info.height", "sizes.large.h")) || 1;
    const type: Media["type"] = kind === "video" ? "video" : kind === "animated_gif" ? "gif" : "photo";
    const item: Media = { type, url, w, h };
    const alt = str(m.ext_alt_text);
    if (alt) item.alt = alt.slice(0, 1000);
    if (type !== "photo") {
      const info = obj(m.video_info);
      const ratio = arr(info?.aspect_ratio).map(num);
      const files = filesOf(info?.variants);
      const duration = num(info?.duration_millis);
      item.video = {
        mp4: type === "gif" ? files[0]?.url ?? null : null,
        files,
        durationMs: duration > 0 ? duration : null,
        aspect: ratio[0] && ratio[1] ? ratio[0] / ratio[1] : w / h,
      };
    }
    media.push(item);
  }
  return media;
}

/** The MP4 files of a video or GIF on X's video host, highest bitrate first; streams (HLS) are left out. */
function filesOf(variants: unknown): { url: string; bitrate: number }[] {
  const files: { url: string; bitrate: number }[] = [];
  for (const value of arr(variants).slice(0, VARIANTS_MAX)) {
    const v = obj(value);
    if (str(v?.content_type) !== "video/mp4") continue;
    const url = videoFileUrl(v?.url);
    if (url) files.push({ url, bitrate: num(v?.bitrate) });
  }
  return files.sort((a, b) => b.bitrate - a.bitrate);
}

// ---- Text --------------------------------------------------------------------------------------

interface Span { start: number; end: number; text: string; href?: string; expect: string }

/**
 * Splits a post's text into plain runs and links. X's indices count code points; each entity's
 * slice is checked against what it should say, and an entity whose indices are off is looked for
 * nearby, else left as plain text. Media links are removed. `&amp;`, `&lt;` and `&gt;` are undone.
 */
export function textParts(raw: string, range: unknown[], entities: Json, media: unknown[], max: number): { parts: TextPart[]; cut: boolean } {
  const cps = Array.from(raw);
  let from = 0;
  let to = cps.length;
  if (range && range.length === 2) {
    from = Math.min(Math.max(0, num(range[0])), cps.length);
    to = Math.min(Math.max(from, num(range[1])), cps.length);
  }
  const spans: Span[] = [];
  const indices = (e: Json) => arr(e.indices).map(num);
  for (const value of arr(entities.urls)) {
    const e = obj(value);
    const url = str(e?.url);
    const href = safeLink(e?.expanded_url ?? url);
    if (!e || !url || !href) continue;
    const [s, t] = indices(e);
    spans.push({ start: s, end: t, expect: url, text: (str(e.display_url) ?? href).slice(0, 80), href });
  }
  for (const value of arr(entities.user_mentions)) {
    const e = obj(value);
    const handle = str(e?.screen_name);
    if (!e || !validHandle(handle)) continue;
    const [s, t] = indices(e);
    spans.push({ start: s, end: t, expect: `@${handle}`, text: `@${handle}`, href: `${ORIGIN}/${handle}` });
  }
  for (const value of arr(entities.hashtags)) {
    const e = obj(value);
    const tag = str(e?.text);
    if (!e || !tag) continue;
    const [s, t] = indices(e);
    spans.push({ start: s, end: t, expect: `#${tag}`, text: `#${tag}`, href: `${ORIGIN}/hashtag/${encodeURIComponent(tag)}` });
  }
  for (const value of media) {
    const e = obj(value);
    if (!e) continue;
    const [s, t] = indices(e);
    // X's newer media entities keep the indices but not the `t.co` link they cover.
    const covered = cps.slice(s, t).join("");
    const url = str(e.url) ?? (/^https:\/\/t\.co\/[A-Za-z0-9]+$/.test(covered) ? covered : null);
    if (!url) continue;
    spans.push({ start: s, end: t, expect: url, text: "" });
  }

  const placed = spans.map(span => locate(cps, span)).filter((span): span is Span => span !== null).sort((a, b) => a.start - b.start);
  const parts: TextPart[] = [];
  let length = 0;
  let cut = false;
  const push = (text: string, href?: string) => {
    if (!text || cut) return;
    if (length + text.length > max) {
      text = `${text.slice(0, Math.max(0, max - length)).trimEnd()}…`;
      cut = true;
      href = undefined;
    }
    length += text.length;
    const last = parts[parts.length - 1];
    if (!href && last && !last.href) last.text += text;
    else parts.push(href ? { text, href } : { text });
  };
  let cursor = from;
  for (const span of placed) {
    if (span.start < cursor || span.end > to) continue;
    push(unescape(cps.slice(cursor, span.start).join("")));
    if (span.text) push(span.text, span.href);
    cursor = span.end;
  }
  push(unescape(cps.slice(cursor, to).join("")));
  const lastPart = parts[parts.length - 1];
  if (lastPart && !lastPart.href) {
    lastPart.text = lastPart.text.trimEnd();
    if (!lastPart.text) parts.pop();
  }
  return { parts, cut };
}

/** The span where its expected text is: at its indices, or within a few code points of them. */
function locate(cps: string[], span: Span): Span | null {
  const want = Array.from(span.expect);
  const matches = (start: number) => {
    if (start < 0 || start + want.length > cps.length) return false;
    for (let i = 0; i < want.length; i++) {
      const a = cps[start + i];
      const b = want[i];
      if (a === b || a.toLowerCase() === b.toLowerCase() || (i === 0 && (a === "＠" || a === "＃"))) continue;
      return false;
    }
    return true;
  };
  if (Number.isFinite(span.start) && matches(span.start)) return { ...span, end: span.start + want.length };
  for (let d = 1; d <= 6; d++) {
    for (const start of [span.start - d, span.start + d]) if (matches(start)) return { ...span, start, end: start + want.length };
  }
  return null;
}

const unescape = (text: string) => text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
