import { useEffect, useReducer, useRef } from "react";

/** A list waits this long after the last scroll or touch before it changes under the reader. */
export const IDLE_MS = 220;

/**
 * A finger is on the screen. A touch that sends no event for `TOUCH_LOST_MS` counts as ended: its
 * end may never come, as when the touched row is recycled or removed and the end goes to a node
 * outside the document.
 */
let touching = false;
/** How long a touch may send no event before it counts as ended. */
const TOUCH_LOST_MS = 3000;
let touchTimer = 0;
/** When the touches under way last sent an event. */
let touchedAt = -Infinity;
/** The elements the touches under way started on, which still get their end events once detached. */
const touchTargets = new Set<EventTarget>();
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
  const atTarget = { passive: true } as const;
  const endTouch = () => {
    window.clearTimeout(touchTimer);
    touchTimer = 0;
    for (const target of touchTargets) {
      target.removeEventListener("touchmove", alive);
      target.removeEventListener("touchend", lift);
      target.removeEventListener("touchcancel", lift);
    }
    touchTargets.clear();
    if (!touching) return;
    touching = false;
    movedAt = performance.now();
    schedule();
  };
  // A touch is still on while its events come; one silent for `TOUCH_LOST_MS` is over. A move only
  // notes the time: the one timer checks it when it fires.
  const check = () => {
    const quiet = performance.now() - touchedAt;
    if (quiet >= TOUCH_LOST_MS) endTouch();
    else touchTimer = window.setTimeout(check, TOUCH_LOST_MS - quiet);
  };
  function alive() {
    touchedAt = performance.now();
    if (!touchTimer) touchTimer = window.setTimeout(check, TOUCH_LOST_MS);
  }
  function lift(event: Event) {
    if ((event as TouchEvent).touches.length > 0) return;
    endTouch();
  }
  document.addEventListener("touchstart", event => {
    touching = true;
    window.clearTimeout(timer);
    timer = 0;
    alive();
    // The end also goes to the touched element itself, which hears it even once it left the document.
    const target = event.target;
    if (target && !touchTargets.has(target)) {
      touchTargets.add(target);
      target.addEventListener("touchmove", alive, atTarget);
      target.addEventListener("touchend", lift, atTarget);
      target.addEventListener("touchcancel", lift, atTarget);
    }
  }, options);
  document.addEventListener("touchmove", alive, options);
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
