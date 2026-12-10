// The list engine: merge direction, de-duplication and trimming by count and by bytes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createLists } from "../src/page/lists.ts";

const keyOf = item => item.id;
const page = (ids, more = {}) => ({ items: ids.map(id => ({ id: String(id), text: "x" })), top: null, bottom: null, ended: false, clear: false, showMore: null, skipped: 0, ...more });

function engine(max = 5) {
  const published = [];
  const lists = createLists(() => ({ publish: (rows, options) => published.push({ rows, options }) }), () => max);
  return { lists, published };
}

const ids = list => list.items.map(item => item.id);

test("a bottom page appends and drops from the start past the cap", () => {
  const { lists, published } = engine(5);
  lists.accept("feed", undefined, page([1, 2, 3], { bottom: "b1" }), { cursor: null, known: true }, keyOf);
  lists.accept("feed", undefined, page([3, 4, 5, 6], { bottom: "b2" }), { cursor: "b1", known: true }, keyOf);
  assert.deepEqual(ids(lists.get("feed")), ["2", "3", "4", "5", "6"]);
  assert.equal(published.at(-1).rows.length, 5);
});

test("a top page goes on top, keeps one copy of each item and drops from the end", () => {
  const { lists } = engine(4);
  lists.accept("feed", undefined, page([3, 4, 5]), { cursor: null, known: true }, keyOf);
  lists.accept("feed", undefined, page([1, 2, 3]), { cursor: null, known: true }, keyOf);
  assert.deepEqual(ids(lists.get("feed")), ["1", "2", "3", "4"]);
});

test("a cleared page replaces the list", () => {
  const { lists } = engine(10);
  lists.accept("feed", undefined, page([1, 2]), { cursor: null, known: true }, keyOf);
  lists.accept("feed", undefined, page([7], { clear: true }), { cursor: "b", known: true }, keyOf);
  assert.deepEqual(ids(lists.get("feed")), ["7"]);
});

test("the byte cap trims a list of large items, keeping pinned ones", () => {
  const { lists } = engine(1000);
  const big = Array.from({ length: 20 }, (_, i) => ({ id: String(i), text: "y".repeat(20_000) }));
  const pinned = item => item.id === "19";
  lists.accept("feed", undefined, { ...page([]), items: big }, { cursor: null, known: true }, keyOf, "replace", pinned);
  const kept = ids(lists.get("feed"));
  assert.ok(kept.length < 20 && kept.length >= 8, `kept ${kept.length}`);
  assert.equal(kept[0], "0");
  assert.ok(kept.includes("19"), "a pinned item stays");
  const bytes = JSON.stringify(lists.get("feed").items).length;
  assert.ok(bytes < 200_000, `${bytes} bytes`);
});

test("an append that brings nothing new ends the list", () => {
  const { lists } = engine(10);
  lists.accept("feed", undefined, page([1, 2], { bottom: "b1" }), { cursor: null, known: true }, keyOf);
  lists.accept("feed", undefined, page([2], { bottom: "b1" }), { cursor: "b1", known: true }, keyOf);
  assert.equal(lists.get("feed").ended, true);
});
