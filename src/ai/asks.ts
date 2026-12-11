/**
 * The ask manager: a module-level store, not React state, so a request outlives the screen that
 * started it. It writes chats and messages to applet storage, runs at most three requests at
 * once, and tells the pill and the open conversation what is streaming.
 *
 * Nothing starts at launch. A request starts only from a tap (Ask, a follow-up, Regenerate, Try
 * again) or, on `useAppResume`, to retry once an answer that a background stop cut off.
 */
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Hacklet, StorageBatch, StoredDocument } from "@nirvanacp/sdk";
import type { ChatDoc, ChatMessage, PostRef } from "../export";
import { isObject, type PostView } from "../model";
import type { Post } from "../shared/types.ts";
import { viewOf } from "../snapshot";
import { firstTurn } from "./prompt";
import { clientFor, isAbort, ProviderError, setProviderDebug, validProvider, type ChatTurn, type Provider, type Usage } from "./providers";

/** A stored message. The first user message of a chat about a post keeps the quoted material in `context`. */
export interface StoredMessage extends ChatMessage {
  context?: string;
  usage?: Usage;
  /** An answer asked of another provider this once; the chat keeps its own. */
  providerId?: string;
}

/** A stored chat; `lastAnswer` is the start of the newest answer, for the Chat list. */
export interface StoredChat extends ChatDoc { lastAnswer?: string }

export const CHAT_LIMIT = 200;
const RUNNING_MAX = 3;
const WRITE_MS = 1000;
const TEXT_CHARS = 24_000;
/** A document is at most 32 KiB of JSON; text past this many UTF-8 bytes is cut too. */
const TEXT_BYTES = 26_000;
const CONTEXT_BYTES = 20_000;
const TITLE_CHARS = 60;
const CUT_LINE = "[Cut to fit storage]";
const RESUME_WINDOW_MS = 30 * 60_000;

const encoder = new TextEncoder();

/** `text` within `chars` characters and `bytes` UTF-8 bytes, cut on a character. */
function within(text: string, chars: number, bytes: number): { text: string; cut: boolean } {
  let chars0 = [...text];
  let cut = false;
  if (chars0.length > chars) { chars0 = chars0.slice(0, chars); cut = true; }
  let out = chars0.join("");
  while (encoder.encode(out).length > bytes) {
    chars0 = chars0.slice(0, Math.floor(chars0.length * .9));
    out = chars0.join("");
    cut = true;
  }
  return { text: out, cut };
}

/** An answer as stored: cut at 24 000 characters with a final line saying so. */
export function storedText(text: string): string {
  const { text: kept, cut } = within(text, TEXT_CHARS, TEXT_BYTES);
  return cut ? `${kept}\n\n${CUT_LINE}` : kept;
}

export const messageKey = (chatId: string, seq: number) => `${chatId}:${String(seq).padStart(5, "0")}`;
export const titleOf = (question: string) => {
  const line = question.replace(/\s+/gu, " ").trim();
  const chars = [...line];
  return chars.length > TITLE_CHARS ? `${chars.slice(0, TITLE_CHARS).join("").trimEnd()}…` : line || "Chat";
};

export function validChat(value: unknown): value is StoredChat {
  return isObject(value) && typeof value.id === "string" && typeof value.title === "string" && typeof value.providerId === "string"
    && typeof value.model === "string" && typeof value.messageCount === "number" && typeof value.pinned === "boolean"
    && typeof value.createdAtMs === "number" && typeof value.updatedAtMs === "number"
    && (value.post === null || (isObject(value.post) && typeof value.post.postId === "string" && typeof value.post.text === "string"));
}

export function validMessage(value: unknown): value is StoredMessage {
  return isObject(value) && typeof value.chatId === "string" && typeof value.seq === "number" && (value.role === "user" || value.role === "assistant")
    && typeof value.text === "string" && ["done", "streaming", "stopped", "failed"].includes(value.state as string)
    && typeof value.error === "string" && typeof value.model === "string" && typeof value.atMs === "number";
}

// ---- The Hacklet client ---------------------------------------------------------------------

let hacklet: Hacklet | null = null;

/** Called once by the shell: keeps the client for storage and debug lines. It starts nothing. */
export function attachAsks(client: Hacklet) {
  hacklet = client;
  setProviderDebug((ev, d) => client.debug(ev, d));
}

function client(): Hacklet {
  if (!hacklet) throw new Error("The ask manager is not attached");
  return hacklet;
}

const commit = (batch: StorageBatch) => client().storage.commit(batch);

export async function getProvider(id: string): Promise<Provider | null> {
  if (!id) return null;
  const { document } = await client().storage.get("providers", id);
  return document && validProvider(document.value) ? document.value : null;
}

export async function getChat(id: string): Promise<StoredDocument<StoredChat> | null> {
  const { document } = await client().storage.get<StoredChat>("chats", id);
  return document && validChat(document.value) ? document : null;
}

/** Every message of a chat in order, read in pages by its key prefix. */
export async function listMessages(chatId: string): Promise<StoredMessage[]> {
  return (await messageDocuments(chatId)).map(entry => entry.value);
}

/** The stored documents of a chat's messages in order, with the revisions a write checks. */
async function messageDocuments(chatId: string): Promise<StoredDocument<StoredMessage>[]> {
  const prefix = `${chatId}:`;
  const all: StoredDocument<StoredMessage>[] = [];
  let after: string | null = prefix;
  while (after) {
    const page: { entries: StoredDocument<unknown>[]; nextAfterKey: string | null } = await client().storage.list("messages", { afterKey: after, limit: 100 });
    let ended = false;
    for (const entry of page.entries) {
      if (!entry.key.startsWith(prefix)) { ended = true; break; }
      if (validMessage(entry.value)) all.push(entry as StoredDocument<StoredMessage>);
    }
    after = ended ? null : page.nextAfterKey;
  }
  return all.sort((a, b) => a.value.seq - b.value.seq);
}

async function listChats(): Promise<StoredDocument<StoredChat>[]> {
  const all: StoredDocument<StoredChat>[] = [];
  let after: string | undefined;
  do {
    const page: { entries: StoredDocument<StoredChat>[]; nextAfterKey: string | null } = await client().storage.list<StoredChat>("chats", { afterKey: after, limit: 100 });
    all.push(...page.entries.filter(entry => validChat(entry.value)));
    after = page.nextAfterKey ?? undefined;
  } while (after);
  return all;
}

/** Changes a chat with a revision check; on a conflict it reads the chat again and tries once more. */
async function changeChat(chatId: string, change: (chat: StoredChat) => StoredChat): Promise<void> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const found = await getChat(chatId);
    if (!found) return;
    try {
      await commit({ checks: [{ collection: "chats", key: chatId, expectedRevision: found.revision }], puts: [{ collection: "chats", key: chatId, value: change(found.value) }] });
      return;
    } catch (error) {
      if ((error as { code?: string } | null)?.code !== "CONFLICT" || attempt) throw error;
    }
  }
}

// ---- Live state -----------------------------------------------------------------------------

export interface LiveAnswer { chatId: string; seq: number; text: string; state: "waiting" | "streaming" }
export interface Pill { state: "thinking" | "ready" | "failed"; chatId: string; preview: string; waiting: number }

interface Job {
  chatId: string;
  seq: number;
  model: string;
  /** Another provider than the chat's, for this answer only. */
  providerId?: string;
  /** True for the one retry after a background stop: a second failure is final. */
  retry: boolean;
  controller: AbortController;
  /** Settles once the request has ended and its final writes are done. */
  done?: Promise<void>;
}

const live = new Map<string, LiveAnswer>();
const queue: Job[] = [];
const running = new Map<string, Job>();
/** Answers a background stop cut off, by message key, retried once on resume. */
const retried = new Set<string>();
/** Chats whose Stop came after the tap but before their request was queued: they are not queued. */
const cancelled = new Set<string>();
let pill: Pill | null = null;

let snapshot: { live: ReadonlyMap<string, LiveAnswer>; pill: Pill | null } = { live: new Map(live), pill };
const listeners = new Set<() => void>();
let frame = 0;
function notify() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    snapshot = { live: new Map(live), pill };
    for (const listener of [...listeners]) listener();
  });
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** The live answer of a chat, while one is waiting or streaming. */
export const useLiveAnswer = (chatId: string | null) => useSyncExternalStore(subscribe, () => chatId ? snapshot.live.get(chatId) ?? null : null);
/** The pill's state, or null when it is dismissed. */
export const usePill = () => useSyncExternalStore(subscribe, () => snapshot.pill);
export const isBusy = (chatId: string) => live.has(chatId);

const waitingCount = () => queue.length;

function setPill(next: Pill | null) { pill = next; notify(); }
export function dismissPill() { setPill(null); }

/** The first words of an answer, for the pill. */
const previewOf = (text: string) => {
  const line = text.replace(/\s+/gu, " ").trim();
  return line.length > 24 ? `${line.slice(0, 23).trimEnd()}…` : line;
};

// ---- Running requests -----------------------------------------------------------------------

function pump() {
  while (running.size < RUNNING_MAX && queue.length) {
    const job = queue.shift()!;
    running.set(job.chatId, job);
    job.done = run(job);
  }
  if (pill?.state === "thinking") setPill({ ...pill, waiting: waitingCount() });
}

function enqueue(chatId: string, seq: number, model: string, retry = false, providerId?: string) {
  if (cancelled.delete(chatId)) {
    // Stop was tapped while the chat was being written: the answer stays stopped, nothing is sent.
    live.delete(chatId);
    void writeAnswer(chatId, seq, { state: "stopped" }).catch(() => undefined);
    if (pill?.chatId === chatId) setPill(null);
    notify();
    return;
  }
  const job: Job = { chatId, seq, model, providerId, retry, controller: new AbortController() };
  live.set(chatId, { chatId, seq, text: "", state: "waiting" });
  queue.push(job);
  setPill({ state: "thinking", chatId, preview: "", waiting: 0 });
  pump();
}

/** The turns to send for the answer at `seq`: every earlier message with text, the first with its material. */
function turnsBefore(messages: StoredMessage[], seq: number): ChatTurn[] {
  const turns: ChatTurn[] = [];
  for (const message of messages) {
    if (message.seq >= seq) break;
    if (message.role === "assistant" && (!message.text || message.state === "failed")) continue;
    const text = message.seq === 0 && message.context ? firstTurn(message.context, message.text) : message.text;
    const last = turns[turns.length - 1];
    // Providers want turns that alternate: two in a row of one role are joined.
    if (last && last.role === message.role) last.text += `\n\n${text}`;
    else turns.push({ role: message.role, text });
  }
  return turns;
}

async function writeAnswer(chatId: string, seq: number, value: Partial<StoredMessage>) {
  const key = messageKey(chatId, seq);
  const { document } = await client().storage.get<StoredMessage>("messages", key);
  if (!document || !validMessage(document.value)) return;
  // The manager is the only writer of an answer while it runs, so the revision just read still holds.
  await commit({
    checks: [{ collection: "messages", key, expectedRevision: document.revision }],
    puts: [{ collection: "messages", key, value: { ...document.value, ...value } }],
  });
}

async function run(job: Job) {
  const { chatId, seq } = job;
  const answer: LiveAnswer = { chatId, seq, text: "", state: "streaming" };
  live.set(chatId, answer);
  notify();
  let text = "";
  let lastWrite = performance.now();
  let writing: Promise<unknown> = Promise.resolve();
  let hiddenDuring = document.visibilityState === "hidden";
  const onHide = () => { if (document.visibilityState === "hidden") hiddenDuring = true; };
  document.addEventListener("visibilitychange", onHide);
  const save = (value: Partial<StoredMessage>) => {
    writing = writing.then(() => writeAnswer(chatId, seq, value)).catch(() => undefined);
    return writing;
  };
  let final: Partial<StoredMessage>;
  let usage: Usage = null;
  try {
    const chat = await getChat(chatId);
    const provider = chat ? await getProvider(job.providerId ?? chat.value.providerId) : null;
    if (!chat || !provider) throw new ProviderError("Provider removed. Choose another provider to continue", 0);
    const messages = await listMessages(chatId);
    const system = provider.systemPrompt.trim();
    const result = await clientFor(provider).send({ model: job.model, system, turns: turnsBefore(messages, seq) }, {
      signal: job.controller.signal,
      onText(delta) {
        text += delta;
        answer.text = text;
        notify();
        if (performance.now() - lastWrite >= WRITE_MS) {
          lastWrite = performance.now();
          void save({ text: storedText(text), state: "streaming" });
        }
      },
    });
    usage = result.usage;
    // An answer the provider ended at its length limit is kept, marked as cut, with Try again.
    final = result.cut
      ? { text: storedText(text), state: "failed", error: result.cut, usage, model: job.model }
      : { text: storedText(text), state: "done", error: "", usage, model: job.model };
  } catch (error) {
    if (isAbort(error)) final = { text: storedText(text), state: "stopped", error: "" };
    else {
      const message = error instanceof ProviderError ? error.message : "Something went wrong";
      const unreachable = error instanceof ProviderError && error.status === 0 && message !== "Provider removed. Choose another provider to continue";
      // A request the phone cut off in the background is kept, still streaming, for one retry on resume.
      if (unreachable && hiddenDuring && !job.retry) final = { text: storedText(text), state: "streaming", error: "" };
      else final = { text: storedText(text), state: "failed", error: message };
    }
  }
  document.removeEventListener("visibilitychange", onHide);
  await save(final);
  running.delete(chatId);
  live.delete(chatId);
  if (final.state !== "streaming") {
    const preview = (final.text ?? "").slice(0, 200);
    await changeChat(chatId, chat => ({ ...chat, updatedAtMs: Date.now(), ...(preview && final.state !== "failed" ? { lastAnswer: preview } : {}) })).catch(() => undefined);
  }
  client().debug("ask.done", { state: final.state ?? "", chars: text.length, tokens: usage?.outputTokens ?? 0 });
  if (pill?.chatId === chatId) {
    setPill(final.state === "failed" ? { state: "failed", chatId, preview: final.error ?? "", waiting: waitingCount() }
      : final.state === "done" ? { state: "ready", chatId, preview: previewOf(text), waiting: waitingCount() }
      : final.state === "stopped" ? null : pill);
  }
  notify();
  pump();
}

// ---- Asking ---------------------------------------------------------------------------------

/** Makes room for a new chat: the 201st deletes the oldest unpinned chat and its messages. */
async function makeRoom() {
  const chats = await listChats();
  if (chats.length < CHAT_LIMIT) return;
  const oldest = chats.filter(chat => !chat.value.pinned && !live.has(chat.key))
    .sort((a, b) => a.value.updatedAtMs - b.value.updatedAtMs)
    .slice(0, chats.length - CHAT_LIMIT + 1);
  for (const chat of oldest) await deleteChat(chat.key);
}

export interface AskInput {
  post: PostRef | null;
  /** The quoted material for a post, or "" for a general chat. */
  material: string;
  question: string;
  providerId: string;
  model: string;
}

/** Starts a chat and its first answer; returns the chat id at once. */
export function ask(input: AskInput): string {
  const chatId = crypto.randomUUID();
  const now = Date.now();
  live.set(chatId, { chatId, seq: 1, text: "", state: "waiting" });
  setPill({ state: "thinking", chatId, preview: "", waiting: waitingCount() });
  const question = within(input.question.trim(), 4000, 12_000).text;
  const chat: StoredChat = {
    id: chatId, title: titleOf(question), providerId: input.providerId, model: input.model, post: input.post,
    messageCount: 2, pinned: false, createdAtMs: now, updatedAtMs: now,
  };
  const user: StoredMessage = { chatId, seq: 0, role: "user", text: question, state: "done", error: "", model: "", atMs: now };
  if (input.material) user.context = within(input.material, 12_000, CONTEXT_BYTES).text;
  const assistant: StoredMessage = { chatId, seq: 1, role: "assistant", text: "", state: "streaming", error: "", model: input.model, atMs: now };
  void (async () => {
    try {
      await makeRoom();
      await commit({
        checks: [
          { collection: "chats", key: chatId, expectedRevision: null },
          { collection: "messages", key: messageKey(chatId, 0), expectedRevision: null },
          { collection: "messages", key: messageKey(chatId, 1), expectedRevision: null },
        ],
        puts: [
          { collection: "chats", key: chatId, value: chat },
          { collection: "messages", key: messageKey(chatId, 0), value: user },
          { collection: "messages", key: messageKey(chatId, 1), value: assistant },
        ],
      });
      enqueue(chatId, 1, input.model);
    } catch (error) {
      client().debug("ask.save", { outcome: "failed", code: (error as { code?: string } | null)?.code ?? "UNKNOWN", message: error instanceof Error ? error.message.slice(0, 200) : "" });
      live.delete(chatId);
      cancelled.delete(chatId);
      setPill({ state: "failed", chatId: "", preview: "Couldn't save the chat", waiting: waitingCount() });
    }
  })();
  return chatId;
}

/** A follow-up question; `provider` switches the chat to another provider first (its own was removed). */
export async function followUp(chatId: string, text: string, provider?: { providerId: string; model: string }): Promise<void> {
  if (live.has(chatId)) return;
  const question = within(text.trim(), 4000, 12_000).text;
  if (!question) return;
  const found = await getChat(chatId);
  if (!found) return;
  const messages = await listMessages(chatId);
  const seq = messages.length ? messages[messages.length - 1].seq + 1 : 0;
  const now = Date.now();
  const model = provider?.model ?? found.value.model;
  live.set(chatId, { chatId, seq: seq + 1, text: "", state: "waiting" });
  notify();
  try {
    await commit({
      checks: [
        { collection: "chats", key: chatId, expectedRevision: found.revision },
        { collection: "messages", key: messageKey(chatId, seq), expectedRevision: null },
        { collection: "messages", key: messageKey(chatId, seq + 1), expectedRevision: null },
      ],
      puts: [
        { collection: "chats", key: chatId, value: { ...found.value, ...(provider ?? {}), messageCount: seq + 2, updatedAtMs: now } },
        { collection: "messages", key: messageKey(chatId, seq), value: { chatId, seq, role: "user", text: question, state: "done", error: "", model: "", atMs: now } satisfies StoredMessage },
        { collection: "messages", key: messageKey(chatId, seq + 1), value: { chatId, seq: seq + 1, role: "assistant", text: "", state: "streaming", error: "", model, atMs: now } satisfies StoredMessage },
      ],
    });
  } catch (error) {
    live.delete(chatId);
    cancelled.delete(chatId);
    notify();
    throw error;
  }
  enqueue(chatId, seq + 1, model);
}

/**
 * Asks for the last answer again, replacing it; also the Try again of a failed answer. `provider`
 * switches the chat to another provider first, or with `once` asks it for this answer only.
 */
export async function regenerate(chatId: string, provider?: { providerId: string; model: string }, once = false): Promise<void> {
  if (live.has(chatId)) return;
  const messages = await messageDocuments(chatId);
  const lastDocument = messages[messages.length - 1];
  const last = lastDocument?.value;
  if (!last || last.role !== "assistant") return;
  const lastRevision = lastDocument.revision;
  if (provider && !once) await changeChat(chatId, chat => ({ ...chat, ...provider }));
  const chat = await getChat(chatId);
  const model = once && provider ? provider.model : chat?.value.model ?? last.model;
  const providerId = once ? provider?.providerId : undefined;
  // An earlier answer's own provider is not kept: this one goes where `providerId` says.
  const { providerId: _earlier, ...previous } = last;
  live.set(chatId, { chatId, seq: last.seq, text: "", state: "waiting" });
  notify();
  try {
    await commit({
      checks: [{ collection: "messages", key: messageKey(chatId, last.seq), expectedRevision: lastRevision }],
      puts: [{ collection: "messages", key: messageKey(chatId, last.seq), value: { ...previous, text: "", state: "streaming", error: "", model, usage: null, ...(providerId ? { providerId } : {}), atMs: Date.now() } }],
    });
  } catch (error) {
    live.delete(chatId);
    cancelled.delete(chatId);
    notify();
    throw error;
  }
  enqueue(chatId, last.seq, model, false, providerId);
}

/**
 * Stops a chat's answer: a waiting one leaves the queue, a running one keeps what came, and one
 * still being written is not queued. Settles once the answer's last write is done.
 */
export function stop(chatId: string): Promise<void> {
  const waiting = queue.findIndex(job => job.chatId === chatId);
  if (waiting >= 0) {
    const [job] = queue.splice(waiting, 1);
    live.delete(chatId);
    const written = writeAnswer(chatId, job.seq, { state: "stopped" }).catch(() => undefined);
    if (pill?.chatId === chatId) setPill(null);
    notify();
    return written;
  }
  const job = running.get(chatId);
  if (job) {
    job.controller.abort();
    return job.done ?? Promise.resolve();
  }
  if (live.has(chatId)) cancelled.add(chatId);
  return Promise.resolve();
}

/**
 * On resume: an answer still `streaming` in storage with no live request was cut off in the
 * background. Each is asked again once; a second failure leaves it failed with Try again. Only
 * chats changed in the last half hour are looked at, so nothing runs for old chats.
 */
export async function resumeCutOff(): Promise<void> {
  if (!hacklet) return;
  const since = Date.now() - RESUME_WINDOW_MS;
  const chats = (await listChats()).filter(chat => chat.value.updatedAtMs >= since && !live.has(chat.key));
  for (const chat of chats) {
    const messages = await listMessages(chat.key);
    const last = messages[messages.length - 1];
    if (!last || last.role !== "assistant" || last.state !== "streaming" || live.has(chat.key)) continue;
    const key = messageKey(chat.key, last.seq);
    if (retried.has(key)) {
      await writeAnswer(chat.key, last.seq, { state: "failed", error: "The answer was cut off" });
      continue;
    }
    retried.add(key);
    client().debug("ask.resume", { retry: 1 });
    enqueue(chat.key, last.seq, last.model || chat.value.model, true, last.providerId);
  }
}

/** Is this stored answer cut off: still `streaming` with no live request? */
export const cutOff = (message: StoredMessage) => message.role === "assistant" && message.state === "streaming" && !live.has(message.chatId);

// ---- Chats ----------------------------------------------------------------------------------

export async function deleteChat(chatId: string): Promise<void> {
  // The answer's own last writes go first, so the revisions read below still hold.
  await stop(chatId);
  const chat = await client().storage.get("chats", chatId);
  const messages = await messageDocuments(chatId);
  const keys = [
    ...messages.map(entry => ({ collection: "messages", key: entry.key, expectedRevision: entry.revision })),
    ...(chat.document ? [{ collection: "chats", key: chatId, expectedRevision: chat.document.revision }] : []),
  ];
  // A batch stays small: a long chat is deleted in pieces, the chat document last, so a failed
  // piece leaves the chat in the list to delete again.
  for (let start = 0; start < keys.length; start += 50) {
    const part = keys.slice(start, start + 50);
    await commit({ checks: part, deletes: part.map(({ collection, key }) => ({ collection, key })) });
  }
  if (pill?.chatId === chatId) setPill(null);
}

export const renameChat = (chatId: string, title: string) => changeChat(chatId, chat => ({ ...chat, title: titleOf(title) }));
export const pinChat = (chatId: string, pinned: boolean) => changeChat(chatId, chat => ({ ...chat, pinned }));

/**
 * A chat's messages, read when the screen opens and again after each stored change to them. The
 * live answer is laid over its message by the screen.
 */
export function useChatMessages(chatId: string | null): { messages: StoredMessage[]; loading: boolean; error: boolean } {
  const [state, setState] = useState<{ chatId: string | null; messages: StoredMessage[]; loading: boolean; error: boolean }>({ chatId, messages: [], loading: true, error: false });
  useEffect(() => {
    if (!chatId || !hacklet) return;
    let current = true;
    let reading = false;
    let again = false;
    const read = () => {
      if (reading) { again = true; return; }
      reading = true;
      listMessages(chatId).then(messages => {
        if (current) setState({ chatId, messages, loading: false, error: false });
      }, () => {
        if (current) setState(previous => ({ ...previous, chatId, loading: false, error: true }));
      }).finally(() => {
        reading = false;
        if (again && current) { again = false; read(); }
      });
    };
    read();
    const prefix = `${chatId}:`;
    const off = hacklet.storage.onChanged(change => {
      if (change.changes.some(entry => entry.collection === "messages" && entry.key.startsWith(prefix))) read();
    });
    return () => { current = false; off(); };
  }, [chatId]);
  return state.chatId === chatId ? state : { messages: [], loading: true, error: false };
}

// ---- Handing a post to the composer ---------------------------------------------------------

/** What the Ask sheet needs of the opened post screen, which a route's string params can't carry. */
export interface AskDraft {
  post: PostView;
  earlier: PostView[];
  replies: PostView[];
}
type AnyPost = Post | PostView;
let draft: AskDraft | null = null;
/** Hands the post and its thread to the Ask sheet; posts read from X's responses or from its page. */
export const setAskDraft = (next: { post: AnyPost; earlier: readonly AnyPost[]; replies: readonly AnyPost[] }) => {
  draft = { post: viewOf(next.post), earlier: next.earlier.map(viewOf), replies: next.replies.map(viewOf) };
};
export const askDraft = (postId: string) => draft?.post.postId === postId ? draft : null;

/** One chat, read when the screen opens and again after each stored change to it; null once it is gone. */
export function useChat(chatId: string | null): { chat: StoredChat | null; loading: boolean } {
  const [state, setState] = useState<{ chatId: string | null; chat: StoredChat | null; loading: boolean }>({ chatId, chat: null, loading: true });
  useEffect(() => {
    if (!chatId || !hacklet) return;
    let current = true;
    const read = () => getChat(chatId).then(found => {
      if (current) setState({ chatId, chat: found?.value ?? null, loading: false });
    }, () => {
      if (current) setState(previous => ({ ...previous, chatId, loading: false }));
    });
    void read();
    const off = hacklet.storage.onChanged(change => {
      if (change.changes.some(entry => entry.collection === "chats" && entry.key === chatId)) void read();
    });
    return () => { current = false; off(); };
  }, [chatId]);
  return state.chatId === chatId ? state : { chat: null, loading: true };
}
