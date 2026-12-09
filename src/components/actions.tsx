/**
 * A post's action bar and the hooks behind it: reply, repost, like, bookmark (the library, with
 * X's own bookmark mirrored when set) and share.
 */
import { useState } from "react";
import { useCommand, useGenesis, useRouterActions } from "@nirvanacp/sdk/react";
import { actionMessage } from "../actions";
import { ORIGIN, type PostView } from "../model";
import { useToast } from "../ui/feedback";
import { useOpenUrl } from "../ui/frame";
import { Icon } from "../ui/icons";
import { currentSettings } from "../settings";
import { actions, libraryMessage, useIsSaved } from "../store";
import { useLongPress } from "../ui/press";
import { usePendingCall } from "../pending";
import { rememberOpener } from "../ui/sheet";
import { WebsiteCue } from "../ui/states";

type ToggleArgs = { id: string } & Record<string, unknown>;

/**
 * A like: the requested state shows at once from the pending input, then X's. The command clicks
 * X's own control in the context whose page shows the post. Every outcome other than observed says
 * so in a toast. Bookmarks go to the shared library instead (see `src/store.ts`).
 */
function useToggle(post: PostView, value: boolean) {
  const name = "setLiked", field = "liked";
  const { shown, busy } = usePendingToggle(post, name, field, value);
  const act = useCommand<ToggleArgs>(name);
  const { show } = useToast();
  const [popped, pop] = usePops(post.postId);

  const send = async (next: boolean) => {
    if (next) pop();
    const result = await act({ id: post.postId, at: post.at, [field]: next });
    if (result.outcome === "failed") show({ text: result.code === "RATE_LIMITED" ? "Too many actions at once. Try again." : `Couldn't ${next ? "add" : "remove"} the like. Try again.` });
    else if (result.outcome === "unknown") show({ text: "X didn't confirm the like. It shows again once the post reloads." });
  };
  return { shown, busy, popped, toggle: () => void send(!shown) };
}

/**
 * How many times the person turned a control on for post `id` here, so its icon pops and a like
 * bursts only after their own tap. Kept per post: a list that recycles rows hands this row's
 * component to another post, which starts again at 0.
 */
function usePops(id: string): [number, () => void] {
  const [pops, setPops] = useState({ id, count: 0 });
  const count = pops.id === id ? pops.count : 0;
  return [count, () => setPops(last => ({ id, count: (last.id === id ? last.count : 0) + 1 }))];
}

/** The state a toggle shows: the last pending `name` command's for this post, else X's. */
function usePendingToggle(post: PostView, name: string, field: string, value: boolean) {
  const call = usePendingCall<ToggleArgs>(name, post.postId);
  return { shown: call ? call[field] === true : value, busy: call !== undefined };
}

/** Opens the repost sheet, which offers Repost or Undo repost, and Quote. */
function useRepost(post: PostView) {
  const { navigate } = useRouterActions();
  const state = usePendingToggle(post, "setReposted", "reposted", post.reposted);
  const open = () => {
    rememberOpener();
    navigate({ screen: "repost", params: { post: JSON.stringify({ postId: post.postId, at: post.at, reposted: state.shown }) } });
  };
  return { ...state, open };
}

/** Opens the folder picker for one post, as a sheet over the current screen. */
export function useOpenFolders() {
  const { navigate } = useRouterActions();
  return (postId: string) => {
    rememberOpener();
    navigate({ screen: "folders", params: { postId } });
  };
}

/** Posts with a library write under way; a second tap waits for the first to finish. */
const writing = new Set<string>();

/**
 * The bookmark control. The library decides whether it is filled, and a tap changes it in the
 * same frame. With "Also bookmark on X" on, the same tap also clicks X's own bookmark control once
 * the library's change has succeeded, best effort: its failure never undoes the library's change,
 * and a failed library change leaves X alone. A long press, and the private row's File (`file`),
 * save when needed, then open the folder picker. Undo of a removal restores the library only.
 */
export function useBookmark(post: PostView, actionable: boolean) {
  const saved = useIsSaved(post.postId);
  const genesis = useGenesis();
  const mirror = useCommand<ToggleArgs>("setBookmarked");
  const openFolders = useOpenFolders();
  const { show } = useToast();
  const [popped, pop] = usePops(post.postId);

  /** X's own bookmark, when the setting is on and X shows the control in the other state; true when sent. */
  const mirrorToX = (next: boolean): boolean => {
    if (!currentSettings().mirrorToX || !actionable || !post.canBookmark || post.bookmarked === next) return false;
    mirror({ id: post.postId, at: post.at, bookmarked: next }).then(result => {
      if (result.outcome !== "observed") genesis.debug("bookmark.mirror", { outcome: result.outcome, code: result.code ?? null });
    }, (error: unknown) => genesis.debug("bookmark.mirror", { outcome: "failed", code: (error as { code?: string } | null)?.code ?? "UNKNOWN" }));
    return true;
  };

  const run = async (work: () => Promise<void>) => {
    if (writing.has(post.postId)) return;
    writing.add(post.postId);
    try { await work(); } catch (error) { show({ text: libraryMessage(error) }); } finally { writing.delete(post.postId); }
  };

  const save = (thenOpen: boolean) => run(async () => {
    pop();
    // The icon fills at once; X and the folder sheet follow only a save that landed.
    await actions.save(post);
    mirrorToX(true);
    if (thenOpen) openFolders(post.postId);
    else show({ text: "Saved", action: { label: "Add to folder", run: () => openFolders(post.postId) } });
  });

  const remove = () => run(async () => {
    const removed = await actions.remove(post.postId);
    const onX = mirrorToX(false);
    if (!removed) return;
    // Undo puts the post back in the library only; X changes only on a tap of its own.
    show({
      text: onX ? "Removed from Bookmarks and X" : "Removed from Bookmarks",
      action: { label: onX ? "Undo here" : "Undo", run: async () => { await actions.restore(removed); } },
    });
  });

  const toggle = () => void (saved ? remove() : save(false));
  const file = () => { if (saved) openFolders(post.postId); else void save(true); };
  const hold = useLongPress(file, true, post.postId);
  return { saved, popped, toggle, hold, file };
}

/**
 * Shares the post's address through Android's share sheet: `share` is the first await of the tap.
 * Without user actions in this Genesis, X's own Share button works on the post's page.
 */
function useShare(post: PostView, focus: boolean) {
  const genesis = useGenesis();
  const { viewWebsite } = useRouterActions();
  const open = useOpenUrl();
  const { show } = useToast();
  return async () => {
    if (genesis.limits.userActions !== true) {
      if (!focus) open(post.url);
      viewWebsite();
      return;
    }
    try {
      await genesis.share({ url: post.url });
    } catch (error) {
      show({ text: actionMessage(error, "Couldn't share this post.") });
    }
  };
}

function Count({ value }: { value: string }) {
  // X hides zero counts; an unknown count stays hidden, never 0. Keyed so a change pops.
  return value ? <span key={value} className="count">{value}</span> : null;
}

export function ActionBar({ post, actionable, focus }: { post: PostView; actionable: boolean; focus: boolean }) {
  const open = useOpenUrl();
  const genesis = useGenesis();
  const share = useShare(post, focus);
  const repost = useRepost(post);
  const like = useToggle(post, post.liked);
  const bookmark = useBookmark(post, actionable);
  return <div className={focus ? "action-bar focus" : "action-bar"}>
    {/* Replies use X's own composer, which shows the post being answered: the website, so it has the cue. */}
    <button type="button" className="action reply" aria-label={`Reply on X${post.replies ? `, ${post.replies} replies` : ""}, opens website`}
      onClick={() => open(`${ORIGIN}/compose/post?in_reply_to=${post.postId}`)}>
      <Icon name="reply" /><Count value={post.replies} /><WebsiteCue />
    </button>
    <button type="button" className={repost.shown ? "action repost on" : "action repost"} aria-pressed={repost.shown}
      disabled={!actionable || !post.canRepost || repost.busy} aria-label={`Repost${post.reposts ? `, ${post.reposts} reposts` : ""}`} onClick={repost.open}>
      <Icon name="repost" /><Count value={post.reposts} />
    </button>
    <button type="button" className={like.shown ? "action like on" : "action like"} aria-pressed={like.shown}
      disabled={!actionable || !post.canLike || like.busy} aria-label={`Like${post.likes ? `, ${post.likes} likes` : ""}`} onClick={like.toggle}>
      <Icon name="heart" filled={like.shown} key={like.shown ? `on${like.popped}` : "off"} className={like.shown ? "pop" : undefined} />
      {/* X's burst: a pink ring that opens around the heart, only when the person likes it here. */}
      {like.shown && like.popped > 0 && <span key={`burst${like.popped}`} className="burst" aria-hidden="true" />}
      <Count value={post.likes} />
    </button>
    <button type="button" className={bookmark.saved ? "action mark on" : "action mark"} aria-pressed={bookmark.saved}
      aria-label={bookmark.saved ? "Remove bookmark" : "Bookmark"} aria-description="Hold to add to a folder" onClick={bookmark.toggle} {...bookmark.hold}>
      <Icon name="bookmark" filled={bookmark.saved} key={bookmark.saved ? `on${bookmark.popped}` : "off"} className={bookmark.saved ? "pop" : undefined} />
    </button>
    <button type="button" className="action" aria-label={genesis.limits.userActions === true ? "Share post" : "Share post on X, opens website"} onClick={() => void share()}>
      <Icon name="share" />
    </button>
  </div>;
}
