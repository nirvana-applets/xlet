import { IDLE_MS } from "./scroll-idle";

/**
 * Marks a scroller with `scrolling` from its first scroll until `IDLE_MS` after its last, so the
 * theme can drop what costs paint while it moves: the shadows of the pills that float over a list.
 */
const moving = new Map<Element, number>();

if (typeof document !== "undefined") {
  document.addEventListener("scroll", event => {
    const scroller = event.target;
    if (!(scroller instanceof Element)) return;
    const timer = moving.get(scroller);
    if (timer === undefined) scroller.classList.add("scrolling");
    else window.clearTimeout(timer);
    moving.set(scroller, window.setTimeout(() => {
      moving.delete(scroller);
      scroller.classList.remove("scrolling");
    }, IDLE_MS));
  }, { capture: true, passive: true });
}
