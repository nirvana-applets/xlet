import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStore, VirtualList, type CurrentScreen } from "@nirvanacp/sdk/react";
import { toView } from "../legacy";
import { lastOwnAvatar, ORIGIN, type PostView } from "../model";
import { PostRow } from "../components/post";
import { PrivateRow } from "../components/private-row";
import { EmptyNotice } from "../components/states";
import { Avatar, PageScroller, RefreshButton, TopBar, useOpenUrl } from "../ui/frame";
import { PostSkeleton } from "../ui/skeletons";
import { LateError, LoadError, useHeld, useLate, useSawLoading, WebsiteCue } from "../ui/states";
import { useSettled } from "../ui/scroll-idle";
import { useKnownPost, useRoute } from "../screen";
import { COPY, useAppData } from "../view/renderer.ts";
import type { Row } from "../shared/types.ts";

/**
 * Load more starts this far before the end of the list: X answers a load in 2 to 15 seconds, so
 * it starts several screens early.
 */
const AHEAD_PX = 4000;
/** How long the replies X counts are waited for before the spinner gives way. */
const REPLIES_WAIT_MS = 10_000;
/** How long "no replies" must hold before the note shows: X fills the count and replies late. */
const NO_REPLIES_MS = 1_500;
/** How long X's page may say nothing about a post opened from a link before it reads as unavailable. */
const NOTHING_MS = 6_000;
/** Loads in a row that bring no rows before the list stops asking and offers Try again. */
const TRIES_MAX = 3;
/**
 * The wait after a load that brought no rows, before the next: X's page finishes a load before its
 * rows reach the list, and an X that had nothing yet often has some a moment later.
 */
const RETRY_WAIT_MS = 2_500;

const NO_VIEWS: PostView[] = [];

export { useHeld };

/**
 * A post in its conversation, from the data layer's thread. The posts above the focal post draw
 * joined by a thread line, the replies below. A post opened from a list draws at once from the post
 * table (or, from a list not on the data layer yet, from the row it was opened from); X's replies
 * follow. As in X's app, a bar pinned under the conversation opens X's reply composer for the post.
 */
export function PostScreen(_: { screen: CurrentScreen }) {
  const data = useAppData();
  const route = useRoute();
  const open = useOpenUrl();
  const id = route.params.id ?? "";
  const snap = useStore(data.thread.of(id));
  const known = useKnownPost(id);
  const focal = useMemo(() => snap.focal ? toView(snap.focal) : known ?? null, [snap.focal, known]);
  const fadeIn = useSawLoading(focal === null);
  // Only a post X's page read can be acted on: never the copy it was opened from.
  const actionable = route.signedIn === true && snap.read && snap.status === "ready";
  const busy = snap.status === "stale";
  const refresh = data.thread.refresh;

  const earlier = useMemo(() => snap.earlier.map(row => toView(row)), [snap.earlier]);
  const replyViews = useMemo(() => snap.replies.length ? snap.replies.map(row => toView(row)) : NO_VIEWS, [snap.replies]);
  // Replies change only while the page is still, so a tap opens the reply it pressed.
  const replies = useSettled(snap.replies, id);
  const joined = replies.map(row => row.post.id).join("\n");
  const replyKeys = useMemo(() => joined ? joined.split("\n") : [], [joined]);
  const byId = useMemo(() => new Map<string, Row>(replies.map(row => [row.post.id, row])), [replies]);
  const reply = useCallback((key: string) => {
    const row = byId.get(key);
    return row ? <PostRow post={toView(row)} actionable={actionable} threaded={row.linked === true} /> : null;
  }, [byId, actionable]);

  // X counts replies for the post: they load below, with a spinner in their place for a while.
  const count = focal?.replies.trim() ?? "";
  const counted = count !== "" && count !== "0";
  const waiting = focal !== null && counted && snap.replies.length === 0 && !snap.complete && snap.status !== "error";
  // After the wait X is slow, not done: the place says so and offers a retry, which waits again.
  // Replies that arrive late still draw, whatever the place shows.
  const [repliesTry, setRepliesTry] = useState(0);
  const waitedOut = useHeld(waiting, `${id}\n${repliesTry}`, REPLIES_WAIT_MS);
  const retryReplies = () => { setRepliesTry(n => n + 1); refresh(); };
  const noReplies = useHeld(snap.read && snap.status === "ready" && !counted && snap.replies.length === 0, id, NO_REPLIES_MS);
  // X's page published a thread without the post, or says nothing about a post the applet never saw.
  const nothing = useHeld(focal === null && snap.status === "ready" && route.status === "ready", id, NOTHING_MS);
  const gone = focal === null && (snap.missing || nothing);
  const late = useLate(focal === null && !gone && snap.status !== "error", id);

  return <>
    <TopBar title="Post" back actions={<RefreshButton busy={busy} onRefresh={refresh} />} />
    {snap.status === "error" && focal === null ? <LoadError error={null} site="X" />
      : gone ? <PageScroller busy={busy} onRefresh={refresh}>
        <EmptyNotice title="This post isn't available"><p>X has nothing to show for it.</p></EmptyNotice>
      </PageScroller>
      : focal === null ? (late.late ? <LateError onRetry={late.retry} /> : <PostSkeleton />)
      : <PageScroller busy={busy} onRefresh={refresh}>
        <div className={fadeIn ? "reveal" : undefined}>
          <div className="feed thread">
            {snap.earlier.map((row, i) => <PostRow key={row.post.id} post={earlier[i]!} actionable={actionable} threaded />)}
            <PostRow key={focal.postId} post={focal} actionable={actionable} focus
              below={<PrivateRow key={focal.postId} post={focal} actionable={actionable} earlier={earlier} replies={replyViews} />} />
          </div>
          {replyKeys.length > 0 && <VirtualList id={`replies:${id}`} className="feed replies" keys={replyKeys}
            estimateHeight={200} renderItem={reply} recycle />}
          {waiting && !waitedOut && <div className="more"><span className="spinner more-spinner" role="status" aria-label="Loading replies" /></div>}
          {waiting && waitedOut && <div className="more"><div className="more-note" role="status">
            <p>{COPY.repliesLate}</p>
            <button type="button" className="button secondary" onClick={retryReplies}>Try again</button>
          </div></div>}
          {noReplies && <p className="list-end">No replies yet.</p>}
          {(replyKeys.length > 0 || snap.status === "error") && <ListEnd status={snap.status} complete={snap.complete} loadingMore={snap.loadingMore}
            failed={snap.moreFailed || snap.status === "error"} count={snap.replies.length}
            load={snap.status === "error" ? refresh : () => data.thread.loadMore(id)} label="Loading more replies" end="End of conversation" />}
        </div>
      </PageScroller>}
    {/* Mounted with the frame, so it does not come and go as the thread loads (X-12); X's composer takes the post's id. */}
    {route.signedIn !== false && id && <footer className="reply-bar">
      <button type="button" className="reply-pill" onClick={() => open(`${ORIGIN}/compose/post?in_reply_to=${id}`)}>
        <Avatar src={lastOwnAvatar()} size={32} name="" />
        <span className="reply-pill-text">Post your reply</span> <WebsiteCue />
      </button>
    </footer>}
  </>;
}

/**
 * The end of a list: loads more as it nears the screen, and again when a load ends with the end
 * still in view (X's page may need a second step, such as tapping its own "Show more replies").
 * After a few loads that bring nothing it waits until the list grows. `end` shows once X has no more.
 */
export function ListEnd({ status, complete, loadingMore, failed = false, count, progress = 0, load, label, end }: {
  status: string; complete: boolean; loadingMore: boolean; failed?: boolean; count: number;
  /** Changes when a load brought rows that did not lengthen the list, such as rows that joined above the screen. */
  progress?: number;
  load(): void; label: string; end?: string;
}) {
  const node = useRef<HTMLDivElement>(null);
  const near = useRef(false);
  const tries = useRef({ count, progress, tries: 0 });
  // Set once loads in a row brought nothing: the end then offers Try again instead of a spinner.
  const [stuck, setStuck] = useState(false);
  const wait = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const due = useRef(false);
  const latest = useRef({ status, complete, loadingMore, failed, count, progress, load });
  latest.current = { status, complete, loadingMore, failed, count, progress, load };
  const maybe = useCallback(() => {
    const now = latest.current;
    if (tries.current.count !== now.count || tries.current.progress !== now.progress) {
      tries.current = { count: now.count, progress: now.progress, tries: 0 };
      clearTimeout(wait.current);
      wait.current = undefined;
      setStuck(false);
    }
    // A refused load waits for Retry: loading again on its own would only be refused again.
    if (!near.current || now.status !== "ready" || now.complete || now.loadingMore || now.failed || wait.current) return;
    if (document.visibilityState !== "visible") return;
    if (tries.current.tries >= TRIES_MAX) { setStuck(true); return; }
    // The first load goes at once; one after a load that brought nothing waits for its rows.
    if (tries.current.tries > 0 && !due.current) {
      wait.current = setTimeout(() => { wait.current = undefined; due.current = true; maybe(); }, RETRY_WAIT_MS);
      return;
    }
    due.current = false;
    tries.current.tries++;
    now.load();
  }, []);
  useEffect(() => {
    const element = node.current;
    if (!element) return;
    // One callback can carry several entries for the end, oldest first: the last is where it is now.
    const seen = new IntersectionObserver(entries => { near.current = entries[entries.length - 1]!.isIntersecting; maybe(); },
      { root: element.closest(".screen"), rootMargin: `0px 0px ${AHEAD_PX}px 0px` });
    seen.observe(element);
    return () => { seen.disconnect(); clearTimeout(wait.current); wait.current = undefined; };
  }, [maybe]);
  useEffect(() => { if (!loadingMore) maybe(); }, [loadingMore, status, count, progress, maybe]);
  const retry = () => { clearTimeout(wait.current); wait.current = undefined; setStuck(false); tries.current = { count, progress, tries: 1 }; load(); };
  // The end shows a spinner while more may come, so the list never ends in blank space.
  const waiting = !complete && !failed && !stuck && status !== "error";
  return <div className="more" ref={node}>
    {(loadingMore || waiting) && <span className="spinner more-spinner" role="status" aria-label={label} />}
    {(failed || stuck) && !loadingMore && <div className="more-note" role="alert">
      <p>{COPY.moreFailed}</p>
      <button type="button" className="button secondary" onClick={retry}>Try again</button>
    </div>}
    {end && complete && count > 0 && !failed && <p className="more-note" role="status">{end}</p>}
  </div>;
}
