import { useCallback } from "react";
import { ServiceError, serviceMessage } from "@nirvanacp/sdk";
import { useService } from "@nirvanacp/sdk/react";
import type { PostView } from "./model";

/** The Lens service's check, as `GET /v1/checks/{id}` returns it (see backend/server.mjs). */
export type Verdict = "supported" | "mixed" | "context" | "false" | "unverified" | "developing" | "opinion";
export type Depth = "quick" | "balanced" | "deep";
export type Status = "extracting" | "searching" | "comparing" | "summarising" | "done" | "stopped" | "timeout" | "failed";

export interface Step { id: string; label: string; state: "pending" | "active" | "done"; detail: string }
export interface Claim {
  index: number; quote: string; verdict: Verdict; confidence: 1 | 2 | 3 | null; explanation: string;
  numbers: { label: string; baseline: string | null; claimed: string; actual: string; unit: string }[];
  sourceIds: string[];
}
export interface Source {
  id: string; type: "primary" | "official" | "peer_reviewed" | "news" | "social" | "unknown";
  title: string; domain: string; url: string; publishedAt: string; excerpt: string;
  stance: { claimIndex: number; kind: "supports" | "contradicts" | "context" }[];
}
/** What Lens found about a post's photos. */
export interface MediaCheck {
  summary: string; findings: { label: string; ok: boolean; detail: string }[]; timeline: { date: string; text: string }[];
}
/** A follow-up question and Lens's answer, citing the check's sources. */
export interface ThreadEntry { id: string; question: string; answer: string; sourceIds: string[]; status: "running" | "done" | "failed"; at: string }
/** A later check of a followed post that came to another verdict. */
export interface VerdictUpdate { from: Verdict; to: Verdict; at: string; note: string; chipText: string; checkId: string }

export interface LensCheck {
  checkId: string; kind: "post" | "draft"; postId: string; url: string; author: string; text: string; images: string[];
  excerpt: string; depth: Depth; status: Status;
  steps: Step[]; verdict: Verdict | null; confidence: 1 | 2 | 3 | null; summary: string; chipText: string;
  claims: Claim[]; sources: Source[]; couldNotCheck: string[]; setAside: string[]; sourcesFound: number;
  rewrite: string; note: string; media: MediaCheck | null;
  createdAt: string; checkedAt: string | null; error: { code: string; message: string } | null;
  feedback: { helpful?: boolean; report?: string } | null;
  follow: boolean; thread: ThreadEntry[]; holds: { choice: PauseChoice; at: string }[]; update: VerdictUpdate | null;
}
export type CheckSummary = Pick<LensCheck, "checkId" | "kind" | "postId" | "url" | "author" | "excerpt" | "depth" | "status" | "verdict"
  | "confidence" | "chipText" | "summary" | "createdAt" | "checkedAt" | "error" | "follow" | "update"> & { held: boolean };

/** What the check sheet needs to start a check of a post, or of the reader's draft. */
export interface CheckPost { kind?: "post" | "draft"; postId: string; url: string; author: string; text: string; images?: string[] }

/** The newest verdict of a checked post, for its chip. */
export interface VerdictInfo { checkId: string; verdict: Verdict; chipText: string; note: string; changed: boolean; checkedAt: string }

export type PauseChoice = "read" | "note" | "anyway";
export type Weigh = "primary" | "official" | "peer_reviewed" | "news";

/** The reader's Lens settings (P28), kept by the Lens service. */
export interface LensSettings {
  autoCheck: boolean; depth: Depth; chips: "all" | "flagged" | "none"; pause: boolean; corrections: boolean; drafts: boolean;
  weigh: Weigh[]; historyPaused: boolean;
}

/** Verdicts that mean the post needs a second look: chips show for these by default, and reposts pause. */
export const FLAGGED: ReadonlySet<Verdict> = new Set(["false", "context", "mixed"]);
export const PAUSES: ReadonlySet<Verdict> = new Set(["false", "context"]);

export const ENDED: ReadonlySet<Status> = new Set(["done", "stopped", "timeout", "failed"]);

export const VERDICT_LABELS: Record<Verdict, string> = {
  supported: "Supported", mixed: "Mixed", context: "Missing context", false: "False",
  unverified: "Can't verify", developing: "Developing", opinion: "Opinion",
};
export const DEPTH_LABELS: Record<Depth, { label: string; note: string }> = {
  quick: { label: "Quick", note: "A few searches, about 20 seconds" },
  balanced: { label: "Balanced", note: "The usual check, under a minute" },
  deep: { label: "Deep", note: "More sources, up to 90 seconds" },
};
export const CONFIDENCE_LABELS = { 1: "Low confidence", 2: "Medium confidence", 3: "High confidence" } as const;
export const SOURCE_LABELS: Record<Source["type"], string> = {
  primary: "Primary data", official: "Official", peer_reviewed: "Peer reviewed", news: "News", social: "Social", unknown: "Source",
};

/** The post's own words for Lens: its text, and the text it quotes. */
export function checkPost(post: PostView): CheckPost | null {
  const text = post.parts.map(part => part.text).join("").trim();
  const quote = post.quote?.text ? `\n\nQuoting ${post.quote.handle ? `@${post.quote.handle}` : post.quote.name}: ${post.quote.text}` : "";
  if (!text && !quote) return null;
  // Photos go with the check; only X's own image host, which the service accepts.
  const images = post.photos.filter(src => src.startsWith("https://pbs.twimg.com/")).slice(0, 4);
  return { kind: "post", postId: post.postId, url: post.url, author: post.handle, text: `${text}${quote}`.trim().slice(0, 4000), images };
}

/** A failure the reader can act on. */
export class LensError extends Error {
  constructor(readonly code: string, message: string) { super(message); }
}

/** The reader's message for a failed Lens request. */
export function lensMessage(error: unknown): { title: string; text: string; code: string } {
  const code = (error as { code?: string } | null)?.code ?? "";
  if (code === "CONFIGURATION_REQUIRED") {
    return { code, title: "Connect Lens", text: "Lens runs on your own server. Open the Genesis menu, choose Service connections and connect Lens." };
  }
  if (code === "MODEL_NOT_CONFIGURED") return { code, title: "Lens isn't set up", text: "The Lens server has no Claude API key. Add ANTHROPIC_API_KEY to its environment and start it again." };
  if (error instanceof LensError) return { code, title: "Lens couldn't finish", text: error.message };
  if (error instanceof ServiceError) return { code, title: "Lens is unavailable right now", text: serviceMessage(error) };
  return { code, title: "Lens is unavailable right now", text: "Try again in a moment." };
}

/** Lens's routes. A 4xx or 5xx answer throws a `LensError` with the service's own message. */
export function useLens() {
  const request = useService("lens");
  const call = useCallback(async <T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> => {
    const response = await request<T & { error?: string; message?: string }>(path, options);
    if (response.status >= 400) {
      const body = response.body ?? {} as { error?: string; message?: string };
      throw new LensError(body.error ?? "SERVICE_FAILURE", body.message ?? "Lens didn't answer.");
    }
    return response.body;
  }, [request]);
  return {
    call,
    start: useCallback((post: CheckPost, depth: Depth) =>
      call<{ checkId: string; reused: boolean }>("/v1/checks", { method: "POST", body: { ...post, depth } }), [call]),
    get: useCallback((id: string) => call<LensCheck>(`/v1/checks/${id}`), [call]),
    stop: useCallback((id: string) => call<{ stopping: boolean }>(`/v1/checks/${id}/stop`, { method: "POST", body: {} }), [call]),
    feedback: useCallback((id: string, body: { helpful?: boolean; report?: string }) =>
      call<{ feedback: LensCheck["feedback"] }>(`/v1/checks/${id}/feedback`, { method: "POST", body }), [call]),
    list: useCallback(() => call<{ checks: CheckSummary[] }>("/v1/checks?limit=200"), [call]),
    ask: useCallback((id: string, question: string) => call<ThreadEntry>(`/v1/checks/${id}/ask`, { method: "POST", body: { question } }), [call]),
    follow: useCallback((id: string, follow: boolean, reason: "asked" | "liked" | "reposted" = "asked") =>
      call<{ follow: boolean }>(`/v1/checks/${id}/follow`, { method: "POST", body: { follow, reason } }), [call]),
    pause: useCallback((id: string, choice: PauseChoice) => call<unknown>(`/v1/checks/${id}/pause`, { method: "POST", body: { choice } }), [call]),
    saveSettings: useCallback((changes: Partial<LensSettings>) => call<LensSettings>("/v1/settings", { method: "PUT", body: changes }), [call]),
    clear: useCallback(() => call<{ cleared: boolean }>("/v1/checks", { method: "DELETE" }), [call]),
  };
}

export type LensCall = ReturnType<typeof useLens>["call"];

/** "4 min ago", from an ISO time. */
export function ago(iso: string | null): string {
  if (!iso) return "";
  const seconds = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}
