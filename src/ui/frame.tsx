import { createContext, useCallback, useContext, useState, type CSSProperties, type ReactNode } from "react";
import type { LinkHint } from "@nirvanacp/sdk";
import { ScrollMemory, useRouter, useRouterActions } from "@nirvanacp/sdk/react";
import { showNewest } from "../feed-hold";
import { ProgressBar } from "./feedback";
import { PullIndicator, usePullToRefresh } from "./pull";
import { Icon } from "./icons";

/**
 * Website links go through the route table, which picks a screen or shows X's own page. The
 * router decides how the page gets there: X is a single-page website, so most routes move inside
 * the current document, and a search loads its URL (`navigation` in `routes.ts` and `main.tsx`).
 * `linkHint` says whether X's page shows a link to `url`, when the caller knows: Genesis then skips
 * looking for it (`"absent"`) or knows to follow it (`"present"`). Omitted when unknown.
 */
export function useOpenUrl() {
  const { navigate } = useRouterActions();
  return useCallback((url: string, linkHint?: LinkHint) => {
    try { navigate(linkHint ? { url, linkHint } : { url }); } catch (error) { console.error("X could not open", url, error); }
  }, [navigate]);
}

/**
 * True for the screen the shell shows as a tab's root, with the tab bar: the Profile tab's own
 * profile, which sits in the primary context like any profile, has no Back there.
 */
export const TabRoot = createContext(false);
export const useTabRoot = () => useContext(TabRoot);

/**
 * A screen's header. A pushed screen gets Back; a tab root gets none. The right side stays clear
 * for the shell's menu button (the kit's `--menu-corner` padding). Only a tab root sets its title
 * large: every pushed screen shares one title size and baseline, whatever it asks.
 */
export function TopBar({ title, sub, back = false, large = false, onBack, actions, children }: {
  title?: ReactNode; sub?: ReactNode; back?: boolean; large?: boolean; onBack?(): void; actions?: ReactNode; children?: ReactNode;
}) {
  const router = useRouter();
  // A screen restored as the first page of its tab has nothing behind it; Back then goes to the tab's start page.
  const goBack = () => {
    if (onBack) return onBack();
    const { state } = router;
    if (state.overlay.length === 0 && !state.leaveGuard && !state.contexts[state.active]?.canGoBack) router.select(state.active);
    else router.back();
  };
  return <header className={large && !back ? "top-bar large" : "top-bar"}>
    {back ? <button type="button" className="round-button" aria-label="Back" onClick={goBack}><Icon name="back" /></button>
      : <span className="top-bar-start" aria-hidden="true" />}
    {children ?? <div className="top-bar-title">
      <h1>{title}</h1>
      {sub && <p>{sub}</p>}
    </div>}
    {actions}
  </header>;
}

/** The labeled Refresh control for people who do not pull: an icon button whose name says what it does. */
export function RefreshButton({ busy, contextId, onRefresh }: { busy: boolean; contextId?: string; onRefresh?: () => void }) {
  const { reload } = useRouter();
  return <button type="button" className="icon-button" aria-label={busy ? "Refreshing" : "Refresh"} aria-busy={busy} disabled={busy}
    onClick={() => { showNewest(); if (onRefresh) onRefresh(); else reload(contextId); }}>
    <Icon name="refresh" className={busy ? "spinning" : undefined} />
  </button>;
}

/**
 * The scroller of a routed screen: the delayed progress bar above it, `aria-busy`, pull to refresh
 * and the scroll position the router remembers per history entry.
 */
export function PageScroller({ busy, contextId, pull = true, onRefresh, className, children }: {
  busy: boolean; contextId?: string; pull?: boolean; onRefresh?: () => void; className?: string; children: ReactNode;
}) {
  const state = usePullToRefresh(busy, contextId, onRefresh);
  return <>
    <ProgressBar active={busy} />
    <ScrollMemory className={`screen${className ? ` ${className}` : ""}`} aria-busy={busy} {...(pull ? state.handlers : {})}>
      {pull && <PullIndicator state={state} />}
      {children}
    </ScrollMemory>
  </>;
}

/**
 * A segmented control (content tabs inside a screen). The thumb slides under the chosen segment.
 * Each segment is a URL or a screen, so the route table decides where it goes.
 */
export function Segments({ label, options, active }: {
  label: string; options: { id: string; label: string; go(): void }[]; active: string;
}) {
  // Placed by index in CSS, not measured: a measurement taken while the screen was hidden would stay.
  const index = options.findIndex(option => option.id === active);
  return <nav className="segments" aria-label={label} style={{ "--count": options.length, "--index": Math.max(0, index) } as CSSProperties}>
    {options.map((option, i) => <button type="button" key={option.id} className="segment" style={{ "--i": i } as CSSProperties} aria-current={option.id === active ? "page" : undefined}
      onClick={() => option.id !== active && option.go()}><span>{option.label}</span></button>)}
    {index >= 0 && <i className="segment-thumb" style={{ transform: `translateX(${index * 100}%)` }} aria-hidden="true" />}
  </nav>;
}

/** A round avatar of a fixed size that fades in when it loads and keeps a neutral disc when it fails. */
export function Avatar(props: { src: string | null; size?: number; name?: string }) {
  return <AvatarImage key={props.src ?? ""} {...props} />; // a new src starts loading again
}

function AvatarImage({ src, size = 40, name }: { src: string | null; size?: number; name?: string }) {
  const [state, setState] = useState<"loading" | "loaded" | "failed">(() => (src && shown.has(src) ? "loaded" : "loading"));
  const initial = name?.trim().charAt(0).toUpperCase() ?? "";
  return <span className="avatar" style={{ width: size, height: size, fontSize: size * .42 }} aria-hidden="true">
    {(!src || state === "failed") && initial}
    {src && state !== "failed" && <img src={src} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer"
      className={state === "loaded" ? "loaded" : undefined} ref={img => { if (img && cached(img) && state === "loading") setState("loaded"); }} onLoad={() => { remember(src); setState("loaded"); }} onError={() => setState("failed")} />}
  </span>;
}

/** An image the browser already holds decoded: it shows at once, with no fade from its placeholder. */
const cached = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;

/**
 * The images this session already showed, at most `SHOWN_MAX`. A row drawn again, as Home's after
 * Explore, shows them at once: a lazy image is not `complete` until it is decoded again, so
 * `cached` alone would fade it in from its placeholder each time.
 */
const shown = new Set<string>();
const SHOWN_MAX = 4000;
function remember(src: string) {
  shown.delete(src);
  shown.add(src);
  if (shown.size > SHOWN_MAX) shown.delete(shown.values().next().value!);
}

/**
 * An image that fades in once loaded. `width` and `height` give its shape before it loads, such as
 * 1 by 1 for a square tile, so the row around it keeps its height.
 */
export function FadeImage(props: { src: string; alt?: string; width?: number; height?: number }) {
  return <FadeImageOnce key={props.src} {...props} />; // a new src fades in again
}

function FadeImageOnce({ src, alt = "", width, height }: { src: string; alt?: string; width?: number; height?: number }) {
  const [loaded, setLoaded] = useState(() => shown.has(src));
  return <img src={src} alt={alt} width={width} height={height} loading="lazy" referrerPolicy="no-referrer" className={loaded ? "fade-image loaded" : "fade-image"}
    ref={img => { if (img && cached(img) && !loaded) setLoaded(true); }} onLoad={() => { remember(src); setLoaded(true); }} />;
}
