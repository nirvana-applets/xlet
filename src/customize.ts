import type { PostView } from "./model";
import type { Settings } from "./settings";

/** The kinds of list a display rule can apply to. Saved lists (`saved`) are never filtered. */
export type ListKind = "timeline" | "profile" | "saved";

/**
 * A display rule: data, not code in the list. `test` is true for a post the rule hides from the
 * lists it `appliesTo`; a setting of the same `id` turns it on. Rules run once per change of a
 * list's order, never per row drawn.
 */
export interface DisplayRule {
  id: keyof Settings & string;
  appliesTo: readonly ListKind[];
  test(post: PostView): boolean;
}

/**
 * A post whose only content is a video: no photos, no quote, and no text. A GIF is not counted,
 * since "Autoplay GIFs" governs those, and neither is a post whose text could not be read.
 */
export function videoOnly(post: PostView): boolean {
  if (!(post.video ? !post.video.gif : post.videos > 0)) return false;
  if (post.photos.length > 0 || post.quote || post.textState === "unavailable") return false;
  return post.parts.every(part => part.text.trim() === "");
}

export const RULES: readonly DisplayRule[] = [
  { id: "hideVideoOnly", appliesTo: ["timeline", "profile"], test: videoOnly },
];

/** The rules the settings turn on for a kind of list; none for a saved list. */
export function rulesFor(kind: ListKind, settings: Settings): DisplayRule[] {
  if (kind === "saved") return [];
  return RULES.filter(rule => rule.appliesTo.includes(kind) && settings[rule.id] === true);
}

/** How many rules the settings turn on, as the Mute row counts them. */
export const activeRules = (settings: Settings) => RULES.filter(rule => settings[rule.id] === true).length;

/**
 * The keys a list shows: `order` without the posts a rule hides. `keep` is never removed, so a
 * rule switched on, or a row read again, never takes away the row the reader is on.
 */
export function applyRules(order: readonly string[], rules: readonly DisplayRule[], postOf: (key: string) => PostView | undefined, keep: string | null): readonly string[] {
  if (rules.length === 0) return order;
  return order.filter(key => {
    if (key === keep) return true;
    const post = postOf(key);
    return !post || !rules.some(rule => rule.test(post));
  });
}
