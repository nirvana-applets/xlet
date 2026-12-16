import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useRouterActions } from "hacklet/sdk/react";

const stack:{close:()=>void}[]=[];
let unsubscribe:(()=>void)|undefined;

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
    const entry={close:()=>dismiss.current()};
    stack.push(entry);
    if(stack.length===1) {
      setLeaveGuard("Close panel");
      unsubscribe=onConfirmLeave(()=>stack.at(-1)?.close());
    }
    return () => {
      stack.splice(stack.indexOf(entry),1);
      node.close();
      if(!stack.length){unsubscribe?.();unsubscribe=undefined;setLeaveGuard(null);}
      else setLeaveGuard("Close panel");
    };
  }, [onConfirmLeave, setLeaveGuard]);
  return <dialog ref={dialog} className={kind} aria-label={title}
    onCancel={e => { e.preventDefault(); close(); }}
    onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div>{children}</div>
  </dialog>;
}
