import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useScreenData, VirtualList, type CurrentScreen, type WatchValue } from "@nirvanacp/sdk/react";
import { lastOwnAvatar, ORIGIN, type FeedItem, type PostView } from "../model";
import { FeedRow, lastKey, listText, markDetailRead, ShowMore } from "../components/lists";
import { PostRow } from "../components/post";
import { PrivateRow } from "../components/private-row";
import { EmptyNotice, InlineError } from "../components/states";
import { Avatar, PageScroller, RefreshButton, TopBar, useOpenUrl } from "../ui/frame";
import { PostSkeleton } from "../ui/skeletons";
import { LoadError, useSawLoading, WebsiteCue } from "../ui/states";
import { busyOf, keptAfterError, screenWatch, useKnownPost, useRoute, useScreenWatch } from "../screen";
import { useSettled } from "../ui/scroll-idle";

type Entry = { key: string; post: PostView };
/** The conversation as drawn: the posts above the focused one, the post, and its replies. */
type Thread = { earlier: Entry[]; focused: Entry; replies: Entry[]; read: boolean };

const WATCHES = {
  thread: screenWatch("post", "dom.thread", { entity: { kind: "item" } }),
  empty: screenWatch("post", "empty", { required: false }),
};

/** Splits a thread read at the post the URL names; undefined while the read does not hold it. */
function split(thread: WatchValue, id: string): Thread | undefined {
  const posts = thread.order.flatMap(key => {
    const item = thread.records[key] as FeedItem | null | undefined;
    return item?.kind === "post" ? [{ key, post: item.post }] : [];
  });
  const focus = posts.findIndex(({ post }) => post.postId === id);
  if (focus >= 0) markDetailRead(posts[focus]!.post);
  return focus < 0 ? undefined : { earlier: posts.slice(0, focus), focused: posts[focus]!, replies: posts.slice(focus + 1), read: true };
}

/** How long the page is held awake for the replies X counts, per post. */
const REPLIES_WAIT_MS = 10_000;
/** How long "no replies" must hold before the note shows: X fills the count and replies late. */
const NO_REPLIES_MS = 1_500;

/** Whether X counts replies for the post: its count is not empty or "0". */
function counts(post: PostView): boolean {
  const count = post.replies.trim();
  return count !== "" && count !== "0";
}

/** Whether a read thread holds the post and X counts replies for it, but none are read yet. */
function owesReplies(thread: Thread | undefined): boolean {
  return thread !== undefined && thread.read && counts(thread.focused.post) && thread.replies.length === 0;
}

/**
 * True once `ms` has passed since `on` first held for `key`. The clock starts the first time `on`
 * holds for a key and is not restarted when `on` drops and returns; a new key starts again.
 */
function useLimit(on: boolean, key: string, ms: number): boolean {
  const [over, setOver] = useState<string | null>(null);
  const start = useRef<{ key: string; at: number } | null>(null);
  useEffect(() => {
    if (!on || over === key) return;
    if (start.current?.key !== key) start.current = { key, at: Date.now() };
    const timer = setTimeout(() => setOver(key), Math.max(0, start.current.at + ms - Date.now()));
    return () => clearTimeout(timer);
  }, [on, key, ms, over]);
  return over === key;
}

/** True once `on` has held, without a break and for the same `key`, for `ms`. */
function useHeld(on: boolean, key: string, ms: number): boolean {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => setHeld(true), ms);
    return () => { clearTimeout(timer); setHeld(false); };
  }, [on, key, ms]);
  return on && held;
}

/**
 * A post in its conversation. X shows one column; the post the URL names splits it into the
 * posts above it (drawn joined by a thread line) and the replies below. As in X's app, a bar
 * pinned under the conversation opens X's reply composer for the post. A post opened from a list
 * draws at once from that list's record (`seed`) while X's page loads its replies.
 */
export function PostScreen(_: { screen: CurrentScreen }) {
  const route = useRoute();
  const open = useOpenUrl();
  const id = route.params.id ?? "";
  const known = useKnownPost(id);
  const empty = useScreenWatch<string | null>("post", "empty");
  // X counts replies for the read post but none are read: X draws them after the post, so the page
  // is held awake for them (a resting page stops reading), at most 10 s per post.
  const [owed, setOwed] = useState(false);
  const spent = useLimit(owed, id, REPLIES_WAIT_MS);
  const screen = useScreenData({
    watches: WATCHES,
    select: ({ thread }, seed: PostView | undefined): Thread | undefined =>
      split(thread, id) ?? (seed ? { earlier: [], focused: { key: seed.postId, post: seed }, replies: [], read: false } : undefined),
    // X has nothing for the URL: its own empty state, or a ready page whose thread does not hold
    // the post. Before the route is ready the column can still hold the previous thread. A post
    // whose cell X has not filled yet reads as a null record under its key: that waits.
    emptyWhen: ({ thread, empty }) => !split(thread, id)
      && (empty.value !== null || (route.status === "ready" && thread.order.length > 0 && !thread.order.includes(id))),
    waitWhen: ({ thread }) => !spent && owesReplies(split(thread, id)),
    seed: () => known,
  });
  const { phase, data } = screen;
  const owes = owesReplies(data);
  if (owes !== owed) setOwed(owes);
  const busy = busyOf(screen, route);
  const fadeIn = useSawLoading(phase === "loading");
  // Only X's own page can act on a post: never the record it was opened from.
  const fresh = phase === "fresh" && data?.read === true;
  const actionable = route.signedIn === true && fresh;
  const kept = keptAfterError(screen, route);
  // The post's own reply count, as X draws it: empty or "0" when it has none.
  const counted = data !== undefined && counts(data.focused.post);
  // Replies X counts load below (X-4), with a spinner in their place while the page is held for them.
  const loadingReplies = fresh && owes && !spent;
  // A post X counts none for says so once its thread is read and that has held for a moment: X
  // fills the count and the replies a little after the post.
  const noReplies = useHeld(fresh && data !== undefined && !counted && data.replies.length === 0, id, NO_REPLIES_MS);
  // The replies' keys, the same array while they stay the same, so the list is not measured again.
  // Replies change only while the page is still, so a tap opens the reply it pressed.
  const shownReplies = useSettled(data?.replies, id);
  const joined = shownReplies?.map(entry => entry.key).join("\n") ?? "";
  const replyKeys = useMemo(() => joined ? joined.split("\n") : [], [joined]);
  // Each reply's note, place on X's page and text come from this thread's own read, not another list's.
  const replies = shownReplies;
  const own = useMemo(() => new Map(replies?.map(entry => [entry.key, { post: entry.post, text: listText(entry.post) }])), [replies]);
  const reply = useCallback((key: string) => {
    const { post, text } = own.get(key) ?? {};
    return <FeedRow id={key} actionable={actionable}
      context={post?.context?.text ?? null} contextUrl={post?.context?.url ?? null} at={post?.at ?? null} text={text ?? null} />;
  }, [own, actionable]);

  return <>
    <TopBar title="Post" back actions={<RefreshButton busy={busy} />} />
    {phase === "error" && !data ? <LoadError error={screen.error} site="X" />
      : phase === "empty" ? <PageScroller busy={busy}>
        <EmptyNotice title={empty.value ?? "This post isn't available"}><p>X has nothing to show for it.</p></EmptyNotice>
      </PageScroller>
      : !data ? <PostSkeleton />
      : <PageScroller busy={busy}>
        <div className={fadeIn ? "reveal" : undefined}>
          {kept && <InlineError>{route.status === "error" ? "Couldn't refresh. Showing the last copy." : "Some replies couldn't be read."}</InlineError>}
          <div className="feed thread">
            {data.earlier.map(({ key, post }) => <PostRow key={key} post={post} actionable={actionable} threaded />)}
            <PostRow key={data.focused.key} post={data.focused.post} actionable={actionable} focus
              below={<PrivateRow key={data.focused.post.postId} post={data.focused.post} actionable={actionable}
                earlier={data.earlier.map(entry => entry.post)} replies={data.replies.map(entry => entry.post)} />} />
          </div>
          {data.replies.length > 0 && <VirtualList id={`replies:${id}`} className="feed replies" keys={replyKeys}
            estimateHeight={200} renderItem={reply} recycle />}
          {loadingReplies && <span className="spinner more-spinner" role="status" aria-label="Loading replies" />}
          {noReplies && <p className="list-end">No replies yet.</p>}
          {(counted || data.replies.length > 0) && <ShowMore busy={busy} after={lastKey(fresh, replyKeys)} />}
        </div>
      </PageScroller>}
    {data && actionable && <footer className="reply-bar">
      <button type="button" className="reply-pill" onClick={() => open(`${ORIGIN}/compose/post?in_reply_to=${data.focused.post.postId}`)}>
        <Avatar src={lastOwnAvatar()} size={32} name="" />
        <span className="reply-pill-text">Post your reply</span> <WebsiteCue />
      </button>
    </footer>}
  </>;
}
