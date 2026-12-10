// The data layer's list merge and the held list's order: a post shows once in a list, however a
// copy repeats it, and a list in time order never shows an older post above a newer one.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createAccumulator, unique } from "../src/data/accumulate.ts";
import { holdOrder } from "../src/hold-order.ts";

const keyOf = item => item.id;
const items = (...ids) => ids.map(id => ({ id: String(id) }));
const ids = list => list.map(item => item.id);

test("unique keeps the first of each key and the same array when nothing repeats", () => {
  const once = items(1, 2, 3);
  assert.equal(unique(once, keyOf), once);
  assert.deepEqual(ids(unique(items(1, 2, 2, 3, 1), keyOf)), ["1", "2", "3"]);
});

test("a copy that repeats a post shows it once", () => {
  const held = createAccumulator({ keyOf });
  assert.deepEqual(ids(held(items(1, 1, 2))), ["1", "2"]);
  assert.deepEqual(ids(held(items(2, 3, 3, 4))), ["1", "2", "3", "4"]);
});

test("a list that asks keeps its rows below a copy that shares none, and X's continuation after them", () => {
  const held = createAccumulator({ keyOf, disjointAbove: true });
  held(items(1, 2, 3));
  assert.deepEqual(ids(held(items(7, 8))), ["7", "8", "1", "2", "3"]);
  assert.deepEqual(ids(held(items(7, 8, 9))), ["7", "8", "1", "2", "3", "9"]);
  // A copy with new rows above joins above, as before.
  assert.deepEqual(ids(held(items(6, 7, 8, 9))), ["6", "7", "8", "1", "2", "3", "9"]);
});

test("a list that does not ask starts again on a copy that shares no row", () => {
  const held = createAccumulator({ keyOf });
  held(items(1, 2, 3));
  assert.deepEqual(ids(held(items(7, 8))), ["7", "8"]);
});

// Synthetic posts: a higher id is a newer post, so a list in time order reads from high to low.
const down = (from, to) => Array.from({ length: from - to + 1 }, (_, i) => ({ id: String(from - i) }));
const newestFirst = list => list.every((item, i) => i === 0 || Number(list[i - 1].id) > Number(item.id));

test("new posts after load more go above the rows the page dropped from its top", () => {
  const held = createAccumulator({ keyOf, max: 400 });
  held(down(300, 151));
  // Load more: the page keeps its last 150 rows and drops the 50 above them.
  held(down(250, 101));
  // New posts: X's page puts them on top of the rows it still has.
  const list = held([...down(305, 301), ...down(250, 110)]);
  assert.deepEqual(ids(list).slice(0, 7), ["305", "304", "303", "302", "301", "300", "299"]);
  assert.equal(list.length, 205);
  assert.ok(newestFirst(list));
});

test("a list in time order puts X's continuation of a copy that shared no row below that copy", () => {
  const held = createAccumulator({ keyOf, disjointAbove: true, ordered: true });
  held(down(100, 81));
  // X's page reloaded: twenty newer posts, none of them held.
  assert.ok(newestFirst(held(down(160, 141))));
  // Load more continues the reloaded page, into the gap above the held rows.
  const gap = held(down(160, 121));
  assert.deepEqual(ids(gap).slice(38, 42), ["122", "121", "100", "99"]);
  assert.ok(newestFirst(gap));
  // The continuation reaches the held rows and goes on below them.
  const joined = held(down(160, 71));
  assert.equal(joined.length, 90);
  assert.ok(newestFirst(joined));
  // New posts on top of that still join on top.
  assert.ok(newestFirst(held(down(163, 71))));
});

test("the held order of a list in time order keeps X's continuation above the rows held from before", () => {
  const keys = (from, to) => ids(down(from, to));
  const inOrder = order => order.every((key, i) => i === 0 || Number(order[i - 1]) > Number(key));
  // The reader holds older rows; X's page started again with newer ones, then loaded more.
  let order = holdOrder(keys(100, 81), keys(160, 141), false, true).order;
  assert.ok(inOrder(order));
  order = holdOrder(order, keys(160, 121), false, true).order;
  assert.deepEqual(order.slice(38, 42), ["122", "121", "100", "99"]);
  assert.ok(inOrder(order));
  // A ranked list keeps the continuation at its end, away from the rows being read.
  const ranked = holdOrder(holdOrder(keys(100, 81), keys(160, 141)).order, keys(160, 121)).order;
  assert.deepEqual(ranked.slice(-2), ["122", "121"]);
  // Ordinary load more appends in both.
  assert.deepEqual(holdOrder(keys(10, 6), keys(8, 3), false, true).order, keys(10, 3));
});

test("after reset, the first copy from another account shows none of the rows held before", () => {
  for (const options of [{ keyOf }, { keyOf, disjointAbove: true, ordered: true }]) {
    const held = createAccumulator(options);
    held(items(1, 2, 3));
    // A load more drops the page's top rows; the list holds them.
    assert.deepEqual(ids(held(items(3, 4))), ["1", "2", "3", "4"]);
    held.reset();
    assert.deepEqual(ids(held(items("b1", "b2"))), ["b1", "b2"]);
  }
});
