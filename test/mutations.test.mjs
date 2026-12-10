// Which waiting write a tapped write response answers.
import assert from "node:assert/strict";
import { test } from "node:test";
import { answerOf } from "../src/page/mutations.ts";

const write = (token, postId, action = "like", on = true, result = null) => ({ token, postId, action, on, since: 0, result });

test("a response naming its post answers the oldest waiting write of that post", () => {
  const writes = [write("a", "11"), write("b", "12"), write("c", "12")];
  assert.equal(answerOf(writes, "like", true, "12")?.token, "b");
  assert.equal(answerOf(writes, "like", true, "13"), null);
});

test("an answered write is not answered again", () => {
  const writes = [write("a", "11", "like", true, { ok: true }), write("b", "11")];
  assert.equal(answerOf(writes, "like", true, "11")?.token, "b");
});

test("action and direction must match", () => {
  const writes = [write("a", "11", "like", false), write("b", "11", "bookmark", true)];
  assert.equal(answerOf(writes, "like", true, "11"), null);
  assert.equal(answerOf(writes, "like", false, "11")?.token, "a");
});

test("a response without a post id answers only a sole waiting write", () => {
  assert.equal(answerOf([write("a", "11")], "like", true, null)?.token, "a");
  assert.equal(answerOf([write("a", "11"), write("b", "12")], "like", true, null), null);
  // A write of another kind does not make it ambiguous.
  assert.equal(answerOf([write("a", "11"), write("b", "12", "repost")], "like", true, null)?.token, "a");
});
