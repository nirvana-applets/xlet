/**
 * The library snapshot of a post read from X's own responses. It is the `v: 2, kind: "x.post"` JSON
 * the shipped build saved from X's page, built by the same `snapshotOf` from the post as the shipped
 * row draws it, so posts saved before and after read alike: the same keys in the same order, the
 * same limits and the same checks.
 */
import { toView } from "./legacy";
import type { PostView } from "./model";
import type { Post } from "./shared/types.ts";
import { snapshotOf, type PostSnapshot } from "./store";

/** True for a post read from X's own responses, false for one read from X's page. */
export const isPost = (post: Post | PostView): post is Post => "author" in post;

/** The post in the shape the shipped screens take. */
export const viewOf = (post: Post | PostView): PostView => isPost(post) ? toView(post) : post;

/**
 * A photo as X's page shows it, and so as the shipped build saved it: X's responses name a photo
 * `/media/ID.jpg`, its page `/media/ID?format=jpg&name=small`. Any other URL is kept as it is.
 */
export function shownPhoto(url: string): string {
  const match = /^https:\/\/pbs\.twimg\.com\/media\/([A-Za-z0-9_-]+)\.(jpg|jpeg|png|webp)$/i.exec(url);
  if (!match) return url;
  const format = match[2]!.toLowerCase();
  return `https://pbs.twimg.com/media/${match[1]}?format=${format === "jpeg" ? "jpg" : format}&name=small`;
}

/** The snapshot the Library saves for a post, from either source. */
export function toSnapshot(post: Post | PostView): PostSnapshot {
  if (!isPost(post)) return snapshotOf(post);
  const view = toView(post);
  return snapshotOf({ ...view, photos: view.photos.map(shownPhoto) });
}
