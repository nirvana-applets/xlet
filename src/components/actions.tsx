/**
 * A post's action bar and the hooks behind it: reply, repost, like, bookmark (the library, with
 * X's own bookmark mirrored when set) and share. Like, repost and the bookmark mirror are writes
 * of the data layer (`src/data/actions.ts`): the post shows the new state at once from the post
 * table's overlay, a failed write rolls it back with a toast, and an unconfirmed one says so.
 */
import { useState, useSyncExternalStore } from "react";
import { useHacklet, useRouterActions } from "hacklet/sdk/react";
import { actionMessage } from "../actions";
import type { Flag } from "../data/posts.ts";
import type { DryRunResult } from "../data/actions.ts";
import { countLabel, countOf } from "../legacy";
import { ORIGIN, type PostView } from "../model";
import { useToast } from "../ui/feedback";
import { useOpenUrl } from "../ui/frame";
import { Icon } from "../ui/icons";
import { currentSettings } from "../settings";
import { actions, libraryMessage, useIsSaved } from "../store";
import { useLongPress } from "../ui/press";
import { rememberOpener } from "../ui/sheet";
import { WebsiteCue } from "../ui/states";
import { useAppData } from "../view/renderer.ts";

/** The state the post shows: the overlay of the person's writes when there is one, else X's. */
function useShown(post: PostView, flag: Flag, value: boolean): boolean {
  const data = useAppData();
  const overlay = useSyncExternalStore(data.actions.subscribe, () => data.actions.overlayOf(post.postId));
  return overlay?.[flag] ?? value;
}

/** A count label moved by one when the shown state differs from X's, never below 0. */
const shownCount = (label: string, value: boolean, shown: boolean) =>
  shown === value ? label : countLabel(Math.max(0, countOf(label) + (shown ? 1 : -1)));

/** The toast for a write that did not land. */
function writeMessage(outcome: string, what: string, on: boolean, undo: string): string | null {
  if (outcome === "failed") return `Couldn't ${on ? what : undo}. Try again.`;
  if (outcome === "unknown") return `X didn't confirm the ${what.replace(/^add the /, "")}. Check X once the post reloads.`;
  return null;
}

/**
 * A like: the new state shows at once, then X's. The write clicks X's own control in the page
 * that shows the post. In the debug log, a long press runs the dry run instead (see `useDryRun`).
 */
function useLike(post: PostView) {
  const data = useAppData();
  const shown = useShown(post, "liked", post.liked);
  const { show } = useToast();
  const [popped, pop] = usePops(post.postId);

  const send = async (next: boolean) => {
    if (next) pop();
    const { outcome, checked, current } = await data.actions.set({ id: post.postId, handle: post.handle }, "like", next);
    if (!current()) return;
    const text = writeMessage(outcome, "add the like", next, "remove the like");
    if (text) show({ text, ...(checked ? { action: { label: "I checked", run: checked } } : {}) });
  };
  return { shown, popped, toggle: () => void send(!shown) };
}

/**
 * The debug log's check of writes on a real account: locates X's like, repost and bookmark
 * controls for the post and logs what a write would click, clicking nothing. Only ids, selectors,
 * counts and states are logged.
 */
function useDryRun(post: PostView, liked: boolean, reposted: boolean) {
  const hacklet = useHacklet();
  const data = useAppData();
  const { show } = useToast();
  const enabled = hacklet.limits.debugLog === true;
  const run = async () => {
    const target = { id: post.postId, handle: post.handle };
    const results: DryRunResult[] = [];
    results.push(await data.actions.dryRun(target, "like", !liked));
    results.push(await data.actions.dryRun(target, "repost", !reposted));
    results.push(await data.actions.dryRun(target, "bookmark", !post.bookmarked));
    // The reports' document path names a handle: left out of the log.
    const logged = (report: DryRunResult["primary"]) => (report ? { ...report, path: undefined } : null);
    for (const result of results) hacklet.debug("act.dryRun", { postId: post.postId, ...result, primary: logged(result.primary), act: logged(result.act) });
    const final = (result: DryRunResult) => (result.context === "act" ? result.act : result.primary);
    show({
      text: `Dry run: ${results.map(result => `${result.action} ${final(result)?.status ?? "none"}/${final(result)?.state ?? "?"} in ${result.context}`).join(", ")}`,
    });
  };
  return useLongPress(() => void run(), enabled, post.postId);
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

/** Opens the repost sheet, which offers Repost or Undo repost, and Quote. */
function useRepost(post: PostView) {
  const { navigate } = useRouterActions();
  const shown = useShown(post, "reposted", post.reposted);
  const open = () => {
    rememberOpener();
    navigate({ screen: "repost", params: { post: JSON.stringify({ postId: post.postId, handle: post.handle, at: post.at, reposted: shown }) } });
  };
  return { shown, open };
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
 * same frame. With "Also bookmark on X" on, the same tap also writes X's own bookmark once the
 * library's change has succeeded, best effort: its failure never undoes the library's change,
 * and a failed library change leaves X alone. A long press, and the private row's File (`file`),
 * save when needed, then open the folder picker. Undo of a removal restores the library only.
 */
export function useBookmark(post: PostView, actionable: boolean) {
  const saved = useIsSaved(post.postId);
  const hacklet = useHacklet();
  const data = useAppData();
  const onX = useShown(post, "bookmarked", post.bookmarked);
  const openFolders = useOpenFolders();
  const { show } = useToast();
  const [popped, pop] = usePops(post.postId);

  /** X's own bookmark, when the setting is on and X shows the other state; true when sent. */
  const mirrorToX = (next: boolean): boolean => {
    if (!currentSettings().mirrorToX || !actionable || !post.canBookmark || onX === next) return false;
    data.actions.set({ id: post.postId, handle: post.handle }, "bookmark", next).then(({ outcome, checked, current }) => {
      if (!current()) return;
      if (outcome !== "ok" && outcome !== "satisfied") {
        hacklet.debug("bookmark.mirror", { outcome });
        show({ text: "Library updated. Check the bookmark on X.", ...(checked ? { action: { label: "I checked", run: checked } } : {}) });
      }
    }, () => hacklet.debug("bookmark.mirror", { outcome: "failed" }));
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
    const mirrored = mirrorToX(false);
    if (!removed) return;
    // Undo puts the post back in the library only; X changes only on a tap of its own.
    show({
      text: "Removed from Bookmarks",
      action: { label: mirrored ? "Undo here" : "Undo", run: async () => { await actions.restore(removed); } },
    });
  });

  const toggle = () => void (saved ? remove() : save(false));
  const file = () => { if (saved) openFolders(post.postId); else void save(true); };
  const hold = useLongPress(file, true, post.postId);
  return { saved, popped, toggle, hold, file };
}

/**
 * Shares the post's address through Android's share sheet: `share` is the first await of the tap.
 * Without user actions in this Hacklet, X's own Share button works on the post's page.
 */
function useShare(post: PostView, focus: boolean) {
  const hacklet = useHacklet();
  const { viewWebsite } = useRouterActions();
  const open = useOpenUrl();
  const { show } = useToast();
  return async () => {
    if (hacklet.limits.userActions !== true) {
      if (!focus) open(post.url);
      viewWebsite();
      return;
    }
    try {
      await hacklet.share({ url: post.url });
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
  const hacklet = useHacklet();
  const share = useShare(post, focus);
  const repost = useRepost(post);
  const like = useLike(post);
  const bookmark = useBookmark(post, actionable);
  const dryRun = useDryRun(post, like.shown, repost.shown);
  const reposts = shownCount(post.reposts, post.reposted, repost.shown);
  const likes = shownCount(post.likes, post.liked, like.shown);
  return <div className={focus ? "action-bar focus" : "action-bar"}>
    {/* Replies use X's own composer, which shows the post being answered: the website, so it has the cue. */}
    <button type="button" className="action reply" aria-label={`Reply on X${post.replies ? `, ${post.replies} replies` : ""}, opens website`}
      onClick={() => open(`${ORIGIN}/compose/post?in_reply_to=${post.postId}`)}>
      <Icon name="reply" /><Count value={post.replies} /><WebsiteCue />
    </button>
    <button type="button" className={repost.shown ? "action repost on" : "action repost"} aria-pressed={repost.shown}
      disabled={!actionable || !post.canRepost} aria-label={`Repost${reposts ? `, ${reposts} reposts` : ""}`} onClick={repost.open}>
      <Icon name="repost" /><Count value={reposts} />
    </button>
    <button type="button" className={like.shown ? "action like on" : "action like"} aria-pressed={like.shown}
      disabled={!actionable || !post.canLike} aria-label={`Like${likes ? `, ${likes} likes` : ""}`} onClick={like.toggle} {...dryRun}>
      <Icon name="heart" filled={like.shown} key={like.shown ? `on${like.popped}` : "off"} className={like.shown ? "pop" : undefined} />
      {/* X's burst: a pink ring that opens around the heart, only when the person likes it here. */}
      {like.shown && like.popped > 0 && <span key={`burst${like.popped}`} className="burst" aria-hidden="true" />}
      <Count value={likes} />
    </button>
    <button type="button" className={bookmark.saved ? "action mark on" : "action mark"} aria-pressed={bookmark.saved}
      aria-label={bookmark.saved ? "Remove bookmark" : "Bookmark"} aria-description="Hold to add to a folder" onClick={bookmark.toggle} {...bookmark.hold}>
      <Icon name="bookmark" filled={bookmark.saved} key={bookmark.saved ? `on${bookmark.popped}` : "off"} className={bookmark.saved ? "pop" : undefined} />
    </button>
    <button type="button" className="action" aria-label={hacklet.limits.userActions === true ? "Share post" : "Share post on X, opens website"} onClick={() => void share()}>
      <Icon name="share" />
    </button>
  </div>;
}
