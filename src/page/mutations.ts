/**
 * X's write responses, tapped as X's own page receives them, as the `mutations` log: a list of at
 * most 20 records keyed `<at>-<seq>`, published with `replace: false` so two responses that land
 * together both stay. `act` (see `act.ts`) registers the one write it started and waits here for
 * the response that confirms it.
 *
 * The operation names were not observed by the census: each is matched by a pattern, and only the
 * `RULES` table changes when X names them otherwise. A response names the post it changed only for
 * some operations (`postIdOf`). A response that names a post answers the oldest unanswered write
 * of that post, action and direction. One that names none answers a write only when exactly one
 * write of that action and direction waits; with two or more, it cannot tell them apart, answers
 * none, and each stays unknown, so a late answer to one write is never given to another.
 * Nothing here reads the DOM, and nothing kept is website text except X's short error message.
 */
import { FEEDS, MUTATIONS_MAX } from "../shared/feeds.ts";
import { validId } from "../shared/links.ts";
import type { Mutation, MutationAction } from "../shared/types.ts";
import { arr, at, obj, str } from "./normalize.ts";
import { defineSurface } from "./registry.ts";

interface Rule { pattern: RegExp; action: MutationAction; on: boolean }

/** Which write each operation is, matched by name. */
export const RULES: readonly Rule[] = [
  { pattern: /^FavoriteTweet$/, action: "like", on: true },
  { pattern: /^(UnfavoriteTweet|likeButtonControlUnfavoriteMutation)$/, action: "like", on: false },
  { pattern: /^CreateRetweet$/, action: "repost", on: true },
  { pattern: /^(DeleteRetweet|retweetButtonUnretweetMutation)$/, action: "repost", on: false },
  { pattern: /^(CreateBookmark|BookmarkAdd)$/, action: "bookmark", on: true },
  { pattern: /^(DeleteBookmark|BookmarkDelete)$/, action: "bookmark", on: false },
  { pattern: /^(Create(Note)?Tweet|createTweetNoteTweetMutation)$/, action: "post", on: true },
  { pattern: /^DeleteTweet$/, action: "delete", on: true },
];

/** A write `act` started and waits for. */
export interface Expected {
  token: string;
  postId: string;
  action: MutationAction;
  on: boolean;
  since: number;
  /** The response that answered it, once tapped. */
  result: Mutation | null;
}

/** How long a started write may wait for its response before a response is no longer matched to it. */
const EXPECT_MS = 20_000;
const ERROR_MAX = 120;

let seq = 0;
/** The writes started in the last 20 s, oldest first. */
let expected: Expected[] = [];

const prune = (now: number) => {
  if (expected.length && now - expected[0].since >= EXPECT_MS) expected = expected.filter(write => now - write.since < EXPECT_MS);
};

/** `act` started a write, which a matching response answers (`answerOf`). */
export function expect(write: Omit<Expected, "since" | "result">): void {
  const now = Date.now();
  prune(now);
  expected.push({ ...write, since: now, result: null });
}

/** The response that answered the write `token`, or null while none came (or 20 s passed). */
export function resultOf(token: string): Mutation | null {
  return expected.find(write => write.token === token)?.result ?? null;
}

/**
 * The waiting write a response answers: with a post id, the oldest unanswered write of that post,
 * action and direction; without one, the only unanswered write of that action and direction, and
 * none when two or more wait. Pure, for the tests.
 */
export function answerOf(writes: readonly Expected[], action: MutationAction, on: boolean, named: string | null): Expected | null {
  const waiting = writes.filter(write => write.result === null && write.action === action && write.on === on);
  if (named !== null) return waiting.find(write => write.postId === named) ?? null;
  return waiting.length === 1 ? waiting[0] : null;
}

/** The post a response names itself, where X puts one: an undone repost names its source, a new post its own id. */
function postIdOf(action: MutationAction, json: unknown): string | null {
  const data = obj(obj(json)?.data);
  if (!data) return null;
  const id = action === "repost"
    ? at(data, "unretweet.source_tweet_results.result.rest_id")
    : action === "post"
      ? at(data, "create_tweet.tweet_results.result.rest_id", "notetweet_create.tweet_results.result.rest_id")
      : undefined;
  return typeof id === "string" && validId(id) ? id : null;
}

/** X's error, as a short code and message; null when X answered without one. */
function errorOf(status: number, json: unknown): string | null {
  if (status !== 200) return `http ${status}`;
  if (json === null) return "unreadable";
  const errors = arr(obj(json)?.errors);
  if (!errors.length) return null;
  const first = obj(errors[0]);
  const code = first?.code;
  const message = str(first?.message) ?? "";
  return `${typeof code === "number" ? `${code} ` : ""}${message}`.slice(0, ERROR_MAX).trim() || "error";
}

export const mutations = defineSurface({
  name: "mutations",
  feeds: [
    { name: FEEDS.mutations, max: MUTATIONS_MAX },
  ],
  // X's newer web app names some of them after the control that sends them.
  operations: [
    "FavoriteTweet", "UnfavoriteTweet", "likeButtonControlUnfavoriteMutation",
    "CreateRetweet", "DeleteRetweet", "retweetButtonUnretweetMutation",
    "CreateBookmark", "DeleteBookmark", "BookmarkAdd", "BookmarkDelete",
    "CreateTweet", "CreateNoteTweet", "createTweetNoteTweetMutation", "DeleteTweet",
  ],
  receive(op, response, json, ctx) {
    const rule = RULES.find(candidate => candidate.pattern.test(op));
    if (!rule) return;
    const now = Date.now();
    const named = postIdOf(rule.action, json);
    prune(now);
    // A late unnamed response can outlive the retention window. Never
    // manufacture its target from the remaining operations.
    const waiting = named === null ? null : answerOf(expected, rule.action, rule.on, named);
    const error = errorOf(response.status, json);
    const record: Mutation = {
      seq: ++seq,
      postId: named,
      action: rule.action,
      on: rule.on,
      op,
      ok: error === null,
      at: now,
      ...(error === null ? {} : { error }),
    };
    // A transport success without operation data cannot confirm a mutation.
    if (waiting && (error !== null || Object.keys(obj(obj(json)?.data) ?? {}).length > 0)) {
      waiting.result = record;
    }
    ctx.count(`mutation.${rule.action}.${record.ok ? "ok" : "failed"}`);
    ctx.feed(FEEDS.mutations).publish([{ key: `${record.at}-${record.seq}`, value: record }], { replace: false });
  },
});
