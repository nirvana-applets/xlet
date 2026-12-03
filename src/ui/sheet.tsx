import { useEffect, useId, useRef, type PointerEvent, type ReactNode } from "react";
import { useRouter } from "@nirvanacp/sdk/react";
import { Icon } from "./icons";

/** The control that opened the last sheet, so closing it can return focus there. */
let opener: HTMLElement | null = null;

/**
 * Call from the tap that opens a sheet. A long press focuses nothing, so it passes the pressed
 * element; a tap's control has focus.
 */
export function rememberOpener(element?: HTMLElement) {
  opener = element ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
}

/** A text field: focusing it again would open the keyboard the person did not ask for. */
const typesText = (element: HTMLElement) => element instanceof HTMLTextAreaElement || element.isContentEditable
  || (element instanceof HTMLInputElement && !["button", "checkbox", "radio", "submit", "reset", "range", "color", "file", "image"].includes(element.type));

const CLOSE_SHARE = .25;   // drag past a quarter of the height (or width) to close
const FLICK = .6;          // px per ms
const SLOP = 10;           // px a side panel's drag moves before it counts as a drag

/**
 * A bottom sheet for an overlay screen. It rises on mount (CSS), sinks with the stage's
 * `sheet-close` when the router closes it, and follows a drag on its handle. The body scrolls; the
 * footer with the confirming action stays reachable with the keyboard open. Back, the backdrop,
 * Close and a drag all leave through `back()`, so Android Back closes it first.
 *
 * `side="left"` draws it as a panel from the start edge instead (the side menu): it slides in,
 * leaves with `sheet-close-left`, and follows a sideways drag anywhere on it.
 */
export function Sheet({ title, footer, side = "bottom", children }: {
  title: ReactNode; footer?: ReactNode; side?: "bottom" | "left"; children: ReactNode;
}) {
  const { back } = useRouter();
  const sheet = useRef<HTMLElement>(null);
  const heading = useId();
  const drag = useRef<{ x: number; y: number; at: number; d: number; active: boolean } | null>(null);
  const left = side === "left";

  useEffect(() => {
    // A field that took focus as the sheet mounted (`autoFocus`) keeps it.
    if (!sheet.current?.contains(document.activeElement)) sheet.current?.focus({ preventScroll: true });
    return () => {
      const target = opener;
      opener = null;
      // The screen under the sheet stays mounted, so its control is still there.
      if (target?.isConnected && !typesText(target)) requestAnimationFrame(() => target.focus({ preventScroll: true }));
    };
  }, []);

  const size = (node: HTMLElement) => left ? node.offsetWidth : node.offsetHeight;
  const begin = (event: PointerEvent<HTMLElement>, active: boolean) => {
    drag.current = { x: event.clientX, y: event.clientY, at: event.timeStamp, d: 0, active };
    if (active) {
      event.currentTarget.setPointerCapture(event.pointerId);
      sheet.current?.classList.add("dragging");
    }
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    const state = drag.current;
    const node = sheet.current;
    if (!state || !node) return;
    if (left && !state.active) {
      // A side panel's rows take taps and its body scrolls: only a mostly sideways move drags it.
      const dx = event.clientX - state.x;
      const dy = event.clientY - state.y;
      if (dx > -SLOP || Math.abs(dx) < Math.abs(dy)) return;
      state.active = true;
      state.at = event.timeStamp;
      event.currentTarget.setPointerCapture(event.pointerId);
      node.classList.add("dragging");
    }
    if (!state.active) return;
    state.d = left ? Math.max(0, state.x - event.clientX) : Math.max(0, event.clientY - state.y);
    node.style.transform = left ? `translateX(${-state.d}px)` : `translateY(${state.d}px)`;
    node.classList.toggle("armed", state.d > size(node) * CLOSE_SHARE);
  };
  const release = (event: PointerEvent<HTMLElement>) => {
    const state = drag.current;
    const node = sheet.current;
    drag.current = null;
    if (!state?.active || !node) return;
    node.classList.remove("dragging", "armed");
    const speed = state.d / Math.max(1, event.timeStamp - state.at);
    // Closing leaves the transform where the drag stopped, so the closing copy leaves from there.
    if (state.d > size(node) * CLOSE_SHARE || speed > FLICK) back();
    else node.style.transform = "";
  };
  const panelDrag = left
    ? { onPointerDown: (event: PointerEvent<HTMLElement>) => begin(event, false), onPointerMove: move, onPointerUp: release, onPointerCancel: release }
    : {};

  return <div className={`sheet-layer${left ? " left" : ""}`}>
    <div className="sheet-backdrop" onClick={() => back()} />
    <section className={`sheet${left ? " left" : ""}`} role="dialog" aria-modal="true" aria-labelledby={heading} tabIndex={-1} ref={sheet} {...panelDrag}>
      {!left && <div className="sheet-grip" aria-hidden="true"
        onPointerDown={event => begin(event, true)}
        onPointerMove={move} onPointerUp={release} onPointerCancel={release}>
        <span />
      </div>}
      <header className="sheet-head">
        <h2 id={heading}>{title}</h2>
        <button type="button" className="icon-button" aria-label="Close" onClick={() => back()}><Icon name="close" /></button>
      </header>
      <div className="sheet-body">{children}</div>
      {footer && <footer className="sheet-foot">{footer}</footer>}
    </section>
  </div>;
}

/** A confirmation inside a screen or sheet: the warning sits beside the control it is about. */
export function Confirm({ text, confirm, cancel = "Keep", busy, onConfirm, onCancel, danger = true }: {
  text: string; confirm: string; cancel?: string; busy?: boolean; danger?: boolean; onConfirm(): void; onCancel(): void;
}) {
  return <div className="confirm" role="group" aria-label={text}>
    <p>{text}</p>
    <div className="confirm-buttons">
      <button type="button" className="button secondary" disabled={busy} onClick={onCancel}>{cancel}</button>
      <button type="button" className={`button ${danger ? "danger" : "primary"}`} disabled={busy} aria-busy={busy} onClick={onConfirm}>{confirm}</button>
    </div>
  </div>;
}
