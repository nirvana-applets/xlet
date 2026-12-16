// src/ui/states.tsx
import { useEffect, useState, useRef, type ReactNode } from "react";
import { useRouter } from "hacklet/sdk/react";
import type { ErrorBody } from "hacklet/sdk";
import { RetryButton } from "./feedback";

/** A list placeholder: avatar and text rows. Build other shapes from the same .sk classes. */
export function Skeleton({ label, retry, rows = 7, avatar = true }: { label: string; retry?:()=>void; rows?: number; avatar?: boolean }) {
  const [offline,setOffline]=useState(!navigator.onLine);
  const [expired,expire]=useState(false);
  const [attempt,restart]=useState(0);
  const action=useRef(retry);
  action.current=retry;
  function again(){
    if (!navigator.onLine) return;
    setOffline(false);
    expire(false);
    restart(n=>n+1);
    if(action.current) action.current();
    else window.location.reload();
  }
  useEffect(()=>{
    const timer=setTimeout(()=>expire(true),10000);
    const lost=()=>setOffline(true);
    window.addEventListener("offline",lost);
    window.addEventListener("online",again);
    return ()=>{
      clearTimeout(timer);
      window.removeEventListener("offline",lost);
      window.removeEventListener("online",again);
    };
  },[attempt,label]);
  if(offline||expired)return <Notice role="alert" title={offline?"You’re offline":"This is taking too long"}>
    <button className="button secondary" onClick={again}>Retry</button>
  </Notice>;
  return <div className="skeleton" role="status" aria-busy="true" aria-label={label}>
    {Array.from({ length: rows }, (_, index) => <div key={index} className="skeleton-row" aria-hidden="true">
      {avatar && <span className="sk sk-avatar" />}
      <div><span className="sk sk-line" style={{ width: "40%" }} /><span className="sk sk-line" /><span className="sk sk-line" style={{ width: index % 3 === 2 ? "55%" : "75%" }} /></div>
    </div>)}
  </div>;
}

/** True once a loading state was shown, so the content that replaces it fades in; cached content does not. */
export function useSawLoading(loading: boolean): boolean {
  const saw = useRef(loading);
  if (loading) saw.current = true;
  return saw.current;
}

export function Notice({ title, children, role }: { title: string; children?: ReactNode; role?: "alert" | "status" }) {
  return <section className="notice" role={role}><h2>{title}</h2>{children}</section>;
}

/** The external-arrow cue on every control that shows the website. */
export function WebsiteCue() {
  return <svg className="website-cue" viewBox="0 0 24 24" role="img" aria-label="opens website"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" /></svg>;
}

/** A failed load with nothing to show: the reason, and Retry. */
export function LoadError({ error, site }: { error: ErrorBody | null | undefined; site: string }) {
  const { reload } = useRouter();
  const message = error?.code === "NOT_READY" || error?.code === "DEADLINE" ? `${site} did not answer in time.`
    : error?.message || "This page could not be read.";
  return <Notice title={`Couldn't load ${site}`} role="alert">
    <p>{message}</p>
    <div className="row-buttons">
      <RetryButton error={error} onRetry={() => reload()} />
    </div>
  </Notice>;
}
