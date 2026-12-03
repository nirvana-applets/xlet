import { memo, useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { ScrollMemory, useRouter, VirtualList, type CurrentScreen } from "@nirvanacp/sdk/react";
import { BookmarkSegments, FolderDot, LibraryGate, onSelectRequest, postOf, takeSelectRequest } from "../components/bookmarks";
import { PostRow } from "../components/post";
import { InlineError } from "../components/states";
import { libraryMessage, listBookmarks, reasonOf, useLibrary, type Bookmark, type Folder, type FolderFilter } from "../store";
import { useBusy, useToast } from "../ui/feedback";
import { TopBar } from "../ui/frame";
import { Icon } from "../ui/icons";
import { useLongPress } from "../ui/press";
import { Confirm, rememberOpener } from "../ui/sheet";
import { FeedSkeleton, LibrarySkeleton } from "../ui/skeletons";
import { Notice } from "../ui/states";

const PAGE = 30;
/** How far below the screen the end of the list asks for the next page: about ten rows. */
const AHEAD_PX = 2000;
const SEARCH_WAIT_MS = 200;

/** The folder and search kept while the app runs, so coming back to the tab finds them. */
let lastFilter: FolderFilter = "all";

interface Rows { list: Bookmark[]; next: string | null; loading: boolean; error: unknown; shown: boolean }
const NO_ROWS: Rows = { list: [], next: null, loading: true, error: null, shown: false };

/**
 * The library: a folder rail, the saved posts newest first, a search in the top bar and a
 * selection mode for changing many posts at once. Rows come from the store one page at a time and
 * are drawn from their snapshots, so they show offline and after a post is gone from X.
 */
export function LibraryScreen({ screen: here }: { screen: CurrentScreen }) {
  const { navigate, setLeaveGuard, onConfirmLeave, screen: top } = useRouter();
  const onTop = top?.key === here.key;
  const library = useLibrary();
  const { show } = useToast();
  const ns = library.namespace;
  const folders = library.library?.folders ?? [];
  const [filter, setFilterState] = useState<FolderFilter>(lastFilter);
  const [searching, setSearching] = useState(false);
  const [draft, setDraft] = useState("");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Rows>(NO_ROWS);
  const [selected, setSelected] = useState<ReadonlySet<string> | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, run] = useBusy();
  const [attempt, setAttempt] = useState(0);
  const end = useRef<HTMLDivElement>(null);
  const loaded = useRef(0);
  loaded.current = rows.list.length;

  const setFilter = (next: FolderFilter) => { lastFilter = next; setFilterState(next); setSelected(null); };
  const folderGone = filter !== "all" && filter !== "unfiled" && !!library.library && !folders.some(folder => folder.id === filter);
  useEffect(() => { if (folderGone) setFilter("all"); }, [folderGone]);

  // Typing waits a moment, then lists with the words.
  useEffect(() => {
    const timer = window.setTimeout(() => setQ(draft.trim()), SEARCH_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [draft]);

  // A new folder or search starts the list over; a change to the bookmarks reads the loaded rows
  // again. Each start is a new generation, so a page from an earlier one is dropped.
  const generation = useRef(0);
  const shape = useRef("");
  const usable = !!ns && !!library.library && !folderGone;
  useEffect(() => {
    if (!usable || !ns) return;
    const key = `${ns}|${filter}|${q}`;
    const fresh = shape.current !== key;
    shape.current = key;
    const started = ++generation.current;
    setRows(previous => fresh ? { ...NO_ROWS, list: previous.list, shown: false } : { ...previous, loading: true, error: null });
    // A change reads again as many rows as were loaded, in pages of at most 100, so a long list
    // keeps its length, its scroll position and its selection (X-13).
    const wanted = fresh ? PAGE : Math.max(PAGE, loaded.current);
    const read = async () => {
      let page = await listBookmarks(ns, { folder: filter, q, limit: Math.min(100, wanted) });
      const list = [...page.bookmarks];
      while (page.next && list.length < wanted && started === generation.current) {
        page = await listBookmarks(ns, { folder: filter, q, after: page.next, limit: Math.min(100, wanted - list.length) });
        const have = new Set(list.map(entry => entry.itemId));
        list.push(...page.bookmarks.filter(entry => !have.has(entry.itemId)));
      }
      return { bookmarks: list, next: page.next };
    };
    read().then(page => {
      if (started === generation.current) setRows({ list: page.bookmarks, next: page.next, loading: false, error: null, shown: true });
    }, error => {
      if (started !== generation.current) return;
      if (reasonOf(error) === "FOLDER_NOT_FOUND") { setFilter("all"); return; }
      setRows(previous => ({ ...previous, loading: false, error }));
    });
  }, [usable, ns, filter, q, library.version, attempt]);

  /** The next page; after a failure only Try again (`force`) asks again, so it never loops. */
  const more = useCallback((force = false) => {
    if (!ns || !rows.next || rows.loading || (rows.error && !force)) return;
    const started = generation.current;
    setRows(previous => ({ ...previous, loading: true, error: null }));
    listBookmarks(ns, { folder: filter, q, after: rows.next, limit: PAGE }).then(page => {
      if (started !== generation.current) return;
      setRows(previous => {
        const have = new Set(previous.list.map(entry => entry.itemId));
        return { list: [...previous.list, ...page.bookmarks.filter(entry => !have.has(entry.itemId))], next: page.next, loading: false, error: null, shown: true };
      });
    }, error => { if (started === generation.current) setRows(previous => ({ ...previous, loading: false, error })); });
  }, [ns, rows.next, rows.loading, rows.error, filter, q]);

  // The next page when the end of the list comes near.
  const [near, setNear] = useState(false);
  useEffect(() => {
    const node = end.current;
    if (!node) return;
    const seen = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting),
      { root: node.closest(".screen"), rootMargin: `0px 0px ${AHEAD_PX}px 0px` });
    seen.observe(node);
    return () => seen.disconnect();
  }, [rows.shown]);
  useEffect(() => { if (near) more(); }, [near, more]);

  // Selection: Back, or leaving the screen, ends it first. The guard holds only while the library is
  // on top, so a sheet the selection bar opens, such as Add to folder, closes with its own Back.
  const selecting = selected !== null;
  useEffect(() => {
    if (!selecting || !onTop) return;
    setLeaveGuard("Selection");
    const off = onConfirmLeave(() => setSelected(null));
    return () => { off(); setLeaveGuard(null); };
  }, [selecting, onTop, setLeaveGuard, onConfirmLeave]);
  /** Opens a sheet over the selection, which stays as it is underneath. */
  const openOver = (target: Parameters<typeof navigate>[0]) => {
    setLeaveGuard(null);
    rememberOpener();
    navigate(target);
  };
  useEffect(() => {
    const start = () => { const id = takeSelectRequest(); if (id) setSelected(new Set([id])); };
    start();
    return onSelectRequest(start);
  }, []);
  // Rows that left the list leave the selection.
  useEffect(() => {
    if (!selected) return;
    const here = new Set(rows.list.map(entry => entry.itemId));
    if ([...selected].some(id => !here.has(id)) && !rows.loading) setSelected(new Set([...selected].filter(id => here.has(id))));
  }, [rows.list, rows.loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = useCallback((id: string) => setSelected(current => {
    const next = new Set(current ?? []);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  }), []);
  const hold = useCallback((id: string) => {
    rememberOpener();
    navigate({ screen: "bookmark", params: { postId: id } });
  }, [navigate]);

  const byId = useMemo(() => new Map(rows.list.map(entry => [entry.itemId, entry])), [rows.list]);
  const names = useMemo(() => new Map(folders.map(folder => [folder.id, folder])), [folders]);
  const renderItem = useCallback((key: string) => {
    const bookmark = byId.get(key);
    return bookmark ? <LibraryRow bookmark={bookmark} folders={names} selected={selected?.has(key) ?? false}
      selecting={selecting} onToggle={toggle} onHold={hold} /> : null;
  }, [byId, names, selected, selecting, toggle, hold]);

  const ids = [...selected ?? []];
  const inFolder = filter !== "all" && filter !== "unfiled" ? names.get(filter) ?? null : null;
  const change = (work: () => Promise<number>, text: (count: number) => string) => run(async () => {
    try {
      const count = await work();
      setSelected(null);
      setConfirmRemove(false);
      show({ text: text(count) });
    } catch (error) {
      show({ text: libraryMessage(error) });
    }
  });
  const removeSelected = () => change(() => library.actions.batch(ids, { remove: true }), count => `Removed ${count === 1 ? "1 post" : `${count} posts`}`);
  const unfileSelected = () => inFolder && change(() => library.actions.batch(ids, { removeFolderIds: [inFolder.id] }),
    count => `Removed ${count === 1 ? "1 post" : `${count} posts`} from ${inFolder.name}`);

  const counts = library.library?.counts;
  // The library's counts take no search, so a search counts only what it found (X-14).
  const total = q ? rows.list.length : filter === "all" ? counts?.all : filter === "unfiled" ? counts?.unfiled : names.get(filter)?.count;
  const empty = rows.shown && rows.list.length === 0 && !rows.error;

  return <>
    {selecting
      ? <TopBar title={ids.length === 1 ? "1 selected" : `${ids.length} selected`}
        actions={<button type="button" className="icon-button" aria-label="End selection" onClick={() => setSelected(null)}><Icon name="close" /></button>} />
      : searching
        ? <TopBar actions={<button type="button" className="icon-button" aria-label="Close search" onClick={() => { setSearching(false); setDraft(""); setQ(""); }}>
          <Icon name="close" />
        </button>}>
          <form className="search-form" role="search" onSubmit={event => { event.preventDefault(); setQ(draft.trim()); }}>
            <label className="search-field"><Icon name="search" /><span className="visually-hidden">Search bookmarks</span>
              <input type="search" placeholder="Search bookmarks" value={draft} enterKeyHint="search" autoFocus
                onChange={event => setDraft(event.target.value)} />
            </label>
          </form>
        </TopBar>
        : <TopBar title="Bookmarks" large actions={<button type="button" className="icon-button" aria-label="Search bookmarks"
          disabled={!library.library} onClick={() => setSearching(true)}><Icon name="search" /></button>} />}
    <BookmarkSegments active="library" />
    <ScrollMemory className="screen" aria-busy={rows.loading}>
      <LibraryGate library={library} loading={<LibrarySkeleton />}>
        <div className="chips folder-rail" role="group" aria-label="Folders">
          <button type="button" className="chip" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
            All {!q && <span className="chip-count">{counts?.all ?? 0}</span>}
          </button>
          <button type="button" className="chip" aria-pressed={filter === "unfiled"} onClick={() => setFilter("unfiled")}>
            Unfiled {!q && <span className="chip-count">{counts?.unfiled ?? 0}</span>}
          </button>
          {folders.map(folder => <FolderChip key={folder.id} folder={folder} on={filter === folder.id} counted={!q} onPick={setFilter} />)}
          <button type="button" className="chip add" aria-label="New folder" onClick={() => { rememberOpener(); navigate({ screen: "folder" }); }}>
            <Icon name="plus" />
          </button>
        </div>
        {!rows.shown && rows.list.length === 0 ? (rows.error ? null : <FeedSkeleton label="Loading bookmarks" rows={4} />)
          : empty ? <Notice title={q ? `No results for ‘${q}’` : filter === "all" ? "Nothing saved yet" : filter === "unfiled" ? "Nothing unfiled" : "No posts in this folder"}>
            <p>{q ? "Try other words. Search looks at text, authors, notes and folder names." : filter === "all" ? "Tap the bookmark on any post."
              : filter === "unfiled" ? "Every saved post is in a folder." : "Hold the bookmark on a post to add it here."}</p>
          </Notice>
          : <div className={rows.loading && !rows.shown ? "dimmed" : undefined}>
            <VirtualList id={`library:${filter}:${q}`} className="feed virtual" keys={rows.list.map(entry => entry.itemId)} estimateHeight={200} renderItem={renderItem} />
          </div>}
        {rows.error != null && <div className="more" role="alert">
          <p className="more-note">{libraryMessage(rows.error)}</p>
          <button type="button" className="button secondary" onClick={() => rows.shown ? more(true) : (shape.current = "", setAttempt(count => count + 1))}>Try again</button>
        </div>}
        <div className="more" ref={end}>
          {rows.loading && rows.shown && <span className="spinner more-spinner" role="status" aria-label="Loading more bookmarks" />}
          {!rows.next && rows.shown && rows.list.length > 0 && total !== undefined && <p className="more-note">{total === 1 ? "1 post" : `${total} posts`}</p>}
        </div>
      </LibraryGate>
    </ScrollMemory>
    {selecting && <div className="select-bar" role="toolbar" aria-label="Selected posts">
      {confirmRemove
        ? <Confirm text={`Remove ${ids.length} posts from Bookmarks?`} confirm="Remove" busy={busy} onCancel={() => setConfirmRemove(false)} onConfirm={() => void removeSelected()} />
        : <>
          <button type="button" className="select-action" disabled={!ids.length || busy}
            onClick={() => openOver({ screen: "folders", params: { postIds: JSON.stringify(ids) } })}>
            <Icon name="folder" /><span>Add to folder</span>
          </button>
          <button type="button" className="select-action" disabled={!ids.length || busy}
            onClick={() => openOver({ screen: "export", params: { source: "selection", postIds: JSON.stringify(ids) } })}>
            <Icon name="download" /><span>Export</span>
          </button>
          {inFolder && <button type="button" className="select-action" disabled={!ids.length || busy} onClick={() => void unfileSelected()}>
            <Icon name="close" /><span>Remove from folder</span>
          </button>}
          <button type="button" className="select-action danger-text" disabled={!ids.length || busy}
            onClick={() => ids.length > 1 ? setConfirmRemove(true) : void removeSelected()}>
            <Icon name="trash" /><span>Remove</span>
          </button>
        </>}
    </div>}
  </>;
}

/** A folder in the rail: a tap shows it, a long press opens its sheet. */
function FolderChip({ folder, on, counted, onPick }: { folder: Folder; on: boolean; counted: boolean; onPick(id: string): void }) {
  const { navigate } = useRouter();
  const hold = useLongPress(target => { rememberOpener(target); navigate({ screen: "folder", params: { folderId: folder.id } }); });
  return <button type="button" className="chip" aria-pressed={on} aria-description="Hold for folder options" onClick={() => onPick(folder.id)} {...hold}>
    <FolderDot color={folder.color} />{folder.name} {counted && <span className="chip-count">{folder.count}</span>}
  </button>;
}

/**
 * A saved post as a feed row without its action bar, with its note and folders under it. A tap
 * opens the post; a long press opens its sheet. While selecting, a tap selects instead.
 */
const LibraryRow = memo(function LibraryRow({ bookmark, folders, selected, selecting, onToggle, onHold }: {
  bookmark: Bookmark; folders: Map<string, Folder>; selected: boolean; selecting: boolean;
  onToggle(id: string): void; onHold(id: string): void;
}) {
  const post = useMemo(() => postOf(bookmark), [bookmark]);
  const id = bookmark.itemId;
  const hold = useLongPress(() => selecting ? onToggle(id) : onHold(id));
  const capture = (event: MouseEvent<HTMLElement>) => {
    hold.onClickCapture(event);
    if (event.isPropagationStopped() || !selecting) return;
    event.preventDefault();
    event.stopPropagation();
    onToggle(id);
  };
  const filed = bookmark.folderIds.map(folderId => folders.get(folderId)).filter((folder): folder is Folder => !!folder);
  const footer = bookmark.note || filed.length ? <div className="saved-extra">
    {bookmark.note && <p className="saved-note" dir="auto">{bookmark.note}</p>}
    {filed.length > 0 && <p className="pills">{filed.map(folder => <span key={folder.id} className="pill folder-pill"><FolderDot color={folder.color} />{folder.name}</span>)}</p>}
  </div> : undefined;
  return <div className={`library-row${selecting ? " selecting" : ""}${selected ? " selected" : ""}`} {...hold} onClickCapture={capture}
    aria-selected={selecting ? selected : undefined}>
    {selecting && <span className={`select-mark${selected ? " on" : ""}`} aria-hidden="true"><Icon name="check" /></span>}
    <PostRow post={post} actionable={false} onPage={false} bar={false} footer={footer} />
  </div>;
});
