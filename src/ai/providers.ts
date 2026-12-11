/**
 * AI providers: the stored provider document and one client per kind. The UI calls each provider
 * straight from the phone with the user's own key (decision-0037: Anthropic, OpenAI, xAI and
 * OpenRouter answer a page's requests). Nothing here logs a key, a prompt or an answer: a debug
 * line carries the provider kind, the status and the duration only.
 */
import { useMemo } from "react";
import { useRecords } from "@nirvanacp/sdk/react";
import { isObject } from "../model";

export type ProviderKind = "anthropic" | "openai" | "demo";

/** A document of the `providers` collection, keyed by its id. `openai` is any OpenAI-compatible endpoint. */
export interface Provider {
  id: string;
  kind: ProviderKind;
  label: string;
  baseUrl: string;
  model: string;
  apiKey: string;
  systemPrompt: string;
  createdAtMs: number;
}

export type ChatTurn = { role: "user" | "assistant"; text: string };
export type StreamHandlers = { onText(delta: string): void; signal: AbortSignal };
export type Usage = { inputTokens: number; outputTokens: number } | null;
export type TestResult = { ok: true; ms: number } | { ok: false; message: string };

export interface ProviderClient {
  /** `cut` says why a stream that ended normally is not a whole answer (a length limit). */
  send(input: { model: string; system: string; turns: ChatTurn[] }, handlers: StreamHandlers): Promise<{ usage: Usage; cut?: string }>;
  test(model: string): Promise<TestResult>;
  /** The provider's model ids, or [] when it gives none. */
  models(): Promise<string[]>;
}

export function validProvider(value: unknown): value is Provider {
  if (!isObject(value)) return false;
  const text = (key: string) => typeof value[key] === "string";
  return (value.kind === "anthropic" || value.kind === "openai" || value.kind === "demo")
    && ["id", "label", "baseUrl", "model", "apiKey", "systemPrompt"].every(text) && typeof value.createdAtMs === "number";
}

// ---- Presets --------------------------------------------------------------------------------

export type PresetId = "anthropic" | "openai" | "xai" | "openrouter" | "custom" | "demo";

export interface Preset { id: PresetId; label: string; kind: ProviderKind; baseUrl: string; models: string[]; sub: string }

/** The presets offered when adding a provider: only providers the spike found reachable (decision-0037). */
export const PRESETS: Preset[] = [
  { id: "anthropic", label: "Anthropic", kind: "anthropic", baseUrl: "https://api.anthropic.com", models: ["claude-sonnet-5-5", "claude-opus-5-5", "claude-haiku-5-5"], sub: "Claude models" },
  { id: "openai", label: "OpenAI", kind: "openai", baseUrl: "https://api.openai.com/v1", models: [], sub: "GPT models" },
  { id: "xai", label: "xAI", kind: "openai", baseUrl: "https://api.x.ai/v1", models: [], sub: "Grok models" },
  { id: "openrouter", label: "OpenRouter", kind: "openai", baseUrl: "https://openrouter.ai/api/v1", models: [], sub: "Many providers with one key" },
  { id: "custom", label: "Custom", kind: "openai", baseUrl: "", models: [], sub: "Any OpenAI-compatible https address" },
  { id: "demo", label: "Demo (sends nothing)", kind: "demo", baseUrl: "", models: ["demo"], sub: "A canned answer, to try the screens" },
];

/** The preset a stored provider was made from, by its kind and address. */
export function presetOf(provider: Pick<Provider, "kind" | "baseUrl">): Preset {
  if (provider.kind === "demo") return PRESETS[5];
  if (provider.kind === "anthropic") return PRESETS[0];
  const base = trimSlash(provider.baseUrl);
  return PRESETS.find(preset => preset.kind === "openai" && preset.baseUrl && preset.baseUrl === base) ?? PRESETS[4];
}

/** An address a provider may have: `https://` with a host, no credentials, query or fragment. */
export function validBaseUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !!url.hostname && !url.username && !url.password && !url.search && !url.hash;
  } catch {
    return false;
  }
}

const trimSlash = (url: string) => url.trim().replace(/\/+$/u, "");

/** A key as the screens show it: `••••` and its last four characters. */
/** Why Check is off: Pangram's API refuses requests from an app page (decision-0037). */
export const DETECTION_BLOCKED = "Pangram's service doesn't accept requests from an app like this one yet, so checks can't be sent.";

export const maskedKey = (key: string) => key ? `••••${key.slice(-4)}` : "";

// ---- Errors ---------------------------------------------------------------------------------

/** A failure as a plain sentence for the person. `status` is the HTTP status, 0 when none came. */
export class ProviderError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export const REACH_FAILED = "Could not reach the provider";
/** A key the provider turned down; a failed answer with it offers the Key rejected sheet. */
export const KEY_REFUSED = "The key was refused";
/** A stream that closed before its last event: the connection dropped or a proxy closed it. */
export const STREAM_CUT = "The answer was cut off";
/** An answer the provider ended at its length limit. */
export const LENGTH_CUT = "The answer reached the provider's length limit";

/**
 * The sentence for an HTTP status. Some providers (xAI) answer a wrong key with 400 and say so in the body.
 * The body is read only for the status it can explain: a 429 is a rate limit unless the body carries the
 * quota error code (OpenAI's `insufficient_quota`, Anthropic's "credit balance"), since a rate limit's text
 * may link to the billing page; a missing model is read only from a 400 or 404.
 */
export function statusMessage(status: number, body = ""): string {
  if (status === 401 || status === 403) return KEY_REFUSED;
  if (status === 400 && /api[ _-]?key|x-api-key|authori[sz]|credential/iu.test(body)) return KEY_REFUSED;
  const outOfCredit = /insufficient_quota|credit balance/iu.test(body);
  if (status === 402 || ((status === 429 || status === 400) && outOfCredit)) return "The account has no credit left";
  if (status === 429) return "The provider is limiting requests. Try again in a moment";
  if ((status === 400 || status === 404) && /model_not_found|does not exist|invalid model|unknown model|no such model/iu.test(body)) return "The model was not found. Check its name";
  if (status === 404) return "The model or address was not found";
  if (status >= 500) return "The provider had a problem";
  return "The provider refused the request";
}

export const isAbort = (error: unknown) => error instanceof DOMException && error.name === "AbortError";

/** Where a debug line goes; set by the ask manager, which holds the Hacklet client. Status and duration only. */
let debugSink: ((ev: string, d: Record<string, unknown>) => void) | null = null;
export const setProviderDebug = (sink: typeof debugSink) => { debugSink = sink; };
const debug = (ev: string, d: Record<string, unknown>) => debugSink?.(ev, d);

/** `fetch` whose failures are ProviderErrors: a rejected request, and a status that is not 2xx. */
async function request(kind: string, url: string, init: RequestInit): Promise<Response> {
  const started = performance.now();
  let response: Response;
  try {
    response = await fetch(url, { ...init, referrerPolicy: "no-referrer", credentials: "omit", cache: "no-store" });
  } catch (error) {
    if (isAbort(error)) throw error;
    debug("ai.request", { kind, status: "unreachable", ms: Math.round(performance.now() - started) });
    throw new ProviderError(REACH_FAILED, 0);
  }
  debug("ai.request", { kind, status: response.status, ms: Math.round(performance.now() - started) });
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new ProviderError(statusMessage(response.status, body), response.status);
  }
  return response;
}

// ---- Server-sent events ---------------------------------------------------------------------

/**
 * Reads a response body of server-sent events and hands each event's name and data to `onEvent`.
 * A line cut across chunks waits in the buffer for the rest; `onEvent` returning true stops.
 * Resolves true when `onEvent` ended it, false when the body simply closed. A connection lost while
 * reading is a `ProviderError` with status 0, like a request that never got through.
 */
export async function readEvents(response: Response, onEvent: (event: string, data: string) => boolean | void, signal: AbortSignal): Promise<boolean> {
  if (!response.body) throw new ProviderError("The provider had a problem", response.status);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const stop = () => { void reader.cancel().catch(() => undefined); };
  signal.addEventListener("abort", stop, { once: true });
  const dispatch = (block: string): boolean => {
    let event = "message";
    const data: string[] = [];
    for (const line of block.split(/\r?\n|\r/u)) {
      if (!line || line.startsWith(":")) continue;
      const colon = line.indexOf(":");
      const field = colon < 0 ? line : line.slice(0, colon);
      const value = colon < 0 ? "" : line.slice(colon + 1).replace(/^ /u, "");
      if (field === "event") event = value;
      else if (field === "data") data.push(value);
    }
    return data.length ? onEvent(event, data.join("\n")) === true : false;
  };
  try {
    for (;;) {
      let chunk: ReadableStreamReadResult<Uint8Array>;
      try {
        chunk = await reader.read();
      } catch (error) {
        if (signal.aborted || isAbort(error)) throw new DOMException("Stopped", "AbortError");
        debug("ai.stream", { status: "lost" });
        throw new ProviderError(STREAM_CUT, 0);
      }
      const { done, value } = chunk;
      if (signal.aborted) throw new DOMException("Stopped", "AbortError");
      buffer += decoder.decode(value, { stream: !done });
      let end: RegExpExecArray | null;
      while ((end = /\r?\n\r?\n|\r\r/u.exec(buffer))) {
        const block = buffer.slice(0, end.index);
        buffer = buffer.slice(end.index + end[0].length);
        if (dispatch(block)) { stop(); return true; }
      }
      if (done) {
        if (buffer.trim() && dispatch(buffer)) return true;
        return false;
      }
    }
  } catch (error) {
    stop();
    throw error;
  } finally {
    signal.removeEventListener("abort", stop);
  }
}

const parse = (data: string): Record<string, unknown> | null => {
  try {
    const value: unknown = JSON.parse(data);
    return isObject(value) ? value : null;
  } catch {
    return null;
  }
};

const num = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : 0;

// ---- Anthropic ------------------------------------------------------------------------------

function anthropicClient(provider: Provider): ProviderClient {
  const base = trimSlash(provider.baseUrl || "https://api.anthropic.com");
  const headers = {
    "content-type": "application/json",
    "x-api-key": provider.apiKey,
    "anthropic-version": "2023-06-01",
    // The Messages API answers a page's request only with this header.
    "anthropic-dangerous-direct-browser-access": "true",
  };
  return {
    async send({ model, system, turns }, { onText, signal }) {
      const response = await request("anthropic", `${base}/v1/messages`, {
        method: "POST", headers, signal,
        body: JSON.stringify({ model, max_tokens: 2048, system, stream: true, messages: turns.map(turn => ({ role: turn.role, content: turn.text })) }),
      });
      let input = 0;
      let output = 0;
      let stopReason = "";
      const ended = await readEvents(response, (event, data) => {
        const value = parse(data);
        if (!value) return;
        const type = value.type ?? event;
        if (type === "message_start" && isObject(value.message) && isObject(value.message.usage)) {
          input = num(value.message.usage.input_tokens);
          output = num(value.message.usage.output_tokens);
        } else if (type === "content_block_delta" && isObject(value.delta) && value.delta.type === "text_delta" && typeof value.delta.text === "string") {
          onText(value.delta.text);
        } else if (type === "message_delta") {
          if (isObject(value.usage)) output = num(value.usage.output_tokens) || output;
          if (isObject(value.delta) && typeof value.delta.stop_reason === "string") stopReason = value.delta.stop_reason;
        } else if (type === "error") {
          const kind = isObject(value.error) ? value.error.type : "";
          throw new ProviderError(kind === "rate_limit_error" ? statusMessage(429) : statusMessage(500), 0);
        } else if (type === "message_stop") {
          return true;
        }
      }, signal);
      if (!ended) throw new ProviderError(STREAM_CUT, 0);
      return { usage: input || output ? { inputTokens: input, outputTokens: output } : null, ...(stopReason === "max_tokens" ? { cut: LENGTH_CUT } : {}) };
    },
    async test(model) {
      const started = performance.now();
      try {
        await request("anthropic", `${base}/v1/messages`, {
          method: "POST", headers,
          body: JSON.stringify({ model, max_tokens: 1, messages: [{ role: "user", content: "Hi" }] }),
        });
        return { ok: true, ms: Math.round(performance.now() - started) };
      } catch (error) {
        return { ok: false, message: error instanceof ProviderError ? error.message : REACH_FAILED };
      }
    },
    async models() {
      const response = await request("anthropic", `${base}/v1/models?limit=100`, { headers });
      const value = parse(await response.text());
      return Array.isArray(value?.data) ? value.data.flatMap(entry => isObject(entry) && typeof entry.id === "string" ? [entry.id] : []) : [];
    },
  };
}

// ---- OpenAI-compatible ----------------------------------------------------------------------

function openaiClient(provider: Provider): ProviderClient {
  const base = trimSlash(provider.baseUrl);
  const headers = { "content-type": "application/json", authorization: `Bearer ${provider.apiKey}` };
  const messages = (system: string, turns: ChatTurn[]) =>
    [...(system ? [{ role: "system", content: system }] : []), ...turns.map(turn => ({ role: turn.role, content: turn.text }))];
  return {
    async send({ model, system, turns }, { onText, signal }) {
      const response = await request("openai", `${base}/chat/completions`, {
        method: "POST", headers, signal,
        body: JSON.stringify({ model, messages: messages(system, turns), stream: true, stream_options: { include_usage: true } }),
      });
      let usage: Usage = null;
      let finish = "";
      const ended = await readEvents(response, (_, data) => {
        if (data.trim() === "[DONE]") return true;
        const value = parse(data);
        if (!value) return;
        if (isObject(value.error)) {
          const code = value.error.code;
          throw new ProviderError(statusMessage(num(code) || 500, typeof code === "string" ? code : ""), 0);
        }
        const choice = Array.isArray(value.choices) ? value.choices[0] : null;
        if (isObject(choice) && isObject(choice.delta) && typeof choice.delta.content === "string" && choice.delta.content) onText(choice.delta.content);
        if (isObject(choice) && typeof choice.finish_reason === "string") finish = choice.finish_reason;
        if (isObject(value.usage)) usage = { inputTokens: num(value.usage.prompt_tokens), outputTokens: num(value.usage.completion_tokens) };
      }, signal);
      // Some compatible servers close without [DONE]; a finish reason still marks a whole answer.
      if (!ended && !finish) throw new ProviderError(STREAM_CUT, 0);
      return { usage, ...(finish === "length" ? { cut: LENGTH_CUT } : {}) };
    },
    async test(model) {
      const started = performance.now();
      try {
        await request("openai", `${base}/chat/completions`, {
          method: "POST", headers,
          body: JSON.stringify({ model, messages: [{ role: "user", content: "Reply with OK." }] }),
        });
        return { ok: true, ms: Math.round(performance.now() - started) };
      } catch (error) {
        return { ok: false, message: error instanceof ProviderError ? error.message : REACH_FAILED };
      }
    },
    async models() {
      const response = await request("openai", `${base}/models`, { headers });
      const value = parse(await response.text());
      const ids = Array.isArray(value?.data) ? value.data.flatMap(entry => isObject(entry) && typeof entry.id === "string" ? [entry.id] : []) : [];
      return ids.slice(0, 500);
    },
  };
}

// ---- Demo -----------------------------------------------------------------------------------

export const DEMO_ANSWER = "This is a demo answer. Add a provider in Settings to ask a real model.";
const DEMO_MS = 2000;

const wait = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  if (signal?.aborted) return reject(new DOMException("Stopped", "AbortError"));
  const timer = window.setTimeout(() => { signal?.removeEventListener("abort", stop); resolve(); }, ms);
  const stop = () => { window.clearTimeout(timer); reject(new DOMException("Stopped", "AbortError")); };
  signal?.addEventListener("abort", stop, { once: true });
});

/** Sends nothing: the same answer a few words at a time over two seconds, so every screen works without a key. */
const demoClient: ProviderClient = {
  async send(_, { onText, signal }) {
    const words = DEMO_ANSWER.split(/(?<= )/u);
    for (const word of words) {
      await wait(DEMO_MS / words.length, signal);
      onText(word);
    }
    return { usage: null };
  },
  async test() {
    const started = performance.now();
    await wait(120);
    return { ok: true, ms: Math.round(performance.now() - started) };
  },
  async models() { return ["demo"]; },
};

export function clientFor(provider: Provider): ProviderClient {
  switch (provider.kind) {
    case "anthropic": return anthropicClient(provider);
    case "openai": return openaiClient(provider);
    case "demo": return demoClient;
  }
}

// ---- Stored providers -----------------------------------------------------------------------

/** The stored AI providers, oldest first, and the default one (the stored default, else the first). */
export function useProviders(defaultId: string) {
  const records = useRecords<Provider>("providers");
  const providers = useMemo(() => records.records.flatMap(record => validProvider(record.value) && record.key !== "pangram" ? [record.value] : [])
    .sort((a, b) => a.createdAtMs - b.createdAtMs), [records.records]);
  const fallback = providers.find(provider => provider.id === defaultId) ?? providers[0] ?? null;
  return { providers, loading: records.loading, records, defaultProvider: fallback };
}
