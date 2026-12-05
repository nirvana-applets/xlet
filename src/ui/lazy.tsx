import { Component, lazy, Suspense, type ComponentType, type ReactNode } from "react";
import { whenIdle } from "./scroll-idle";
import { Notice } from "./states";

/** A screen whose code is a chunk of its own, fetched on first use or by `prefetchScreens`. */
export type LazyScreen<P> = ComponentType<P> & { preload(): Promise<void> };

const preloads: (() => Promise<void>)[] = [];

/**
 * A screen loaded with `import()` on first use. Once its module is in, it renders directly, without
 * suspending, so a screen that `prefetchScreens` already fetched shows on its first frame; before
 * that it suspends through `React.lazy`, and the `ScreenBoundary` around it draws nothing. A failed
 * import is tried once more at once; when that fails too, the screen throws to its `ScreenBoundary`,
 * and the next render, as its Try again, imports afresh: `React.lazy` keeps a failure, so a new one
 * takes its place. `prefetch: false` keeps it out of `prefetchScreens`, for code only some starts need.
 */
export function lazyScreen<M, P extends object>(load: () => Promise<M>, pick: (module: M) => ComponentType<P>, { prefetch = true } = {}): LazyScreen<P> {
  let loaded: ComponentType<P> | null = null;
  let pending: Promise<void> | null = null;
  const suspending = () => lazy(async () => { await preload(); return { default: loaded! }; });
  let Suspending = suspending();
  const preload = () => pending ??= load().catch(() => load()).then(module => { loaded = pick(module); }, error => {
    pending = null;
    Suspending = suspending();
    throw error;
  });
  const Screen = ((props: P) => {
    const Loaded = loaded;
    return Loaded ? <Loaded {...props} /> : <Suspending {...props} />;
  }) as LazyScreen<P>;
  Screen.preload = preload;
  if (prefetch) preloads.push(preload);
  return Screen;
}

/**
 * The `Suspense` around lazy screens, with what a screen that cannot load shows instead of a blank
 * stage: a short notice with Try again, which renders the screen again and so imports its chunk
 * afresh. `quiet` shows nothing instead, for an overlay that may come another time. A change of
 * `at`, the screen shown, starts clean.
 */
export class ScreenBoundary extends Component<{ at?: unknown; quiet?: boolean; children?: ReactNode }, { failed: boolean; at?: unknown }> {
  override state: { failed: boolean; at?: unknown } = { failed: false, at: this.props.at };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: { at?: unknown }, state: { failed: boolean; at?: unknown }) {
    return props.at !== state.at ? { failed: false, at: props.at } : null;
  }

  override render() {
    if (!this.state.failed) return <Suspense fallback={null}>{this.props.children}</Suspense>;
    if (this.props.quiet) return null;
    return <div className="screen">
      <Notice title="This screen didn't load" role="alert">
        <p>Check your connection and try again.</p>
        <div className="row-buttons">
          <button type="button" className="button secondary" onClick={() => this.setState({ failed: false })}>Try again</button>
        </div>
      </Notice>
    </div>;
  }
}

/** How long after the first screen shows the lazy screens start to load. */
const PREFETCH_DELAY_MS = 1500;

let prefetching = false;

/**
 * Fetches every lazy screen's chunk in the background, one at a time, each when the browser is
 * idle and nothing scrolls, so a first open is as quick as a later one. Runs once.
 */
export function prefetchScreens(): void {
  if (prefetching) return;
  prefetching = true;
  const idle = (run: () => void) => {
    whenIdle(() => {
      if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(run, { timeout: 2000 });
      else window.setTimeout(run, 50);
    });
  };
  const queue = [...preloads];
  const next = () => {
    const preload = queue.shift();
    if (!preload) return;
    idle(() => { void preload().catch(() => undefined).then(next); });
  };
  window.setTimeout(next, PREFETCH_DELAY_MS);
}
