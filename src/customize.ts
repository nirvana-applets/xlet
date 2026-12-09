import type { Settings } from "./settings";
import type { Post } from "./shared/types.ts";

/** The kinds of list a display rule can apply to. Saved lists (`saved`) are never filtered. */
export type ListKind = "timeline" | "profile" | "saved";

/**
 * A display rule: data, not code in the list. `testPost` is true for a post the rule hides from
 * the lists it `appliesTo`; a setting of the same `id` turns it on. The data layer applies the
 * rules (`src/data/display.ts`), once per change of a list's rows, never per row drawn.
 */
export interface DisplayRule {
  id: keyof Settings & string;
  appliesTo: readonly ListKind[];
  testPost(post: Post): boolean;
}

/**
 * A post whose only content is a video: no photo, no quote and no text. A GIF is not counted,
 * since "Autoplay GIFs" governs those, and neither is a withheld post.
 */
export function videoOnlyPost(post: Post): boolean {
  const moving = post.media.find(media => media.type !== "photo");
  if (!moving || moving.type === "gif") return false;
  if (post.media.some(media => media.type === "photo") || post.quoted || post.tombstone) return false;
  return post.parts.every(part => part.text.trim() === "");
}

export const RULES: readonly DisplayRule[] = [
  { id: "hideVideoOnly", appliesTo: ["timeline", "profile"], testPost: videoOnlyPost },
];

/** True when one of `rules` hides a post read from X's own responses. */
export const hidesPost = (rules: readonly DisplayRule[], post: Post) => rules.some(rule => rule.testPost(post));

/** The rules the settings turn on for a kind of list; none for a saved list. */
export function rulesFor(kind: ListKind, settings: Settings): DisplayRule[] {
  if (kind === "saved") return [];
  return RULES.filter(rule => rule.appliesTo.includes(kind) && settings[rule.id] === true);
}

/** How many rules the settings turn on, as the Mute row counts them. */
export const activeRules = (settings: Settings) => RULES.filter(rule => settings[rule.id] === true).length;

