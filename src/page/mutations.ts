/**
 * X's write responses, tapped as X's own page receives them, as the `mutations` log: a list of at
 * most 20 records keyed `<at>-<seq>`, published with `replace: false` so two responses that land
 * together both stay. `act` (see `act.ts`) registers the one write it started and waits here for
 * the response that confirms it.
 *
 * The operation names were not observed by the census: each is matched by a pattern, and only the
 * `RULES` table changes when X names them otherwise. A response names the post it changed only for
 * some operations (`postIdOf`); otherwise the record is matched to the single write in flight.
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
  { pattern: /^UnfavoriteTweet$/, action: "like", on: false },
  { pattern: /^CreateRetweet$/, action: "repost", on: true },
  { pattern: /^DeleteRetweet$/, action: "repost", on: false },
  { pattern: /^CreateBookmark$/, action: "bookmark", on: true },
  { pattern: /^DeleteBookmark$/, action: "bookmark", on: false },
  { pattern: /^Create(Note)?Tweet$/, action: "post", on: true },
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
let expected: Expected | null = null;

/** `act` started a write: the next matching response answers it. Replaces any earlier one. */
export function expect(write: Omit<Expected, "since" | "result">): void {
  expected = { ...write, since: Date.now(), result: null };
}

/** The response that answered the write `token`, or null while none came (or the token is no longer the current one). */
export function resultOf(token: string): Mutation | null {
  return expected?.token === token ? expected.result : null;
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
  operations: ["FavoriteTweet", "UnfavoriteTweet", "CreateRetweet", "DeleteRetweet", "CreateBookmark", "DeleteBookmark", "CreateTweet", "CreateNoteTweet", "DeleteTweet"],
  receive(op, response, json, ctx) {
    const rule = RULES.find(candidate => candidate.pattern.test(op));
    if (!rule) return;
    const now = Date.now();
    const named = postIdOf(rule.action, json);
    const waiting = expected && expected.result === null && now - expected.since < EXPECT_MS
      && expected.action === rule.action && expected.on === rule.on && (named === null || named === expected.postId)
      ? expected : null;
    const error = errorOf(response.status, json);
    const record: Mutation = {
      seq: ++seq,
      postId: named ?? waiting?.postId ?? null,
      action: rule.action,
      on: rule.on,
      op,
      ok: error === null,
      at: now,
      ...(error === null ? {} : { error }),
    };
    if (waiting) waiting.result = record;
    ctx.count(`mutation.${rule.action}.${record.ok ? "ok" : "failed"}`);
    ctx.feed(FEEDS.mutations).publish([{ key: `${record.at}-${record.seq}`, value: record }], { replace: false });
  },
});
