/**
 * X's failed reads, as the page module files them in `load-errors`: a list whose last read X
 * refused shows an error when it has no rows, and a "could not load more" end when it has.
 */
import { FEEDS } from "../shared/feeds.ts";
import type { LoadFailure } from "../shared/types.ts";
import type { Status } from "./types.ts";

/** The last failure filed for a list, or null. */
export type FailureOf = (feed: string, key?: string) => LoadFailure | null;

export function createFailures(feed: (name: string) => { getSnapshot(): { value: unknown } }): FailureOf {
  const store = feed(FEEDS.loadErrors);
  return (name, key) => {
    const entries = store.getSnapshot().value;
    if (!Array.isArray(entries)) return null;
    for (let i = entries.length - 1; i >= 0; i--) {
      const entry = entries[i] as LoadFailure;
      if (entry.feed === name && entry.key === (key ?? null)) return entry;
    }
    return null;
  };
}

/**
 * A list's status with its failure applied: a failure newer than the list's last copy makes an
 * empty list `error`, and a list with rows `moreFailed`. A later copy of the list clears it.
 */
export function withFailure(failure: LoadFailure | null, status: Status, updatedAt: number | null, count: number): { status: Status; moreFailed: boolean } {
  if (!failure || failure.at <= (updatedAt ?? 0)) return { status, moreFailed: false };
  return count === 0 ? { status: "error", moreFailed: false } : { status, moreFailed: true };
}
