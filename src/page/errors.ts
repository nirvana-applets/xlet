/**
 * X's failed reads (`load-errors`, a value): the last 20 tapped operations X answered with a status
 * other than 200 or with a body that is not JSON, one per list, so a screen can tell "X refused"
 * from "still loading". A surface files a failure for its list with `ctx.failed`; the module files
 * any other one without a list. A page merged into a list removes that list's failure.
 */
import type { FeedHandle } from "@nirvanacp/sdk/page";
import { FEEDS, LOAD_ERRORS_MAX } from "../shared/feeds.ts";
import type { LoadFailure } from "../shared/types.ts";
import { defineSurface } from "./registry.ts";

let entries: LoadFailure[] = [];
let target: FeedHandle | null = null;

const sameList = (entry: LoadFailure, feed: string | null, key: string | null) => entry.feed === feed && entry.key === key;

function publish() {
  target?.set(entries);
}

/** Where the failures are published, once the page started. */
export function startFailures(handle: FeedHandle) {
  target = handle;
}

/** Files a failure, replacing an earlier one of the same list. */
export function fail(entry: LoadFailure) {
  entries = entries.filter(other => !(entry.feed !== null && sameList(other, entry.feed, entry.key)));
  entries.push(entry);
  if (entries.length > LOAD_ERRORS_MAX) entries = entries.slice(entries.length - LOAD_ERRORS_MAX);
  publish();
}

/** A page of a list arrived: its failure, if any, is over. */
export function recovered(feed: string, key: string | undefined) {
  const k = key ?? null;
  if (!entries.some(entry => sameList(entry, feed, k))) return;
  entries = entries.filter(entry => !sameList(entry, feed, k));
  publish();
}

export const failures = defineSurface({
  name: "failures",
  feeds: [
    { name: FEEDS.loadErrors, shape: "value" },
  ],
  operations: [],
  receive() {
    // Filed by the module and the other surfaces through `ctx.failed`.
  },
});
