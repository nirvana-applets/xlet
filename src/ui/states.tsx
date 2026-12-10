import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "@nirvanacp/sdk/react";
import type { ErrorBody } from "@nirvanacp/sdk";
import { RetryButton, useToast } from "./feedback";

/** How long a screen may show only its loading state before it offers Retry. */
export const LOAD_DEADLINE_MS = 12_000;

/** True once `on` has held, without a break and for the same `key`, for `ms`. */
export function useHeld(on: boolean, key: string, ms: number): boolean {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => setHeld(true), ms);
    return () => { clearTimeout(timer); setHeld(false); };
  }, [on, key, ms]);
  return on && held;
}

/**
 * A loading state that held 12 s for the same `key`: the screen then shows `LateError` instead of
 * its skeleton. `retry` reloads X's page and waits another 12 s.
 */
export function useLate(waiting: boolean, key: string): { late: boolean; retry(): void } {
  const { reload } = useRouter();
  const [attempt, setAttempt] = useState(0);
  const late = useHeld(waiting, `${key}\n${attempt}`, LOAD_DEADLINE_MS);
  return { late, retry: () => { setAttempt(n => n + 1); reload(); } };
}

/** Tells once, as a toast, each refresh that ended without a fresh copy (`count` grows by one). */
export function useRefreshFailed(count: number, text: string) {
  const { show } = useToast();
  const seen = useRef(count);
  useEffect(() => {
    if (count > seen.current) show({ text });
    seen.current = count;
  }, [count, text, show]);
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

/** A failed load with nothing to show: the reason, Retry, and the website. */
export function LoadError({ error, site, onRetry }: {
  error: Pick<ErrorBody, "message"> & { code: string } | null | undefined; site: string; onRetry?(): void;
}) {
  const { reload, viewWebsite } = useRouter();
  const message = error?.code === "NOT_READY" || error?.code === "DEADLINE" ? `${site} did not answer in time.`
    : error?.message || "This page could not be read.";
  return <Notice title={`Couldn't load ${site}`} role="alert">
    <p>{message}</p>
    <div className="row-buttons">
      <RetryButton error={error} onRetry={onRetry ?? (() => reload())} />
      <button type="button" className="button secondary" onClick={() => viewWebsite()}>View website <WebsiteCue /></button>
    </div>
  </Notice>;
}

/** A screen that waited 12 s for X without a row: X did not answer in time, Retry or the website. */
export function LateError({ onRetry }: { onRetry(): void }) {
  return <LoadError error={LATE} site="X" onRetry={onRetry} />;
}

const LATE = { code: "DEADLINE", message: "" };
