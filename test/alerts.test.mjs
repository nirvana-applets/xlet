// Notifications from what X's page already loaded (decision-0097): the readers of X's unread
// counts and inbox updates, and the detector's baseline, high-water marks, dedupe, own actions,
// screens being looked at, kinds, rate limit and account change. Every id, handle, name and text
// is made up.
import assert from "node:assert/strict";
import { test } from "node:test";
import { activity, mergeMessages, readCounts, readMessages, resetActivity } from "../src/page/activity.ts";
import { alertId, BODY_MAX, createDetector, EMPTY_MARKS, GAP_MS, HOUR_MAX, IDS_MAX, marksOf } from "../src/alerts/detect.ts";
import { FEEDS } from "../src/shared/feeds.ts";

const ON = { on: true, mentions: true, activity: true, follows: true, messages: true };
const AWAY = { notifications: false, messages: false };
const ME = "me_example";
const T0 = 1_800_000_000_000;

const author = (handle, name = `Name of ${handle}`) => ({ id: "1", handle, name, avatar: null, verified: false, protected: false });
const notice = (id, kind, at, users = [author("ann_example")], post = null) =>
  ({ kind: "notice", notice: { id, kind, icon: "", text: [{ text: `${users[0]?.name ?? "Someone"} did ${kind}` }], at, users, post, url: null } });
const post = (id, handle, at, text = `Text of ${id}`, replyTo) =>
  ({ id, author: author(handle), parts: [{ text }], media: [], counts: {}, liked: false, reposted: false, bookmarked: false, at, ...(replyTo ? { replyTo } : {}) });
const postItem = (id, handle, at, text, replyTo) => ({ kind: "post", row: { post: post(id, handle, at, text, replyTo) } });
const message = (id, handle, text = "hello there", at = T0) => ({ id, at, senderHandle: handle, senderName: handle ? `Name of ${handle}` : null, text });

/** A detector for the viewer, with its first copy of each source already taken as the baseline. */
function started(prefs = ON) {
  const d = createDetector({ marks: EMPTY_MARKS, prefs });
  d.account(ME);
  d.counts({ ntab: 0, dm: 0 }, AWAY);
  d.notices([notice("old", "like", T0 - 10_000)], AWAY);
  d.messages([message("100", "bo_example")], AWAY);
  return d;
}

test("readCounts finds X's unread counts in the REST answer and deeper in a GraphQL one", () => {
  assert.deepEqual(readCounts({ ntab_unread_count: 3, dm_unread_count: 1, total_unread_count: 4, is_from_urt: true }), { ntab: 3, dm: 1 });
  assert.deepEqual(readCounts({ data: { viewer: { badge: { ntab_unread_count: 2 } } } }), { ntab: 2, dm: null });
  assert.equal(readCounts({ data: { viewer: {} } }), null);
  assert.equal(readCounts({ ntab_unread_count: -1 }), null);
});

test("readMessages keeps the messages X has not marked seen, oldest first, with the sender", () => {
  const json = {
    user_events: {
      last_seen_event_id: "200",
      entries: [
        { message: { id: "300", conversation_id: "1-2", message_data: { id: "300", time: "1800000000000", sender_id: "7", text: "  second\n message " } } },
        { message: { id: "150", message_data: { id: "150", time: "1799999999000", sender_id: "7", text: "already seen" } } },
        { message: { id: "250", message_data: { id: "250", time: "1799999999500", sender_id: "8", text: "first" } } },
        { conversation_create: { id: "260" } },
      ],
      users: { 7: { screen_name: "Cy_Example", name: "Cy" } },
    },
  };
  const read = readMessages(json);
  assert.deepEqual(read.map(m => m.id), ["250", "300"]);
  assert.deepEqual(read[1], { id: "300", at: 1800000000000, senderHandle: "cy_example", senderName: "Cy", text: "second message" });
  assert.equal(read[0].senderHandle, null);
  assert.deepEqual(readMessages({ inbox_initial_state: { entries: [{ message: { message_data: { id: "5", text: "x".repeat(400) } } }] } })[0].text.length, 200);
  assert.deepEqual(readMessages({ other: 1 }), []);
});

test("mergeMessages keeps one copy per id, newest last, at most 20", () => {
  const kept = Array.from({ length: 19 }, (_, i) => message(String(100 + i), "a"));
  const merged = mergeMessages(kept, [message("118", "a", "again"), message("1000", "a"), message("999", "a")]);
  assert.equal(merged.length, 20);
  assert.equal(merged.at(-1).id, "1000");
  assert.equal(merged.filter(m => m.id === "118").length, 1);
});

test("the activity surface publishes X's counts and messages as one value", () => {
  resetActivity();
  const set = [];
  const ctx = { feed: name => ({ set: value => set.push([name, value]) }), count() {} };
  activity.receive("rest:2/badge_count/badge_count", {}, { ntab_unread_count: 1, dm_unread_count: 0 }, ctx);
  activity.receive("rest:1.1/dm/user_updates", {}, { user_events: { entries: [{ message: { message_data: { id: "9", sender_id: "1", text: "hi" } } }] } }, ctx);
  activity.receive("rest:2/badge_count/badge_count", {}, { ntab_unread_count: 1, dm_unread_count: 0 }, ctx);
  assert.equal(set.length, 2, "an unchanged value is not published again");
  assert.equal(set[1][0], FEEDS.activity);
  assert.deepEqual(set[1][1], { ntab: 1, dm: 0, messages: [{ id: "9", at: 0, senderHandle: null, senderName: null, text: "hi" }] });
  resetActivity();
});

test("the first copy of each source is only the baseline: no cold-start backlog", () => {
  const d = createDetector({ marks: EMPTY_MARKS, prefs: ON });
  d.account(ME);
  d.counts({ ntab: 7, dm: 3 }, AWAY);
  d.notices([notice("a", "reply", T0), postItem("11", "ann_example", T0)], AWAY);
  d.messages([message("500", "bo_example")], AWAY);
  assert.deepEqual(d.take(T0), []);
  assert.equal(d.nextAt(), null);
  const { marks } = d.marks();
  assert.equal(marks.notice, T0);
  assert.equal(marks.message, "500");
  assert.deepEqual(marks.ids.sort(), ["m:500", "n:a", "p:11"]);
});

test("a rising count notifies once, a falling one only lowers the baseline", () => {
  const d = started();
  d.counts({ ntab: 1, dm: 0 }, AWAY);
  assert.deepEqual(d.take(T0), [{ id: "x-activity", title: "1 new notification", url: "https://x.com/notifications" }]);
  d.counts({ ntab: 0, dm: 0 }, AWAY);
  d.counts({ ntab: 0, dm: 2 }, AWAY);
  assert.deepEqual(d.take(T0 + GAP_MS), [{ id: "x-messages", title: "2 new messages", url: "https://x.com/messages" }]);
});

test("a new item past the mark notifies on its own, with its text and the URL that opens it", () => {
  const d = started();
  d.notices([postItem("12", "ann_example", T0, "are you\ncoming?", { handle: ME }), notice("old", "like", T0 - 10_000)], AWAY);
  const [alert] = d.take(T0);
  assert.deepEqual(alert, { id: "x-p-12", title: "New reply", body: "Name of ann_example: are you coming?", url: "https://x.com/ann_example/status/12" });
  d.notices([notice("f1", "follow", T0 + 5)], AWAY);
  assert.deepEqual(d.take(T0 + GAP_MS).map(a => [a.title, a.url]), [["New follower", "https://x.com/ann_example"]]);
});

test("the same id or anything at or under the mark never notifies again", () => {
  const d = started();
  d.notices([notice("n1", "like", T0)], AWAY);
  assert.equal(d.take(T0).length, 1);
  d.notices([notice("n1", "like", T0), notice("older", "like", T0 - 20_000)], AWAY);
  d.messages([message("100", "bo_example"), message("90", "bo_example")], AWAY);
  assert.deepEqual(d.take(T0 + 10 * GAP_MS), []);
  // Stored marks carry over: a later run's copy of the same ids stays quiet after its baseline.
  const again = createDetector({ marks: d.marks().marks, prefs: ON });
  again.account(ME);
  again.notices([notice("n1", "like", T0)], AWAY);
  again.notices([notice("n1", "like", T0), notice("n2", "like", T0 + 1)], AWAY);
  assert.deepEqual(again.take(T0 + 20 * GAP_MS).map(a => a.id), ["x-n-n2"]);
});

test("the viewer's own actions and messages never notify", () => {
  const d = started();
  d.notices([postItem("13", ME, T0), notice("n3", "repost", T0, [author("Me_Example")])], AWAY);
  d.messages([message("101", ME)], AWAY);
  assert.deepEqual(d.take(T0), []);
});

test("nothing notifies for the screen the person looks at, and what waited for it is dropped", () => {
  const d = started();
  d.notices([notice("n4", "reply", T0)], { notifications: true, messages: false });
  d.counts({ ntab: 4, dm: 0 }, { notifications: true, messages: false });
  assert.deepEqual(d.take(T0), []);
  d.messages([message("102", "bo_example")], AWAY);
  d.look({ notifications: false, messages: true });
  assert.deepEqual(d.take(T0), []);
});

test("a burst collapses into one summary after the gap, and the hour has a cap", () => {
  const d = started();
  d.notices([notice("b1", "like", T0)], AWAY);
  assert.equal(d.take(T0)[0].id, "x-n-b1");
  d.notices([notice("b2", "like", T0 + 1), notice("b3", "repost", T0 + 2)], AWAY);
  d.counts({ ntab: 3, dm: 0 }, AWAY);
  assert.deepEqual(d.take(T0 + 1000), [], "inside the gap nothing posts");
  assert.equal(d.nextAt(), T0 + GAP_MS);
  assert.deepEqual(d.take(T0 + GAP_MS), [{ id: "x-activity", title: "3 new notifications", url: "https://x.com/notifications" }]);
  let now = T0 + GAP_MS;
  for (let i = 1; i < HOUR_MAX - 1; i++) {
    now += GAP_MS;
    d.counts({ ntab: 3 + i, dm: 0 }, AWAY);
    assert.equal(d.take(now).length, 1);
  }
  d.counts({ ntab: 100, dm: 0 }, AWAY);
  assert.deepEqual(d.take(now + GAP_MS), [], "the hour's cap is reached");
  assert.equal(d.nextAt(), T0 + 3_600_000);
  assert.equal(d.take(T0 + 3_600_000).length, 1);
});

test("kinds turned off do not notify; counts need one activity kind on", () => {
  const d = started({ ...ON, activity: false, messages: false });
  d.notices([notice("k1", "like", T0), notice("k2", "mention", T0 + 1)], AWAY);
  d.messages([message("103", "bo_example")], AWAY);
  d.counts({ ntab: 0, dm: 5 }, AWAY);
  assert.deepEqual(d.take(T0).map(a => a.id), ["x-n-k2"]);
  const quiet = started({ ...ON, mentions: false, activity: false, follows: false });
  quiet.counts({ ntab: 9, dm: 0 }, AWAY);
  assert.deepEqual(quiet.take(T0), []);
});

test("another account starts from empty marks and a new baseline", () => {
  const d = started();
  d.notices([notice("s1", "like", T0)], AWAY);
  d.take(T0);
  d.account("other_example");
  const { marks } = d.marks();
  assert.deepEqual(marks, { ...EMPTY_MARKS, account: "other_example" });
  d.counts({ ntab: 5, dm: 5 }, AWAY);
  d.notices([notice("s2", "like", T0 + 1)], AWAY);
  assert.deepEqual(d.take(T0 + 2 * GAP_MS), []);
  d.counts({ ntab: 6, dm: 5 }, AWAY);
  assert.equal(d.take(T0 + 3 * GAP_MS).length, 1);
});

test("stored marks are checked, ids capped, and notification fields fit Genesis's limits", () => {
  assert.deepEqual(marksOf({ account: 3, notice: -1, message: "12a", ids: ["a", 4, "b"] }), { account: null, notice: 0, message: "", ids: ["a", "b"] });
  assert.deepEqual(marksOf(null), EMPTY_MARKS);
  const d = started();
  d.notices(Array.from({ length: IDS_MAX + 50 }, (_, i) => notice(`c${i}`, "like", T0 + i)), AWAY);
  assert.equal(d.marks().marks.ids.length, IDS_MAX);
  assert.match(alertId("x-n", "weird id/with:chars".repeat(10)), /^[A-Za-z0-9._-]{1,64}$/);
  const long = started();
  long.messages([message("104", "bo_example", "y".repeat(2000))], AWAY);
  const [alert] = long.take(T0);
  assert.ok(alert.body.length <= BODY_MAX);
  assert.equal(alert.title, "New message");
});
