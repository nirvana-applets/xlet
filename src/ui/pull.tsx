import { useEffect, useLayoutEffect, useRef, useState, type RefObject, type TouchEvent } from "react";
import { useRouter } from "@nirvanacp/sdk/react";

const PULL_TRIGGER = 72; // px of indicator travel that arms a refresh
const PULL_MAX = 112;

export interface PullState {
  active: boolean;
  /** The indicator the pull moves: each touch move writes its transform, with no render. */
  indicator: RefObject<HTMLDivElement | null>;
  handlers: { onTouchStart(event: TouchEvent<HTMLElement>): void; onTouchMove(event: TouchEvent<HTMLElement>): void; onTouchEnd(): void; onTouchCancel(): void };
}

/**
 * Draws the indicator at `pull` px of travel; none and not refreshing hides it. The arrow's angle lives only
 * in `--turn` on its span, which the CSS rotates by and the spin starts from; a pull of 0 leaves it alone, so
 * the reset as the finger lifts on an armed pull does not lose the angle the spin starts from.
 */
function drawPull(indicator: HTMLDivElement | null, pull: number, active: boolean) {
  if (!indicator) return;
  const turn = Math.min(1, pull / PULL_TRIGGER);
  const ending = !active && !pull && indicator.classList.contains("active");
  indicator.classList.toggle("active", active);
  indicator.classList.toggle("armed", pull >= PULL_TRIGGER);
  window.clearTimeout(Number(indicator.dataset.hide) || 0);
  if (ending) {
    // The refresh ended: fade and scale out over 150 ms, then hide.
    indicator.classList.add("leaving");
    indicator.style.transform = "translate(-50%, 56px) scale(.6)";
    indicator.style.opacity = "0";
    indicator.dataset.hide = String(window.setTimeout(() => { indicator.classList.remove("leaving"); indicator.style.visibility = "hidden"; }, 150));
    return;
  }
  if (pull || active) indicator.classList.remove("leaving");
  else if (indicator.classList.contains("leaving")) return;
  indicator.style.visibility = pull || active ? "visible" : "hidden";
  indicator.style.transform = `translate(-50%, ${active ? 56 : pull}px)`;
  indicator.style.opacity = String(active ? 1 : turn);
  const turner = indicator.firstElementChild as HTMLElement | null;
  if (turner && pull && !active) turner.style.setProperty("--turn", `${turn * 270}deg`);
}

/**
 * Spread `handlers` on the screen's scroller. `loading` is `status.status === "loading" || status.stale`.
 * `onRefresh` replaces the router's reload, for a screen whose data layer runs the refresh.
 */
export function usePullToRefresh(loading: boolean, contextId?: string, onRefresh?: () => void): PullState {
  const { reload } = useRouter();
  const [active, setActive] = useState(false);
  const indicator = useRef<HTMLDivElement>(null);
  const pull = useRef(0);
  const origin = useRef<number | null>(null);
  const started = useRef(false);

  // Before the paint, so a refresh starting as the finger lifts shows the spinner in the same frame.
  useLayoutEffect(() => { drawPull(indicator.current, pull.current, active); }, [active]);
  useEffect(() => {
    if (!active) return;
    if (loading) started.current = true;
    else if (started.current) { setActive(false); return; }
    const limit = window.setTimeout(() => setActive(false), 10000);
    return () => window.clearTimeout(limit);
  }, [active, loading]);

  const move = (to: number) => {
    if (to === pull.current) return;
    pull.current = to;
    drawPull(indicator.current, to, active);
  };
  const run = () => { if (active) return; setActive(true); started.current = false; if (onRefresh) onRefresh(); else reload(contextId); };
  const reset = () => { origin.current = null; move(0); };
  return {
    active, indicator,
    handlers: {
      onTouchStart: event => { origin.current = event.currentTarget.scrollTop <= 0 && !active ? event.touches[0]!.clientY : null; },
      onTouchMove: event => {
        if (origin.current === null) return;
        const dy = event.touches[0]!.clientY - origin.current;
        if (dy <= 0 || event.currentTarget.scrollTop > 0) { reset(); return; }
        move(Math.min(PULL_MAX, dy * 0.5));
      },
      onTouchEnd: () => { if (origin.current !== null && pull.current >= PULL_TRIGGER) run(); reset(); },
      onTouchCancel: reset,
    },
  };
}

/** The pull indicator, always mounted and hidden at rest, so a pull moves it without a render. */
export function PullIndicator({ state }: { state: PullState }) {
  return <div ref={state.indicator} className="pull-indicator" aria-hidden="true" style={{ visibility: "hidden", opacity: 0 }}>
    <span>
      <svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 0-2.3 5.7M20 5v7h-7" /></svg>
    </span>
  </div>;
}
