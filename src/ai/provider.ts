import type { Hacklet, OutboundInput } from "hacklet/sdk";
import type { Lease } from "../account/boundary";
import manifest from "../../applet.json";

export const destinations = manifest.capabilities.outbound;
export const catalog = [...destinations, {id:"demo",label:"Demo · offline",origin:"https://demo.invalid"}];
export const bedrock = (id:string) => id.startsWith("bedrock-");
export const regions = destinations.filter(p=>bedrock(p.id));
export const awsModels = ["amazon.nova-lite-v1:0","amazon.nova-micro-v1:0","amazon.nova-pro-v1:0"];
// AWS model cards list regional availability per family, including
// country-specific profiles. Never upgrade a geography to global routing.
export function inferenceModel(id:string,model:string) {
  const region=id.slice("bedrock-".length);
  const geo=region.startsWith("us-")?"us":region.startsWith("eu-")?"eu":"apac";
  if(awsModels.includes(model)){
    if(region==="us-east-1" || (model===awsModels[0] && (geo==="us" || region==="ap-northeast-1")))return model;
    return geo+"."+model;
  }
  if(["anthropic.claude-sonnet-4-6","anthropic.claude-sonnet-4-5-20250929-v1:0","anthropic.claude-haiku-4-5-20251001-v1:0"].includes(model)){
    if(geo!=="apac")return geo+"."+model;
    if(region==="ap-northeast-1")return "jp."+model;
    if(region==="ap-south-1" && model.includes("haiku"))return "in."+model;
    throw Error("No regional profile for this model. Choose another region or model.");
  }
  return model;
}
export function converse(model:string,id="") {
  if(id)model=inferenceModel(id,model);
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,119}(:[0-9]+)?$/.test(model)) throw Error("Enter a Bedrock model ID.");
  return "/model/"+model+"/converse";
}
export type Provider = {
  id: string;
  origin: string;
  model: string;
  binding: string;
  refused?: boolean;
  instructions?: string;
  rate?: number;
  limit?: number;
  month?: string;
  spent?: number;
};
export type Meta = {
  host: string;
  at: number;
  size: number;
  model: string;
  outcome: string;
  tokens?: number;
};
export type Settings = {
  providers: Provider[];
  prompts?: string[];
  stay?: boolean;
  dismissed?: boolean;
  suggest?: boolean;
  mutes?: string[];
};
export const label = (id: string) => catalog.find((p) => p.id === id)!.label;
export const binding = (account: string, outbound: string) => ({ account, outbound, name: "key" });
export const month = () => new Date().toISOString().slice(0, 7);
export const spent = (p: Provider) => (p.month === month() ? (p.spent ?? 0) : 0);
export const atLimit=(p:Provider)=>!!p.limit && (!p.rate || spent(p)>=p.limit);
export function warning(p: Provider, bytes: number) {
  if (!p.limit) return "";
  if (!p.rate) return "Set a token rate to enforce the monthly limit.";
  if (atLimit(p)) return "Monthly limit reached. Raise or reset it in provider settings.";
  if (spent(p)>=.8*p.limit) return "You’ve used at least 80% of your monthly limit.";
  return spent(p) + ((bytes + 4096) * p.rate) / 1000000 >= p.limit
    ? "This request may exceed your $" + p.limit + " monthly limit." : "";
}
export const defaults = ["Explain this", "Check the claims", "Give me context", "What’s missing?"];
export const unavailable = "This version of Hacklet can’t contact AI providers.";
export function originOf(raw: string) {
  const u = new URL(raw);
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    u.origin !== raw.replace(/\/$/, "") ||
    /(^|\.)x\.com$/i.test(u.hostname)
  )
    throw Error("Enter a public HTTPS origin without a path.");
  return u.origin;
}
let supported: Promise<boolean> | undefined;
export function available(c: Hacklet) {
  if (!c.limits.secrets) return Promise.resolve(false);
  // The host permits this no-op only with outbound enabled or in a debuggable build.
  if (!c.outbound?.cancel) return Promise.resolve(false);
  return (supported ??= c.limits.outbound
    ? Promise.resolve(true)
    : c.outbound.cancel({ requestId: 0 }).then(
        (r) => r === undefined,
        () => false,
      ));
}
export async function read<T>(c: Hacklet, l: Lease, collection: string, fallback: T) {
  if (l.signal.aborted) throw Error();
  const doc = await c.storage.get<T>(collection, l.owner);
  if (l.signal.aborted) throw Error();
  return doc.document?.value ?? fallback;
}
let chain = Promise.resolve();
export function change<T>(c: Hacklet, l: Lease, collection: string, fallback: T, fn: (prev: T) => T) {
  const task = chain.then(async () => {
    const key = { collection, key: l.owner };
    const d = (await c.storage.get<T>(collection, l.owner)).document;
    if (l.signal.aborted) throw Error();
    const value = fn(d?.value ?? fallback);
    if (value === d?.value) return;
    await c.storage.commit({
      checks: [{ ...key, expectedRevision: d?.revision ?? null }],
      puts: [{ ...key, value }],
    });
  });
  chain = task.catch(() => {});
  return task;
}
// The profile has proved the numeric owner, but the primary bind is still in flight.
const warming=new WeakMap<AbortSignal,{owner:string;value:Promise<Settings>}>();
export function warmSettings(c:Hacklet,owner:string,signal:AbortSignal){
  if(signal.aborted)return;
  const value=c.storage.get<Settings>("ai",owner).then(doc=>doc.document?.value??{providers:[]});
  warming.set(signal,{owner,value});
  void value.catch(()=>warming.delete(signal));
}
export function settings(c:Hacklet,l:Lease){
  const pending=warming.get(l.signal);
  if(pending?.owner===l.owner && !l.signal.aborted){
    warming.delete(l.signal);
    return pending.value;
  }
  return read<Settings>(c,l,"ai",{providers:[]});
}
export async function configured(c:Hacklet,l:Lease){
  const s=await settings(c,l);
  const usable=await Promise.all(s.providers.map(async p=>{
    if(p.id==="demo"||p.id==="keyless")return true;
    const key=await c.secrets.has(binding(l.owner,p.id)).catch(()=>({present:false}));
    return "present" in key && key.present;
  }));
  if(l.signal.aborted)throw Error("Account changed");
  return {...s,providers:s.providers.filter((_,i)=>usable[i])};
}
export const save = (c: Hacklet, l: Lease, fn: (s: Settings) => Settings) =>
  change<Settings>(c, l, "ai", { providers: [] }, fn);
export const recent = (m: Meta) => m.at > Date.now() - 30 * 86400000;
const active = new Map<AbortController, string>();
const metered=new Set<string>();
export function revoke(p: Provider) {
  for (const [a, k] of active) if (k === p.binding) a.abort();
}
export class ProviderError extends Error {}
export function refusal(id: string, status?: number, reason?: string) {
  if(bedrock(id) && status===403)return "Bedrock denied access. Check model permissions and region before replacing your key.";
  return status === 401 || status === 403
    ? label(id) + " refused this key. Replace it and try again."
    : status===402 ? "No credit left. Add funds with your provider or choose another provider."
    : status===404 ? "Model or endpoint not found. Choose a different model."
    : status === 429
      ? "Rate limit reached or quota exhausted. Wait before trying again or check your plan."
      : reason === "cancelled"
        ? "Stopped"
        : reason === "timeout"
          ? "The provider timed out. Check before retrying."
          : status
            ? "Provider returned HTTP " + status + ". Check your model and settings."
            : "Couldn’t reach the provider. Check your connection and destination.";
}
export async function send(
  c: Hacklet,
  l: Lease,
  p: Provider,
  input: Omit<OutboundInput, "id" | "account">,
  chunk: (s: string) => void,
  signal?: AbortSignal,
  usage?: () => number,
  complete?: () => boolean,
  log = true,
) {
  const path=base(p.id);
  const allowed=bedrock(p.id) ? input.method==="POST" && input.path===converse(p.model,p.id)
    : p.id==="pangram"
    ? input.method==="POST" ? input.path==="/task" : /^\/task\/[\w-]{1,100}$/.test(input.path)
    : (p.id==="openrouter" && input.method==="GET" && input.path==="/api/v1/key") || input.path===path+(input.method==="GET"?"models":p.id==="anthropic"?"messages":p.id==="xai"?"responses":"chat/completions");
  if (!allowed) throw Error("Unexpected provider endpoint.");
  if (p.id !== "demo" && !(await available(c))) throw Error(unavailable);
  const controller = new AbortController(),
    abort = () => controller.abort();
  active.set(controller, p.binding);
  l.signal.addEventListener("abort", abort);
  signal?.addEventListener("abort", abort);
  const meta: Meta = {
    host: new URL(p.origin).host,
    model: p.model,
    at: Date.now(),
    size: new TextEncoder().encode(input.body ?? "").length,
    outcome: "failed",
  };
  let id: number | undefined,
    seq = 0;
  const stop: (() => void)[] = [];
  let reserved=false;
  try {
    const current = (await settings(c, l)).providers.find((x) => x.id === p.id);
    if (
      !current ||
      current.binding !== p.binding ||
      current.origin !== p.origin ||
      l.signal.aborted ||
      signal?.aborted ||
      controller.signal.aborted
    )
      throw Error("Provider changed. Review before sending.");
    if (input.method==="POST" && current.limit) {
      if (atLimit(current)) throw Error(warning(current,meta.size));
      if (metered.has(current.binding))throw Error("Wait for the current request to finish so we can check your monthly limit.");
      metered.add(current.binding);
      reserved=true;
    }
    if (p.id === "demo") {
      const sample = "Demo · This is a sample answer generated on your device. No posts or questions were sent. Try stopping this answer, asking a follow-up, or opening Chat to read it later.";
      for (const content of sample.match(/\S+\s*/g)!) {
        await new Promise(resolve => setTimeout(resolve, 130));
        if (controller.signal.aborted) throw Error("Stopped");
        chunk("data: " + JSON.stringify({choices:[{delta:{content}}]}) + "\n\n");
      }
      chunk("data: [DONE]\n\n");
      meta.outcome = "done";
      return;
    }
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(Error("Provider timed out. Check before retrying."));
        cancel();
      }, 610000);
      stop.push(() => clearTimeout(timer));
      const cancel = () => {
        if (id !== undefined) void c.outbound.cancel({ requestId: id }).catch(() => {});
        reject(Error("Stopped"));
      };
      controller.signal.addEventListener("abort", cancel);
      // A very fast refusal can arrive before the bridge resolves the request id.
      const early = new Map<number,{events:(()=>void)[];size:number;overflow:boolean}>();
      function receive(requestId: number, deliver: () => void, size = 0) {
        if (controller.signal.aborted) return;
        if (id === undefined) {
          let pending=early.get(requestId);
          if (!pending) {
            pending={events:[],size:0,overflow:false};
            early.set(requestId,pending);
          }
          pending.size+=size;
          if (pending.events.length>=64 || pending.size>512*1024) pending.overflow=true;
          else pending.events.push(deliver);
        } else if (id === requestId) deliver();
      }
      stop.push(
        c.outbound.onChunk((e) =>
          receive(
            e.requestId,
            () => {
              try {
                if (e.seq !== seq++) throw Error();
                chunk(e.data);
                if (complete?.()) {
                  resolve();
                  cancel();
                }
              } catch (error) {
                reject(error instanceof ProviderError ? error : Error("Incomplete or invalid response."));
                cancel();
              }
            },
            e.data.length,
          ),
        ),
        c.outbound.onDone((e) => receive(e.requestId, resolve)),
        c.outbound.onError((e) =>
          receive(e.requestId, () => {
            meta.outcome = e.status ? String(e.status) : e.reason;
            if (e.status===401 || (e.status===403 && !bedrock(p.id)))
              void save(c,l,s=>({...s,providers:s.providers.map(x=>x.binding===p.binding?{...x,refused:true}:x)})).catch(()=>{});
            reject(Error(refusal(p.id, e.status, e.reason)));
          }),
        ),
      );
      void c.outbound.request({ ...input, id: p.id, account: l.owner }).then(
        (r) => {
          if (!("requestId" in r)) return reject(Error(unavailable));
          id = r.requestId;
          const pending=early.get(id);
          early.clear();
          if (controller.signal.aborted || pending?.overflow) {
            cancel();
            return;
          }
          for (const deliver of pending?.events ?? []) deliver();
        },
        () => reject(Error("Request refused. Check the provider and request size.")),
      );
    });
    if (p.refused) void save(c,l,s=>({...s,providers:s.providers.map(x=>x.binding===p.binding?{...x,refused:false}:x)})).catch(()=>{});
    meta.outcome = "done";
    const tokens = usage?.();
    if (tokens && Number.isSafeInteger(tokens) && tokens > 0) {
      meta.tokens = tokens;
      if (current.rate)
        await save(c, l, (s) => ({
          ...s,
          providers: s.providers.map((x) =>
            x.binding === p.binding
              ? { ...x, month: month(), spent: spent(x) + (tokens * current.rate!) / 1000000 }
              : x,
          ),
        })).catch(() => {});
    }
  } finally {
    if(reserved)metered.delete(p.binding);
    stop.forEach((f) => f());
    active.delete(controller);
    signal?.removeEventListener("abort", abort);
    l.signal.removeEventListener("abort", abort);
    if (log && !l.signal.aborted)
      void change<Meta[]>(c, l, "ai-log", [], (rows) => {
        const entries = [meta, ...rows.filter(recent)].slice(0, 500);
        while (new TextEncoder().encode(JSON.stringify(entries)).length > 30000) entries.pop();
        return entries;
      }).catch(() => {});
  }
}
export const base = (id: string) => (id === "openrouter" ? "/api/v1/" : "/v1/");
