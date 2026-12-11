/**
 * Timing marks, each recorded once per start in Hacklet's debug log after the frame that shows it
 * has painted:
 *   x.ui.start    the first paint of a screen that reads the data layer
 *   x.home.stale  the first paint with Home rows from the kept copy
 *   x.home.fresh  the first paint with Home rows the page just read, with their count
 */
import type { Hacklet } from "@nirvanacp/sdk";
import type { Status } from "./types.ts";

export interface Marks {
  /** A renderer committed a frame showing Home in this state. */
  painted(status: Status, rows: number): void;
}

export function createMarks(hacklet: Pick<Hacklet, "debug">): Marks {
  const done = new Set<string>();
  const origin = typeof performance !== "undefined" ? performance.timeOrigin : Date.now();
  const mark = (event: string, data: Record<string, unknown> = {}) => {
    if (done.has(event)) return;
    done.add(event);
    // Two frames: the first runs before the committed frame paints, the second after it.
    const record = () => hacklet.debug(event, { ...data, ms: Math.round(performance.now()), at: Math.round(origin + performance.now()) });
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => requestAnimationFrame(record));
    else setTimeout(record, 0);
  };
  return {
    painted(status, rows) {
      mark("x.ui.start");
      if (rows > 0 && status === "stale") mark("x.home.stale", { rows });
      if (rows > 0 && status === "ready") mark("x.home.fresh", { rows });
    },
  };
}
