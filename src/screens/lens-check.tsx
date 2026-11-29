import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, type CurrentScreen } from "@nirvanacp/sdk/react";
import { VerdictBadge } from "../components/verdict";
import {
  ago, CONFIDENCE_LABELS, DEPTH_LABELS, ENDED, LensError, lensMessage, SOURCE_LABELS, useLens,
  type CheckPost, type Claim, type Depth, type LensCheck, type Source,
} from "../lens";
import { validId } from "../model";
import { useToast } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { Sheet } from "../ui/sheet";
import { Notice } from "../ui/states";

const POLL_MS = 1000;
/** Two failed reads in a row mean Lens is unavailable, not slow. */
const MAX_FAILURES = 2;
const DEADLINES: Record<Depth, number> = { quick: 20, balanced: 45, deep: 90 };

/** The check each open sheet started, so the sheet coming back does not start another one. */
const started = new Map<string, string>();

function parsePost(value: string | undefined): CheckPost | null {
  try {
    const post = JSON.parse(value ?? "") as CheckPost;
    return validId(post?.postId) && typeof post.url === "string" && typeof post.text === "string" && post.text.trim()
      ? { postId: post.postId, url: post.url, author: typeof post.author === "string" ? post.author : "", text: post.text } : null;
  } catch {
    return null;
  }
}

const isDepth = (value: string | undefined): value is Depth => value === "quick" || value === "balanced" || value === "deep";

/**
 * A Lens check in a sheet. Opened from a post's Verify button it starts a check (or picks a depth
 * first, after a long press); opened from the Lens tab it shows a check by id. While the check
 * runs the sheet reads it about once a second and shows each step; then it shows the result.
 */
export function LensCheckScreen({ screen }: { screen: CurrentScreen }) {
  const lens = useLens();
  const post = useMemo(() => parsePost(screen.params.post), [screen.params.post]);
  const [depth, setDepth] = useState<Depth | null>(screen.params.pick === "1" ? null : isDepth(screen.params.depth) ? screen.params.depth : "balanced");
  const [checkId, setCheckId] = useState<string | null>(screen.params.check ?? started.get(screen.key) ?? null);
  const [check, setCheck] = useState<LensCheck | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  // The post a new check starts from: the sheet's own, or the check's copy of it once it loads.
  const [subject, setSubject] = useState<CheckPost | null>(post);
  useEffect(() => {
    if (!subject && check) setSubject({ postId: check.postId, url: check.url, author: check.author, text: check.text });
  }, [subject, check]);

  // Start a check of the post at the chosen depth. The service reuses a running or recent one.
  useEffect(() => {
    if (checkId || !subject || !depth) return;
    let live = true;
    lens.start(subject, depth).then(
      answer => { if (!live) return; started.set(screen.key, answer.checkId); setCheckId(answer.checkId); },
      failure => { if (live) setError(failure); });
    return () => { live = false; };
  }, [checkId, subject, depth, attempt, lens, screen.key]);

  // Read the check until it ends.
  useEffect(() => {
    if (!checkId) return;
    let live = true;
    let timer = 0;
    let failures = 0;
    const read = async () => {
      try {
        const next = await lens.get(checkId);
        if (!live) return;
        failures = 0;
        setCheck(next);
        setError(null);
        if (ENDED.has(next.status)) return;
      } catch (failure) {
        if (!live) return;
        failures += 1;
        if (failures >= MAX_FAILURES || failure instanceof LensError) { setError(failure); return; }
      }
      timer = window.setTimeout(read, POLL_MS);
    };
    void read();
    return () => { live = false; window.clearTimeout(timer); };
  }, [checkId, attempt, lens]);

  const retry = () => { setError(null); setAttempt(count => count + 1); };
  // A new check of the same post, at the same or another depth.
  const again = subject ? (next: Depth) => {
    started.delete(screen.key);
    setCheck(null);
    setError(null);
    setCheckId(null);
    setDepth(next);
  } : undefined;

  if (!post && !checkId) return <Sheet title="Lens"><Notice title="Can't check this post" role="alert"><p>The post's text is missing.</p></Notice></Sheet>;
  if (!depth && !checkId) return <Sheet title="Check with Lens"><DepthPicker onPick={setDepth} /></Sheet>;

  const view = check ?? null;
  return <Sheet title="Lens check">
    {(post || view) && <div className="sheet-post lens-post">
      <strong>@{post?.author || view?.author}</strong>
      <p dir="auto">{post?.text ?? view?.excerpt}</p>
    </div>}
    {error ? <LensFailure error={error} onRetry={retry} />
      : !view ? <Steps check={null} />
      : !ENDED.has(view.status) ? <Running check={view} />
      : view.status === "done" ? <Result check={view} again={again} />
      : <Ended check={view} again={again} />}
  </Sheet>;
}

function DepthPicker({ onPick }: { onPick(depth: Depth): void }) {
  return <div className="sheet-actions">
    {(Object.keys(DEPTH_LABELS) as Depth[]).map(depth => <button type="button" key={depth} className="sheet-action row-press lens-depth" onClick={() => onPick(depth)}>
      <Icon name="lens" />
      <span><span>{DEPTH_LABELS[depth].label}</span><small>{DEPTH_LABELS[depth].note}</small></span>
    </button>)}
  </div>;
}

export function LensFailure({ error, onRetry }: { error: unknown; onRetry(): void }) {
  const message = lensMessage(error);
  const fixable = message.code === "CONFIGURATION_REQUIRED" || message.code === "MODEL_NOT_CONFIGURED";
  return <Notice title={message.title} role="alert">
    <p>{message.text}</p>
    {!fixable && <p>Your post and your feed aren't affected.</p>}
    <div className="row-buttons"><button type="button" className="button secondary" onClick={onRetry}>Try again</button></div>
  </Notice>;
}

/** P09: the steps, live, with Stop. Stopping keeps the sources found so far. */
function Running({ check }: { check: LensCheck }) {
  const lens = useLens();
  const [stopping, setStopping] = useState(false);
  const { show } = useToast();
  const left = Math.max(0, Math.round(DEADLINES[check.depth] - (Date.now() - Date.parse(check.createdAt)) / 1000));
  const stop = async () => {
    setStopping(true);
    try { await lens.stop(check.checkId); } catch { setStopping(false); show({ text: "Couldn't stop Lens. Try again." }); }
  };
  return <>
    <Steps check={check} left={left} />
    <div className="lens-buttons">
      <button type="button" className="button secondary" disabled={stopping} aria-busy={stopping} onClick={() => void stop()}>
        {stopping ? "Stopping…" : "Stop and show what Lens found"}
      </button>
    </div>
  </>;
}

const PENDING_STEPS = ["Finding the claims", "Searching sources", "Comparing what sources say", "Writing the result"];

function Steps({ check, left }: { check: LensCheck | null; left?: number }) {
  const steps = check?.steps ?? PENDING_STEPS.map((label, index) => ({ id: String(index), label, state: index === 0 ? "active" : "pending", detail: "" }));
  return <section className="lens-steps" aria-live="polite" aria-busy="true">
    <p className="lens-checking"><span className="spinner" aria-hidden="true" /> Lens is checking…
      {left !== undefined && left > 0 && <span className="post-meta"> About {left} s left</span>}</p>
    <ol>
      {steps.map(step => <li key={step.id} className={`lens-step ${step.state}`}>
        <span className="lens-step-mark" aria-hidden="true">{step.state === "done" ? <Icon name="check" /> : step.state === "active" ? <span className="spinner" /> : null}</span>
        <span><span className="lens-step-label">{step.label}</span>{step.detail && <small>{step.detail}</small>}</span>
        <span className="visually-hidden">{step.state === "done" ? ", done" : step.state === "active" ? ", running" : ""}</span>
      </li>)}
    </ol>
  </section>;
}

/** M48: stopped, out of time, or failed. Finished work is kept and shown. */
function Ended({ check, again }: { check: LensCheck; again?: (depth: Depth) => void }) {
  if (check.status === "failed") {
    return <Notice title={check.error?.code === "DECLINED" ? "Lens couldn't check this post" : "Lens couldn't finish"} role="alert">
      <p>{check.error?.message ?? "Something went wrong."}</p>
      <p>Your post and your feed aren't affected.</p>
      {again && <div className="row-buttons"><button type="button" className="button secondary" onClick={() => again(check.depth)}>Try again</button></div>}
    </Notice>;
  }
  return <section className="lens-result">
    <h3 className="lens-partial">{check.status === "timeout" ? "Partial check · Lens ran out of time" : "Partial check · You stopped Lens"}</h3>
    {check.couldNotCheck.map(text => <p key={text} className="post-meta">{text}</p>)}
    {check.sources.length > 0 && <Sources sources={check.sources} claims={[]} title={`Sources found so far (${check.sources.length})`} />}
    {again && <div className="lens-buttons">
      <button type="button" className="button secondary" onClick={() => again(check.depth)}>Try again</button>
      {check.depth !== "deep" && <button type="button" className="button primary" onClick={() => again("deep")}>Try a Deep check</button>}
    </div>}
    <Footer check={check} />
  </section>;
}

/** P10 with P16: verdict, summary, claims, sources, what Lens couldn't check, and feedback. */
function Result({ check, again }: { check: LensCheck; again?: (depth: Depth) => void }) {
  const verdict = check.verdict ?? "unverified";
  const meta = [check.confidence ? CONFIDENCE_LABELS[check.confidence] : null, `${check.sources.length} ${check.sources.length === 1 ? "source" : "sources"}`,
    ago(check.checkedAt), DEPTH_LABELS[check.depth].label].filter(Boolean).join(" · ");
  const deeper = again && check.depth !== "deep" && (verdict === "unverified" || verdict === "developing" || verdict === "mixed");
  return <section className="lens-result">
    <div className="lens-verdict"><VerdictBadge verdict={verdict} size="large" /></div>
    {check.summary && <p className="lens-summary">{check.summary}</p>}
    <p className="post-meta">{meta}</p>
    {verdict === "opinion" && <p className="lens-note">No check needed. This post shares an opinion, and Lens doesn't rate opinions.</p>}
    {verdict === "unverified" && <p className="lens-note">Lens couldn't find two independent sources that settle this.</p>}
    {check.claims.length > 0 && <ol className="lens-claims">
      {check.claims.map(claim => <ClaimRow key={claim.index} claim={claim} />)}
    </ol>}
    {check.couldNotCheck.length > 0 && <div className="lens-note"><strong>Couldn't check</strong>
      <ul>{check.couldNotCheck.map(text => <li key={text}>{text}</li>)}</ul></div>}
    {check.sources.length > 0 && <Sources sources={check.sources} claims={check.claims} title={`Sources Lens used (${check.sources.length})`} />}
    {check.setAside.length > 0 && <div className="lens-note"><strong>Set aside by Lens</strong>
      <ul>{check.setAside.map(text => <li key={text}>{text}</li>)}</ul></div>}
    {deeper && <div className="lens-buttons"><button type="button" className="button primary" onClick={() => again("deep")}>Try a Deep check</button></div>}
    <Footer check={check} />
  </section>;
}

function ClaimRow({ claim }: { claim: Claim }) {
  return <li className="lens-claim">
    <span className="lens-claim-number" aria-hidden="true">{claim.index + 1}</span>
    <div className="lens-claim-main">
      <p className="lens-quote" dir="auto">“{claim.quote}”</p>
      {claim.verdict === "opinion" ? <p className="post-meta">Opinion · not rated</p> : <VerdictBadge verdict={claim.verdict} />}
      {claim.explanation && claim.verdict !== "opinion" && <p>{claim.explanation}</p>}
      {claim.numbers.map(number => <dl key={`${number.label}${number.claimed}`} className="lens-numbers">
        {number.label && <dt className="lens-number-label">{number.label}</dt>}
        {number.baseline && <div><dt>Before</dt><dd>{number.baseline}</dd></div>}
        <div><dt>Claimed</dt><dd>{number.claimed} {number.unit}</dd></div>
        <div className="actual"><dt>Actual</dt><dd>{number.actual} {number.unit}</dd></div>
      </dl>)}
      {claim.sourceIds.length > 0 && <p className="post-meta">Sources: {claim.sourceIds.join(", ")}</p>}
    </div>
  </li>;
}

type SourceFilter = "all" | "supports" | "contradicts" | "primary";
const STANCE_WORDS = { supports: "Supports", contradicts: "Contradicts", context: "Explains" } as const;

/** P11: the sources, filterable by what they say. A source opens as its website. */
function Sources({ sources, claims, title }: { sources: Source[]; claims: Claim[]; title: string }) {
  const { navigate } = useRouter();
  const [filter, setFilter] = useState<SourceFilter>("all");
  const count = (kind: SourceFilter) => sources.filter(source => matches(source, kind)).length;
  const filters = (["all", "supports", "contradicts", "primary"] as SourceFilter[]).filter(kind => kind === "all" || count(kind) > 0);
  const shown = sources.filter(source => matches(source, filter));
  return <section className="lens-sources" aria-label={title}>
    <h3>{title}</h3>
    {claims.length > 0 && filters.length > 1 && <div className="lens-filters" role="group" aria-label="Show sources">
      {filters.map(kind => <button type="button" key={kind} className="lens-filter" aria-pressed={filter === kind} onClick={() => setFilter(kind)}>
        {kind === "all" ? "All" : kind === "primary" ? "Primary" : STANCE_WORDS[kind]} {count(kind)}
      </button>)}
    </div>}
    <ul>
      {shown.map(source => <li key={source.id} className="lens-source">
        <p className="lens-source-type">{source.id} · {SOURCE_LABELS[source.type]}</p>
        <button type="button" className="lens-source-title" onClick={() => navigate({ url: source.url })}>{source.title || source.domain}</button>
        <p className="post-meta">{[source.domain, source.publishedAt].filter(Boolean).join(" · ")}</p>
        {source.excerpt && <p dir="auto">{source.excerpt}</p>}
        {source.stance.map(stance => <p key={`${stance.claimIndex}${stance.kind}`} className={`lens-stance ${stance.kind}`}>
          {STANCE_WORDS[stance.kind]} claim {stance.claimIndex + 1}</p>)}
      </li>)}
    </ul>
  </section>;
}

function matches(source: Source, filter: SourceFilter) {
  if (filter === "all") return true;
  if (filter === "primary") return source.type === "primary" || source.type === "official" || source.type === "peer_reviewed";
  return source.stance.some(stance => stance.kind === filter);
}

/** Every check says Lens can make mistakes, and takes Helpful and Report an error. */
function Footer({ check }: { check: LensCheck }) {
  const lens = useLens();
  const { show } = useToast();
  const [helpful, setHelpful] = useState<boolean | null>(check.feedback?.helpful ?? null);
  const [reporting, setReporting] = useState(false);
  const [report, setReport] = useState("");
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (reporting) field.current?.focus(); }, [reporting]);

  const send = async (body: { helpful?: boolean; report?: string }) => {
    setBusy(true);
    try {
      await lens.feedback(check.checkId, body);
      if (body.report) { setReporting(false); setReport(""); show({ text: "Thanks. Your report was sent." }); }
      else show({ text: "Thanks for the feedback." });
      return true;
    } catch (error) {
      show({ text: lensMessage(error).title });
      return false;
    } finally {
      setBusy(false);
    }
  };
  const rate = async (value: boolean) => {
    const before = helpful;
    setHelpful(value);
    if (!await send({ helpful: value })) setHelpful(before);
  };

  return <footer className="lens-footer">
    <p className="post-meta">Lens can make mistakes. Checks are private to you.</p>
    <div className="lens-feedback" role="group" aria-label="Was this check helpful?">
      <span>Helpful?</span>
      <button type="button" className="lens-filter" aria-pressed={helpful === true} disabled={busy} onClick={() => void rate(true)}>Yes</button>
      <button type="button" className="lens-filter" aria-pressed={helpful === false} disabled={busy} onClick={() => void rate(false)}>No</button>
      <button type="button" className="lens-report" aria-expanded={reporting} onClick={() => setReporting(open => !open)}>Report an error</button>
    </div>
    {reporting && <div className="lens-report-form">
      <label htmlFor={`report-${check.checkId}`}>What did Lens get wrong?</label>
      <textarea id={`report-${check.checkId}`} ref={field} rows={3} maxLength={1000} value={report} onChange={event => setReport(event.target.value)} />
      <div className="confirm-buttons">
        <button type="button" className="button secondary small" onClick={() => setReporting(false)}>Cancel</button>
        <button type="button" className="button primary small" disabled={busy || !report.trim()} aria-busy={busy} onClick={() => void send({ report })}>Send</button>
      </div>
    </div>}
  </footer>;
}
