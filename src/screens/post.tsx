import { useCallback, useMemo } from "react";
import { useScreenData, VirtualList, type CurrentScreen, type WatchValue } from "@nirvanacp/sdk/react";
import { lastOwnAvatar, ORIGIN, type FeedItem, type PostView } from "../model";
import { FeedRow, lastKey, ShowMore } from "../components/lists";
import { PostRow } from "../components/post";
import { PrivateRow } from "../components/private-row";
import { EmptyNotice, InlineError } from "../components/states";
import { Avatar, PageScroller, RefreshButton, TopBar, useOpenUrl } from "../ui/frame";
import { PostSkeleton } from "../ui/skeletons";
import { LoadError, useSawLoading, WebsiteCue } from "../ui/states";
import { busyOf, keptAfterError, screenWatch, useKnownPost, useRoute, useScreenWatch } from "../screen";

type Entry = { key: string; post: PostView };
/** The conversation as drawn: the posts above the focused one, the post, and its replies. */
type Thread = { earlier: Entry[]; focused: Entry; replies: Entry[]; read: boolean };

const WATCHES = {
  thread: screenWatch("post", "thread", { entity: { kind: "item" } }),
  empty: screenWatch("post", "empty", { required: false }),
};

/** Splits a thread read at the post the URL names; undefined while the read does not hold it. */
function split(thread: WatchValue, id: string): Thread | undefined {
  const posts = thread.order.flatMap(key => {
    const item = thread.records[key] as FeedItem | null | undefined;
    return item?.kind === "post" ? [{ key, post: item.post }] : [];
  });
  const focus = posts.findIndex(({ post }) => post.postId === id);
  return focus < 0 ? undefined : { earlier: posts.slice(0, focus), focused: posts[focus]!, replies: posts.slice(focus + 1), read: true };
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
  const screen = useScreenData({
    watches: WATCHES,
    select: ({ thread }, seed: PostView | undefined): Thread | undefined =>
      split(thread, id) ?? (seed ? { earlier: [], focused: { key: seed.postId, post: seed }, replies: [], read: false } : undefined),
    // X has nothing for the URL: its own empty state, or a ready page whose thread does not hold
    // the post. Before the route is ready the column can still hold the previous thread.
    emptyWhen: ({ thread, empty }) => !split(thread, id) && (empty.value !== null || (route.status === "ready" && thread.order.length > 0)),
    seed: () => known,
  });
  const { phase, data } = screen;
  const busy = busyOf(screen, route);
  const fadeIn = useSawLoading(phase === "loading");
  // Only X's own page can act on a post: never the record it was opened from.
  const fresh = phase === "fresh" && data?.read === true;
  const actionable = route.signedIn === true && fresh;
  const kept = keptAfterError(screen, route);
  // The post's own reply count, as X draws it: empty or "0" when it has none.
  const count = data?.focused.post.replies.trim() ?? "";
  const counted = count !== "" && count !== "0";
  // Replies X counts load below (X-4); a post X counts none for says so once its thread is read.
  const noReplies = fresh && data !== undefined && !counted && data.replies.length === 0;
  // The replies' keys, the same array while they stay the same, so the list is not measured again.
  const joined = data?.replies.map(entry => entry.key).join("\n") ?? "";
  const replyKeys = useMemo(() => joined ? joined.split("\n") : [], [joined]);
  // Each reply's note and place on X's page come from this thread's own read, not another list's.
  const replies = data?.replies;
  const own = useMemo(() => new Map(replies?.map(entry => [entry.key, entry.post])), [replies]);
  const reply = useCallback((key: string) => {
    const post = own.get(key);
    return <FeedRow id={key} actionable={actionable}
      context={post?.context?.text ?? null} contextUrl={post?.context?.url ?? null} at={post?.at ?? null} />;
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
            estimateHeight={200} renderItem={reply} />}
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
