import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useRouter } from "@nirvanacp/sdk/react";
import { dismissPill, usePill } from "../ai/asks";
import { KEY_REFUSED } from "../ai/providers";
import { Icon } from "../ui/icons";

const DISMISS_PX = 72;

/** True while a text field has focus, which on a phone means the keyboard is up. */
function useTyping(): boolean {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const check = () => {
      const node = document.activeElement;
      setTyping(node instanceof HTMLTextAreaElement || (node instanceof HTMLInputElement && !["checkbox", "radio", "button"].includes(node.type)));
    };
    document.addEventListener("focusin", check);
    document.addEventListener("focusout", check);
    return () => { document.removeEventListener("focusin", check); document.removeEventListener("focusout", check); };
  }, []);
  return typing;
}

/**
 * The answer pill, full width above the tabs: "Thinking…" with a soft pulse while a request runs, then the
 * start of the answer or the failure. A tap opens the answer; a swipe right or Close dismisses it.
 * It stays out of the way of sheets, the composer and the keyboard. It moves only by transform
 * and opacity.
 */
export function AskPill({ hidden }: { hidden: boolean }) {
  const pill = usePill();
  const { navigate } = useRouter();
  const typing = useTyping();
  const node = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; d: number } | null>(null);
  const moved = useRef(false);
  if (!pill || hidden || typing) return null;

  const title = pill.state === "thinking" ? `Thinking…${pill.waiting ? ` ${pill.waiting} waiting` : ""}`
    : pill.state === "failed" ? "The answer failed" : "Answer ready";
  const detail = pill.state === "thinking" ? "Keep reading; it will wait here" : pill.preview || (pill.state === "failed" ? "Tap to see why" : "Tap to read it");
  const open = () => {
    if (!pill.chatId) return dismissPill();
    if (pill.state !== "thinking") dismissPill();
    // A refused key opens what to do about it; any other answer opens the answer.
    navigate({ screen: pill.state === "failed" && pill.preview === KEY_REFUSED ? "keyrefused" : "answer", params: { id: pill.chatId } });
  };
  const down = (event: PointerEvent<HTMLDivElement>) => { drag.current = { x: event.clientX, d: 0 }; };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || !node.current) return;
    state.d = Math.max(0, event.clientX - state.x);
    if (state.d > 6) event.currentTarget.setPointerCapture(event.pointerId);
    node.current.style.transform = `translateX(${state.d}px)`;
    node.current.style.opacity = String(Math.max(.2, 1 - state.d / 160));
  };
  const up = () => {
    const state = drag.current;
    drag.current = null;
    if (!node.current || !state) return;
    moved.current = state.d > 6;
    if (state.d > DISMISS_PX) return dismissPill();
    node.current.style.transform = "";
    node.current.style.opacity = "";
  };

  return <div className={`ask-pill ${pill.state}`} ref={node} role="status" aria-live="polite"
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
    <button type="button" className="ask-pill-open" onClick={() => { if (!moved.current) open(); moved.current = false; }}>
      <span className="ask-pill-orb" aria-hidden="true" />
      <span className="ask-pill-text"><strong>{title}</strong><span>{detail}</span></span>
      {pill.state === "ready" && <span className="ask-pill-go">Open</span>}
    </button>
    {pill.state !== "ready" && <button type="button" className="icon-button small" aria-label="Dismiss" onClick={() => dismissPill()}><Icon name="close" /></button>}
  </div>;
}
