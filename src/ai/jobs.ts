import { count } from "./stats";
import type { Hacklet } from "hacklet/sdk";
import type { Lease } from "../account/boundary";
import { chats, type Page, type Chat, type Message } from "./chats";
import { send, settings, type Provider } from "./provider";
import { decoder, type Attachment, type payload } from "./stream";

export type Job = {
  id: string;
  provider: string;
  model: string;
  question: string;
  chat: string;
  revision: number;
  partial: string;
  attempts: number;
  state: string;
  createdAtMs: number;
};
export type Progress = {
  recovery?: {provider:string;question:string;posts:Attachment[];post:string;history:import("./stream").Turn[]}; chat: string; id: string; text: string; status: string; stop?: () => void };
const stores = new WeakMap<Lease, ReturnType<typeof create>>();
export function jobs(c: Hacklet, l: Lease) {
  if (!stores.has(l)) stores.set(l, create(c, l));
  return stores.get(l)!;
}
function create(c: Hacklet, l: Lease) {
  const removed = new Set<string>();
  const db = chats(c, l),
    listeners = new Set<() => void>(),
    running = new Map<string, AbortController>();
  let items: Progress[] = [];
  function publish(row: Progress) {
    if (l.signal.aborted) return;
    items = [row, ...items.filter((x) => x.id !== row.id)].filter((x,i)=>i<25 || running.has(x.id));
    listeners.forEach((f) => f());
  }
  async function pending() {
    let next = "",
      rows: Job[] = [];
    do {
      const page: Page<Job> = await db("/jobs?after=" + next);
      rows.push(...page.items);
      next = page.next;
    } while (next && rows.length < 100);
    return rows.filter((j) => !running.has(j.id));
  }
  async function cancel(j: Job) {
    await db("/jobs/" + j.id, "PUT", {
      state: "cancelled",
      revision: j.revision,
      attempts: j.attempts,
      partial: "",
    });
    publish({ id: j.id, chat: j.chat, text: "", status: "Stopped" });
  }
  l.signal.addEventListener(
    "abort",
    () => {
      items = [];
      running.forEach((a) => a.abort());
      // Leave queued and failed jobs intact. Active streams retain their last checkpoint.
    },
    { once: true },
  );
  async function run(
    p: Provider,
    request: ReturnType<typeof payload>,
    question: string,
    posts: Attachment[],
    post: string,
    chat: string,
    old?: Job,
    requestId?: string,
    onSaved?: () => void,
    history:import("./stream").Turn[]=[],
  ) {
    const id = old?.id ?? requestId ?? crypto.randomUUID(),
      controller = new AbortController();
    if (l.signal.aborted || running.has(id)) return;
    if (old && (old.attempts >= 2 || old.provider !== p.binding || old.model !== p.model))
      throw Error("Original provider unavailable.");
    const queue = (p.id!=="demo" && navigator.onLine === false) || running.size >= 5;
    running.set(id, controller);
    const target = chat || crypto.randomUUID();
    let revision = old?.revision ?? 1,
      attempts = old?.attempts ?? 0,
      partial = old?.partial ?? "",
      created = !!old,
      dirty = false;
    const update = (status: string, active = false) =>
      publish({
        chat: target,
        id,
        text: status === "Stopped" ? "" : partial,
        status,
        recovery:!active && status!=="Ready" && status!=="Stopped" && !status.startsWith("Queued") ?
          {provider:p.id,question,posts,post,history}:undefined,
        stop: active ? () => controller.abort() : undefined,
      });
    update("Preparing…", true);
    let writing = Promise.resolve();
    function checkpoint(state: string, tokens = 0) {
      const text = partial;
      writing = writing.catch(() => {}).then(async () => {
        const result = await db<{ revision: number }>("/jobs/" + id, "PUT", {
          revision,
          attempts,
          partial: text,
          state,
          tokens,
        });
        revision = result.revision;
      });
      return writing;
    }
    let timer: ReturnType<typeof setInterval> | undefined;
    try {
      if (!chat)
        await db("/chats", "POST", {
          id: target,
          title: question.trim().slice(0, 100),
          post,
          snapshot: JSON.stringify(posts.map((p) => ({ ...p, savedAtMs: Date.now() }))),
        });
      if (!old) {
        await db("/jobs", "POST", { id, chat: target, question, provider: p.binding, model: p.model });
        created = true;
        count(c, l, "asked");
      }
      onSaved?.();
      if (controller.signal.aborted || removed.has(p.binding)) {
        controller.abort();
        throw Error("Stopped");
      }
      if (queue) {
        update("Queued · open Chat to send");
        return;
      }
      attempts++;
      await checkpoint("running");
      const stream = decoder(p.id);
      update("Thinking…", true);
      timer = setInterval(() => {
        if (!dirty) return;
        dirty = false;
        update("Thinking…", true);
        void checkpoint("running").catch(() => { dirty = true; });
      }, 600);
      await send(
        c,
        l,
        p,
        request,
        (s) => {
          partial = stream.push(s);
          dirty = true;
        },
        controller.signal,
        stream.usage,
        stream.truncated,
      );
      clearInterval(timer);
      const result = stream.finish();
      partial = result.answer;
      // Retry local storage only. Never submit a second provider request.
      let delay = 500;
      while (!l.signal.aborted && !removed.has(p.binding)) {
        try {
          await checkpoint("done", result.tokens);
          break;
        } catch {
          update("Answer in memory · retrying save");
          await new Promise(resolve => setTimeout(resolve, delay));
          delay = Math.min(delay * 2, 30000);
        }
      }
      if (l.signal.aborted || removed.has(p.binding)) return;
      count(c, l, "answered");
      update("Ready");
    } catch (e) {
      clearInterval(timer);
      const stopped = controller.signal.aborted || l.signal.aborted || removed.has(p.binding);
      if (!created) {
        update("Couldn’t save question.");
        throw Error("Unable to save question.");
      }
      if (l.signal.aborted && attempts && !queue) {
        await writing.catch(()=>{});
        // Only checkpoint this stream, with its own revision and owner.
        await c.services.request("chats","/v1/"+l.owner+"/jobs/"+id,{
          method:"PUT",body:{revision,attempts,partial,state:"failed"},
        }).catch(()=>{});
      }
      if (!l.signal.aborted) {
        try {
          await checkpoint(stopped ? "cancelled" : "failed");
        } catch {
          update(stopped ? "Stopped" : "Couldn’t save progress. Check Chat.");
          return;
        }
      }
      update(stopped ? "Stopped" : e instanceof Error ? e.message : "Couldn’t finish the answer.");
    } finally {
      running.delete(id);
    }
  }
  return {
    run,
    pending,
    cancel,
    get: () => items,
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    dismiss(id: string) {
      if (running.has(id)) return;
      items = items.filter((x) => x.id !== id);
      listeners.forEach((f) => f());
    },
    async remove(p: Provider) {
      removed.add(p.binding);
      await db("/jobs?provider=" + p.binding, "DELETE");
    },
    async restore(j: Job) {
      const p = (await settings(c, l)).providers.find((x) => x.binding === j.provider);
      if (!p || j.attempts >= 2) throw Error("Original provider unavailable or retry already used.");
      const chat = await db<Chat>("/chats/" + j.chat);
      const messages = await db<Page<Message>>("/chats/" + j.chat + "/messages");
      const at = messages.items.findIndex((x) => x.id === j.id);
      if (at < 0) throw Error("Question is outside recent history.");
      return {
        posts: JSON.parse(chat.snapshot || "[]") as Attachment[],
        post: chat.post,
        history: messages.items.slice(at + 1, at + 21).reverse(),
        chat: j.chat,
        initial: j.question,
        resume: j,
      };
    },
  };
}
