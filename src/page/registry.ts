/**
 * The page module's registry. Each surface (home, thread, profile, search, …) declares the feeds
 * it publishes, the GraphQL operations it receives and any commands or value readers of its own,
 * in its own file under `src/page/`. `src/page/surfaces.ts` lists them and `src/page.ts` builds
 * the module from the list: the feeds, one tap, the commands and the readers. A surface edits
 * only its own file.
 */
import type { Command, CommandContext, FeedHandle, NetResponse, PageRuntime, ValueReader } from "@nirvanacp/sdk/page";
import type { Lists } from "./lists.ts";

/** A feed a surface publishes, as `feed()` declares it. */
export interface FeedDeclaration {
  name: string;
  shape?: "list" | "value";
  keyed?: boolean;
  persist?: boolean;
  max?: number;
}

/** What a surface's `receive` and `onDocument` are given. */
export interface SurfaceContext {
  /** The handle of a declared feed; a keyed feed needs its key. */
  feed(name: string, key?: string): FeedHandle;
  /** The shared list engine: merging pages by cursor, trimming and publishing (`lists.ts`). */
  lists: Lists;
  location: Location;
  document: Document;
  /** How far X's page is scrolled, in px. */
  scrolled(): number;
  /** Counts a debug event, such as a dropped response; `tapCounts` returns the counts. */
  count(name: string, by?: number): void;
  /**
   * The response being received failed (its `json` is null): files it in `load-errors` for this
   * list, so its screen shows an error instead of loading forever. Does nothing for a 200 with JSON.
   */
  failed(feed: string, key?: string | null): void;
}

export interface Surface {
  /** A short name, for debugging. */
  name: string;
  feeds: FeedDeclaration[];
  /**
   * Operation names this surface receives, as `xApiOf` names them: a GraphQL operation, or
   * `rest:<version>/<path>` for a REST answer. One operation may reach several surfaces.
   */
  operations: string[];
  /**
   * Extra tap URL patterns (plain substrings) besides `X_API_PATTERNS`, such as `/1.1/` for a REST
   * answer. Only what `xApiOf` accepts as X's own API reaches `receive`, whatever matched here.
   */
  patterns?: string[];
  /**
   * One tapped response of one of `operations`. `json` is the parsed body of a 200, or null for
   * any other status or an unreadable body (a session surface reads statuses); a list surface then
   * calls `ctx.failed` for the list it was for. Never throws: the module catches and counts what it
   * throws.
   */
  receive(op: string, response: NetResponse, json: unknown, ctx: SurfaceContext): void;
  /**
   * Whether this surface wants `op` now; false for every surface of `op` skips the response
   * before its body is parsed. Absent: always.
   */
  accepts?(op: string): boolean;
  /**
   * This surface's own `more` for one of its feeds, overriding the generic scroll to the end.
   * Returns what a command returns (`{ satisfied: true }`, a value, or steps).
   */
  more?(args: { feed: string; key?: string }, ctx: CommandContext): unknown;
  /** Called with the document once parsed and after each same-document navigation. */
  onDocument?(doc: Document, ctx: SurfaceContext): void;
  commands?: Record<string, Command>;
  values?: Record<string, ValueReader>;
}

/** Declares a surface: an identity function that checks its shape. */
export const defineSurface = (surface: Surface): Surface => surface;

/** The page runtime's parts a surface context is built from. */
export type SurfaceRuntime = Pick<PageRuntime, "feed" | "location" | "document">;
