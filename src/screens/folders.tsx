import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, type CurrentScreen } from "@nirvanacp/sdk/react";
import { artTheme, LibraryGate, orderFolders } from "../components/bookmarks";
import { InlineError } from "../components/states";
import { recentWith, useSettings } from "../settings";
import { FOLDER_LIMIT, FOLDERS_PER_POST, NOTE_LIMIT, getBookmark, libraryMessage, useLibrary, whenSaved, type Folder } from "../store";
import { useBusy, useToast } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { Sheet } from "../ui/sheet";
import { ChoiceSkeleton } from "../ui/skeletons";
import { Notice } from "../ui/states";

function parseIds(value: string | undefined): string[] {
  try {
    const parsed: unknown = JSON.parse(value ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string" && /^\d{1,25}$/.test(id)) : [];
  } catch {
    return [];
  }
}

/**
 * File it (design 10), as a sheet over the screen that opened it. For one post (`params.postId`)
 * each tile files or unfiles it at once, Unfiled takes it out of every folder, and the private note
 * is written with Done, or as the sheet closes another way. For several (`params.postIds`, a JSON array) a tap files them all and
 * closes. Writes run one after another, each with the revision the last one returned, and always
 * send the checks as they stand.
 */
export function FoldersScreen({ screen }: { screen: CurrentScreen }) {
  const { back } = useRouter();
  const { show } = useToast();
  const library = useLibrary();
  const [settings, updateSettings] = useSettings();
  const postId = screen.params.postId ?? "";
  const many = useMemo(() => parseIds(screen.params.postIds), [screen.params.postIds]);
  const multi = many.length > 0;
  const [checked, setChecked] = useState<string[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [message, setMessage] = useState("");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [note, setNoteDraft] = useState<string | null>(null);
  const savedNote = useRef("");
  const [busy, run] = useBusy();
  const wanted = useRef<string[]>([]);
  const revision = useRef<number | undefined>(undefined);
  const queue = useRef<Promise<void>>(Promise.resolve());
  /** Done is writing the note. */
  const noting = useRef(false);
  const keepNote = useRef(() => {});
  const ns = library.namespace;

  useEffect(() => {
    if (multi || !postId || !ns) return;
    let active = true;
    void whenSaved(postId).then(() => getBookmark(postId, ns)).then(bookmark => {
      if (!active) return;
      if (!bookmark) { setMissing(true); return; }
      revision.current = bookmark.revision;
      wanted.current = bookmark.folderIds;
      savedNote.current = bookmark.note;
      setNoteDraft(bookmark.note);
      setChecked(bookmark.folderIds);
    }, error => { if (active) setMessage(libraryMessage(error)); });
    return () => { active = false; };
  }, [multi, postId, ns]);

  const folders = useMemo(() => orderFolders(library.library?.folders ?? [], settings.recentFolderIds), [library.library, settings.recentFolderIds]);
  const live = new Set(folders.map(folder => folder.id));
  const choice = (checked ?? []).filter(id => live.has(id));
  const full = choice.length >= FOLDERS_PER_POST;

  /** Sends the checks as they stand after any earlier write; a failure puts back what the store has. */
  const send = () => {
    queue.current = queue.current.then(async () => {
      const ids = wanted.current.filter(id => live.has(id));
      try {
        const saved = await library.actions.setFolders(postId, ids, revision.current);
        revision.current = saved.revision;
      } catch (error) {
        setMessage(libraryMessage(error));
        revision.current = undefined;
        const fresh = await getBookmark(postId).catch(() => null);
        if (fresh) { revision.current = fresh.revision; wanted.current = fresh.folderIds; setChecked(fresh.folderIds); }
      }
    });
  };

  const remember = (id: string) => void updateSettings({ recentFolderIds: recentWith(settings.recentFolderIds, id) }).catch(() => undefined);

  const fileMany = async (folder: Folder) => {
    setMessage("");
    try {
      await library.actions.batch(many, { addFolderIds: [folder.id] });
      remember(folder.id);
      show({ text: `Added ${many.length === 1 ? "1 post" : `${many.length} posts`} to ${folder.name}` });
      back();
    } catch (error) {
      setMessage(libraryMessage(error));
    }
  };

  const toggle = (folder: Folder) => {
    if (multi) { void run(() => fileMany(folder)); return; }
    const on = !wanted.current.includes(folder.id);
    if (on && full) { setMessage(libraryMessage({ code: "MEMBERSHIP_LIMIT" })); return; }
    setMessage("");
    wanted.current = on ? [...wanted.current, folder.id] : wanted.current.filter(id => id !== folder.id);
    setChecked(wanted.current);
    if (on) remember(folder.id);
    send();
  };

  /** Unfiled: out of every folder. */
  const unfile = () => {
    setMessage("");
    wanted.current = [];
    setChecked([]);
    send();
  };

  /** Done waits for the folder writes, then writes the note when it changed. */
  const done = () => run(async () => {
    setMessage("");
    await queue.current;
    const text = (note ?? "").trim();
    if (note !== null && text !== savedNote.current.trim()) {
      noting.current = true;
      try {
        const saved = await library.actions.setNote(postId, text, revision.current);
        revision.current = saved.revision;
        savedNote.current = saved.note;
      } catch (error) {
        setMessage(libraryMessage(error));
        return;
      } finally {
        noting.current = false;
      }
    }
    back();
  });

  // Closing without Done (Back, the backdrop, a drag) still writes a changed note, after the
  // folder writes, and says how it went.
  keepNote.current = () => {
    if (multi || note === null || noting.current) return;
    const text = note.trim();
    if (text === savedNote.current.trim()) return;
    if ([...text].length > NOTE_LIMIT) { show({ text: `The note wasn't saved: it's over ${NOTE_LIMIT} characters.` }); return; }
    void queue.current.then(() => library.actions.setNote(postId, text, revision.current)).then(
      () => show({ text: "Note saved" }),
      error => show({ text: `Couldn't save the note. ${libraryMessage(error)}` }),
    );
  };
  useEffect(() => () => keepNote.current(), []);

  const create = () => run(async () => {
    setMessage("");
    try {
      const folder = await library.actions.createFolder(name);
      setName("");
      setCreating(false);
      live.add(folder.id);
      if (multi) await fileMany(folder);
      else if (!full) toggle(folder);
    } catch (error) {
      setMessage(libraryMessage(error));
    }
  });

  const atLimit = folders.length >= FOLDER_LIMIT;
  const ready = multi || checked !== null;
  const noteLength = [...(note ?? "")].length;
  const footer = !multi && ready && !missing ? <div className="file-foot-wrap">
    <button type="button" className="button primary file-done" disabled={busy || noteLength > NOTE_LIMIT} aria-busy={busy} onClick={() => void done()}>
      {choice.length === 0 ? "Done · unfiled" : choice.length === 1 ? "Done · in 1 folder" : `Done · in ${choice.length} folders`}
    </button>
    <p className="post-meta file-foot">{settings.mirrorToX ? "Saved to your bookmark store. X's own bookmark is kept too." : "Saved to your bookmark store. Nothing changes on X."}</p>
  </div> : undefined;

  const newFolder = creating
    ? <form className="field-row" onSubmit={event => { event.preventDefault(); void create(); }}>
      <label className="grow"><span className="visually-hidden">Folder name</span>
        <input className="input" placeholder="Folder name" value={name} maxLength={80} enterKeyHint="done" autoFocus disabled={busy}
          onChange={event => { setName(event.target.value); setMessage(""); }} />
      </label>
      <button type="submit" className="button primary" disabled={busy || !name.trim()} aria-busy={busy}>{busy ? "Creating…" : "Create"}</button>
    </form>
    : <button type="button" className="chip add file-new" disabled={atLimit || busy} onClick={() => { setMessage(""); setCreating(true); }}>
      <Icon name="plus" />New folder
    </button>;

  return <Sheet title={multi ? "Add to folder" : "File it"} footer={footer}>
    <LibraryGate library={library} loading={<ChoiceSkeleton label="Loading folders" />}>
      {missing ? <Notice title="Not in your bookmarks"><p>Save the post first, then add it to a folder.</p></Notice>
        : !ready ? <>{message ? <InlineError>{message}</InlineError> : <ChoiceSkeleton label="Loading folders" />}</>
        : <>
          <div className="file-head">
            <p className="post-meta">{multi ? (many.length === 1 ? "1 post selected" : `${many.length} posts selected`)
              : settings.recentFolderIds.length ? "The folders you filed into last come first." : "Tap the folders this post belongs in."}</p>
            {!creating && newFolder}
          </div>
          {creating && newFolder}
          {message && <InlineError>{message}</InlineError>}
          {atLimit && <p className="post-meta hint">You have reached {FOLDER_LIMIT} folders.</p>}
          <div className="file-grid" role="group" aria-label="Folders">
            {folders.map(folder => {
              const on = !multi && choice.includes(folder.id);
              return <button key={folder.id} type="button" className="file-tile" aria-pressed={multi ? undefined : on}
                disabled={busy || (!multi && !on && full)} onClick={() => toggle(folder)}>
                <span className="file-swatch" data-theme={artTheme(folder.color)} aria-hidden="true" />
                {on && <span className="file-check" aria-hidden="true"><Icon name="check" /></span>}
                <strong>{folder.name}</strong>
                <span>{folder.count === 1 ? "1 post" : `${folder.count} posts`}</span>
              </button>;
            })}
            {!multi && <button type="button" className="file-tile" aria-pressed={choice.length === 0} disabled={busy || choice.length === 0} onClick={unfile}>
              <span className="file-swatch" data-theme="mist" aria-hidden="true" />
              {choice.length === 0 && <span className="file-check" aria-hidden="true"><Icon name="check" /></span>}
              <strong>Unfiled</strong>
              <span>In no folder</span>
            </button>}
          </div>
          {folders.length === 0 && !creating && <p className="post-meta hint">No folders yet. Create one to sort your bookmarks.</p>}
          {!multi && full && <p className="post-meta hint">A post can be in up to {FOLDERS_PER_POST} folders.</p>}
          {!multi && note !== null && <label className="file-note">
            <span>Note, private</span>
            <textarea rows={3} value={note} placeholder="Why you saved it" dir="auto" onChange={event => setNoteDraft(event.target.value)} />
            {noteLength > NOTE_LIMIT - 40 && <span className={noteLength > NOTE_LIMIT ? "danger-text" : undefined}>{noteLength} of {NOTE_LIMIT}</span>}
          </label>}
        </>}
    </LibraryGate>
  </Sheet>;
}
