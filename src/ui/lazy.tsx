import { lazy, type ComponentType } from "react";
import { whenIdle } from "./scroll-idle";

/** A screen whose code is a chunk of its own, fetched on first use or by `prefetchScreens`. */
export type LazyScreen<P> = ComponentType<P> & { preload(): Promise<void> };

const preloads: (() => Promise<void>)[] = [];

/**
 * A screen loaded with `import()` on first use. Once its module is in, it renders directly, without
 * suspending, so a screen that `prefetchScreens` already fetched shows on its first frame; before
 * that it suspends through `React.lazy`, and the `Suspense` around it draws nothing. `prefetch: false`
 * keeps it out of `prefetchScreens`, for code only some starts need.
 */
export function lazyScreen<M, P extends object>(load: () => Promise<M>, pick: (module: M) => ComponentType<P>, { prefetch = true } = {}): LazyScreen<P> {
  let loaded: ComponentType<P> | null = null;
  let pending: Promise<void> | null = null;
  const preload = () => pending ??= load().then(module => { loaded = pick(module); }, error => { pending = null; throw error; });
  const Suspending = lazy(async () => { await preload(); return { default: loaded! }; });
  const Screen = ((props: P) => {
    const Loaded = loaded;
    return Loaded ? <Loaded {...props} /> : <Suspending {...props} />;
  }) as LazyScreen<P>;
  Screen.preload = preload;
  if (prefetch) preloads.push(preload);
  return Screen;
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
