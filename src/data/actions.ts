/**
 * Writes: like, repost and bookmark one post, and open X's quote composer for one, through the
 * page's `act` command (`src/page/act.ts`), which clicks X's own control and waits for X's tapped
 * response. Never a request of the applet's own.
 *
 * One write runs at a time, in tap order. A write shows at once through the post table's overlay
 * and settles when no other write for that post is queued: a failed one rolls its flag back, an
 * unconfirmed one keeps it. A second tap on a write that has not started yet replaces it.
 *
 * Where it runs: in `primary` when its page shows the post (proven by id), otherwise in the lazy
 * context `act`, navigated to the post's page in the same document. Quote always runs in
 * `primary`, which goes to the post first when it does not show it.
 */
import type { ContextHandle } from "hacklet/sdk";
import { FEEDS } from "../shared/feeds.ts";
import { postUrlOf } from "../shared/links.ts";
import type { Mutation } from "../shared/types.ts";
import type { ActReport } from "../page/act.ts";
import type { Flag, Outcome, Overlay } from "./posts.ts";
import type { Deps } from "./types.ts";

export type WriteAction = "like" | "repost" | "bookmark";
/** The post a write is for: its id and, when known, its author's handle (for its page's address). */
export interface Target { id: string; handle: string | null }

/** What a dry run found, per context tried. Ids, selectors, counts and states only. */
export interface DryRunResult {
  action: WriteAction | "quote";
  on: boolean;
  /** The context whose report is final: `primary` when it shows the post, else `act`. */
  context: "primary" | "act";
  /** The `act` context was sent to the post's page. */
  navigated: boolean;
  primary: ActReport | null;
  act: ActReport | null;
  /** An invoke that failed or was cancelled, as `outcome:code`. */
  error: string | null;
}

const FLAG: Record<WriteAction, Flag> = { like: "liked", repost: "reposted", bookmark: "bookmarked" };
/** One `act` invoke: the click, the menu and X's response (8 s), with room for the bridge. */
const ACT_DEADLINE_MS = 11_000;
/** How long a context sent to the post may take to show it. */
const REACH_MS = 10_000;
const POLL_MS = 500;
const QUOTE_DEADLINE_MS = 8000;
/** X's errors for a write it already holds: 139 already liked, 327 already reposted. */
const ALREADY = /^(139|327) /;
/** Statuses where this page cannot prove the post, so another page may. */
const ELSEWHERE = new Set(["not-found", "ambiguous", "unproven", "no-control"]);

interface Job {
  epoch: number;
  account: string;
  target: Target;
  action: WriteAction;
  on: boolean;
  started: boolean;
  changedAt: number;
  review?: () => Promise<void>;
  done: (outcome: Outcome) => void;
}

type Attempt = { kind: "done"; outcome: Outcome; report?: ActReport } | { kind: "elsewhere"; report: ActReport | null; error?: string };

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
const isReport = (value: unknown): value is ActReport =>
  value !== null && typeof value === "object" && typeof (value as ActReport).status === "string";
const codeOf = (error: unknown) => (error as { code?: string } | null)?.code ?? "UNKNOWN";
const shows = (url: string, id: string) => {
  try { return new URL(url).pathname.endsWith(`/status/${id}`); } catch { return false; }
};

export function createActions(deps: Deps, accountOf: () => string | null, epochOf: () => number) {
  const owns = (job: Job) => job.epoch === epochOf() && accountOf() === job.account;
  const { hacklet, context: primary, posts, scheduler } = deps;
  const queue: Job[] = [];
  let running = false;
  /** Per post: writes queued or running, and the flags whose last write did not fail. */
  const open = new Map<string, { jobs: number; kept: Overlay; failed: boolean }>();
  /**
   * The `act` context starts on the first write that `primary` cannot run. It is a lazy context
   * (`applet.json`), so Hacklet releases it about 60 s after its last use, and also discards it
   * first under memory pressure, since it is never shown, held or active; the next write restores
   * it. The SDK has no call that releases a started context sooner.
   */
  let actContext: ContextHandle | null = null;
  const actOf = () => (actContext ??= hacklet.context("act"));

  /** The response that answered the write just started in `ctx`; `otherwise` when none came. */
  async function confirmed(ctx: ContextHandle, args: Record<string, unknown>, otherwise: Outcome): Promise<Outcome> {
    try {
      const result = await ctx.invoke<{ mutation: Mutation | null }>("actResult", { token: args.token, account: args.account }, { deadlineMs: 3000 });
      const mutation = result.value?.mutation;
      if (mutation && mutation.postId === args.postId && mutation.action === args.action && mutation.on === args.on) return mutation.ok ? "ok" : ALREADY.test(mutation.error ?? "") ? "satisfied" : "failed";
    } catch { /* below */ }
    return otherwise;
  }

  /** Closes a menu X left open in `ctx`, so it cannot take the next click. */
  async function dismiss(ctx: ContextHandle) {
    await ctx.invoke("dismissMenu", {}, { deadlineMs: 2500 }).catch(() => undefined);
  }

  /** Runs `act` once in `ctx`; a menu left open is closed and the write tried once more. */
  async function attempt(ctx: ContextHandle, args: Record<string, unknown>, again = false): Promise<Attempt> {
    if (!args.dryRun && (args.account !== accountOf() || args.epoch !== epochOf())) return { kind: "done", outcome: "failed" };
    let result;
    try {
      result = await ctx.invoke<ActReport>("act", args, { deadlineMs: ACT_DEADLINE_MS });
    } catch (error) {
      return { kind: "done", outcome: "unknown" };
    }
    const value = result.value;
    if (result.outcome === "observed") {
      if (isReport(value)) {
        if (value.status === "satisfied" || value.status === "would-click") return { kind: "done", outcome: "satisfied", report: value };
        if (value.status === "busy") {
          await dismiss(ctx);
          return again ? { kind: "done", outcome: "failed", report: value } : attempt(ctx, args, true);
        }
        if (ELSEWHERE.has(value.status)) return { kind: "elsewhere", report: value };
        return { kind: "done", outcome: "failed", report: value };
      }
      // The clicks ran and X answered: a record that cannot be read back leaves the write unknown, never rolled back.
      return { kind: "done", outcome: await confirmed(ctx, args, "unknown") };
    }
    // Nothing reached the page: a navigation or a page not ready cancelled it.
    if (result.outcome === "cancelled") return { kind: "elsewhere", report: null, error: `cancelled:${result.code ?? ""}` };
    // Refused before any click (such as a control that is no longer unique).
    if (result.outcome === "failed") return { kind: "done", outcome: "failed" };
    // Clicked, then X's response did not come in time, or the menu did not open.
    const outcome = await confirmed(ctx, args, "unknown");
    if (outcome === "unknown" && args.action === "repost") {
      // The menu may be open still. Only the first click ran: the menu's confirm, the write, never did.
      await dismiss(ctx);
      if (result.completedSteps === 1) return { kind: "done", outcome: "failed" };
    }
    return { kind: "done", outcome };
  }

  /** Sends `ctx` to the post's page unless it shows it; true when it navigated. */
  async function reach(ctx: ContextHandle, target: Target): Promise<boolean> {
    if (shows(ctx.state.url, target.id)) return false;
    const url = postUrlOf(target.id, target.handle);
    try {
      await ctx.navigate(url, { sameDocument: true });
    } catch {
      await ctx.navigate(url);
    }
    return true;
  }

  /** Runs `act` in `ctx` until its page shows the post, within `REACH_MS`. */
  async function poll(ctx: ContextHandle, args: Record<string, unknown>): Promise<Attempt> {
    const until = Date.now() + REACH_MS;
    for (;;) {
      const next = await attempt(ctx, args);
      if (next.kind === "done" || Date.now() > until) return next;
      await sleep(POLL_MS);
    }
  }

  const latest = new Map<string, Job>();

  async function write(job: Job): Promise<Outcome> {
    if (!owns(job)) return "failed";
    const key = `post:${job.target.id}:${job.action}`;
    const result = await hacklet.actions.perform(job.account, key, job.on, () => owns(job),
      token => dispatch(job, token),
      outcome => outcome === "unknown" ? "unknown" : outcome === "failed" ? "reject" : "confirm");
    const checked = result.checked;
    if (checked) job.review = async () => {
      if (!owns(job) || latest.get(key) !== job) return;
      await checked();
      if (!owns(job) || latest.get(key) !== job) return;
      latest.delete(key);
      posts.release(job.target.id, FLAG[job.action]);
      primary.resync();
    };
    return result.value ?? (result.state === "reject" ? "failed" : "unknown");
  }

  async function dispatch(job: Job, token: string): Promise<Outcome> {
    const args = { token, receipt: token, epoch: job.epoch, account: job.account, postId: job.target.id, handle: job.target.handle, action: job.action, on: job.on };
    const here = await attempt(primary, args);
    if (here.kind === "done") return here.outcome;
    if (!owns(job)) return "failed";
    const ctx = actOf();
    try {
      await reach(ctx, job.target);
    } catch (error) {
      hacklet.debug("act.reach", { code: codeOf(error) });
      return "failed";
    }
    const there = await poll(ctx, args);
    if (there.kind === "done") return there.outcome;
    hacklet.debug("act.notFound", { action: job.action, status: there.report?.status ?? null, error: there.error ?? null });
    return "failed";
  }

  /** The post's writes ended: keep the flags whose last write did not fail, roll back the others. */
  function settle(id: string, last: Outcome) {
    const key = epochOf() + ":" + accountOf() + ":" + id;
    const state = open.get(key);
    if (!state) return;
    open.delete(key);
    if (!state.failed) {
      // `satisfied` too: X already showed it and the stored copy may be older, so the overlay stays until a fresh copy.
      posts.settle(id, last === "unknown" ? "unknown" : "ok");
      return;
    }
    posts.settle(id, "failed");
    if (Object.keys(state.kept).length) {
      posts.overlay(id, state.kept);
      posts.settle(id, "ok");
    }
  }

  async function drain() {
    if (running) return;
    running = true;
    try {
      while (queue.length) {
        const job = queue[0];
        while (owns(job) && performance.now() - job.changedAt < 200) {
          await sleep(Math.ceil(200 - (performance.now() - job.changedAt)));
        }
        job.started = true;
        let outcome: Outcome;
        try { outcome = await write(job); } catch { outcome = "unknown"; }
        queue.shift();
        if (!owns(job)) {
          open.delete(job.epoch + ":" + job.account + ":" + job.target.id);
          if (job.epoch === epochOf() && !accountOf()) posts.settle(job.target.id, "failed");
          job.done("unknown");
          continue;
        }
        const state = open.get(job.epoch + ":" + job.account + ":" + job.target.id);
        if (state) {
          state.jobs -= 1;
          const flag = FLAG[job.action];
          if (outcome === "ok" || outcome === "satisfied") posts.confirm(job.target.id, flag, job.on, primary.state.generation);
          if (outcome === "failed") {
            state.failed = true;
            delete state.kept[flag];
          } else {
            state.kept[flag] = job.on;
          }
          if (state.jobs <= 0) settle(job.target.id, outcome);
        }
        if (outcome === "failed" || outcome === "unknown") hacklet.debug("act.write", { action: job.action, on: job.on, outcome });
        job.done(outcome);
        scheduler.schedule();
      }
    } finally {
      running = false;
    }
  }

  /** Every write X answered in `primary`, as the page logged them (newest last). */
  const mutations = deps.feed<Mutation>(FEEDS.mutations);

  return {
    mutations,
    /**
     * Turns `action` on or off for the post, showing it at once. Resolves with how it ended:
     * `ok` (X confirmed), `satisfied` (X already showed it, or a later tap replaced this one),
     * `failed` (rolled back) or `unknown` (no answer in time; the overlay stays until the post reloads).
     */
    set(target: Target, action: WriteAction, on: boolean): Promise<{ outcome: Outcome; checked?: () => Promise<void>; current: () => boolean }> {
      const account = accountOf();
      if (!account || queue.length >= 64) return Promise.resolve({ outcome: "failed", current: () => true });
      posts.overlay(target.id, { [FLAG[action]]: on });
      const epoch = epochOf();
      const key = `post:${target.id}:${action}`;
      const result = (job: Job, outcome: Outcome) => ({
        outcome, checked: job.review, current: () => owns(job) && latest.get(key) === job,
      });
      const waiting = queue.find(job => job.epoch === epoch && job.account === account && !job.started && job.target.id === target.id && job.action === action);
      if (waiting) {
        // A tap that has not reached X yet: the new one replaces it, so only the last state is written.
        const previous = waiting.done;
        return new Promise(resolve => {
          waiting.changedAt = performance.now();
          waiting.on = on;
          waiting.done = outcome => { previous("satisfied"); resolve(result(waiting, outcome)); };
        });
      }
      const state = open.get(epoch + ":" + account + ":" + target.id) ?? { jobs: 0, kept: {}, failed: false };
      state.jobs += 1;
      open.set(epoch + ":" + account + ":" + target.id, state);
      return new Promise(resolve => {
        const job: Job = { epoch, account, target, action, on, started: false, changedAt: performance.now(),
          done: outcome => resolve(result(job, outcome)) };
        latest.delete(key);
        latest.set(key, job);
        if (latest.size > 256) latest.delete(latest.keys().next().value!);
        queue.push(job);
        void drain();
      });
    },
    /** Opens X's quote composer for the post in `primary`; true when the composer opened. */
    async quote(target: Target): Promise<boolean> {
      const epoch = epochOf();
      const args = { account: accountOf(), postId: target.id, handle: target.handle, action: "quote", on: true };
      /** true opened, false failed, null this page does not show the post. */
      const run = async (): Promise<boolean | null> => {
        if (!args.account || epoch !== epochOf() || args.account !== accountOf()) return false;
        const result = await primary.invoke<ActReport>("act", args, { deadlineMs: QUOTE_DEADLINE_MS });
        if (result.outcome === "observed") return isReport(result.value) ? (ELSEWHERE.has(result.value.status) ? null : false) : true;
        return result.outcome === "cancelled" ? null : false;
      };
      try {
        const first = await run();
        if (first !== null) return first;
        await reach(primary, target);
        const until = Date.now() + REACH_MS;
        for (;;) {
          const next = await run();
          if (next !== null) return next;
          if (Date.now() > until) return false;
          await sleep(POLL_MS);
        }
      } catch (error) {
        hacklet.debug("act.quote", { code: codeOf(error) });
        return false;
      }
    },
    /**
     * Locates the control a write would click, in `primary` and else in the `act` context (which
     * it may send to the post's page), and clicks nothing: the way writes are checked on a real
     * account. Never navigates `primary`.
     */
    async dryRun(target: Target, action: WriteAction | "quote", on = true): Promise<DryRunResult> {
      const args = { postId: target.id, handle: target.handle, action, on, dryRun: true };
      const out: DryRunResult = { action, on, context: "primary", navigated: false, primary: null, act: null, error: null };
      const here = await attempt(primary, args);
      out.primary = here.report ?? null;
      if (here.kind === "done" && here.report) return out;
      if (here.kind === "elsewhere" && here.error) out.error = here.error;
      if (action === "quote") return out;
      out.context = "act";
      try {
        const ctx = actOf();
        out.navigated = await reach(ctx, target);
        const there = await poll(ctx, args);
        out.act = there.report ?? null;
        if (there.kind === "elsewhere" && there.error) out.error = there.error;
      } catch (error) {
        out.error = `throw:${codeOf(error)}`;
      }
      return out;
    },
    /** The overlay shown for the post, kept while its writes run and after they succeed. */
    overlayOf: (id: string) => posts.overlayOf(id),
    /** Calls `listener` after each flush, which follows every overlay change. */
    subscribe: (listener: () => void) => scheduler.listen(listener),
  };
}

export type Actions = ReturnType<typeof createActions>;
