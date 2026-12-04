import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";

const HOLD_MS = 450;
const SLOP_PX = 10;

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
 */
export function useLongPress(onLongPress: (target: HTMLElement) => void, enabled = true) {
  const start = useRef<{ x: number; y: number; timer: number } | null>(null);
  const fired = useRef(false);
  const latest = useRef(onLongPress);
  latest.current = onLongPress;

  const cancel = () => {
    if (start.current) window.clearTimeout(start.current.timer);
    start.current = null;
  };

  useEffect(() => cancel, []);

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
