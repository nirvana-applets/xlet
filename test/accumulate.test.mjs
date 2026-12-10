// The data layer's list merge: a post shows once in a list, however a copy repeats it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createAccumulator, unique } from "../src/data/accumulate.ts";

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
