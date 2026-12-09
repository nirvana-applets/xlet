import { definePageModule, feed, value, type Command, type FeedHandle, type NetResponse, type Reader } from "@nirvanacp/sdk/page";
import {
  accountEvidence, accountReady, empty, selfAvatar, exploreReady, handle, header, loadMore, mediaReady, people, photos, postReady,
  openQuote, posts, profileReady, quote, results, setBookmarked, setLiked, setReposted, thread, tiles, timelineReady, trends,
} from "./adapter/pages.ts";
import { playVideo } from "./adapter/video.ts";
import { composerReady, composerState, discardComposer, holdsMedia, holdsText } from "./adapter/compose.ts";
import { PAGE_ROWS_MAX } from "./shared/feeds.ts";
import { createCommands } from "./page/commands.ts";
import { createLists, type Lists } from "./page/lists.ts";
import { operationOf } from "./page/normalize.ts";
import type { Surface, SurfaceContext } from "./page/registry.ts";
import { SURFACES } from "./page/surfaces.ts";

/**
 * The page module. Two sources, side by side while the screens move over:
 *
 * - The surfaces of `src/page/surfaces.ts` publish feeds from X's own GraphQL responses, which one
 *   tap copies as the page receives them, and add their commands and value readers.
 * - The DOM readers and commands below serve the screens not moved yet. Two of them are renamed
 *   (`dom.thread`, `dom.trends`) because feeds now hold their old names.
 *
 * X's own controls carry the account's session, which never leaves the page. Images and video
 * are not blocked: X's own player still plays videos over the applet.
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
const patterns = [...new Set(["/i/api/graphql/", ...SURFACES.flatMap(surface => surface.patterns ?? [])])];

export default definePageModule({
  readers: {
    ...feedReaders,
    ...surfaceValues,
    "ready.timeline": value(timelineReady),
    "ready.post": value(postReady),
    "ready.profile": value(profileReady),
    "ready.explore": value(exploreReady),
    "ready.media": value(mediaReady),
    "ready.account": value(accountReady),
    "ready.compose": value(composerReady),
    "composer.text": value(holdsText),
    "composer.media": value(holdsMedia),
    composer: value(composerState),
    account: value(accountEvidence),
    selfAvatar: value(selfAvatar),
    timeline: posts,
    "dom.thread": thread,
    header,
    posts,
    "dom.trends": trends,
    people,
    results,
    tiles,
    empty,
    photos,
    handle,
  },
  commands: {
    ...surfaceCommands,
    ...createCommands(SURFACES, () => lists, () => ({ ...counts })),
    setLiked: ({ document }, args) => setLiked(document, args),
    setBookmarked: ({ document }, args) => setBookmarked(document, args),
    setReposted: ({ document }, args) => setReposted(document, args),
    quote: ({ document }, args) => quote(document, args),
    openQuote: ({ document }, args) => openQuote(document, args),
    discardComposer: ({ document }) => discardComposer(document),
    loadMore: ({ document }) => loadMore(document),
    playVideo: ({ document }, args) => playVideo(document, args),
  },
  start(page) {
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
    const current = createLists(handleOf, scrolled, name => maxOf.get(name) ?? PAGE_ROWS_MAX);
    lists = current;
    const ctx: SurfaceContext = { feed: handleOf, lists: current, location: page.location, document: page.document, scrolled, count };

    // The tap first, so X's first responses are copied.
    page.net.tap(patterns, (response: NetResponse) => {
      const op = operationOf(response.url);
      if (!op) return;
      const targets = byOperation.get(op);
      if (!targets) return;
      count(`op.${op}`);
      let json: unknown = null;
      if (response.status === 200 && response.body) {
        try { json = JSON.parse(response.body); } catch { count("errors.json"); }
      }
      for (const surface of targets) {
        try {
          surface.receive(op, response, json, ctx);
        } catch (error) {
          count(`errors.${surface.name}`);
          console.warn(`X applet: ${surface.name} could not read ${op}`, error);
        }
      }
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
