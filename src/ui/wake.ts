import { useEffect } from "react";
import type { Genesis } from "@nirvanacp/sdk";
import { scrolling } from "./scroll-idle";

/** How long a press keeps X's page awake when it opens nothing. */
export const WAKE_MS = 2500;
/** A press this soon after a scroll is taken as catching or starting a fling, and wakes nothing. */
const AFTER_SCROLL_MS = 1000;

/** Takes an "awake" hold on the context a press would open in; set by `usePressWake`. */
let holder: { genesis: Genesis; context: string } | null = null;
/** The one hold presses share: a press while it is live restarts its timer instead of taking another. */
let live: { context: string; release: () => void; timer: number } | null = null;
/**
 * Set once the primary page sent its first live value. Until then a press takes no hold: Genesis
 * reads the release of an "awake" hold on the first page as the sign that the first screen is done,
 * and would start the other contexts while Home still loads.
 */
let armed = false;

/**
 * Wakes X's page as a finger comes down on something that may open, so the page is at full speed
 * by the time the lift opens it: the open itself still waits for the lift (`tap` in `press.ts`).
 * The hold ends `WAKE_MS` later, when the open starts the route, or as soon as the finger turns
 * out to scroll. A press during or just after a scroll wakes nothing, so a fling's touches take
 * no holds, and so does a press before the primary page's first live value (see `armed`).
 */
export function wakeOnPress() {
  const by = holder;
  if (!by || !armed || scrolling(AFTER_SCROLL_MS)) return;
  if (live && live.context !== by.context) endWake();
  if (live) window.clearTimeout(live.timer);
  else live = { context: by.context, release: by.genesis.context(by.context).hold("awake"), timer: 0 };
  live.timer = window.setTimeout(endWake, WAKE_MS);
}

/** Ends the press's hold, if one is live. */
export function endWake() {
  const held = live;
  if (!held) return;
  live = null;
  window.clearTimeout(held.timer);
  held.release();
}

/**
 * Lets presses wake `context`, the router's active context: the one an open from the shown screen
 * navigates, once `primaryLive` has been true: the primary page sent its first live value. Call
 * once, in the shell.
 */
export function usePressWake(genesis: Genesis, context: string, primaryLive: boolean) {
  useEffect(() => {
    holder = { genesis, context };
    return () => { holder = null; endWake(); };
  }, [genesis, context]);
  useEffect(() => { if (primaryLive) armed = true; }, [primaryLive]);
}
