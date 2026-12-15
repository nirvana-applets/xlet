import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useRouterActions } from "hacklet/sdk/react";

export function Panel({ kind, title, close, children }: {
  kind: "viewer" | "drawer" | "sheet" | "dialog" | "menu"; title: string; close(): void; children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { setLeaveGuard, onConfirmLeave } = useRouterActions();
  const dismiss = useRef(close);
  dismiss.current = close;
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    setLeaveGuard("Close " + title);
    const stop = onConfirmLeave(() => dismiss.current());
    return () => { stop(); setLeaveGuard(null); node.close(); };
  }, [title, onConfirmLeave, setLeaveGuard]);
  return <dialog ref={dialog} className={kind} aria-label={title}
    onCancel={e => { e.preventDefault(); close(); }}
    onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div>{children}</div>
  </dialog>;
}
