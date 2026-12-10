/**
 * Display rules in the data layer: the rules the settings turn on, per kind of list, and the rows a
 * list shows once they are applied. The renderer sets the rules (`set`); each list module filters
 * its rows with `filter`, once per change of its rows or of the rules, never per row drawn. A saved
 * list is never filtered, so it has no rules here.
 */
import type { Scheduler } from "@nirvanacp/sdk/data";
import { hidesPost, type DisplayRule, type ListKind } from "../customize.ts";
import type { Post } from "../shared/types.ts";

export type FilteredKind = Exclude<ListKind, "saved">;

const NONE: readonly DisplayRule[] = [];

export function createDisplay(scheduler: Scheduler) {
  const rules: Record<FilteredKind, readonly DisplayRule[]> = { timeline: NONE, profile: NONE };

  return {
    /** The rules that now apply to a kind of list. Unchanged rules change nothing. */
    set(kind: FilteredKind, next: readonly DisplayRule[]) {
      const now = rules[kind];
      if (now.length === next.length && now.every((rule, i) => rule === next[i])) return;
      rules[kind] = next.length ? next : NONE;
      scheduler.schedule();
    },
    /**
     * A filter for one list: `items` without the ones whose post a rule hides. It returns the same
     * array while neither the items nor the rules changed, and `items` itself when nothing is hidden.
     */
    filter<T>(kind: FilteredKind, postOf: (item: T) => Post | null) {
      let source: readonly T[] | null = null;
      let applied: readonly DisplayRule[] | null = null;
      let shown: readonly T[] = [];
      return (items: readonly T[]): readonly T[] => {
        const now = rules[kind];
        if (items === source && now === applied) return shown;
        source = items;
        applied = now;
        if (now.length === 0) return (shown = items);
        const kept = items.filter(item => {
          const post = postOf(item);
          return !post || !hidesPost(now, post);
        });
        shown = kept.length === items.length ? items : kept;
        return shown;
      };
    },
  };
}

export type Display = ReturnType<typeof createDisplay>;
