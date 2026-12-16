import {Icon} from "../ui/Icon";
import {configured} from "./provider";
import { AddProvider } from "./Settings";
import { flushSync } from "react-dom";
import { LinkPicker } from "./Link";
import { count } from "./stats";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useHacklet, useRouter } from "hacklet/sdk/react";
import type { Lease } from "../account/boundary";
import { jobs } from "./jobs";
import { Queue } from "./Queue";
import { Ask, Recovery } from "./Ask";
import {completedHistory} from "./stream";
import { chats, type Chat, type Page, type Message } from "./chats";
import type { Attachment } from "./stream";
import { Panel } from "../sheets/Panel";
import { FeedList, position } from "../ui/FeedList";
import { blank } from "../data/feed";
import { keep, type Saved } from "../data/keep";
import { Skeleton } from "../ui/states";
import { Export } from "../screens/keep/Export";
import type { Transcript } from "./export";
import { useToast } from "../ui/feedback";

const conversations = new WeakMap<Lease, Map<string, ReturnType<typeof position>>>();
const positions = new WeakMap<Lease, ReturnType<typeof position>>();
export function ChatScreen({ lease: l, id, post }: { lease: Lease; id?: string; post?: string }) {
  const c = useHacklet(),
    { navigate, back } = useRouter(),
    db = chats(c, l),
    store = jobs(c, l),
    { show } = useToast();
  const [missing,markMissing]=useState(false);
  function providers(){void configured(c,l).then(s=>markMissing(!s.providers.some(p=>p.id!=="pangram")),()=>{});}

  const events = useSyncExternalStore(store.subscribe, store.get);
  const [rows, set] = useState<Chat[]>([]),
    [current, select] = useState<Chat>(),
    [messages, history] = useState<Message[]>([]);
  const [next, page] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(true),
    [panel, open] = useState("");
  useEffect(providers,[l,panel]);
  const [q, search] = useState(""),
    [filter, choose] = useState("All"),
    [title, name] = useState(""),
    [before, cutHistory] = useState<Message[]>(),
    [initial, write] = useState("");
  const [loadingKeep, loading] = useState(false);
  const [saved, library] = useState<Saved[]>([]),
    [attachments, attach] = useState<Attachment[]>([]),
    [exported, prepare] = useState<Transcript[]>();
  const turn = useRef(0);
  if (!positions.has(l)) positions.set(l, position());
  const memory = positions.get(l)!;
  if (!conversations.has(l)) conversations.set(l, new Map());
  const memories = conversations.get(l)!;
  if (id && !memories.has(id)) {
    if (memories.size >= 16) memories.delete(memories.keys().next().value!);
    memories.set(id, position());
  }
  const threadMemory = memories.get(id ?? "");
  const [anchor, restore] = useState(0);
  function loadSaved(){
    loading(true);
    void keep(c, l)
      .page("", "")
      .then(
        (p) => library(p.bookmarks),
        () => {
          close();
          fail("Couldn’t load Keep.");
        },
      )
      .finally(() => loading(false));
  }
  async function load(after = "") {
    const token = ++turn.current;
    wait(true);
    fail("");
    try {
      if (id) {
        const [chat, list] = await Promise.all([
          db<Chat>("/chats/" + id),
          db<Page<Message>>("/chats/" + id + "/messages?after=" + after),
        ]);
        if (token !== turn.current) return;
        select(chat);
        name(chat.title);
        attach(JSON.parse(chat.snapshot || "[]"));
        if (after && threadMemory) {
          threadMemory.top += list.items.reduce((sum, m) => sum + (threadMemory.heights.get(m.id) ?? 156), 0);
          restore((n) => n + 1);
        }
        history((old) => [...list.items.reverse(), ...(after ? old : [])]);
        page(list.next);
      } else {
        const list = await db<Page<Chat>>("/chats?" + new URLSearchParams({ after, q, post: post ?? "" }));
        if (token !== turn.current) return;
        set((old) => (after ? [...old, ...list.items] : list.items));
        page(list.next);
      }
    } catch {
      if (token === turn.current) fail("Couldn’t load chats.");
    } finally {
      if (token === turn.current) wait(false);
    }
  }
  const settled = events
    .filter((e) => !e.stop && (!id || e.chat === id))
    .map((e) => e.id)
    .join();
  useEffect(() => {
    const timer = setTimeout(() => void load(), q ? 250 : 0);
    return () => {
      clearTimeout(timer);
      turn.current++;
    };
  }, [q, id, settled]);
  const close = () => {
    open("");
    prepare(undefined);
    cutHistory(undefined);
    write("");
    if (!id) attach([]);
  };
  async function edit(remove = false) {
    if (!current) return;
    wait(true);
    try {
      await db(
        "/chats/" + id + (remove ? "?revision=" + current.revision : ""),
        remove ? "DELETE" : "PUT",
        remove
          ? undefined
          : {
              revision: current.revision,
              title,
              pinned: panel === "pin" ? !current.pinned : !!current.pinned,
            },
      );
      if (remove) {
        for(const job of store.get())if(job.chat===id)store.dismiss(job.id);
        // Unmount the confirmation and its leave guard before popping the thread.
        flushSync(close);
        back();
      } else {
        close();
        await load();
      }
    } catch {
      close();
      fail("Chat changed. Refresh before editing.");
    } finally {
      wait(false);
    }
  }
  async function exportChats() {
    wait(true);
    try {
      const out: Transcript[] = [];
      let size = 0;
      for (const item of current ? [current] : shown) {
        const chat = await db<Chat>("/chats/" + item.id);
        const all: Message[] = [];
        let cursor = "";
        do {
          const list: Page<Message> = await db("/chats/" + chat.id + "/messages?after=" + cursor);
          size += JSON.stringify(list.items).length;
          if (size > 16000000) throw Error();
          all.push(...list.items);
          cursor = list.next;
        } while (cursor);
        out.push({ chat, messages: all.reverse() });
      }
      prepare(out);
    } catch {
      fail("Couldn’t prepare export. Try one smaller chat.");
    } finally {
      wait(false);
    }
  }
  const shown = rows.filter((r) => filter === "All" || (filter === "Posts") === !!r.post);
  const active = events.find((x) => x.chat === id && x.stop);
  const header = (
    <>
      <Queue lease={l} />
      {missing && <div className="ai"><AddProvider lease={l} done={providers}/></div>}
      <div className="ai chat-tools-compact">
        <button
          className="button primary"
          onClick={() => {
            attach([]);
            open("ask");
          }}
        >
          New chat
        </button>
        <button className="row" onClick={() => open("link")}>
          Attach by link
        </button>
        <button
          className="row"
          onClick={() => navigate({ screen: "ai-settings", params: { label: "AI and integrations" } })}
        >
          AI providers
        </button>
        <button
          className="row"
          onClick={() => {
            open("saved");
            loadSaved();
          }}
        >
          Attach from Keep
        </button>
        <h2>Recents</h2>
        <input
          aria-label="Search chats"
          placeholder="Search chats"
          maxLength={64}
          value={q}
          onChange={(e) => {
            memory.top = 0;
            search(e.target.value);
          }}
        />
        <div className="keep-rail">
          {["All", "Posts", "General"].map((f) => (
            <button key={f} aria-pressed={filter === f} onClick={() => choose(f)}>
              {f}
            </button>
          ))}
          {!!shown.length && (
            <button disabled={busy} onClick={() => void exportChats()}>
              Export {shown.length} loaded
            </button>
          )}
        </div>
        {next && !shown.length && (
          <button className="row" onClick={() => void load(next)}>
            Load more
          </button>
        )}
      </div>
    </>
  );
  return (
    <>
      {error && (
        <button className="row" onClick={() => void load()}>
          {error} Retry
        </button>
      )}
      {!id ? (
        <FeedList
          label="chats"
          memory={memory}
          header={header}
          feed={{ ...blank<Chat>(), rows: shown, end: !next, empty: !busy && !shown.length }}
          busy={busy}
          refresh={() => void load()}
          more={() => void load(next)}
          reveal={() => {}}
          empty="No chats here yet"
          render={(r) => (
            <button
              className="row"
              onClick={() => navigate({ screen: "chat-thread", params: { id: r.id, label: "Chat" } })}
            >
              <span>
                {r.pinned ? "Pinned · " : ""}
                {r.title}
                <small>
                  {r.post ? "Post" : "General"} · {new Date(r.updatedAtMs).toLocaleString()}
                </small>
              </span>
            </button>
          )}
        />
      ) : current && threadMemory ? (
        <>
          <FeedList
            key={anchor}
            label="messages"
            memory={threadMemory}
            feed={{ ...blank<Message>(), rows: messages, empty: !messages.length }}
            refresh={() => void load()}
            reveal={() => {}}
            busy={busy}
            empty="No messages yet"
            header={
              <section className="ai">
                <h2>{current.title}</h2>
                <div className="keep-rail">
                  <button onClick={() => open("rename")}>Rename</button>
                  <button onClick={() => open("pin")}>{current.pinned ? "Unpin" : "Pin"}</button>
                  <button onClick={() => void exportChats()}>Export</button>
                  <button disabled={!!active} onClick={() => open("delete")}>
                    Delete
                  </button>
                </div>
                {attachments.map((p, i) => (
                  <button
                    key={i}
                    className="row qc"
                    onClick={() => navigate({ url: "/" + p.author + "/status/" + p.id, sameDocument: true })}
                  >
                    <span>
                      @{p.author} · Saved copy {p.savedAtMs && new Date(p.savedAtMs).toLocaleDateString()}
                      <small>{p.text.slice(0, 240)} · Current status unknown</small>
                    </span>
                  </button>
                ))}
                {next && (
                  <button className="row" disabled={busy} onClick={() => void load(next)}>
                    Older messages
                  </button>
                )}
              </section>
            }
            render={(m) => {
              const i = messages.indexOf(m);
              return (
                <section className={"ai turn " + m.role} key={m.id}>
                  <strong>
                    {m.role === "user" ? "You" : m.model + (m.tokens ? " · " + m.tokens + " tokens" : "")}
                  </strong>
                  <div className="ai-answer">
                    {m.text.split("```").map((s, k) => (k % 2 ? <pre key={k}>{s}</pre> : s))}
                  </div>
                  {m.role === "assistant" && (
                    <div className="keep-rail">
                      <button
                        onClick={() =>
                          void navigator.clipboard.writeText(m.text).then(
                            () => show({ text: "Copied" }),
                            () => show({ text: "Couldn’t copy" }),
                          )
                        }
                      >
                        Copy
                      </button>
                      <button
                        onClick={() =>
                          void c.share({ text: m.text }).catch(() => show({ text: "Couldn’t share" }))
                        }
                      >
                        Share
                      </button>
                      {!active && messages[i - 1]?.role === "user" && (
                        <button
                          onClick={() => {
                            cutHistory(messages.slice(0,i-1));
                            write(messages[i - 1].text);
                            open("ask");
                          }}
                        >
                          Regenerate
                        </button>
                      )}
                    </div>
                  )}
                </section>
              );
            }}
          />
          <section className="ai chat-foot">
            {active ? (
              <>
                <p className="ai-answer">{active.text || active.status}</p>
                <button className="row" onClick={active.stop}>
                  Stop
                </button>
              </>
            ) : (
              <button className="button primary" onClick={() => open("ask")}>
                Ask a follow-up
              </button>
            )}
          </section>
        </>
      ) : busy ? (
        <Skeleton retry={()=>void load()} label="Loading chat" />
      ) : null}
      {panel === "ask" && (
        <Ask
          lease={l}
          posts={attachments}
          post={current?.post || attachments[0]?.id}
          chat={id}
          history={completedHistory(before ?? messages).slice(-20)}
          initial={initial}
          close={close}
        />
      )}
      {panel === "link" && (
        <LinkPicker
          lease={l}
          close={close}
          done={(posts) => {
            attach(posts);
            open("ask");
          }}
        />
      )}
      {panel === "saved" && (
        <Panel title="Attach from Keep" kind="sheet" close={close}>
          <h2>Choose up to 10 saved posts</h2>
          <button className="button primary" disabled={!attachments.length} onClick={() => open("ask")}>
            Continue · {attachments.length}
          </button>
          {loadingKeep ? <Skeleton retry={loadSaved} label="Loading Keep" /> : !saved.length && <p>No saved posts loaded</p>}
          {saved.map((s) => {
            const on = attachments.some((p) => p.id === s.itemId);
            return (
              <button
                className="row"
                key={s.itemId}
                aria-pressed={on}
                disabled={!on && attachments.length >= 10}
                onClick={() =>
                  attach(
                    on
                      ? attachments.filter((p) => p.id !== s.itemId)
                      : [
                          ...attachments,
                          {
                            id: s.itemId,
                            url: s.url,
                            author: s.snapshot.handle,
                            time: s.snapshot.created,
                            text: s.snapshot.text,
                          },
                        ],
                  )
                }
              >
                {on && <Icon name="check" size={16}/>}
                {s.snapshot.text.slice(0, 100)}
              </button>
            );
          })}
          <button className="row" onClick={close}>
            Close
          </button>
        </Panel>
      )}
      {["delete", "rename", "pin"].includes(panel) && (
        <Panel title="Change chat" kind="dialog" close={close}>
          <div className="ai">
            <h2>
              {panel === "delete"
                ? "Delete this chat and its messages?"
                : panel === "rename"
                  ? "Rename chat"
                  : "Change pinned status?"}
            </h2>
            {panel === "rename" && (
              <input
                aria-label="Title"
                value={title}
                maxLength={100}
                onChange={(e) => name(e.target.value)}
              />
            )}
            <button
              className="row"
              disabled={busy || !title.trim()}
              onClick={() => void edit(panel === "delete")}
            >
              {panel === "delete" ? "Delete" : "Save"}
            </button>
            <button className="row" onClick={close}>
              Cancel
            </button>
          </div>
        </Panel>
      )}
      {exported && <Export rows={[]} folders={[]} chats={exported} lease={l} close={close} />}
    </>
  );
}
export function Pill({ lease }: { lease: Lease }) {
  const c = useHacklet(),
    store = jobs(c, lease),
    items = useSyncExternalStore(store.subscribe, store.get);
  const [expanded, show] = useState(""),
    { navigate } = useRouter(),
    start = useRef(0);
  const row = expanded ? items.find((x) => x.id === expanded) : items[0];
  if (!row) return null;
  const dismiss = () => {
    show("");
    store.dismiss(row.id);
  };
  return (
    <>
      <button
        className="answer-pill"
        onTouchStart={(e) => (start.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (Math.abs(e.changedTouches[0].clientX - start.current) > 60) dismiss();
        }}
        onClick={() => {
          if (row.status === "Ready") count(c, lease, "opened");
          show(row.id);
        }}
      >
        {items.length > 1 ? items.length + " · " : ""}
        {row.status === "Ready" ? <><Icon name="dot" size={12}/> {row.text.slice(0, 30)}</> : row.status}
      </button>
      {expanded && (
        <Panel title="Answer" kind="sheet" close={() => show("")}>
          <div className="ai">
            <h2>{row.status}</h2>
            <div className="ai-answer">{row.text}</div>
            <Recovery lease={lease} row={row}/>
            {!row.recovery && !row.stop && !["Ready", "Stopped"].includes(row.status) && (
              <button
                className="row"
                onClick={() => {
                  show("");
                  navigate({ screen: "ai-settings", params: { label: "AI and integrations" }, skipGuard: true });
                }}
              >
                Check provider settings
              </button>
            )}
            {row.stop && (
              <button className="row" onClick={row.stop}>
                Stop
              </button>
            )}
            <button
              className="row"
              onClick={() => {
                dismiss();
                navigate(
                  row.status === "Ready"
                    ? { screen: "chat-thread", params: { id: row.chat, label: "Chat" }, skipGuard: true }
                    : { screen: "chat", skipGuard: true },
                );
              }}
            >
              Open Chat
            </button>
            <button className="row" onClick={dismiss}>
              Dismiss
            </button>
          </div>
        </Panel>
      )}
    </>
  );
}
