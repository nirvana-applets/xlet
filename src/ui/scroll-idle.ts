import { useEffect, useReducer, useRef } from "react";

/** A list waits this long after the last scroll or touch before it changes under the reader. */
export const IDLE_MS = 220;

/** A finger is on the screen. */
let touching = false;
/** When anything last scrolled, or a finger last lifted: a fling scrolls on after the lift. */
let movedAt = -Infinity;
/** When anything last scrolled; a lift alone does not count. */
let scrolledAt = -Infinity;
let timer = 0;
const waiting = new Set<() => void>();

/** True while a finger is down, or something scrolled within the last `IDLE_MS`, as a fling does. */
export function scrollBusy(): boolean {
  return touching || performance.now() - movedAt < IDLE_MS;
}

function schedule() {
  window.clearTimeout(timer);
  timer = 0;
  if (waiting.size === 0 || touching) return;
  timer = window.setTimeout(flush, Math.max(0, movedAt + IDLE_MS - performance.now()));
}

function flush() {
  timer = 0;
  if (scrollBusy()) { schedule(); return; }
  const due = [...waiting];
  waiting.clear();
  for (const run of due) run();
}

/** True while something is still scrolling, as a fling does: a scroll came within the last `ms`. */
export function scrolling(ms = 100): boolean {
  return performance.now() - scrolledAt < ms;
}

/** Runs `run` once nothing scrolls and no finger is down, at once when that is now. Returns a cancel. */
export function whenIdle(run: () => void): () => void {
  waiting.add(run);
  if (!timer) schedule();
  return () => { waiting.delete(run); };
}

// Capture listeners on the document see every scroller's scrolls, which do not bubble. Touch events,
// not pointer events: the browser cancels the pointer when a pan starts, while the finger stays down.
if (typeof document !== "undefined") {
  const options = { capture: true, passive: true } as const;
  document.addEventListener("touchstart", () => { touching = true; window.clearTimeout(timer); timer = 0; }, options);
  const lift = (event: TouchEvent) => {
    if (event.touches.length > 0) return;
    touching = false;
    movedAt = performance.now();
    schedule();
  };
  document.addEventListener("touchend", lift, options);
  document.addEventListener("touchcancel", lift, options);
  document.addEventListener("scroll", () => {
    movedAt = scrolledAt = performance.now();
    if (waiting.size > 0 && !touching && !timer) schedule();
  }, options);
}

/**
 * `value` as the screen should draw it: a change that arrives while a finger is down or the list
 * is still moving waits, and the newest value shows once the list is idle, so rows never change or
 * reorder under the finger. A change while idle shows at once. No change is lost: the value shown
 * after the wait is the newest one. A change of `of`, what the value belongs to (a page, a row's
 * key), is not a patch: its value shows at once.
 */
export function useSettled<T>(value: T, of?: unknown): T {
  const shown = useRef({ value, of });
  const [wakes, wake] = useReducer((count: number) => count + 1, 0);
  if (shown.current.value !== value && (shown.current.of !== of || !scrollBusy())) shown.current = { value, of };
  const held = shown.current.value !== value;
  // A wake that finds the list busy again, as a new touch right after it, waits once more.
  useEffect(() => held ? whenIdle(wake) : undefined, [held, wakes]);
  return shown.current.value;
}
