import { memo, useCallback, useDeferredValue, useId, useMemo, useState } from "react";
import { ScrollMemory, useRecords, useRouter, VirtualList, type CurrentScreen } from "@nirvanacp/sdk/react";
import { deleteChat, pinChat, renameChat, useChat, useLiveAnswer, validChat, type StoredChat } from "../ai/asks";
import { InlineError } from "../components/states";
import { shortTime } from "../components/bookmarks";
import { useBusy, useToast } from "../ui/feedback";
import { TopBar } from "../ui/frame";
import { Icon } from "../ui/icons";
import { useLongPress } from "../ui/press";
import { Confirm, rememberOpener, Sheet } from "../ui/sheet";
import { Notice } from "../ui/states";

type Filter = "all" | "posts" | "general";
const FILTERS: { id: Filter; label: string }[] = [{ id: "all", label: "All" }, { id: "posts", label: "Posts" }, { id: "general", label: "General" }];
/** Past this many rows the list draws only what is on screen. */
const VIRTUAL_FROM = 50;

/**
 * The Chat tab: recent chats, pinned first, then newest. Search looks in titles, the post's author
 * and text, and the start of the last answer. A tap opens the chat; a long press opens its sheet
 * (Rename, Pin, Export, Delete). The compose button starts a general chat.
 */
export function ChatScreen(_: { screen: CurrentScreen }) {
  const { navigate } = useRouter();
  const records = useRecords<StoredChat>("chats");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const search = useDeferredValue(query.trim().toLowerCase());
  const field = useId();

  const chats = useMemo(() => records.records.flatMap(record => validChat(record.value) ? [record.value] : [])
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAtMs - a.updatedAtMs), [records.records]);
  const shown = useMemo(() => chats.filter(chat => {
    if (filter === "posts" && !chat.post) return false;
    if (filter === "general" && chat.post) return false;
    if (!search) return true;
    const words = [chat.title, chat.post?.handle ?? "", chat.post?.name ?? "", chat.post?.text ?? "", chat.lastAnswer ?? ""].join("\n").toLowerCase();
    return words.includes(search);
  }), [chats, filter, search]);
  const byId = useMemo(() => new Map(shown.map(chat => [chat.id, chat])), [shown]);

  const open = useCallback((id: string) => navigate({ screen: "conversation", params: { id } }), [navigate]);
  const hold = useCallback((id: string, row: HTMLElement) => { rememberOpener(row); navigate({ screen: "chatmenu", params: { id } }); }, [navigate]);
  const renderItem = useCallback((id: string) => {
    const chat = byId.get(id);
    return chat ? <ChatRow chat={chat} onOpen={open} onHold={hold} /> : null;
  }, [byId, open, hold]);
  const compose = () => { rememberOpener(); navigate({ screen: "ask" }); };

  return <>
    <TopBar title="Chat" large actions={<button type="button" className="icon-button" aria-label="New chat" onClick={compose}><Icon name="edit" /></button>} />
    <ScrollMemory className="screen chat-screen">
      {records.loading ? <span className="spinner sheet-spinner" role="status" aria-label="Loading chats" />
        : records.error != null ? <InlineError>Couldn't read your chats.</InlineError>
        : chats.length === 0 ? <Notice title="No chats yet">
          <p>Ask about any post from its private row, or start a chat here.</p>
          <div className="row-buttons">
            <button type="button" className="button primary" onClick={compose}>New chat</button>
            <button type="button" className="button secondary" onClick={() => navigate({ screen: "settings", params: { section: "assistant" } })}>Providers</button>
          </div>
        </Notice>
        : <>
          <div className="chat-tools">
            <label className="visually-hidden" htmlFor={field}>Search chats</label>
            <input id={field} className="input" type="search" value={query} placeholder="Search chats" autoComplete="off" onChange={event => setQuery(event.target.value)} />
            <div className="chips" role="group" aria-label="Show">
              {FILTERS.map(option => <button key={option.id} type="button" className="chip" aria-pressed={filter === option.id} onClick={() => setFilter(option.id)}>{option.label}</button>)}
            </div>
          </div>
          {shown.length === 0 ? <p className="list-end">No chats match.</p>
            : shown.length > VIRTUAL_FROM
              ? <VirtualList id={`chats:${filter}:${search}`} className="chat-list virtual" keys={shown.map(chat => chat.id)} estimateHeight={86} renderItem={renderItem} recycle />
              : <div className="chat-list">{shown.map(chat => <ChatRow key={chat.id} chat={chat} onOpen={open} onHold={hold} />)}</div>}
        </>}
    </ScrollMemory>
  </>;
}

const ChatRow = memo(function ChatRow({ chat, onOpen, onHold }: { chat: StoredChat; onOpen(id: string): void; onHold(id: string, row: HTMLElement): void }) {
  // Each chat with an answer under way says so, however many run at once.
  const thinking = useLiveAnswer(chat.id) !== null;
  const hold = useLongPress(target => onHold(chat.id, target), true, chat.id);
  const sub = thinking ? "Thinking…" : chat.lastAnswer || (chat.post ? `@${chat.post.handle}: ${chat.post.text}` : "");
  return <button type="button" className="chat-row" aria-description="Hold for chat options" onClick={() => onOpen(chat.id)} {...hold}>
    <span className="chat-row-icon" aria-hidden="true"><Icon name={chat.post ? "sparkle" : "reply"} /></span>
    <span className="chat-row-text">
      <span className="chat-row-title">{chat.pinned && <Icon name="pin" className="chat-pin" />}<strong>{chat.title || "Chat"}</strong></span>
      {sub && <span className="chat-row-sub">{sub}</span>}
    </span>
    <time className="chat-row-time" dateTime={new Date(chat.updatedAtMs).toISOString()}>{shortTime(new Date(chat.updatedAtMs).toISOString())}</time>
  </button>;
});

/** A chat's options, from a long press in Chat: Rename, Pin, Export and Delete. */
export function ChatMenuScreen({ screen }: { screen: CurrentScreen }) {
  const { back, navigate } = useRouter();
  const { show } = useToast();
  const id = screen.params.id ?? "";
  const { chat, loading } = useChat(id || null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, run] = useBusy();
  const field = useId();

  const act = (work: () => Promise<void>, done: string, failed: string) => run(async () => {
    setMessage("");
    try {
      await work();
      show({ text: done });
      back();
    } catch {
      setMessage(failed);
    }
  });

  return <Sheet title={chat?.title || "Chat"}>
    {loading ? <span className="spinner sheet-spinner" role="status" aria-label="Loading" />
      : !chat ? <Notice title="This chat is gone"><p>It was deleted.</p></Notice>
      : renaming !== null ? <div className="provider-form">
        <label className="field" htmlFor={field}><span>Name</span>
          <input id={field} className="input" value={renaming} maxLength={60} autoComplete="off" onChange={event => setRenaming(event.target.value)} />
        </label>
        <div className="confirm-buttons">
          <button type="button" className="button secondary" disabled={busy} onClick={() => setRenaming(null)}>Cancel</button>
          <button type="button" className="button primary" disabled={busy || !renaming.trim()} aria-busy={busy}
            onClick={() => void act(() => renameChat(id, renaming), "Chat renamed", "Couldn't rename the chat. Try again.")}>Save</button>
        </div>
      </div>
      : deleting ? <Confirm text="Delete this chat? Its messages are deleted from this phone." confirm="Delete" busy={busy}
        onCancel={() => setDeleting(false)} onConfirm={() => void act(() => deleteChat(id), "Chat deleted", "Couldn't delete the chat. Try again.")} />
      : <div className="sheet-actions">
        <button type="button" className="sheet-action" onClick={() => setRenaming(chat.title)}><Icon name="edit" />Rename</button>
        <button type="button" className="sheet-action" disabled={busy}
          onClick={() => void act(() => pinChat(id, !chat.pinned), chat.pinned ? "Chat unpinned" : "Chat pinned", "Couldn't change the chat. Try again.")}>
          <Icon name="pin" />{chat.pinned ? "Unpin" : "Pin"}</button>
        <button type="button" className="sheet-action" onClick={() => navigate({ screen: "export", params: { source: "chat", chatId: id }, mode: "replace" })}><Icon name="download" />Export</button>
        <button type="button" className="sheet-action danger" onClick={() => setDeleting(true)}><Icon name="trash" />Delete</button>
      </div>}
    {message && <InlineError>{message}</InlineError>}
  </Sheet>;
}
