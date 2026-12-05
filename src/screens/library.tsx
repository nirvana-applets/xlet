import { memo, useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { ScrollMemory, useRouter, VirtualList, type CurrentScreen } from "@nirvanacp/sdk/react";
import { artTheme, BookmarkSegments, FolderDot, LibraryGate, onSelectRequest, postOf, shortTime, takeSelectRequest } from "../components/bookmarks";
import { PostRow } from "../components/post";
import { libraryMessage, listBookmarks, reasonOf, useLibrary, type Bookmark, type Folder, type FolderFilter } from "../store";
import { useBusy, useToast } from "../ui/feedback";
import { Avatar, TopBar } from "../ui/frame";
import { Icon } from "../ui/icons";
import { useLongPress } from "../ui/press";
import { Confirm, rememberOpener } from "../ui/sheet";
import { FeedSkeleton, LibrarySkeleton } from "../ui/skeletons";
import { Notice } from "../ui/states";

const PAGE = 30;
/** How far below the screen the end of the list asks for the next page: about ten rows. */
const AHEAD_PX = 2000;
const SEARCH_WAIT_MS = 200;

const count = (n: number, one: string, many: string) => n === 1 ? `1 ${one}` : `${n.toLocaleString("en-US")} ${many}`;

/** "just now", "5 min ago", "3 h ago": how long since the store was read. */
function since(atMs: number, now: number): string {
  const minutes = Math.floor(Math.max(0, now - atMs) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  return `${Math.floor(minutes / 60)} h ago`;
}

/**
 * The library (design 11): a search field, when the store was last read and a grid of folders, All
 * saved first and Unfiled last. A tap opens the folder's screen; a long press opens a folder's sheet.
 * Counts are the store's; it keeps no count of notes or chats per folder, so tiles show posts only.
 */
export function LibraryScreen() {
  const { navigate } = useRouter();
  const library = useLibrary();
  const folders = library.library?.folders ?? [];
  const counts = library.library?.counts;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const open = (folder: string) => navigate({ screen: "shelf", params: { folder } });
  const all = counts?.all ?? 0;
  return <>
    <TopBar title="Bookmarks" large actions={<button type="button" className="round-button" aria-label="New folder" disabled={!library.library}
      onClick={() => { rememberOpener(); navigate({ screen: "folder" }); }}><Icon name="plus" /></button>} />
    <BookmarkSegments active="library" />
    <ScrollMemory className="screen">
      <LibraryGate library={library} loading={<LibrarySkeleton />}>
        <button type="button" className="search-field library-search" onClick={() => navigate({ screen: "libsearch" })}>
          <Icon name="search" /><span>Search {count(all, "saved post", "saved posts")} and notes</span>
        </button>
        <p className="sync-line" role="status">
          {library.status === "loading" || !library.syncedAtMs ? <><span className="sync-dot busy" aria-hidden="true" />Reading your store</>
            : library.error ? <><span className="sync-dot bad" aria-hidden="true" />Couldn&apos;t reach your store · showing what was read before</>
              : <><span className="sync-dot" aria-hidden="true" />Synced with your store · {since(library.syncedAtMs, now)}</>}
        </p>
        <div className="shelf-grid">
          <ShelfTile name="All saved" color="" posts={all} onOpen={() => open("all")} />
          {folders.map(folder => <ShelfTile key={folder.id} name={folder.name} color={folder.color} posts={folder.count} onOpen={() => open(folder.id)}
            onHold={target => { rememberOpener(target); navigate({ screen: "folder", params: { folderId: folder.id } }); }} />)}
          <ShelfTile name="Unfiled" color="gray" posts={counts?.unfiled ?? 0} onOpen={() => open("unfiled")} />
        </div>
        {!folders.length && <p className="post-meta hint">Folders you make show here. Hold the bookmark on a post to file it.</p>}
      </LibraryGate>
    </ScrollMemory>
  </>;
}

function ShelfTile({ name, color, posts, onOpen, onHold }: {
  name: string; color: string; posts: number; onOpen(): void; onHold?(target: HTMLElement): void;
}) {
  const hold = useLongPress(target => onHold?.(target), !!onHold);
  return <button type="button" className="shelf-tile" onClick={onOpen} aria-description={onHold ? "Hold for folder options" : undefined} {...hold}>
    <span className="shelf-art" data-theme={artTheme(color)} aria-hidden="true" />
    <span className="shelf-text"><strong>{name}</strong><span>{count(posts, "post", "posts")}</span></span>
  </button>;
}

/**
 * One folder, All saved or Unfiled (design 12): a hero in the folder's gradient with its name and
 * counts, Export, and the saved posts with their notes. Ask this folder is not built yet.
 */
export function ShelfScreen({ screen: here }: { screen: CurrentScreen }) {
  const { navigate, back } = useRouter();
  const library = useLibrary();
  const filter: FolderFilter = here.params.folder || "all";
  const folder = library.library?.folders.find(entry => entry.id === filter);
  const gone = filter !== "all" && filter !== "unfiled" && !!library.library && !folder;
  const counts = library.library?.counts;
  const posts = filter === "all" ? counts?.all : filter === "unfiled" ? counts?.unfiled : folder?.count;
  const name = filter === "all" ? "All saved" : filter === "unfiled" ? "Unfiled" : folder?.name ?? "Folder";
  const updated = folder ? new Date(folder.updatedAtMs).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "";
  const exportSource: Record<string, string> | null = filter === "all" ? { source: "all" } : folder ? { source: "folder", folderId: folder.id } : null;
  const toExport = () => { if (exportSource) { rememberOpener(); navigate({ screen: "export", params: exportSource }); } };

  const hero = <header className="shelf-hero" data-theme={artTheme(filter === "unfiled" ? "gray" : folder?.color ?? "")}>
    <div className="shelf-hero-bar">
      <button type="button" className="round-button veiled" aria-label="Back" onClick={() => back()}><Icon name="back" /></button>
      {exportSource && <button type="button" className="round-button veiled" aria-label={`Export ${name}`} onClick={toExport}><Icon name="share" /></button>}
    </div>
    <h1 dir="auto">{name}</h1>
    <p>{posts === undefined ? "" : count(posts, "post", "posts")}{updated ? ` · updated ${updated}` : ""}</p>
  </header>;

  if (gone) return <>
    <TopBar back title="Folder" />
    <div className="screen"><Notice title="This folder is gone"><p>It was deleted, here or on another screen.</p></Notice></div>
  </>;

  return <SavedList here={here} filter={filter} q="" listId={`shelf:${filter}`} onGone={() => back()}
    top={null} before={<>
      {hero}
      <div className="shelf-actions">
        <button type="button" className="button primary grow" disabled aria-description="Not built yet"><Icon name="sparkle" />Ask this folder · not yet</button>
        {exportSource && <button type="button" className="button secondary" onClick={toExport}>Export</button>}
      </div>
    </>}
    empty={filter === "all" ? { title: "Nothing saved yet", text: "Tap the bookmark on any post." }
      : filter === "unfiled" ? { title: "Nothing unfiled", text: "Every saved post is in a folder." }
        : { title: "No posts in this folder", text: "Hold the bookmark on a post to add it here." }} />;
}

type Narrow = "media" | "year";

/**
 * Each Library search's words and chips, by its screen's key: the screen mounts again when the
 * saved post opened over it closes, and must show the same search. Cancel forgets it.
 */
const searches = new Map<string, { draft: string; folder: FolderFilter; narrow: Narrow[] }>();

/**
 * Search your library (design 32): the words go to the bookmark store, which matches them in text,
 * authors, notes and folder names. Chips narrow to a folder, here and in the store, or to posts with
 * media or saved this year, on the rows the store returned. Results show the words marked. The store
 * keeps no threads and nothing ranks by meaning, so there is no Threads chip and no best match.
 */
export function LibrarySearchScreen({ screen: here }: { screen: CurrentScreen }) {
  const { back } = useRouter();
  const library = useLibrary();
  const folders = library.library?.folders ?? [];
  const [draft, setDraft] = useState(() => searches.get(here.key)?.draft ?? "");
  const [q, setQ] = useState(() => searches.get(here.key)?.draft.trim() ?? "");
  const [folder, setFolder] = useState<FolderFilter>(() => searches.get(here.key)?.folder ?? "all");
  const [narrow, setNarrow] = useState<ReadonlySet<Narrow>>(() => new Set(searches.get(here.key)?.narrow));
  useEffect(() => { searches.set(here.key, { draft, folder, narrow: [...narrow] }); }, [here.key, draft, folder, narrow]);
  useEffect(() => {
    const timer = window.setTimeout(() => setQ(draft.trim()), SEARCH_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [draft]);
  const gone = folder !== "all" && !!library.library && !folders.some(entry => entry.id === folder);
  useEffect(() => { if (gone) setFolder("all"); }, [gone]);
  const words = useMemo(() => q.toLowerCase().split(/\s+/u).filter(word => word.length > 1), [q]);
  const year = new Date().getFullYear();
  const match = useMemo(() => narrow.size ? (bookmark: Bookmark) =>
    (!narrow.has("media") || (!!bookmark.post && bookmark.post.media !== "none"))
    && (!narrow.has("year") || new Date(bookmark.savedAtMs).getFullYear() === year) : undefined, [narrow, year]);
  const flip = (id: Narrow) => setNarrow(current => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  const top = <TopBar actions={<button type="button" className="text-button" onClick={() => { searches.delete(here.key); back(); }}>Cancel</button>}>
    <form className="search-form" role="search" onSubmit={event => { event.preventDefault(); setQ(draft.trim()); }}>
      <label className="search-field"><Icon name="search" /><span className="visually-hidden">Search your library</span>
        <input type="search" placeholder="Search your library" value={draft} enterKeyHint="search" autoFocus
          onChange={event => setDraft(event.target.value)} />
      </label>
    </form>
  </TopBar>;
  const chips = <div className="chips" role="group" aria-label="Narrow the search">
    <button type="button" className="chip" aria-pressed={folder === "all"} onClick={() => setFolder("all")}>All folders</button>
    <button type="button" className="chip" aria-pressed={narrow.has("media")} onClick={() => flip("media")}>With media</button>
    <button type="button" className="chip" aria-pressed={narrow.has("year")} onClick={() => flip("year")}>Saved this year</button>
    <button type="button" className="chip" aria-pressed={folder === "unfiled"} onClick={() => setFolder(folder === "unfiled" ? "all" : "unfiled")}>Unfiled</button>
    {folders.map(entry => <button key={entry.id} type="button" className="chip" aria-pressed={folder === entry.id}
      onClick={() => setFolder(folder === entry.id ? "all" : entry.id)}><FolderDot color={entry.color} />{entry.name}</button>)}
  </div>;
  return <SavedList here={here} filter={gone ? "all" : folder} q={q} listId={`libsearch:${folder}:${q}:${[...narrow].join()}`} top={top} counted
    before={chips} match={match} words={words}
    heading={(shown, more) => q || match ? <p className="search-heading">{shown}{more ? "+" : ""} saved {shown === 1 && !more ? "post" : "posts"} · searched in your bookmark store</p> : null}
    empty={q ? { title: `No results for ‘${q}’`, text: "Try other words. Search looks at text, authors, notes and folder names." }
      : match ? { title: "Nothing here", text: "No saved posts fit these chips." } : { title: "Nothing saved yet", text: "Tap the bookmark on any post." }} />;
}

interface Rows { list: Bookmark[]; next: string | null; loading: boolean; error: unknown; shown: boolean }
const NO_ROWS: Rows = { list: [], next: null, loading: true, error: null, shown: false };

/**
 * Saved posts newest first, with a selection mode for changing many at once. Rows come from the
 * store one page at a time and are drawn from their snapshots, so they show offline and after a post
 * is gone from X. `top` is the screen's header, replaced by the selection's while selecting.
 */
function SavedList({ here, filter, q, listId, top, before, empty, counted = false, onGone, match, words, heading }: {
  here: CurrentScreen; filter: FolderFilter; q: string; listId: string; top: ReactNode; before?: ReactNode;
  empty: { title: string; text: string }; counted?: boolean; onGone?(): void;
  /** Keeps only the rows it accepts, of those the store returned. */
  match?: (bookmark: Bookmark) => boolean;
  /** Draws search results, with these words marked, in place of feed rows. */
  words?: string[];
  heading?: (shown: number, more: boolean) => ReactNode;
}) {
  const { navigate, setLeaveGuard, onConfirmLeave, screen: shown } = useRouter();
  const onTop = shown?.key === here.key;
  const library = useLibrary();
  const { show } = useToast();
  const ns = library.namespace;
  const folders = library.library?.folders ?? [];
  const [rows, setRows] = useState<Rows>(NO_ROWS);
  const [selected, setSelected] = useState<ReadonlySet<string> | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, run] = useBusy();
  const [attempt, setAttempt] = useState(0);
  const end = useRef<HTMLDivElement>(null);
  const loaded = useRef(0);
  loaded.current = rows.list.length;
  const gone = useRef(onGone);
  gone.current = onGone;

  // A new search starts the list over; a change to the bookmarks reads the loaded rows again. Each
  // start is a new generation, so a page from an earlier one is dropped.
  const generation = useRef(0);
  const shape = useRef("");
  const usable = !!ns && !!library.library;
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
      if (reasonOf(error) === "FOLDER_NOT_FOUND") { gone.current?.(); return; }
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

  // Selection: Back, or leaving the screen, ends it first. The guard holds only while this list is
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
  // A row sheet's Select starts the selection of the list under it: the one on top once the sheet closes.
  useEffect(() => {
    if (!onTop) return;
    const start = () => { const id = takeSelectRequest(); if (id) setSelected(new Set([id])); };
    start();
    return onSelectRequest(start);
  }, [onTop]);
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
  const openSaved = useCallback((id: string) => navigate({ screen: "keep", params: { postId: id } }), [navigate]);

  const list = useMemo(() => match ? rows.list.filter(match) : rows.list, [rows.list, match]);
  const byId = useMemo(() => new Map(list.map(entry => [entry.itemId, entry])), [list]);
  const names = useMemo(() => new Map(folders.map(folder => [folder.id, folder])), [folders]);
  const renderItem = useCallback((key: string) => {
    const bookmark = byId.get(key);
    if (!bookmark) return null;
    return words ? <SearchRow bookmark={bookmark} folders={names} words={words} selected={selected?.has(key) ?? false}
      selecting={selecting} onToggle={toggle} onHold={hold} onOpen={openSaved} />
      : <LibraryRow bookmark={bookmark} folders={names} selected={selected?.has(key) ?? false}
        selecting={selecting} onToggle={toggle} onHold={hold} onOpen={openSaved} />;
  }, [byId, names, words, selected, selecting, toggle, hold, openSaved]);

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
  const total = q || counted ? list.length : filter === "all" ? counts?.all : filter === "unfiled" ? counts?.unfiled : names.get(filter)?.count;
  const none = rows.shown && list.length === 0 && !rows.error && !(match && rows.next);

  return <>
    {selecting
      ? <TopBar title={ids.length === 1 ? "1 selected" : `${ids.length} selected`}
        actions={<button type="button" className="icon-button" aria-label="End selection" onClick={() => setSelected(null)}><Icon name="close" /></button>} />
      : top}
    <ScrollMemory className="screen" aria-busy={rows.loading}>
      <LibraryGate library={library} loading={<LibrarySkeleton />}>
        {before}
        {rows.shown && heading?.(list.length, !!rows.next)}
        {!rows.shown && rows.list.length === 0 ? (rows.error ? null : <FeedSkeleton label="Loading bookmarks" rows={4} />)
          : none ? <Notice title={empty.title}><p>{empty.text}</p></Notice>
          : <div className={rows.loading && !rows.shown ? "dimmed" : undefined}>
            <VirtualList id={listId} className="feed virtual" keys={list.map(entry => entry.itemId)} estimateHeight={200} renderItem={renderItem} recycle />
          </div>}
        {rows.error != null && <div className="more" role="alert">
          <p className="more-note">{libraryMessage(rows.error)}</p>
          <button type="button" className="button secondary" onClick={() => rows.shown ? more(true) : (shape.current = "", setAttempt(n => n + 1))}>Try again</button>
        </div>}
        <div className="more" ref={end}>
          {rows.loading && rows.shown && <span className="spinner more-spinner" role="status" aria-label="Loading more bookmarks" />}
          {!rows.next && rows.shown && list.length > 0 && total !== undefined && <p className="more-note">{total === 1 ? "1 post" : `${total} posts`}</p>}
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

/**
 * A saved post as a feed row without its action bar, with its note and folders under it. A tap on
 * its text, time or note opens the saved post; its photos, links and author open as in a feed. A
 * long press opens its sheet. While selecting, a tap selects instead.
 */
const LibraryRow = memo(function LibraryRow({ bookmark, folders, selected, selecting, onToggle, onHold, onOpen }: {
  bookmark: Bookmark; folders: Map<string, Folder>; selected: boolean; selecting: boolean;
  onToggle(id: string): void; onHold(id: string): void; onOpen(id: string): void;
}) {
  const post = useMemo(() => postOf(bookmark), [bookmark]);
  const id = bookmark.itemId;
  const hold = useLongPress(() => selecting ? onToggle(id) : onHold(id), true, id);
  const capture = (event: MouseEvent<HTMLElement>) => {
    hold.onClickCapture(event);
    if (event.isPropagationStopped()) return;
    if (!selecting) {
      // The text and the time open through `PostRow`'s own tap, on the finger's lift; the note and
      // folders under it open here.
      if (!(event.target as HTMLElement).closest(".saved-extra")) return;
      event.preventDefault();
      event.stopPropagation();
      onOpen(id);
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    onToggle(id);
  };
  const open = useCallback(() => { if (!selecting) onOpen(id); }, [selecting, onOpen, id]);
  const filed = bookmark.folderIds.map(folderId => folders.get(folderId)).filter((folder): folder is Folder => !!folder);
  const footer = bookmark.note || filed.length ? <div className="saved-extra">
    {bookmark.note && <p className="saved-note" dir="auto">{bookmark.note}</p>}
    {filed.length > 0 && <p className="pills">{filed.map(folder => <span key={folder.id} className="pill folder-pill"><FolderDot color={folder.color} />{folder.name}</span>)}</p>}
  </div> : undefined;
  return <div className={`library-row${selecting ? " selecting" : ""}${selected ? " selected" : ""}`} {...hold} onClickCapture={capture}
    aria-selected={selecting ? selected : undefined}>
    {selecting && <span className={`select-mark${selected ? " on" : ""}`} aria-hidden="true"><Icon name="check" /></span>}
    <PostRow post={post} actionable={false} onPage={false} bar={false} footer={footer} onOpen={open} />
  </div>;
});

/** The text around the first of the words, at most about 160 characters, with each word marked. */
function Excerpt({ text, words }: { text: string; words: string[] }) {
  const lower = text.toLowerCase();
  const first = words.map(word => lower.indexOf(word)).filter(at => at >= 0).sort((a, b) => a - b)[0] ?? 0;
  const start = first > 60 ? text.lastIndexOf(" ", first - 40) + 1 : 0;
  const end = Math.min(text.length, start + 160);
  const shown = `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
  if (!words.length) return <>{shown}</>;
  const pattern = new RegExp(`(${words.map(word => word.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")).join("|")})`, "giu");
  return <>{shown.split(pattern).map((part, index) => index % 2 ? <mark key={index}>{part}</mark> : part)}</>;
}

/**
 * A search result: the author, when the post was written, its text around the words with them
 * marked, the note when the words are in it, and its folders. A tap opens the saved post; a long
 * press opens its sheet. While selecting, a tap selects instead.
 */
const SearchRow = memo(function SearchRow({ bookmark, folders, words, selected, selecting, onToggle, onHold, onOpen }: {
  bookmark: Bookmark; folders: Map<string, Folder>; words: string[]; selected: boolean; selecting: boolean;
  onToggle(id: string): void; onHold(id: string): void; onOpen(id: string): void;
}) {
  const id = bookmark.itemId;
  const snap = bookmark.post;
  const hold = useLongPress(() => selecting ? onToggle(id) : onHold(id), true, id);
  const filed = bookmark.folderIds.map(folderId => folders.get(folderId)).filter((folder): folder is Folder => !!folder);
  const name = snap?.name || snap?.handle || "Saved post";
  const time = snap?.dateTime ? shortTime(snap.dateTime) : "";
  const inNote = !!bookmark.note && words.some(word => bookmark.note.toLowerCase().includes(word));
  const tap = (event: MouseEvent<HTMLButtonElement>) => {
    hold.onClickCapture(event);
    if (event.isPropagationStopped()) return;
    if (selecting) onToggle(id); else onOpen(id);
  };
  return <div className={`library-row${selecting ? " selecting" : ""}${selected ? " selected" : ""}`} aria-selected={selecting ? selected : undefined}>
    <button type="button" className="search-row" {...hold} onClickCapture={undefined} onClick={tap}
      aria-label={selecting ? `${selected ? "Selected" : "Select"}: post by ${name}` : undefined}>
      {selecting && <span className={`select-mark${selected ? " on" : ""}`} aria-hidden="true"><Icon name="check" /></span>}
      <Avatar src={snap?.avatar || null} size={40} name={name} />
      <span className="search-row-main">
        <span className="post-head"><strong>{name}</strong>{time && <span className="post-meta"> · {time}</span>}</span>
        <span className="search-row-text" dir="auto"><Excerpt text={snap?.text || bookmark.url} words={words} /></span>
        {inNote && <span className="saved-note" dir="auto"><Excerpt text={bookmark.note} words={words} /></span>}
        <span className="search-row-folders">{filed.length ? filed.map(folder => <span key={folder.id}><FolderDot color={folder.color} />{folder.name}</span>)
          : <span><FolderDot color="gray" />Unfiled</span>}</span>
      </span>
    </button>
  </div>;
});
