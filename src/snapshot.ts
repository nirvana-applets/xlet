/**
 * The library snapshot of a data-layer post: the shipped snapshot (`v: 2`, `kind: "x.post"`) of the
 * post as the shipped row draws it, so a post saved from a migrated screen keeps the saved shape.
 */
import { toView } from "./legacy";
import type { Post } from "./shared/types.ts";
import { snapshotOf, type PostSnapshot } from "./store";

export function toSnapshot(post: Post): PostSnapshot {
  return snapshotOf(toView(post));
}
