import { useEffect, useMemo, useState } from "react";
import { useRouter, type CurrentScreen } from "@nirvanacp/sdk/react";
import { setAskDraft } from "../ai/asks";
import { FolderDot, LibraryGate, postOf } from "../components/bookmarks";
import { PostRow } from "../components/post";
import { InlineError } from "../components/states";
import { getBookmark, libraryMessage, NOTE_LIMIT, useLibrary, type Bookmark } from "../store";
import { useBusy, useToast } from "../ui/feedback";
import { TopBar, useOpenUrl } from "../ui/frame";
import { Icon } from "../ui/icons";
import { rememberOpener } from "../ui/sheet";
import { FeedSkeleton } from "../ui/skeletons";
import { Notice } from "../ui/states";

const DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

/**
 * A saved post (design 31), from a tap on a library row: its folders as a chip that opens File it,
 * Export, the post drawn from the copy the store kept, and the private note, edited in place. Ask
 * about it sends the kept copy, so it works when the post is gone from X. The store keeps no
 * summary, tags or thread, so none are shown.
 */
export function KeepScreen({ screen }: { screen: CurrentScreen }) {
  const { navigate } = useRouter();
  const open = useOpenUrl();
  const { show } = useToast();
  const library = useLibrary();
  const postId = screen.params.postId ?? "";
  const ns = library.namespace;
  const [bookmark, setBookmark] = useState<Bookmark | null | undefined>(undefined);
  const [note, setNote] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, run] = useBusy();

  // Read again after every change, such as File it opened from here; a note being typed stays.
  useEffect(() => {
    if (!ns || !postId) return;
    let active = true;
    getBookmark(postId, ns).then(found => { if (active) setBookmark(found); }, error => { if (active) setMessage(libraryMessage(error)); });
    return () => { active = false; };
  }, [ns, postId, library.version]);

  const post = useMemo(() => bookmark ? postOf(bookmark) : null, [bookmark]);
  const folders = library.library?.folders.filter(folder => bookmark?.folderIds.includes(folder.id)) ?? [];
  const draft = note ?? bookmark?.note ?? "";
  const length = [...draft.trim()].length;
  const changed = note !== null && bookmark && draft.trim() !== bookmark.note;

  const saveNote = () => run(async () => {
    if (!bookmark) return;
    setMessage("");
    try {
      setBookmark(await library.actions.setNote(postId, draft, bookmark.revision));
      setNote(null);
      show({ text: draft.trim() ? "Note saved" : "Note removed" });
    } catch (error) {
      setMessage(libraryMessage(error));
    }
  });

  const sheet = (target: Parameters<typeof navigate>[0]) => { rememberOpener(); navigate(target); };
  const ask = () => {
    if (!post) return;
    setAskDraft({ post, earlier: [], replies: [] });
    sheet({ screen: "ask", params: { postId } });
  };
  const chip = folders.length === 0 ? "Unfiled" : folders.length === 1 ? folders[0].name : `${folders[0].name} +${folders.length - 1}`;

  return <>
    <TopBar back title={bookmark ? undefined : "Saved post"} actions={bookmark ? <button type="button" className="round-button" aria-label="Export this post"
      onClick={() => sheet({ screen: "export", params: { source: "selection", postIds: JSON.stringify([postId]) } })}><Icon name="share" /></button> : undefined}>
      {bookmark ? <div className="grow keep-head">
        <button type="button" className="chip keep-folders" aria-label={`Folders: ${folders.map(folder => folder.name).join(", ") || "Unfiled"}. Change`}
          onClick={() => sheet({ screen: "folders", params: { postId } })}>
          {folders[0] && <FolderDot color={folders[0].color} />}<span>{chip}</span><Icon name="right" />
        </button>
      </div> : undefined}
    </TopBar>
    <div className="screen keep">
      <LibraryGate library={library}>
        {bookmark === undefined ? (message ? <InlineError>{message}</InlineError> : <FeedSkeleton label="Loading the saved post" rows={1} />)
          : bookmark === null || !post ? <Notice title="Not in your bookmarks"><p>This post was removed from your bookmarks.</p></Notice>
          : <>
            <div className="keep-card"><PostRow post={post} actionable={false} onPage={false} bar={false} /></div>
            <form className="keep-note" onSubmit={event => { event.preventDefault(); if (length <= NOTE_LIMIT && changed) void saveNote(); }}>
              <label>
                <span>Your note</span>
                <textarea rows={3} value={draft} placeholder="Why you saved it" dir="auto" disabled={busy}
                  onChange={event => { setNote(event.target.value); setMessage(""); }} />
              </label>
              {(changed || length > NOTE_LIMIT - 20) && <div className="note-foot">
                <span className={`char-count${length > NOTE_LIMIT ? " over" : length > NOTE_LIMIT - 20 ? " near" : ""}`}>{length}/{NOTE_LIMIT}</span>
                {changed && <>
                  <button type="button" className="button secondary" disabled={busy} onClick={() => { setNote(null); setMessage(""); }}>Cancel</button>
                  <button type="submit" className="button primary" disabled={busy || length > NOTE_LIMIT} aria-busy={busy}>Save</button>
                </>}
              </div>}
            </form>
            {message && <InlineError>{message}</InlineError>}
          </>}
      </LibraryGate>
    </div>
    {bookmark && post && <footer className="keep-foot">
      <p className="post-meta">Saved {DAY.format(bookmark.savedAtMs)} · a copy is kept in your bookmark store, even if the post is deleted</p>
      <div className="keep-buttons">
        <button type="button" className="button primary" onClick={ask}><Icon name="sparkle" />Ask about it</button>
        <button type="button" className="button secondary" onClick={() => open(post.url)}>Open on X</button>
      </div>
    </footer>}
  </>;
}
