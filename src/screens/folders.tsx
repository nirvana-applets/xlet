import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, type CurrentScreen } from "@nirvanacp/sdk/react";
import { FolderDot, LibraryGate, orderFolders } from "../components/bookmarks";
import { InlineError } from "../components/states";
import { recentWith, useSettings } from "../settings";
import { FOLDER_LIMIT, FOLDERS_PER_POST, getBookmark, libraryMessage, useLibrary, whenSaved, type Folder } from "../store";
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
 * Add to folder, as a sheet over the screen that opened it. For one post (`params.postId`) each
 * row is a check that files or unfiles it at once; for several (`params.postIds`, a JSON array)
 * a tap files them all and closes. Writes run one after another, each with the revision the last
 * one returned, and always send the checks as they stand.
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
  const [busy, run] = useBusy();
  const wanted = useRef<string[]>([]);
  const revision = useRef<number | undefined>(undefined);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const ns = library.namespace;

  useEffect(() => {
    if (multi || !postId || !ns) return;
    let active = true;
    void whenSaved(postId).then(() => getBookmark(postId, ns)).then(bookmark => {
      if (!active) return;
      if (!bookmark) { setMissing(true); return; }
      revision.current = bookmark.revision;
      wanted.current = bookmark.folderIds;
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

  return <Sheet title="Add to folder">
    <LibraryGate library={library} loading={<ChoiceSkeleton label="Loading folders" />}>
      {missing ? <Notice title="Not in your bookmarks"><p>Save the post first, then add it to a folder.</p></Notice>
        : !ready ? <>{message ? <InlineError>{message}</InlineError> : <ChoiceSkeleton label="Loading folders" />}</>
        : <>
          {multi && <p className="post-meta hint">{many.length === 1 ? "1 post" : `${many.length} posts`} selected</p>}
          {creating
            ? <form className="field-row" onSubmit={event => { event.preventDefault(); void create(); }}>
              <label className="grow"><span className="visually-hidden">Folder name</span>
                <input className="input" placeholder="Folder name" value={name} maxLength={80} enterKeyHint="done" autoFocus disabled={busy}
                  onChange={event => { setName(event.target.value); setMessage(""); }} />
              </label>
              <button type="submit" className="button primary" disabled={busy || !name.trim()} aria-busy={busy}>{busy ? "Creating…" : "Create"}</button>
            </form>
            : <button type="button" className="folder-row row-press add" disabled={atLimit || busy} onClick={() => { setMessage(""); setCreating(true); }}>
              <span className="folder-new" aria-hidden="true"><Icon name="plus" /></span>
              <span className="grow">New folder</span>
            </button>}
          {message && <InlineError>{message}</InlineError>}
          {atLimit && <p className="post-meta hint">You have reached {FOLDER_LIMIT} folders.</p>}
          <ul className="folder-list" aria-label="Folders">
            {folders.map(folder => {
              const on = !multi && choice.includes(folder.id);
              return <li key={folder.id}>
                <button type="button" className="folder-row row-press" aria-pressed={multi ? undefined : on}
                  disabled={busy || (!multi && !on && full)} onClick={() => toggle(folder)}>
                  <FolderDot color={folder.color} />
                  <span className="grow folder-name">{folder.name}</span>
                  <span className="post-meta">{folder.count}</span>
                  {!multi && <span className={`folder-check${on ? " on" : ""}`} aria-hidden="true"><Icon name="check" /></span>}
                </button>
              </li>;
            })}
          </ul>
          {folders.length === 0 && !creating && <p className="post-meta hint">No folders yet. Create one to sort your bookmarks.</p>}
          {!multi && full && <p className="post-meta hint">A post can be in up to {FOLDERS_PER_POST} folders.</p>}
        </>}
    </LibraryGate>
  </Sheet>;
}
