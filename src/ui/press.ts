import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";
import { endWake, wakeOnPress } from "./wake";

const HOLD_MS = 450;
const SLOP_PX = 10;
/** When a long press last fired: a lift after it, still within the tap limit, opens nothing (X11). */
let heldAt = -Infinity;

/** Scrolls seen anywhere in the document, counted by one listener that every press shares. */
let scrolls = 0;
let listening = false;

/** The scroll count now, to compare with `scrolledSince` when the finger lifts. */
export function scrollMark(): number {
  if (!listening) {
    listening = true;
    document.addEventListener("scroll", () => { scrolls++; }, { capture: true, passive: true });
  }
  return scrolls;
}

/** Whether anything scrolled since `mark`. */
export function scrolledSince(mark: number): boolean {
  return scrolls !== mark;
}

/**
 * A long press on a control: `onLongPress` runs after 450 ms of a still finger. Moving 10 px, a
 * scroll, or lifting the finger first cancels it. It is handed the pressed element. The click that follows a long press is
 * swallowed, so the control's tap action does not run as well. Spread the handlers on the element.
 * A row of a list that recycles passes its key as `of`: when the row's component goes to another
 * key, a press under way and a swallowed click are dropped rather than acting on the new key.
 */
export function useLongPress(onLongPress: (target: HTMLElement) => void, enabled = true, of?: unknown) {
  const start = useRef<{ x: number; y: number; timer: number } | null>(null);
  const fired = useRef(false);
  const latest = useRef(onLongPress);
  latest.current = onLongPress;

  const cancel = () => {
    if (start.current) window.clearTimeout(start.current.timer);
    start.current = null;
  };

  useEffect(() => () => { cancel(); fired.current = false; }, [of]);

  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (!enabled || (event.pointerType === "mouse" && event.button !== 0)) return;
      cancel();
      fired.current = false;
      const target = event.currentTarget;
      const mark = scrollMark();
      const timer = window.setTimeout(() => {
        start.current = null;
        // Any scroll while the finger is down means the person is moving the list, not holding.
        if (scrolledSince(mark)) return;
        fired.current = true;
        heldAt = performance.now();
        latest.current(target);
      }, HOLD_MS);
      start.current = { x: event.clientX, y: event.clientY, timer };
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const origin = start.current;
      if (origin && Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > SLOP_PX) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onClickCapture(event: MouseEvent<HTMLElement>) {
      if (!fired.current) return;
      fired.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
    // Android's own long-press menu would otherwise open over the control.
    onContextMenu(event: MouseEvent<HTMLElement>) {
      if (enabled) event.preventDefault();
    },
  };
}

/** A tap moves at most this far, in CSS pixels, between finger down and up. */
const TAP_SLOP_PX = 8;
/** A tap is shorter than this; a longer press is a hold, not an open. */
const TAP_MS = 500;
/** How long after a handled tap its click is still swallowed. */
const CLICK_MS = 700;

/** The press under way: one finger at a time opens things. */
let press: { pointer: number; x: number; y: number; at: number; mark: number; target: Element } | null = null;
/** The element whose next click the tap already handled, and whether that tap opened something. */
let handled: { target: Element; at: number; opened: boolean } | null = null;

let guarding = false;

/**
 * The element drawn pressed. The class goes on at `pointerdown`, so the pressed look shows in the
 * next frame; `:active` waits for the browser to rule out a scroll first, and the look's own
 * transition faded it in. It comes off when the finger lifts, the press is cancelled (as when a pan
 * starts) or another press begins.
 */
let shownPressed: Element | null = null;
function showPressed(target: Element | null) {
  if (shownPressed === target) return;
  shownPressed?.classList.remove("pressed");
  shownPressed = target;
  target?.classList.add("pressed");
}

/**
 * Swallows the click that follows a tap that opened something when it lands outside the tapped
 * element: the tap may already have drawn the next screen, and that click would hit whatever now
 * lies under the finger. A tap that opened nothing, such as the lift that ends a scroll, leaves
 * other elements' clicks alone, and a new press outside the element ends the guard, so a quick tap
 * elsewhere always gets its click. Capture listeners on the document, installed on the first tap.
 * A click inside the element is left to the element's own `onClick`.
 */
function guardStrayClick() {
  if (guarding) return;
  guarding = true;
  document.addEventListener("pointerdown", event => {
    if (handled && !(event.target instanceof Node && handled.target.contains(event.target))) handled = null;
  }, { capture: true });
  document.addEventListener("click", event => {
    const done = handled;
    if (!done || !done.opened || performance.now() - done.at >= CLICK_MS) return;
    if (event.target instanceof Node && done.target.contains(event.target)) return;
    handled = null;
    event.preventDefault();
    event.stopPropagation();
  }, { capture: true });
}

/** Whether the press started on a link or control inside `row` that handles its own click. */
function onInner(event: PointerEvent<HTMLElement> | MouseEvent<HTMLElement>): boolean {
  const inner = (event.target as Element).closest("a, button, input, textarea, select, [role=button]");
  return inner !== null && inner !== event.currentTarget && event.currentTarget.contains(inner);
}

/**
 * Opens on the finger's lift rather than on the click, which Android's WebView sends later:
 * `open` runs on `pointerup` when the finger moved at most 8 px, nothing scrolled the list
 * between down and up, and the press lasted under 500 ms. `prepare` runs on `pointerdown` and only
 * readies what the next screen draws first, such as the record it opens with; it never navigates.
 * The element's own click that follows a press is swallowed, so nothing opens twice and a scroll
 * or a hold opens nothing; after a press that opened, the click is swallowed wherever it lands
 * until the next press, so it cannot hit the next screen. A click with no press before it, as
 * from a keyboard, opens. A press or click that starts on a link or control inside the element
 * leaves it to that control's own action. The press also wakes X's page at `pointerdown`
 * (`wakeOnPress`), so the page is at full speed when the lift opens; moving past 8 px, a cancelled
 * press or the open ends that hold. Spread the handlers on the element. Not a hook: every element shares one press, and one scroll listener.
 */
export function tap(open: () => void, prepare?: () => void) {
  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      // An inner control's press is its own; it may already be the press under way.
      if (onInner(event)) return;
      if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) { press = null; showPressed(null); return; }
      showPressed(event.currentTarget);
      press = { pointer: event.pointerId, x: event.clientX, y: event.clientY, at: performance.now(), mark: scrollMark(), target: event.currentTarget };
      wakeOnPress();
      prepare?.();
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      // A finger that moves past the slop is scrolling, not opening: the page need not wake.
      const start = press;
      if (start && start.pointer === event.pointerId && Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_SLOP_PX) endWake();
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const start = press;
      // The up bubbles from an inner control's press to the row: that press stays the inner one's.
      if (!start || start.target !== event.currentTarget || start.pointer !== event.pointerId) return;
      press = null;
      showPressed(null);
      guardStrayClick();
      const still = Math.hypot(event.clientX - start.x, event.clientY - start.y) <= TAP_SLOP_PX;
      const opened = still && !scrolledSince(start.mark) && performance.now() - start.at < TAP_MS && heldAt < start.at;
      handled = { target: event.currentTarget, at: performance.now(), opened };
      // The open starts the route, which holds the page itself while it loads; a still press that
      // opened nothing keeps its hold until `WAKE_MS`.
      if (opened) { open(); endWake(); }
      else if (!still) endWake();
    },
    // The browser cancels the press when a pan starts.
    onPointerCancel() { press = null; showPressed(null); endWake(); },
    onClick(event: MouseEvent<HTMLElement>) {
      // A click on a control inside the element is that control's, as its press was.
      if (onInner(event)) return;
      const done = handled;
      if (done && done.target === event.currentTarget && performance.now() - done.at < CLICK_MS) {
        handled = null;
        event.preventDefault();
        return;
      }
      // A link opens here, not as the WebView's own navigation.
      if (event.currentTarget instanceof HTMLAnchorElement) event.preventDefault();
      open();
    },
  };
}
