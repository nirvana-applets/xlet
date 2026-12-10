// The write path's proof of target: a control is found only when its label and its place among
// the post's pressable buttons agree. Hand-written action bars; the labels follow X's English ones.
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseHTML } from "linkedom";
import { articleOf, controlOf } from "../src/page/act.ts";

const button = (label, pressed) => `<button aria-label="${label}" aria-pressed="${pressed}"></button>`;
const reply = `<button aria-label="3 Replies. Reply"></button>`;

/** A post of the newer app: its link box, its permalink, then the action bar. */
const page = (id, bar) => parseHTML(`<!doctype html><html><body>
<div role="link" data-href="/someone/status/${id}"><article>
  <a href="/someone/status/${id}">time</a>
  <div role="group">${reply}${bar.join("")}</div>
</article></div>
</body></html>`).document;

const ID = "1000000000000000001";

test("an English bar: each control is found with the state it shows", () => {
  const doc = page(ID, [button("2 reposts. Repost", "false"), button("5 Likes. Liked", "true"), button("Bookmark", "false")]);
  const article = articleOf(doc, ID);
  assert.ok(article, "the article proves its post");
  const like = controlOf(article, "like");
  assert.equal(like.element?.getAttribute("aria-label"), "5 Likes. Liked");
  assert.equal(like.state, "on");
  const repost = controlOf(article, "repost");
  assert.equal(repost.element?.getAttribute("aria-label"), "2 reposts. Repost");
  assert.equal(repost.state, "off");
  assert.equal(controlOf(article, "bookmark").state, "off");
});

test("a bar in another language finds no control, even at the right place", () => {
  const doc = page(ID, [button("2 reposts. Reposter", "false"), button("5 J'aime. J'aime", "false"), button("Signet", "false")]);
  const article = articleOf(doc, ID);
  for (const action of ["repost", "like", "bookmark"]) {
    const found = controlOf(article, action);
    assert.equal(found.element, null, action);
    assert.equal(found.count, 0, action);
  }
});

test("a bar in another order finds no control, even with English labels", () => {
  const doc = page(ID, [button("5 Likes. Like", "false"), button("2 reposts. Repost", "false"), button("Bookmark", "false")]);
  const article = articleOf(doc, ID);
  assert.equal(controlOf(article, "like").element, null);
  assert.equal(controlOf(article, "repost").element, null);
  // The bookmark's label and place still agree.
  assert.ok(controlOf(article, "bookmark").element);
});

test("a bar with a missing button proves no place", () => {
  const doc = page(ID, [button("2 reposts. Repost", "false"), button("5 Likes. Like", "false")]);
  assert.equal(controlOf(articleOf(doc, ID), "like").element, null);
});

test("a quoted post's controls are not the article's own", () => {
  const doc = parseHTML(`<!doctype html><html><body>
<div role="link" data-href="/someone/status/${ID}"><article>
  <a href="/someone/status/${ID}">time</a>
  <div role="link"><div>${button("Like", "false")}</div></div>
  <div role="group">${reply}${button("Repost", "false")}${button("Like", "false")}${button("Bookmark", "false")}</div>
</article></div></body></html>`).document;
  const like = controlOf(articleOf(doc, ID), "like");
  assert.equal(like.count, 1);
  assert.ok(like.element);
});

test("an article whose links name another post is not proven", () => {
  const doc = parseHTML(`<!doctype html><html><body>
<div role="link" data-href="/someone/status/${ID}"><article><a href="/someone/status/1000000000000000002">time</a></article></div>
</body></html>`).document;
  assert.equal(articleOf(doc, ID), null);
});
