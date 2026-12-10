/**
 * What every data module is given, and the snapshot shapes the renderer reads. No UI framework here:
 * a renderer subscribes to a store and reads `getSnapshot()`, which keeps its identity while
 * nothing it shows changed.
 */
import type { ContextHandle, Genesis } from "@nirvanacp/sdk";
import type { FeedStatus, FeedStore, Scheduler, Store } from "@nirvanacp/sdk/data";
import type { LoadFailure, Row } from "../shared/types.ts";
import type { AccumulateOptions, Accumulator } from "./accumulate.ts";
import type { Display } from "./display.ts";
import type { Posts } from "./posts.ts";

export type { FeedSnapshot, FeedStatus, Store } from "@nirvanacp/sdk/data";
export type Status = FeedStatus;

/** A list of rows as a screen shows it. Each row's post is the post table's, overlay applied. */
export interface ListSnapshot<T = Row> {
  status: Status;
  items: readonly T[];
  /** False while X offers more rows. */
  complete: boolean;
  /** A `more` for this list runs. */
  loadingMore: boolean;
  /** X refused the list's last read while it had rows: its end offers a retry. */
  moreFailed: boolean;
  updatedAt: number | null;
}

/** Runs the page's `more` command for a list, at most one at a time per list. */
export interface More {
  run(feed: string, key?: string): void;
  running(feed: string, key?: string): boolean;
}

export interface Deps {
  genesis: Genesis;
  /** The `primary` context, whose page publishes every feed the UI reads. */
  context: ContextHandle;
  scheduler: Scheduler;
  posts: Posts;
  more: More;
  /** The display rules the settings turn on, which list modules apply to their rows. */
  display: Display;
  /** The last failed read X answered for a list (`load-errors`), or null. */
  failure(feed: string, key?: string): LoadFailure | null;
  /** One store per feed (and key), shared by every module that reads it. */
  feed<R = unknown, V = unknown>(name: string, options?: { key?: string; persist?: boolean }): FeedStore<R, V>;
  /** A list's held rows (`createAccumulator`), reset with every other on an account change. */
  accumulator<T>(options: AccumulateOptions<T>): Accumulator<T>;
}

/** The snapshot a store gives. */
export type Snapshot<T> = T extends Store<infer S> ? S : never;
