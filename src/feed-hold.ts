import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { WatchValue } from "@nirvanacp/sdk/react";
import { scrollBusy, whenIdle } from "./ui/scroll-idle";

/** The most rows a held list keeps; the oldest rows at its end go first. */
const MAX_ROWS = 800;
/** Held lists kept in memory, so a tab switch or Back finds the list as it was. */
const MAX_LISTS = 16;
/** A list waits this long after the last scroll or touch before it changes under the reader. */
const IDLE_MS = 220;
/** Within this distance of the top, new rows show at once and nothing is held above. */
const TOP_PX = 8;
/** Frames the anchor is corrected for after a change, while rows above it are measured. */
const ANCHOR_FRAMES = 12;
const ANCHOR_KEY = "x-bookmarks.anchor";
/** Keys made from a row's text rather than a post id (see `itemKey`). */
const TEXT_KEY = /^[np]:/;

/** The row being read: the first row at least half on screen, and its top below the scroller's top. */
export interface Anchor { key: string; offset: number }

interface Held { order: string[]; anchor: Anchor | null; above: Set<string> }

const lists = new Map<string, Held>();

function heldList(id: string): Held | undefined {
  const held = lists.get(id);
  if (held) { lists.delete(id); lists.set(id, held); }
  return held;
}

function keepList(id: string, held: Held) {
  lists.delete(id);
  lists.set(id, held);
  while (lists.size > MAX_LISTS) lists.delete(lists.keys().next().value!);
}

/**
 * Merges the order X's page shows now into the order the reader has. Rows are never removed, and
 * the reader's order wins for rows both have. Rows before the first shared row join at the front;
 * rows between two shared rows follow the row they follow on X; rows after the last shared row
 * join at the end, because after a reload X ranks its feed again and would otherwise push its own
 * continuation between the rows being read. With no shared row, X's page started again (a reload,
 * a resume or a tab switch), so all of its rows are newer and join at the front, and held rows
 * keyed by their text go: their text changes ("Ana and 3 others"), so X lists them under new keys.
 * An `exact` list drops the held rows X no longer lists between two rows it does, such as an
 * unbookmarked post; rows past X's last shared row stay, since X has not loaded that far yet.
 */
export function holdOrder(held: readonly string[], next: readonly string[], exact = false): { order: string[]; added: string[] } {
  if (held.length === 0) return { order: next.slice(0, MAX_ROWS), added: [] };
  const listed = new Set(next);
  const shared = held.filter(key => listed.has(key));
  if (shared.length === 0) held = held.filter(key => !TEXT_KEY.test(key));
  else if (exact) {
    const first = held.indexOf(shared[0]!);
    const last = held.indexOf(shared[shared.length - 1]!);
    held = held.filter((key, index) => listed.has(key) || index < first || index > last);
  }
  const known = new Set(held);
  let lastShared = -1;
  next.forEach((key, index) => { if (known.has(key)) lastShared = index; });
  const front: string[] = [];
  const after = new Map<string, string[]>();
  const tail: string[] = [];
  let previous: string | null = null;
  next.forEach((key, index) => {
    if (known.has(key)) { previous = key; return; }
    known.add(key);
    if (previous === null) front.push(key);
    else if (index > lastShared) tail.push(key);
    else (after.get(previous) ?? after.set(previous, []).get(previous)!).push(key);
  });
  const order = [...front, ...held.flatMap(key => [key, ...(after.get(key) ?? [])]), ...tail].slice(0, MAX_ROWS);
  return { order, added: front };
}

/** The saved anchor of a list kept on the phone, so a restart opens at the same post. */
function savedAnchor(id: string): Anchor | null {
  try {
    const saved = JSON.parse(localStorage.getItem(ANCHOR_KEY) ?? "null") as { id: string; anchor: Anchor } | null;
    return saved?.id === id ? saved.anchor : null;
  } catch { return null; }
}

function saveAnchor(id: string, anchor: Anchor | null) {
  try {
    if (anchor) localStorage.setItem(ANCHOR_KEY, JSON.stringify({ id, anchor }));
    else localStorage.removeItem(ANCHOR_KEY);
  } catch { /* storage unavailable: the position lasts only while the applet runs */ }
}

/** How many rows the list `id` holds in memory, so a screen can draw it while X loads its page. */
export function heldRows(id: string): number {
  return lists.get(id)?.order.length ?? 0;
}

/** Forgets every held list and the saved anchor, as the sign-out rule forgets kept pages. */
export function forgetHeldLists() {
  lists.clear();
  saveAnchor("", null);
}

const SHOW_NEWEST = "x-bookmarks:show-newest";

/** Refresh asked for the newest posts: the shown list goes to its top, where they arrive. */
export function showNewest() {
  window.dispatchEvent(new Event(SHOW_NEWEST));
}

const STOP_HOLDING = "x-bookmarks:stop-holding";

/** The reader asked for the top, as a tab reselect does: a list putting its row back lets it go. */
export function stopHolding() {
  window.dispatchEvent(new Event(STOP_HOLDING));
}

/**
 * Keeps a scroll to the top going all the way (bug 12). While a smooth scroll runs, rows above the
 * screen are drawn and measured, often taller than the list's estimate; the browser's scroll
 * anchoring then moves the scroll's end down by as much, so it stopped short of the top. Anchoring
 * is off until the scroll settles, and a scroll that still ended short without a touch goes the rest
 * of the way.
 */
export function settleAtTop(scroller: HTMLElement) {
  scroller.style.overflowAnchor = "none";
  let touched = false;
  const touch = () => { touched = true; };
  scroller.addEventListener("touchstart", touch, { passive: true, once: true });
  const started = performance.now();
  const done = () => {
    // A scroll asked for in this tap may not have started yet: give it a moment to.
    if (performance.now() - started < 120 || scrollBusy()) { window.setTimeout(() => whenIdle(done), 120); return; }
    if (!touched && scroller.scrollTop > 0) scroller.scrollTop = 0;
    scroller.style.overflowAnchor = "";
    scroller.removeEventListener("touchstart", touch);
  };
  whenIdle(done);
}

/** Scrolls `scroller` to its top, all the way (see `settleAtTop`). */
export function scrollToTop(scroller: HTMLElement, behavior: ScrollBehavior = "smooth") {
  settleAtTop(scroller);
  scroller.scrollTo({ top: 0, behavior });
}

/** True when `element` is on show: drawn, and in no covered, hidden or inert screen. */
function shownList(element: HTMLElement | null): boolean {
  return !!element && element.isConnected && element.getClientRects().length > 0 && !element.closest("[data-covered], [hidden], [inert]");
}

function scrollerOf(element: HTMLElement | null): HTMLElement | null {
  return element?.closest<HTMLElement>(".screen") ?? null;
}

/**
 * Where offsets are measured from: the stage, whose top stays put while the top bar slides away
 * and back, so a row keeps its place on screen when a restart or Back shows the bar again.
 */
function originOf(scroller: HTMLElement): number {
  return (scroller.closest<HTMLElement>(".stage") ?? scroller).getBoundingClientRect().top;
}

/**
 * The row being read. `seen`, the rows an observer saw on screen, are measured first, top down, so
 * a scroll measures a few rows rather than every drawn row; a row it has not reported yet, as after
 * a jump, falls back to measuring every row. Only a row on screen now counts: after a jump the
 * observer may not have reported yet, and `seen` still names rows of the old position.
 */
function readAnchor(scroller: HTMLElement, host: HTMLElement, seen?: ReadonlySet<HTMLElement>): Anchor | null {
  const { top, bottom } = scroller.getBoundingClientRect();
  const origin = originOf(scroller);
  const pick = (rows: Iterable<HTMLElement>, sorted: boolean): Anchor | null => {
    const boxes = [...rows].filter(row => row.isConnected).map(row => ({ row, box: row.getBoundingClientRect() }));
    if (!sorted) boxes.sort((a, b) => a.box.top - b.box.top);
    for (const { row, box } of boxes) {
      // Top down: a row that starts below the screen ends the search.
      if (box.top >= bottom) break;
      if (box.height === 0 || box.bottom - top < box.height / 2) continue;
      return { key: row.dataset.key!, offset: box.top - origin };
    }
    return null;
  };
  return (seen && seen.size > 0 ? pick(seen, false) : null) ?? pick(host.querySelectorAll<HTMLElement>("[data-key]"), true);
}

/** The browser keeps the row being read in place itself when rows above it change height. */
const NATIVE_ANCHOR = typeof CSS !== "undefined" && CSS.supports("overflow-anchor", "auto");

function rowOf(host: HTMLElement, key: string): HTMLElement | null {
  for (const row of host.querySelectorAll<HTMLElement>("[data-key]")) if (row.dataset.key === key) return row;
  return null;
}

export interface HeldFeed {
  /** Ref for an element around the list's rows. */
  host: React.RefObject<HTMLDivElement | null>;
  order: readonly string[];
  /** New rows waiting above the screen that the reader has not reached. */
  newer: number;
  /** Scrolls to the top, where the newer rows are. */
  toTop(): void;
  /** The key of the row being read now, or null. */
  anchorKey(): string | null;
}

/**
 * A list that holds the reader's place. X's page reloads, recycles and starts again, and each
 * change reaches the watch; the list instead merges every change with `holdOrder`, keeps the
 * keys of rows X dropped (their records stay entities, which the rows read), and keeps the row
 * being read at the same height on screen. Changes
 * wait while a finger is down or the list moves. At the top, new rows show at once; below it, they
 * join above the screen and `newer` counts them. `persist` keeps the anchor on the phone.
 */
export function useHeldFeed(id: string | undefined, watch: WatchValue, persist = false, exact = false): HeldFeed {
  const host = useRef<HTMLDivElement>(null);
  const [held, setHeld] = useState<Held>(() => {
    const kept = id ? heldList(id) : undefined;
    const fresh: Held = kept ?? { order: [], anchor: id && persist ? savedAnchor(id) : null, above: new Set() };
    const first = merged(fresh, watch, exact);
    if (id) keepList(id, first);
    return first;
  });
  const restoring = useRef<{ anchor: Anchor; frames: number } | null>(held.anchor ? { anchor: held.anchor, frames: ANCHOR_FRAMES * 4 } : null);
  // The order the list mounted with while its kept anchor waits for the first order X's page reads
  // after the mount (Back, a tab switch, a restart): rows merged in then and records changed with
  // them move the rows, so that order puts the kept anchor back again. Null once it came or the
  // reader moved.
  const mountOrder = useRef<readonly string[] | null>(held.anchor ? watch.order : null);
  // The scroll position the list last put itself at, so its own moves are not taken for the reader's.
  const placed = useRef(-1);
  const busyUntil = useRef(0);
  const touching = useRef(false);
  const latest = useRef(watch);
  latest.current = watch;
  const state = useRef(held);
  state.current = held;

  const keep = useCallback((next: Held) => {
    if (id) keepList(id, next);
    setHeld(next);
  }, [id]);

  // Follows the scroller: the anchor, the newer rows the reader reached, and when it last moved.
  useEffect(() => {
    const scroller = scrollerOf(host.current);
    if (!scroller) return;
    let frame = 0;
    let saveTimer = 0;
    // The rows on screen, as an observer reports them, so finding the row being read measures only those.
    const seen = new Set<HTMLElement>();
    const sight = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const row = entry.target as HTMLElement;
        if (entry.isIntersecting) seen.add(row); else seen.delete(row);
      }
    }, { root: scroller });
    const rowsIn = (node: Node): HTMLElement[] => !(node instanceof HTMLElement) ? []
      : [...(node.matches("[data-key]") ? [node] : []), ...node.querySelectorAll<HTMLElement>("[data-key]")];
    const drawn = new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) for (const row of rowsIn(node)) sight.observe(row);
        for (const node of record.removedNodes) for (const row of rowsIn(node)) { sight.unobserve(row); seen.delete(row); }
      }
    });
    if (host.current) {
      for (const row of rowsIn(host.current)) sight.observe(row);
      drawn.observe(host.current, { childList: true, subtree: true });
    }
    const note = () => {
      frame = 0;
      const box = host.current;
      if (!box || restoring.current) return;
      const anchor = readAnchor(scroller, box, seen);
      const current = state.current;
      current.anchor = anchor;
      if (current.above.size > 0) {
        // A newer row is seen once the reader reaches it, or the top.
        const index = anchor && scroller.scrollTop > TOP_PX ? current.order.indexOf(anchor.key) : 0;
        const above = new Set([...current.above].filter(key => current.order.indexOf(key) < index));
        if (above.size !== current.above.size) keep({ ...current, above });
      }
      if (id && persist) {
        window.clearTimeout(saveTimer);
        saveTimer = window.setTimeout(() => { saveTimer = 0; saveAnchor(id, state.current.anchor); }, 500);
      }
    };
    // Rows above the anchor grow as their media loads or their records change: the browser's scroll
    // anchoring keeps the row being read in place, and where it has none, the row goes back to its
    // place here while the reader is still.
    const pin = () => {
      if (NATIVE_ANCHOR) return;
      const anchor = state.current.anchor;
      const box = host.current;
      if (!anchor || !box || touching.current || restoring.current || performance.now() < busyUntil.current) return;
      if (scroller.scrollTop <= TOP_PX) return;
      const row = rowOf(box, anchor.key);
      if (!row) return;
      const delta = row.getBoundingClientRect().top - originOf(scroller) - anchor.offset;
      if (Math.abs(delta) < 1) return;
      scroller.scrollTop += delta;
      placed.current = scroller.scrollTop;
    };
    const sizes = NATIVE_ANCHOR ? null : new ResizeObserver(pin);
    if (host.current) sizes?.observe(host.current);
    const onScroll = () => {
      // The list's own pin or restore is not the reader moving.
      if (scroller.scrollTop !== placed.current) busyUntil.current = performance.now() + IDLE_MS;
      placed.current = -1;
      if (!frame) frame = requestAnimationFrame(note);
    };
    const down = () => { touching.current = true; restoring.current = null; mountOrder.current = null; };
    const up = () => { touching.current = false; busyUntil.current = performance.now() + IDLE_MS; };
    const newest = () => { restoring.current = null; mountOrder.current = null; scrollToTop(scroller); };
    // A tab reselect: the router scrolls the shown list to the top; it must get there. A list that
    // is not shown keeps its place.
    const stop = () => {
      if (!shownList(host.current)) return;
      restoring.current = null;
      mountOrder.current = null;
      settleAtTop(scroller);
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    scroller.addEventListener("touchstart", down, { passive: true });
    scroller.addEventListener("touchend", up, { passive: true });
    scroller.addEventListener("touchcancel", up, { passive: true });
    window.addEventListener(SHOW_NEWEST, newest);
    window.addEventListener(STOP_HOLDING, stop);
    return () => {
      cancelAnimationFrame(frame);
      sizes?.disconnect();
      sight.disconnect();
      drawn.disconnect();
      // The last place is saved now, so leaving Home within the save delay keeps it.
      if (saveTimer) { window.clearTimeout(saveTimer); if (id && persist) saveAnchor(id, state.current.anchor); }
      scroller.removeEventListener("scroll", onScroll);
      scroller.removeEventListener("touchstart", down);
      scroller.removeEventListener("touchend", up);
      scroller.removeEventListener("touchcancel", up);
      window.removeEventListener(SHOW_NEWEST, newest);
      window.removeEventListener(STOP_HOLDING, stop);
    };
  }, [id, persist, keep]);

  // Takes X's latest order when the reader is still, with the anchor read just before.
  useEffect(() => {
    let timer = 0;
    const apply = () => {
      const wait = touching.current ? IDLE_MS : busyUntil.current - performance.now();
      if (wait > 0) { timer = window.setTimeout(apply, wait); return; }
      const current = state.current;
      const first = mountOrder.current !== null && latest.current.order !== mountOrder.current;
      if (first) mountOrder.current = null;
      const next = merged(current, latest.current, exact);
      if (next === current) return;
      const scroller = scrollerOf(host.current);
      const atTop = !scroller || scroller.scrollTop <= TOP_PX;
      // The first order after a mount puts back the anchor kept for it, which the mount restore may
      // not have reached yet; later orders keep the row on screen now.
      const kept = first ? restoring.current?.anchor ?? current.anchor : null;
      const anchor = kept ?? (scroller && host.current && !atTop ? readAnchor(scroller, host.current) : null);
      if (anchor && !atTop) restoring.current = { anchor, frames: kept ? ANCHOR_FRAMES * 4 : ANCHOR_FRAMES };
      keep(atTop ? { ...next, above: new Set() } : next);
    };
    apply();
    return () => window.clearTimeout(timer);
  }, [watch.order, keep, exact]);

  // Puts the anchor back where it was: at once, then for a few frames while the rows above it are
  // measured, and no longer once the row is in place and the list's height has held for two frames.
  // The first guess counts unmeasured rows above at the list's estimate.
  useLayoutEffect(() => {
    const scroller = scrollerOf(host.current);
    if (!scroller || !restoring.current) return;
    let frame = 0;
    let height = -1;
    let still = 0;
    const settle = () => {
      const goal = restoring.current;
      const box = host.current;
      if (!goal || !box || touching.current) { restoring.current = null; return; }
      const row = rowOf(box, goal.anchor.key);
      if (row) {
        const delta = row.getBoundingClientRect().top - originOf(scroller) - goal.anchor.offset;
        if (Math.abs(delta) >= 1) { scroller.scrollTop += delta; placed.current = scroller.scrollTop; }
        const now = box.offsetHeight;
        still = Math.abs(delta) < 1 && now === height ? still + 1 : 0;
        height = now;
        if (still >= 2) { restoring.current = null; return; }
      } else if (state.current.order.includes(goal.anchor.key)) {
        const first = box.querySelector<HTMLElement>("[data-key]");
        const index = state.current.order.indexOf(goal.anchor.key);
        const shown = first ? state.current.order.indexOf(first.dataset.key!) : 0;
        scroller.scrollTop += (index - shown) * (first?.offsetHeight || 240);
        placed.current = scroller.scrollTop;
      } else {
        // Before the first rows arrive, the anchor waits for them; a list without its row lets it go.
        if (state.current.order.length > 0) restoring.current = null;
        return;
      }
      if (--goal.frames <= 0) restoring.current = null;
      else frame = requestAnimationFrame(settle);
    };
    // A mount restore wins over the router's scroll memory, which counts pixels the rows may not have.
    scroller.dispatchEvent(new WheelEvent("wheel"));
    settle();
    return () => cancelAnimationFrame(frame);
  }, [held]);

  const toTop = useCallback(() => {
    restoring.current = null;
    mountOrder.current = null;
    const scroller = scrollerOf(host.current);
    if (scroller) scrollToTop(scroller);
  }, []);

  const anchorKey = useCallback(() => state.current.anchor?.key ?? null, []);

  return { host, order: held.order, newer: held.above.size, toTop, anchorKey };
}

/** `held` with the watch's order merged in, or `held` itself when nothing changed. */
function merged(held: Held, watch: WatchValue, exact: boolean): Held {
  const { order, added } = holdOrder(held.order, watch.order, exact);
  const sameOrder = order.length === held.order.length && order.every((key, index) => key === held.order[index]);
  if (sameOrder) return held;
  const waiting = added.length > 0 && held.order.length > 0 ? [...held.above, ...added] : [...held.above];
  // Rows a merge dropped no longer wait above.
  const inOrder = new Set(order);
  const kept = waiting.filter(key => inOrder.has(key));
  const above = kept.length === held.above.size && added.length === 0 ? held.above : new Set(kept);
  return { ...held, order, above };
}
