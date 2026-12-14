/**
 * The X applet's data layer: the page module's feeds as framework-free stores, one module per
 * surface, sharing one scheduler (every store changes once per animation frame), one post table
 * and one `more` runner. A renderer reaches it through `src/view/renderer.ts`. Nothing here
 * imports a UI framework.
 *
 * Account-specific feeds wait for the live page on cold start.
 */
import type { Hacklet } from "hacklet/sdk";
import { createAlerts } from "../alerts/watch.ts";
import { createScheduler, feedStore, type FeedStore } from "hacklet/sdk/data";
import { watchId } from "../shared/feeds.ts";
import { createAccumulator, type AccumulateOptions, type Accumulator } from "./accumulate.ts";
import { createActions } from "./actions.ts";
import { createDisplay } from "./display.ts";
import { createExplore } from "./explore.ts";
import { createFailures } from "./failures.ts";
import { createHome } from "./home.ts";
import { createMarks } from "./marks.ts";
import { createNotifications } from "./notifications.ts";
import { createPosts } from "./posts.ts";
import { createPresentation } from "./presentation.ts";
import { createProfile } from "./profile.ts";
import { createRoute } from "./route.ts";
import { createSaved } from "./saved.ts";
import { createSearch } from "./search.ts";
import { createSession } from "./session.ts";
import { createThread } from "./thread.ts";
import type { Deps, More } from "./types.ts";

export type { Deps, ListSnapshot, More, Status, Store } from "./types.ts";
export type { HomeSnapshot } from "./home.ts";
export type { Overlay, Outcome, Posts } from "./posts.ts";
export type { RouteState } from "./route.ts";
export type { PresentationState } from "./presentation.ts";
export type { Marks } from "./marks.ts";
export type { Display } from "./display.ts";

/** The longest a `more` may run before the list takes another. */
const MORE_DEADLINE_MS = 12_000;

/** How long video counts gather before `media.files` logs them. */
const VIDEO_LOG_MS = 5_000;

/**
 * Logs `media.files` with how many videos the posts read carried and how many of those came with
 * an MP4 file the applet can play, counted since the last event. Counts only, no post data.
 */
function countVideos(hacklet: Hacklet) {
  let videos = 0;
  let withFile = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  return (more: number, files: number) => {
    videos += more;
    withFile += files;
    timer ??= setTimeout(() => {
      timer = null;
      hacklet.debug("media.files", { videos, withFile });
      videos = 0;
      withFile = 0;
    }, VIDEO_LOG_MS);
  };
}

export function createAppData(hacklet: Hacklet) {
  const context = hacklet.context("primary");
  context.restWhenIdle?.(true);
  const scheduler = createScheduler();
  context.subscribe(() => scheduler.schedule());
  const posts = createPosts(scheduler, countVideos(hacklet));

  const stores = new Map<string, FeedStore<unknown, unknown>>();
  const feed = <R = unknown, V = unknown>(name: string, options: { key?: string; persist?: boolean } = {}): FeedStore<R, V> => {
    const id = watchId(name, options.key);
    let store = stores.get(id);
    if (!store) {
      store = feedStore(context, name, { key: options.key, persist: options.persist, scheduler, id });
      stores.set(id, store);
    }
    return store as FeedStore<R, V>;
  };

  const runningMore = new Set<string>();
  const more: More = {
    running: (name, key) => runningMore.has(watchId(name, key)),
    run(name, key) {
      const id = watchId(name, key);
      if (runningMore.has(id)) return;
      runningMore.add(id);
      scheduler.schedule();
      context.invoke("more", key === undefined ? { feed: name } : { feed: name, key }, { deadlineMs: MORE_DEADLINE_MS })
        .catch(() => undefined)
        .finally(() => { runningMore.delete(id); scheduler.schedule(); });
    },
  };

  const display = createDisplay(scheduler);
  const failure = createFailures(name => feed<never, unknown>(name));
  const accumulators = new Set<{ reset(): void }>();
  const accumulator = <T>(options: AccumulateOptions<T>): Accumulator<T> => {
    const held = createAccumulator(options);
    accumulators.add(held);
    return held;
  };
  const deps: Deps = { hacklet, context, scheduler, posts, more, display, feed, failure, accumulator };
  const session = createSession(deps);
  const home = createHome(deps);
  const route = createRoute(deps);
  const presentation = createPresentation(deps, session);

  // A resync of the same page can republish the former viewer's timeline.
  // Retire its source before opening a clean document. Keep unused contexts lazy.
  let account: string | null = null;
  let accountEpoch = 0;
  const accountListeners = new Set<() => void>();
  session.state.subscribe(() => {
    const { signedIn, viewer } = session.state.getSnapshot();
    const handle = signedIn === false ? null : viewer?.handle?.toLowerCase() ?? null;
    if ((handle === null && signedIn !== false) || handle === account) return;
    const changed = account !== null;
    account = handle;
    if (!changed) return;
    accountEpoch++;
    posts.clear();
    for (const held of accumulators) held.reset();
    home.forgetNew();
    for (const id of hacklet.contextIds) {
      const other = hacklet.context(id);
      const started = other.state.generation > 0 || other.state.loading;
      other.forget({ retireSource: true });
      if (started) void other.navigate("https://x.com/home", { mode: "replace" }).catch(() => {
        // Keep the old source retired. A later user navigation can still recover.
      });
    }
    for (const listener of [...accountListeners]) listener();
  });

  return {
    epoch: {
      getSnapshot: () => accountEpoch,
      subscribe(listener: () => void) {
        accountListeners.add(listener);
        return () => { accountListeners.delete(listener); };
      },
    },
    /** Calls `listener` when X shows another account than the one the data belonged to. */
    onAccountChange(listener: () => void) {
      accountListeners.add(listener);
      return () => { accountListeners.delete(listener); };
    },
    scheduler,
    posts,
    display,
    route,
    presentation,
    /** The applet's notifications, started and stopped by the settings (decision-0097). */
    alerts: createAlerts(deps, session, route, presentation),
    marks: createMarks(hacklet),
    home,
    thread: createThread(deps),
    profile: createProfile(deps, session),
    search: createSearch(deps),
    explore: createExplore(deps),
    notifications: createNotifications(deps),
    saved: createSaved(deps),
    session,
    actions: createActions(deps, session.liveHandle, () => accountEpoch),
  };
}

export type AppData = ReturnType<typeof createAppData>;
