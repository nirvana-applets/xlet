import { useEffect, useState } from "react";
import { useRouter, type CurrentScreen } from "@nirvanacp/sdk/react";
import { FolderDot, LibraryGate, requestSelect } from "../components/bookmarks";
import { InlineError } from "../components/states";
import { getBookmark, libraryMessage, NOTE_LIMIT, useLibrary, type Bookmark } from "../store";
import { useBusy, useToast } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { rememberOpener, Sheet } from "../ui/sheet";
import { ChoiceSkeleton } from "../ui/skeletons";
import { Notice } from "../ui/states";

/**
 * A saved post's sheet, from a long press on its library row: its folders, its note, Select to
 * start choosing several posts, and Remove bookmark with Undo.
 */
export function BookmarkScreen({ screen }: { screen: CurrentScreen }) {
  const { back, navigate } = useRouter();
  const { show } = useToast();
  const library = useLibrary();
  const postId = screen.params.postId ?? "";
  const ns = library.namespace;
  const [bookmark, setBookmark] = useState<Bookmark | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [busy, run] = useBusy();

  // Read again after every change, such as the folder picker opened from here.
  useEffect(() => {
    if (!ns || !postId) return;
    let active = true;
    getBookmark(postId, ns).then(found => { if (active) setBookmark(found); }, error => { if (active) setMessage(libraryMessage(error)); });
    return () => { active = false; };
  }, [ns, postId, library.version]);

  const length = [...note.trim()].length;
  const saveNote = () => run(async () => {
    if (!bookmark) return;
    setMessage("");
    try {
      setBookmark(await library.actions.setNote(postId, note, bookmark.revision));
      setEditing(false);
      show({ text: note.trim() ? "Note saved" : "Note removed" });
    } catch (error) {
      setMessage(libraryMessage(error));
    }
  });

  const remove = () => run(async () => {
    setMessage("");
    try {
      const removed = await library.actions.remove(postId);
      back();
      if (removed) show({ text: "Removed from Bookmarks", action: { label: "Undo", run: () => library.actions.restore(removed).catch(error => show({ text: libraryMessage(error) })) } });
    } catch (error) {
      setMessage(libraryMessage(error));
    }
  });

  const snap = bookmark?.post;
  const folders = library.library?.folders.filter(folder => bookmark?.folderIds.includes(folder.id)) ?? [];
  return <Sheet title="Bookmark">
    <LibraryGate library={library}>
      {bookmark === undefined ? (message ? <InlineError>{message}</InlineError> : <ChoiceSkeleton label="Loading bookmark" />)
        : bookmark === null ? <Notice title="Not in your bookmarks"><p>This post was removed from your bookmarks.</p></Notice>
        : <>
          <div className="sheet-post">
            <p className="post-head"><strong>{snap?.name || snap?.handle || "Saved post"}</strong>{snap?.handle && <span className="post-meta"> @{snap.handle}</span>}</p>
            {(snap?.text || !snap) && <p className="post-text clamp" dir="auto">{snap?.text || bookmark.url}</p>}
          </div>
          {editing
            ? <form className="note-form" onSubmit={event => { event.preventDefault(); if (length <= NOTE_LIMIT) void saveNote(); }}>
              <label><span className="visually-hidden">Note</span>
                <textarea className="input note-input" rows={3} placeholder="Add a note" value={note} autoFocus disabled={busy}
                  onChange={event => { setNote(event.target.value); setMessage(""); }} />
              </label>
              <div className="note-foot">
                <span className={`char-count${length > NOTE_LIMIT ? " over" : length > NOTE_LIMIT - 20 ? " near" : ""}`}>{length}/{NOTE_LIMIT}</span>
                <button type="button" className="button secondary" disabled={busy} onClick={() => { setEditing(false); setMessage(""); }}>Cancel</button>
                <button type="submit" className="button primary" disabled={busy || length > NOTE_LIMIT || note.trim() === bookmark.note} aria-busy={busy}>Save</button>
              </div>
            </form>
            : bookmark.note && <p className="saved-note sheet-note" dir="auto">{bookmark.note}</p>}
          {message && <InlineError>{message}</InlineError>}
          {folders.length > 0 && <p className="pills sheet-pills">{folders.map(folder => <span key={folder.id} className="pill folder-pill"><FolderDot color={folder.color} />{folder.name}</span>)}</p>}
          <div className="sheet-actions">
            <button type="button" className="sheet-action" disabled={busy} onClick={() => { rememberOpener(); navigate({ screen: "folders", params: { postId } }); }}>
              <Icon name="folder" />{folders.length ? "Change folders" : "Add to folder"}
            </button>
            {!editing && <button type="button" className="sheet-action" disabled={busy} onClick={() => { setNote(bookmark.note); setEditing(true); }}>
              <Icon name="edit" />{bookmark.note ? "Edit note" : "Add note"}
            </button>}
            <button type="button" className="sheet-action" disabled={busy}
              onClick={() => { rememberOpener(); navigate({ screen: "export", params: { source: "selection", postIds: JSON.stringify([postId]) } }); }}>
              <Icon name="download" />Export
            </button>
            <button type="button" className="sheet-action" disabled={busy} onClick={() => { requestSelect(postId); back(); }}>
              <Icon name="check" />Select
            </button>
            <button type="button" className="sheet-action danger-text" disabled={busy} onClick={() => void remove()}>
              <Icon name="trash" />Remove bookmark
            </button>
          </div>
        </>}
    </LibraryGate>
  </Sheet>;
}
