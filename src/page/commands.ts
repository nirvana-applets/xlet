/**
 * The page module's own commands, besides the surfaces'. `more` loads the next page of any list
 * feed: a surface's own `more` when it has one, else X's page is scrolled to its end so X asks for
 * its next page itself, and the command ends once that page was merged or X has nothing more.
 * `tapCounts` reports what the tap saw, for debugging. None writes to the account.
 */
import type { CommandContext, CommandSteps } from "@nirvanacp/sdk/page";
import type { Lists } from "./lists.ts";
import type { Surface } from "./registry.ts";

const MORE_DEADLINE_MS = 10_000;
/** At the end with no spinner this long: X has nothing more to load right now. */
const SETTLED_MS = 1500;

const atEnd = (doc: Document) => {
  const root = doc.scrollingElement ?? doc.documentElement;
  return root.scrollTop + root.clientHeight >= root.scrollHeight - 2;
};

export interface MoreArgs { feed?: string; key?: string }

export function createCommands(surfaces: readonly Surface[], lists: () => Lists | null, counts: () => Record<string, number>) {
  const owner = new Map<string, Surface>();
  for (const surface of surfaces) for (const feed of surface.feeds) owner.set(feed.name, surface);

  return {
    more(context: CommandContext<MoreArgs>, args: MoreArgs): unknown {
      const feed = typeof args?.feed === "string" ? args.feed : "";
      const key = typeof args?.key === "string" ? args.key : undefined;
      const surface = owner.get(feed);
      if (!surface) return { satisfied: true };
      if (surface.more) return surface.more({ feed, key }, context);
      const all = lists();
      const list = all?.peek(feed, key);
      if (!all || !list || list.ended) return { satisfied: true };
      const before = list.appended;
      all.expectMore(feed, key);
      let still = 0;
      const steps: CommandSteps = {
        steps: [{ op: "scroll", to: "end" }],
        until: doc => {
          if (list.appended > before) return true;
          const spinning = doc.querySelector('[role="progressbar"]') !== null;
          if (!atEnd(doc) || spinning) { still = 0; return false; }
          if (!still) still = Date.now();
          return Date.now() - still >= SETTLED_MS;
        },
        deadlineMs: MORE_DEADLINE_MS,
      };
      return steps;
    },

    /** Operations tapped, rows published and responses dropped, by name; for debugging. */
    tapCounts() {
      return counts();
    },
  };
}
