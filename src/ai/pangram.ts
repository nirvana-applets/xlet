import type { Hacklet } from "hacklet/sdk";
import type { Lease } from "../account/boundary";
import { send, type Provider } from "./provider";
import type { Post } from "../shared/post";

// Pangram's short-text guidance is for prose of at least 50 words.
export const enough = (s: string) => (s.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0) >= 50;
export type Result = { key: string; at: number; label: string; fraction: number };
export async function fingerprint(posts: Pick<Post, "id" | "text">[], scope: string) {
  const input = JSON.stringify([scope, posts.map((p) => [p.id, p.text])]);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(hash), (v) => v.toString(16).padStart(2, "0")).join("");
}
export function classify(r: Record<string, unknown>) {
  const { fraction_ai: a, fraction_ai_assisted: b, fraction_human: h } = r;
  if (
    r.stage !== "STAGE_SUCCESS" ||
    typeof a !== "number" ||
    typeof b !== "number" ||
    typeof h !== "number" ||
    ![a, b, h].every((n) => n >= 0 && n <= 1) ||
    Math.abs(a + b + h - 1) > 0.02
  )
    throw Error("Pangram returned an incomplete result.");
  return { label: Math.round(a*100)+"% AI-written · "+Math.round(b*100)+"% assisted · "+Math.round(h*100)+"% human", fraction: a };
}
export const bodyFor = (text: string) => JSON.stringify({ text, public_dashboard_link: false });
export async function check(c: Hacklet, l: Lease, p: Provider, text: string, signal: AbortSignal) {
  if (!enough(text) || p.id !== "pangram") throw Error("Too short to check reliably");
  async function call(path: string, body?: string) {
    let result = "";
    await send(
      c,
      l,
      p,
      body ? { method: "POST", path, contentType: "application/json", body } : { method: "GET", path },
      (s) => (result += s),
      signal, undefined, undefined, !!body,
    );
    try {
      return JSON.parse(result);
    } catch {
      throw Error("Invalid response from Pangram.");
    }
  }
  const task = await call("/task", bodyFor(text));
  if (typeof task?.task_id !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(task.task_id))
    throw Error("Pangram did not return a task.");
  for (let i = 0; i < 15; i++) {
    await new Promise((resolve) => setTimeout(resolve, i < 3 ? 1000 : 3000));
    if (signal.aborted || l.signal.aborted) throw Error("Stopped");
    const r = await call("/task/" + task.task_id);
    if (r?.stage === "STAGE_FAILED") throw Error("Pangram couldn’t check this text.");
    if (r?.stage === "STAGE_SUCCESS") {
      if (r.text !== undefined && r.text !== text) throw Error("Result didn’t match this text.");
      return classify(r);
    }
  }
  throw Error("Still waiting for Pangram. Checking again may use more quota.");
}
