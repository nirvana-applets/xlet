import { useEffect, useId, useRef, type ReactNode } from "react";
import { useRouterActions } from "@nirvanacp/sdk/react";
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

/**
 * The content of a sheet screen: its header with the title and Close, a body that scrolls and a
 * footer with the confirming action, which stays reachable with the keyboard open. The screen
 * stack draws the panel around it (the SDK's `SheetHost`): it rises, follows a drag on its grip
 * (the side menu, presented as a drawer, a sideways drag anywhere on it) and sinks when the
 * router closes it. Back, the backdrop, Close and a drag all leave through `back()`, so Android
 * Back closes it first.
 */
export function Sheet({ title, footer, children }: {
  title: ReactNode; footer?: ReactNode; side?: "bottom" | "left"; children: ReactNode;
}) {
  const { back } = useRouterActions();
  const head = useRef<HTMLElement>(null);
  const heading = useId();

  useEffect(() => {
    // The panel the stack draws takes its name from the title.
    head.current?.closest("[data-sheet-panel]")?.setAttribute("aria-labelledby", heading);
    return () => {
      const target = opener;
      opener = null;
      // The screen under the sheet stays mounted, so its control is still there.
      if (target?.isConnected && !typesText(target)) requestAnimationFrame(() => target.focus({ preventScroll: true }));
    };
  }, [heading]);

  return <>
    <header className="sheet-head" ref={head}>
      <h2 id={heading}>{title}</h2>
      <button type="button" className="icon-button" aria-label="Close" onClick={() => back()}><Icon name="close" /></button>
    </header>
    <div className="sheet-body">{children}</div>
    {footer && <footer className="sheet-foot">{footer}</footer>}
  </>;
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
