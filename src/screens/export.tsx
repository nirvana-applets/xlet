import { useEffect, useMemo, useRef, useState } from "react";
import { HackletError } from "@nirvanacp/sdk";
import { useHacklet, useRouter, type CurrentScreen } from "@nirvanacp/sdk/react";
import { actionMessage } from "../actions";
import { CARD_LIMIT, drawCard, type Card, type CardTheme } from "../cards";
import { LibraryGate } from "../components/bookmarks";
import { InlineError } from "../components/states";
import { useChat, useChatMessages } from "../ai/asks";
import {
  SHARE_CHARS, TEXT_BUILDERS, byteLength, chatJson, chatMarkdown, dataUrl, exportFileName, partBytes, saveUrlMax, sizeLabel, splitParts, type TextFormat,
} from "../export";
import { getBookmark, libraryMessage, listBookmarks, useLibrary, type Bookmark, type Folder, type LibraryView } from "../store";
import { useToast } from "../ui/feedback";
import { FadeImage } from "../ui/frame";
import { currentSettings } from "../settings";
import { resolveTheme, THEMES } from "../ui/themes";
import { Icon, type IconName } from "../ui/icons";
import { Group, SwitchRow } from "../ui/list";
import { Sheet } from "../ui/sheet";
import { Notice } from "../ui/states";

type Format = TextFormat | "cards";

const FORMATS: { id: Format; label: string; sub: string; icon: IconName }[] = [
  { id: "links-text", label: "Links", sub: "A plain list, one link per line", icon: "link" },
  { id: "links-md", label: "Links as Markdown", sub: "Author, date, the start of the text and your note", icon: "link" },
  { id: "links-csv", label: "Links as CSV", sub: "A table for a spreadsheet", icon: "table" },
  { id: "data-json", label: "Data", sub: "JSON with every saved snapshot, note and folder", icon: "braces" },
  { id: "cards", label: "Image cards", sub: `An image per post, at most ${CARD_LIMIT}`, icon: "photo" },
  { id: "document-md", label: "Document", sub: "Markdown with each post's text, media links and note", icon: "document" },
];

const PAGE = 100;

function parseIds(value: string | undefined): string[] {
  try {
    const parsed: unknown = JSON.parse(value ?? "[]");
    return Array.isArray(parsed) ? [...new Set(parsed.filter((id): id is string => typeof id === "string" && /^\d{1,25}$/.test(id)))] : [];
  } catch {
    return [];
  }
}

/** What to export: everything, one folder or chosen posts. */
type Source = { kind: "all" } | { kind: "folder"; folderId: string } | { kind: "selection"; ids: string[] };

/**
 * Export, as a sheet over the screen that opened it: Settings (everything), a folder's sheet, the
 * library's selection bar or a bookmark's sheet. Step 1 chooses a format and loads the posts from
 * the library, in pages of 100, only now; step 2 shares the text or saves it to Downloads, in
 * parts when it is large, one tap per part (decision-0036). Image cards are drawn one at a time.
 */
export function ExportScreen({ screen }: { screen: CurrentScreen }) {
  if (screen.params.source === "chat") return <Sheet title="Export chat"><ChatExport chatId={screen.params.chatId ?? ""} /></Sheet>;
  return <LibraryExport screen={screen} />;
}

function LibraryExport({ screen }: { screen: CurrentScreen }) {
  const library = useLibrary();
  const { source: kind = "all", folderId = "", postIds } = screen.params;
  const ids = useMemo(() => parseIds(postIds), [postIds]);
  const source: Source | null = kind === "folder" ? folderId ? { kind: "folder", folderId } : null
    : kind === "selection" ? ids.length ? { kind: "selection", ids } : null : { kind: "all" };
  return <Sheet title="Export">
    <LibraryGate library={library}>
      {!source ? <Notice title="Nothing to export"><p>No posts were chosen.</p></Notice>
        : <ExportFlow key={`${kind}:${folderId}:${ids.join(",")}`} library={library} source={source} />}
    </LibraryGate>
  </Sheet>;
}

interface Loaded { bookmarks: Bookmark[]; atMs: number }

function ExportFlow({ library, source }: { library: LibraryView; source: Source }) {
  const hacklet = useHacklet();
  const [format, setFormat] = useState<Format | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const generation = useRef(0);
  const ns = library.namespace;
  const folders = library.library?.folders ?? [];
  const folder = source.kind === "folder" ? folders.find(entry => entry.id === source.folderId) : undefined;
  const total = source.kind === "all" ? library.library?.counts.all ?? 0 : source.kind === "folder" ? folder?.count ?? 0 : source.ids.length;

  useEffect(() => () => { generation.current += 1; }, []);

  if (!ns) return null;
  if (source.kind === "folder" && !folder) return <Notice title="This folder is gone"><p>It was deleted, here or on another screen.</p></Notice>;

  /** Reads every post of the source from the library, newest first; nothing from the website. */
  const load = async (current: number): Promise<Bookmark[] | null> => {
    const all: Bookmark[] = [];
    if (source.kind === "selection") {
      for (const id of source.ids) {
        const bookmark = await getBookmark(id, ns);
        if (generation.current !== current) return null;
        if (bookmark) all.push(bookmark);
        setProgress(all.length);
      }
      return all.sort((a, b) => b.savedAtMs - a.savedAtMs || b.itemId.length - a.itemId.length || (b.itemId > a.itemId ? 1 : -1));
    }
    let after: string | null = null;
    do {
      const page = await listBookmarks(ns, { folder: source.kind === "folder" ? source.folderId : "all", after, limit: PAGE });
      if (generation.current !== current) return null;
      all.push(...page.bookmarks);
      setProgress(all.length);
      after = page.next;
    } while (after);
    return all;
  };

  const choose = (next: Format) => {
    setFormat(next);
    setMessage("");
    if (loaded) return;
    const current = ++generation.current;
    setProgress(0);
    load(current).then(bookmarks => {
      if (!bookmarks || generation.current !== current) return;
      setLoaded({ bookmarks, atMs: Date.now() });
      setProgress(null);
    }, (error: unknown) => {
      if (generation.current !== current) return;
      setProgress(null);
      setFormat(null);
      setMessage(libraryMessage(error));
      hacklet.debug("export.load", { outcome: "failed", code: (error as { code?: string } | null)?.code ?? "UNKNOWN" });
    });
  };

  const cancel = () => { generation.current += 1; setProgress(null); setFormat(null); };

  if (format && progress !== null) {
    const shown = Math.min(progress, Math.max(total, progress));
    const of = Math.max(total, progress);
    return <div className="export-loading" role="status">
      <p>Loading {shown.toLocaleString("en-US")} of {of.toLocaleString("en-US")}</p>
      <div className="export-meter" aria-hidden="true"><i style={{ transform: `scaleX(${of ? shown / of : 0})` }} /></div>
      <div className="row-buttons"><button type="button" className="button secondary" onClick={cancel}>Cancel</button></div>
    </div>;
  }

  if (format && loaded) {
    if (!loaded.bookmarks.length) return <Notice title="Nothing to export">
      <p>{source.kind === "folder" ? "This folder has no posts." : "There are no saved posts here."}</p>
      <div className="row-buttons"><button type="button" className="button secondary" onClick={() => setFormat(null)}>Change format</button></div>
    </Notice>;
    const name = source.kind === "all" ? "all" : source.kind === "folder" ? folder?.name ?? "folder" : "selection";
    const title = source.kind === "all" ? "All bookmarks" : source.kind === "folder" ? folder?.name ?? "Folder" : "Selected posts";
    return format === "cards"
      ? <CardsStep bookmarks={loaded.bookmarks} onBack={() => setFormat(null)} />
      : <TextStep key={format} format={format} name={name} title={title} ns={ns} folders={folders} loaded={loaded} onBack={() => setFormat(null)} />;
  }

  return <>
    {message && <InlineError>{message}</InlineError>}
    <p className="post-meta hint">{total === 1 ? "1 post" : `${total.toLocaleString("en-US")} posts`}. Exports come from this phone's library, without keys.</p>
    <h3 className="format-heading">Format</h3>
    <div className="format-cards">
      {FORMATS.map(option => <FormatCard key={option.id} icon={option.icon} label={option.label} sub={option.sub} onClick={() => choose(option.id)} />)}
    </div>
  </>;
}

/** A format as a card (design 13): icon tile, name and what's in it. A tap goes on to that format's step. */
function FormatCard({ icon, label, sub, onClick }: { icon: IconName; label: string; sub: string; onClick: () => void }) {
  return <button type="button" className="format-card" onClick={onClick}>
    <span className="format-icon" aria-hidden="true"><Icon name={icon} /></span>
    <span className="format-text"><strong>{label}</strong><span>{sub}</span></span>
    <Icon name="right" className="format-go" />
  </button>;
}

const LABELS: Record<TextFormat, string> = {
  "links-text": "Links", "links-md": "Links as Markdown", "links-csv": "Links as CSV", "document-md": "Document", "data-json": "Data",
};

function TextStep({ format, name, title, ns, folders, loaded, onBack }: {
  format: TextFormat; name: string; title: string; ns: string; folders: Folder[];
  loaded: Loaded; onBack(): void;
}) {
  const hacklet = useHacklet();
  const { active } = useRouter();
  const { show } = useToast();
  const [saved, setSaved] = useState<ReadonlySet<number>>(new Set());
  const limit = partBytes(saveUrlMax(hacklet.limits.messageMaxBytes));
  const built = useMemo(() => {
    const started = performance.now();
    const text = TEXT_BUILDERS[format]({ namespace: ns, title, folders, bookmarks: loaded.bookmarks, exportedAtMs: loaded.atMs });
    const parts = splitParts(text, limit);
    const bytes = parts.reduce((sum, part) => sum + byteLength(part), 0);
    return { text, parts, bytes, ms: Math.round(performance.now() - started) };
  }, [format, ns, title, folders, loaded, limit]);
  const { text, parts, bytes } = built;
  const shareText = parts.length === 1 && parts[0].length <= SHARE_CHARS ? parts[0] : null;
  const userActions = hacklet.limits.userActions === true;

  useEffect(() => {
    hacklet.debug("export.ready", { format, posts: loaded.bookmarks.length, parts: built.parts.length, ms: built.ms });
  }, [hacklet, format, loaded, built]);

  const failed = (error: unknown, fallback: string) =>
    show({ text: actionMessage(error, error instanceof HackletError && error.message ? `${fallback} ${error.message}` : fallback) });

  // Share and save must start in the tap, with nothing awaited before them.
  const share = () => {
    if (!shareText) return;
    if (!userActions) return show({ text: "Sharing isn't available on this phone." });
    hacklet.share({ title: `X bookmarks: ${title}`, text: shareText }).catch((error: unknown) => failed(error, "Couldn't share this export."));
  };

  const save = (index: number) => {
    if (!userActions) return show({ text: "Saving files isn't available on this phone." });
    const url = dataUrl(parts[index], text.mime);
    const filename = exportFileName(name, loaded.atMs, index + 1, text.extension);
    hacklet.downloads.save({ context: active, url, filename }).then(() => {
      show({ text: "Saved to Downloads" });
      setSaved(all => new Set(all).add(index));
    }, (error: unknown) => failed(error, "Couldn't save this file."));
  };

  const posts = loaded.bookmarks.length;
  return <>
    <div className="export-summary">
      <strong>{LABELS[format]}</strong>
      <span className="post-meta">{posts === 1 ? "1 post" : `${posts.toLocaleString("en-US")} posts`} · {sizeLabel(bytes)}{parts.length > 1 ? ` · ${parts.length} parts` : ""}</span>
    </div>
    {parts.length > 1 && <p className="post-meta hint">A file can hold about {sizeLabel(limit)}, so this export comes in {parts.length} parts. Each part is a whole file; save each with its own tap.</p>}
    {!shareText && parts.length === 1 && <p className="post-meta hint">Too long to share as text. Save it to Downloads instead.</p>}
    <div className="sheet-actions">
      {shareText !== null && <button type="button" className="sheet-action" onClick={share}><Icon name="share" />Share</button>}
      {parts.map((_, index) => {
        const done = saved.has(index);
        const label = parts.length === 1 ? "Save to Downloads" : `Save part ${index + 1} of ${parts.length}`;
        return <button key={index} type="button" className="sheet-action" aria-label={done ? `${label}, saved` : label} onClick={() => save(index)}>
          <Icon name={done ? "check" : "download"} className={done ? "pop" : undefined} />
          <span className="grow">{label}</span>
          {done && <span className="post-meta">Saved</span>}
        </button>;
      })}
      <button type="button" className="sheet-action" onClick={onBack}><Icon name="left" />Change format</button>
    </div>
  </>;
}

/** One card at a time: drawn when shown, saved with its own tap, Next for the following post. */
function CardsStep({ bookmarks, onBack }: { bookmarks: Bookmark[]; onBack(): void }) {
  const hacklet = useHacklet();
  const { active } = useRouter();
  const { show } = useToast();
  const posts = useMemo(() => bookmarks.slice(0, CARD_LIMIT), [bookmarks]);
  const [index, setIndex] = useState(0);
  // The card starts in the theme the app shows.
  const [theme, setTheme] = useState<CardTheme>(() => resolveTheme(currentSettings()));
  const [card, setCard] = useState<{ key: string; card: Card } | null>(null);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState<ReadonlySet<string>>(new Set());
  // Likes and views as the post showed them when it was saved (design 14).
  const [stats, setStats] = useState(true);
  const bookmark = posts[index];
  const key = `${bookmark.itemId}:${theme}:${stats ? "stats" : "plain"}`;
  const ready = card?.key === key ? card.card : null;

  useEffect(() => {
    let live = true;
    const started = performance.now();
    setFailed(false);
    drawCard(bookmark, theme, saveUrlMax(hacklet.limits.messageMaxBytes), stats).then(drawn => {
      if (!live) return;
      setCard({ key: `${bookmark.itemId}:${theme}:${stats ? "stats" : "plain"}`, card: drawn });
      hacklet.debug("export.card", { images: drawn.images, scale: drawn.scale, format: drawn.filename.endsWith(".jpg") ? "jpg" : "png", kb: Math.round(drawn.url.length / 1024), ms: Math.round(performance.now() - started) });
    }, () => {
      if (!live) return;
      setFailed(true);
      hacklet.debug("export.card", { images: "none", scale: 0, ms: Math.round(performance.now() - started), outcome: "failed" });
    });
    return () => { live = false; };
  }, [hacklet, bookmark, theme, stats]);

  // Saving must start in the tap: the card is drawn before the Save button is enabled.
  const save = () => {
    if (!ready) return;
    if (hacklet.limits.userActions !== true) return show({ text: "Saving files isn't available on this phone." });
    const done = key;
    hacklet.downloads.save({ context: active, url: ready.url, filename: ready.filename }).then(() => {
      show({ text: "Saved to Downloads" });
      setSaved(all => new Set(all).add(done));
    }, (error: unknown) => {
      hacklet.debug("export.save", { kind: "card", outcome: "failed", code: (error as { code?: string } | null)?.code ?? "unknown" });
      show({ text: actionMessage(error, "Couldn't save this card.") });
    });
  };

  const done = saved.has(key);
  return <>
    <div className="card-swatches" role="radiogroup" aria-label="Card background">
      {THEMES.map(option => <button key={option.id} type="button" role="radio" aria-checked={theme === option.id} aria-label={option.name}
        className="card-swatch" data-theme={option.id} onClick={() => setTheme(option.id)} />)}
    </div>
    <Group><SwitchRow label="Show likes and views" on={stats} onChange={setStats} /></Group>
    {bookmarks.length > CARD_LIMIT && <p className="post-meta hint">Cards for the first {CARD_LIMIT} of {bookmarks.length.toLocaleString("en-US")} posts.</p>}
    <div className="export-card" data-theme={theme} aria-busy={!ready && !failed}>
      {ready ? <FadeImage src={ready.url} alt={`Card ${index + 1} of ${posts.length}`} />
        : failed ? <p className="post-meta">This card could not be drawn.</p>
          : <span className="spinner" role="status" aria-label="Drawing the card" />}
    </div>
    {ready && ready.images !== "kept" && ready.images !== "none" && <p className="post-meta hint">Images could not be included.</p>}
    <div className="export-card-bar">
      <button type="button" className="icon-button" aria-label="Previous card" disabled={index === 0} onClick={() => setIndex(index - 1)}><Icon name="left" /></button>
      <span className="post-meta">Card {index + 1} of {posts.length}</span>
      <button type="button" className="icon-button" aria-label="Next card" disabled={index >= posts.length - 1} onClick={() => setIndex(index + 1)}><Icon name="right" /></button>
    </div>
    <div className="sheet-actions">
      <button type="button" className="sheet-action" disabled={!ready} aria-label={done ? "Save card again" : "Save card"} onClick={save}>
        <Icon name={done ? "check" : "download"} className={done ? "pop" : undefined} />
        <span className="grow">Save card</span>
        {done && <span className="post-meta">Saved</span>}
      </button>
      {index < posts.length - 1 && <button type="button" className="sheet-action" onClick={() => setIndex(index + 1)}><Icon name="right" />Next</button>}
      <button type="button" className="sheet-action" onClick={onBack}><Icon name="left" />Change format</button>
    </div>
  </>;
}

/**
 * One chat as Markdown or JSON, from Chat's long press or the conversation's Export. It reads the
 * chat from this phone's storage; nothing about the provider, and never its key, is in it.
 */
function ChatExport({ chatId }: { chatId: string }) {
  const hacklet = useHacklet();
  const { active } = useRouter();
  const { show } = useToast();
  const { chat, loading } = useChat(chatId || null);
  const { messages, loading: reading, error } = useChatMessages(chatId || null);
  const [format, setFormat] = useState<"md" | "json" | null>(null);
  const [atMs] = useState(() => Date.now());
  const [saved, setSaved] = useState<ReadonlySet<number>>(new Set());
  const limit = partBytes(saveUrlMax(hacklet.limits.messageMaxBytes));
  const built = useMemo(() => {
    if (!chat || !format) return null;
    const text = format === "md" ? chatMarkdown(chat, messages) : chatJson(chat, messages, atMs);
    return { text, parts: splitParts(text, limit) };
  }, [chat, messages, format, atMs, limit]);

  if (loading || (chat && reading)) return <span className="spinner sheet-spinner" role="status" aria-label="Loading the chat" />;
  if (!chat) return <Notice title="This chat is gone"><p>It was deleted.</p></Notice>;
  if (error) return <InlineError>Couldn't read this chat.</InlineError>;
  const userActions = hacklet.limits.userActions === true;

  if (!built) return <>
    <p className="post-meta hint">{messages.length === 1 ? "1 message" : `${messages.length.toLocaleString("en-US")} messages`}. Exports never include keys.</p>
    <h3 className="format-heading">Format</h3>
    <div className="format-cards">
      <FormatCard icon="document" label="Markdown" sub="The post, your questions and the answers" onClick={() => setFormat("md")} />
      <FormatCard icon="braces" label="Data" sub="JSON with the chat and every message" onClick={() => setFormat("json")} />
    </div>
  </>;

  const { text, parts } = built;
  const shareText = parts.length === 1 && parts[0].length <= SHARE_CHARS ? parts[0] : null;
  const bytes = parts.reduce((sum, part) => sum + byteLength(part), 0);
  const name = `chat-${chat.title || "chat"}`;
  const failed = (error: unknown, fallback: string) =>
    show({ text: actionMessage(error, error instanceof HackletError && error.message ? `${fallback} ${error.message}` : fallback) });
  // Share and save must start in the tap, with nothing awaited before them.
  const share = () => {
    if (!shareText) return;
    if (!userActions) return show({ text: "Sharing isn't available on this phone." });
    hacklet.share({ title: chat.title, text: shareText }).catch((error: unknown) => failed(error, "Couldn't share this chat."));
  };
  const save = (index: number) => {
    if (!userActions) return show({ text: "Saving files isn't available on this phone." });
    hacklet.downloads.save({ context: active, url: dataUrl(parts[index], text.mime), filename: exportFileName(name, atMs, index + 1, text.extension) }).then(() => {
      show({ text: "Saved to Downloads" });
      setSaved(all => new Set(all).add(index));
    }, (error: unknown) => failed(error, "Couldn't save this file."));
  };
  return <>
    <div className="export-summary">
      <strong>{format === "md" ? "Markdown" : "Data"}</strong>
      <span className="post-meta">{sizeLabel(bytes)}{parts.length > 1 ? ` · ${parts.length} parts` : ""}</span>
    </div>
    <div className="sheet-actions">
      {shareText !== null && <button type="button" className="sheet-action" onClick={share}><Icon name="share" />Share</button>}
      {parts.map((_, index) => {
        const done = saved.has(index);
        const label = parts.length === 1 ? "Save to Downloads" : `Save part ${index + 1} of ${parts.length}`;
        return <button key={index} type="button" className="sheet-action" aria-label={done ? `${label}, saved` : label} onClick={() => save(index)}>
          <Icon name={done ? "check" : "download"} className={done ? "pop" : undefined} />
          <span className="grow">{label}</span>
          {done && <span className="post-meta">Saved</span>}
        </button>;
      })}
      <button type="button" className="sheet-action" onClick={() => setFormat(null)}><Icon name="left" />Change format</button>
    </div>
  </>;
}
