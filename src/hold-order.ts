/** The order a held list shows: X's latest order merged into the order the reader has. No DOM, so it runs under `node --test`. */

/** The most rows a held list keeps; the oldest rows at its end go first. */
const MAX_ROWS = 800;
/** Keys made from a row's text rather than a post id (see `itemKey`). */
const TEXT_KEY = /^[np]:/;

/**
 * Merges the order X's page shows now into the order the reader has. Rows are never removed, and
 * the reader's order wins for rows both have. Rows before the first shared row join at the front;
 * rows between two shared rows follow the row they follow on X; rows after the last shared row
 * join at the end, because after a reload X ranks its feed again and would otherwise push its own
 * continuation between the rows being read. In an `ordered` list, one in time order such as
 * Following, they follow the last shared row instead: after a reload X's continuation is newer than
 * the rows held from before, and at the end it would show older posts above newer ones. With no
 * shared row, X's page started again (a reload, a resume or a tab switch), so all of its rows are
 * newer and join at the front, and held rows keyed by their text go: their text changes ("Ana and
 * 3 others"), so X lists them under new keys.
 * An `exact` list drops the held rows X no longer lists between two rows it does, such as an
 * unbookmarked post; rows past X's last shared row stay, since X has not loaded that far yet.
 */
export function holdOrder(held: readonly string[], next: readonly string[], exact = false, ordered = false): { order: string[]; added: string[] } {
  if (held.length === 0) return { order: [...new Set(next)].slice(0, MAX_ROWS), added: [] };
  held = [...new Set(held)];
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
    else if (index > lastShared && !ordered) tail.push(key);
    else (after.get(previous) ?? after.set(previous, []).get(previous)!).push(key);
  });
  const order = [...front, ...held.flatMap(key => [key, ...(after.get(key) ?? [])]), ...tail].slice(0, MAX_ROWS);
  return { order, added: front };
}
