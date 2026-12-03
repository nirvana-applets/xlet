import { useState } from "react";
import { useRouter, type CurrentScreen } from "@nirvanacp/sdk/react";
import { FolderDot, LibraryGate } from "../components/bookmarks";
import { InlineError } from "../components/states";
import { FOLDER_COLORS, FOLDER_LIMIT, libraryMessage, useLibrary, type Folder, type FolderColor } from "../store";
import { useBusy, useToast } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { Confirm, rememberOpener, Sheet } from "../ui/sheet";
import { Notice } from "../ui/states";

const COLOR_NAMES: Record<FolderColor, string> = {
  "": "No colour", blue: "Blue", green: "Green", yellow: "Yellow", orange: "Orange", red: "Red", pink: "Pink", purple: "Purple", gray: "Gray",
};

/**
 * One folder's sheet, from a long press on its chip: rename, recolour, move, delete. Without
 * `params.folderId` it is the New folder sheet.
 */
export function FolderScreen({ screen }: { screen: CurrentScreen }) {
  const library = useLibrary();
  const folderId = screen.params.folderId;
  const folder = folderId ? library.library?.folders.find(entry => entry.id === folderId) : undefined;
  return <Sheet title={folderId ? folder?.name ?? "Folder" : "New folder"}>
    <LibraryGate library={library}>
      {folderId && !folder ? <Notice title="This folder is gone"><p>It was deleted, here or on another screen.</p></Notice>
        : <FolderForm key={folder?.id ?? "new"} folder={folder ?? null} />}
    </LibraryGate>
  </Sheet>;
}

function FolderForm({ folder }: { folder: Folder | null }) {
  const { back, navigate } = useRouter();
  const { show } = useToast();
  const library = useLibrary();
  const folders = library.library?.folders ?? [];
  const [name, setName] = useState(folder?.name ?? "");
  const [color, setColor] = useState<FolderColor>(folder?.color ?? "");
  const [message, setMessage] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, run] = useBusy();
  const index = folder ? folders.findIndex(entry => entry.id === folder.id) : -1;
  const changed = !folder || name.trim() !== folder.name || color !== folder.color;

  const attempt = (work: () => Promise<unknown>, done?: () => void) => run(async () => {
    setMessage("");
    try { await work(); done?.(); } catch (error) { setMessage(libraryMessage(error)); }
  });

  const save = () => attempt(async () => {
    if (folder) await library.actions.renameFolder(folder, { name, color });
    else await library.actions.createFolder(name, color);
  }, () => { show({ text: folder ? "Folder saved" : `Created ${name.trim()}` }); back(); });

  const move = (by: -1 | 1) => attempt(async () => {
    const ids = folders.map(entry => entry.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(index + by, 0, moved);
    await library.actions.reorderFolders(ids);
  });

  const remove = () => attempt(async () => { if (folder) await library.actions.deleteFolder(folder); },
    () => { show({ text: "Folder deleted. Its posts stay in Bookmarks." }); back(); });

  if (!folder && folders.length >= FOLDER_LIMIT) return <p className="post-meta hint">You have reached {FOLDER_LIMIT} folders.</p>;
  return <>
    <form className="folder-edit" onSubmit={event => { event.preventDefault(); if (changed && name.trim()) void save(); }}>
      <span className="folder-tile" data-color={color || undefined} aria-hidden="true"><Icon name="folder" /></span>
      <label className="field folder-field"><span>Name</span>
        <input className="input" placeholder="Folder name" value={name} maxLength={80} enterKeyHint="done" autoFocus={!folder} disabled={busy}
          onChange={event => { setName(event.target.value); setMessage(""); }} />
      </label>
      <p className="group-label folder-colour-label" id="folder-colour">Colour</p>
      <div className="color-row" role="radiogroup" aria-labelledby="folder-colour">
        {FOLDER_COLORS.map(value => <button type="button" key={value || "none"} role="radio" aria-checked={color === value} aria-label={COLOR_NAMES[value]}
          className="color-choice" disabled={busy} onClick={() => setColor(value)}>
          <FolderDot color={value} />
        </button>)}
      </div>
      <button type="submit" className="button primary wide" disabled={busy || !changed || !name.trim()} aria-busy={busy}>{folder ? "Done" : "Create folder"}</button>
    </form>
    {message && <InlineError>{message}</InlineError>}
    {folder && <div className="sheet-actions">
      <button type="button" className="sheet-action" disabled={busy || index <= 0} onClick={() => void move(-1)}><Icon name="left" />Move left</button>
      <button type="button" className="sheet-action" disabled={busy || index < 0 || index >= folders.length - 1} onClick={() => void move(1)}><Icon name="right" />Move right</button>
      <button type="button" className="sheet-action" disabled={busy} onClick={() => { rememberOpener(); navigate({ screen: "export", params: { source: "folder", folderId: folder.id } }); }}>
        <Icon name="download" />Export
      </button>
      {confirmDelete
        ? <Confirm text="Delete folder? Its posts stay in Bookmarks." confirm="Delete" busy={busy} onCancel={() => setConfirmDelete(false)} onConfirm={() => void remove()} />
        : <button type="button" className="sheet-action danger-text" disabled={busy} onClick={() => setConfirmDelete(true)}><Icon name="trash" />Delete folder{folder.count ? ` · ${folder.count === 1 ? "its post stays" : `its ${folder.count} posts stay`} in Bookmarks` : ""}</button>}
    </div>}
  </>;
}
