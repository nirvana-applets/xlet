import { definePageModule, feed, value, type Command, type FeedHandle, type NetResponse, type Reader } from "@nirvanacp/sdk/page";
import { playVideo } from "./adapter/video.ts";
import { composerReady, composerState, discardComposer, holdsMedia, holdsText } from "./adapter/compose.ts";
import { PAGE_ROWS_MAX } from "./shared/feeds.ts";
import { accountEvidence } from "./page/account.ts";
import { startBlocking } from "./page/block.ts";
import { createCommands } from "./page/commands.ts";
import { fail, recovered, startFailures } from "./page/errors.ts";
import { createLists, type Lists } from "./page/lists.ts";
import { X_API_PATTERNS, xApiOf } from "./page/normalize.ts";
import type { Surface, SurfaceContext } from "./page/registry.ts";
import { tappedSignedOut, viewerHandle } from "./page/session.ts";
import { SURFACES } from "./page/surfaces.ts";
import { FEEDS } from "./shared/feeds.ts";

/**
 * The page module. The surfaces of `src/page/surfaces.ts` publish feeds from X's own GraphQL
 * responses (`xApiOf` tells X's API and the operation, on x.com or api.x.com), which one tap
 * copies as the page receives them, and add their commands and value readers. What is left on X's
 * page itself:
 *
 * - `account`: whether X's page shows an account, the router's sign-in evidence before X's first
 *   response arrives (`src/page/account.ts`);
 * - the composer readers and `discardComposer`: the applet's composer writes into X's own;
 * - `playVideo`: a video plays full screen in X's own player on the hidden page.
 *
 * X's own controls carry the account's session, which never leaves the page. The hidden page
 * loads no images, media or fonts (`src/page/block.ts`): the applet draws them from the URLs in
 * X's responses, and Hacklet lifts the block while it shows the website.
 */

const counts: Record<string, number> = {};
const count = (name: string, by = 1) => { if (by) counts[name] = (counts[name] ?? 0) + by; };
let lists: Lists | null = null;

const feedReaders: Record<string, Reader> = {};
const maxOf = new Map<string, number>();
for (const surface of SURFACES) {
  for (const declared of surface.feeds) {
    if (feedReaders[declared.name]) throw new Error(`Feed ${declared.name} is declared twice`);
    const { name, ...options } = declared;
    feedReaders[name] = feed(options);
    maxOf.set(name, declared.max ?? PAGE_ROWS_MAX);
  }
}

const surfaceCommands: Record<string, Command> = {};
const surfaceValues: Record<string, Reader> = {};
for (const surface of SURFACES) {
  Object.assign(surfaceCommands, surface.commands ?? {});
  Object.assign(surfaceValues, surface.values ?? {});
}

const byOperation = new Map<string, Surface[]>();
for (const surface of SURFACES) for (const op of surface.operations) byOperation.set(op, [...(byOperation.get(op) ?? []), surface]);
const patterns = [...new Set([...X_API_PATTERNS, ...SURFACES.flatMap(surface => surface.patterns ?? [])])];

export default definePageModule({
  readers: {
    ...feedReaders,
    ...surfaceValues,
    "ready.compose": value(composerReady),
    "composer.text": value(holdsText),
    "composer.media": value(holdsMedia),
    composer: value(composerState),
    account: value(doc => accountEvidence(doc, tappedSignedOut(), viewerHandle())),
  },
  commands: {
    ...surfaceCommands,
    ...createCommands(SURFACES, () => lists, () => ({ ...counts })),
    discardComposer: ({ document }) => discardComposer(document),
    playVideo: ({ document }, args) => playVideo(document, args),
  },
  start(page) {
    startBlocking(page);
    const handles = new Map<string, FeedHandle>();
    const handleOf = (name: string, key?: string): FeedHandle => {
      const id = key === undefined ? name : `${name}\u0000${key}`;
      let h = handles.get(id);
      if (!h) {
        h = key === undefined ? page.feed(name) : page.feed(name, key);
        handles.set(id, h);
        if (handles.size > 200) handles.delete(handles.keys().next().value!);
      }
      return h;
    };
    const scrolled = () => (page.document.scrollingElement ?? page.document.documentElement)?.scrollTop ?? 0;
    const current = createLists(handleOf, name => maxOf.get(name) ?? PAGE_ROWS_MAX, recovered);
    lists = current;
    startFailures(handleOf(FEEDS.loadErrors));
    /** The failed response being received, while the surfaces receive it; null for a 200 with JSON. */
    let failing: { op: string; status: number; filed: boolean } | null = null;
    const failed = (feed: string, key?: string | null) => {
      if (!failing) return;
      failing.filed = true;
      fail({ op: failing.op, status: failing.status, feed, key: key ?? null, at: Date.now() });
    };
    const ctx: SurfaceContext = { feed: handleOf, lists: current, location: page.location, document: page.document, scrolled, count, failed };

    // The tap first, so X's first responses are copied.
    page.net.tap(patterns, (response: NetResponse) => {
      // `tap.seen` counts every delivery, `tap.x` those of X's own API, `tap.unread` X's operations
      // no surface reads: the self-test tells "nothing tapped" from "X's API moved" from "unread".
      count("tap.seen");
      const api = xApiOf(response.url);
      if (!api) { count("tap.foreign"); return; }
      count("tap.x");
      const op = api.op;
      const targets = byOperation.get(op);
      if (!targets) { count("tap.unread"); return; }
      if (!targets.some(surface => surface.accepts?.(op) ?? true)) { count("tap.skipped"); return; }
      count(`op.${op}`);
      let json: unknown = null;
      if (response.status === 200 && response.body) {
        try { json = JSON.parse(response.body); } catch { count("errors.json"); }
      }
      failing = json === null && response.method !== "OPTIONS" ? { op, status: response.status, filed: false } : null;
      if (failing) count(`failed.${response.status}`);
      for (const surface of targets) {
        if (surface.accepts && !surface.accepts(op)) continue;
        try {
          surface.receive(op, response, json, ctx);
        } catch (error) {
          count(`errors.${surface.name}`);
          console.warn(`X applet: ${surface.name} could not read ${op}`, error);
        }
      }
      if (failing && !failing.filed) fail({ op, status: response.status, feed: null, key: null, at: Date.now() });
      failing = null;
    });

    const documented = SURFACES.filter(surface => surface.onDocument);
    if (documented.length) {
      page.onDocument(doc => {
        for (const surface of documented) {
          try { surface.onDocument!(doc, ctx); } catch (error) { count(`errors.${surface.name}`); console.warn(error); }
        }
      });
    }
  },
});
