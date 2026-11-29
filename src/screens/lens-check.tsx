import { useEffect, useMemo, useRef, useState } from "react";
import { useGenesis, useRouter, type CurrentScreen } from "@nirvanacp/sdk/react";
import { actionMessage } from "../actions";
import { VerdictBadge } from "../components/verdict";
import {
  ago, CONFIDENCE_LABELS, DEPTH_LABELS, ENDED, LensError, lensMessage, SOURCE_LABELS, useLens, VERDICT_LABELS,
  type CheckPost, type Claim, type Depth, type LensCheck, type MediaCheck, type Source, type ThreadEntry,
} from "../lens";
import { chooseDraft, noteCheck, useLensSettings } from "../lens-store";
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

function parsePost(value: string | undefined, draft: string | undefined): CheckPost | null {
  if (draft?.trim()) return { kind: "draft", postId: "", url: "", author: "", text: draft.trim().slice(0, 4000) };
  try {
    const post = JSON.parse(value ?? "") as CheckPost;
    const images = Array.isArray(post?.images) ? post.images.filter(image => typeof image === "string").slice(0, 4) : [];
    return validId(post?.postId) && typeof post.url === "string" && typeof post.text === "string" && post.text.trim()
      ? { kind: "post", postId: post.postId, url: post.url, author: typeof post.author === "string" ? post.author : "", text: post.text, images } : null;
  } catch {
    return null;
  }
}

/** A thread question is still being answered, so the sheet keeps reading the check. */
const answering = (check: LensCheck) => (check.thread ?? []).some(entry => entry.status === "running");

const isDepth = (value: string | undefined): value is Depth => value === "quick" || value === "balanced" || value === "deep";

/**
 * A Lens check in a sheet. Opened from a post's Verify button it starts a check (or picks a depth
 * first, after a long press); opened from the composer it checks the draft; opened from the Lens
 * tab or a chip it shows a check by id. While the check runs the sheet reads it about once a
 * second and shows each step; then it shows the result, and reads again while Lens answers a
 * question.
 */
export function LensCheckScreen({ screen }: { screen: CurrentScreen }) {
  const lens = useLens();
  const { settings } = useLensSettings();
  const post = useMemo(() => parsePost(screen.params.post, screen.params.draft), [screen.params.post, screen.params.draft]);
  const [depth, setDepth] = useState<Depth | null>(screen.params.pick === "1" ? null
    : isDepth(screen.params.depth) ? screen.params.depth : settings?.depth ?? "balanced");
  const [checkId, setCheckId] = useState<string | null>(screen.params.check ?? started.get(screen.key) ?? null);
  const [check, setCheck] = useState<LensCheck | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  // The post a new check starts from: the sheet's own, or the check's copy of it once it loads.
  const [subject, setSubject] = useState<CheckPost | null>(post);
  useEffect(() => {
    if (!subject && check) setSubject({ kind: check.kind, postId: check.postId, url: check.url, author: check.author, text: check.text, images: check.images });
    if (check) noteCheck(check);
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
        if (ENDED.has(next.status) && !answering(next)) return;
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
  const refresh = () => setAttempt(count => count + 1);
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
  const draft = (post?.kind ?? view?.kind) === "draft";
  return <Sheet title={draft ? "Check your draft" : "Lens check"}>
    {(post || view) && <div className="sheet-post lens-post">
      <strong>{draft ? "Your draft" : `@${post?.author || view?.author}`}</strong>
      <p dir="auto">{post?.text ?? view?.excerpt}</p>
    </div>}
    {error ? <LensFailure error={error} onRetry={retry} />
      : !view ? <Steps check={null} />
      : !ENDED.has(view.status) ? <Running check={view} />
      : view.status === "done" ? <Result check={view} again={again} posting={screen.params.posting === "1"} onChange={refresh} />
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

/**
 * P10 with P16: verdict, summary, claims, sources, what Lens couldn't check, and feedback. A
 * draft adds suggested wording (P08); a post adds its photo check (P13), a later verdict, Follow,
 * Share and Ask Lens (P12).
 */
function Result({ check, again, posting, onChange }: { check: LensCheck; again?: (depth: Depth) => void; posting: boolean; onChange(): void }) {
  const verdict = check.verdict ?? "unverified";
  const meta = [check.confidence ? CONFIDENCE_LABELS[check.confidence] : null, `${check.sources.length} ${check.sources.length === 1 ? "source" : "sources"}`,
    ago(check.checkedAt), DEPTH_LABELS[check.depth].label].filter(Boolean).join(" · ");
  const deeper = again && check.depth !== "deep" && (verdict === "unverified" || verdict === "developing" || verdict === "mixed");
  return <section className="lens-result">
    {check.update && <UpdateBanner check={check} />}
    <div className="lens-verdict"><VerdictBadge verdict={verdict} size="large" /></div>
    {check.summary && <p className="lens-summary">{check.summary}</p>}
    <p className="post-meta">{meta}</p>
    {check.kind === "draft" && <DraftActions check={check} posting={posting} />}
    {verdict === "opinion" && <p className="lens-note">No check needed. This post shares an opinion, and Lens doesn't rate opinions.</p>}
    {verdict === "unverified" && <p className="lens-note">Lens couldn't find two independent sources that settle this.</p>}
    {check.media && <MediaSection media={check.media} />}
    {check.claims.length > 0 && <ol className="lens-claims">
      {check.claims.map(claim => <ClaimRow key={claim.index} claim={claim} />)}
    </ol>}
    {check.couldNotCheck.length > 0 && <div className="lens-note"><strong>Couldn't check</strong>
      <ul>{check.couldNotCheck.map(text => <li key={text}>{text}</li>)}</ul></div>}
    {check.sources.length > 0 && <Sources sources={check.sources} claims={check.claims} title={`Sources Lens used (${check.sources.length})`} />}
    {check.setAside.length > 0 && <div className="lens-note"><strong>Set aside by Lens</strong>
      <ul>{check.setAside.map(text => <li key={text}>{text}</li>)}</ul></div>}
    {deeper && <div className="lens-buttons"><button type="button" className="button primary" onClick={() => again("deep")}>Try a Deep check</button></div>}
    {check.kind === "post" && <PostTools check={check} />}
    <AskLens check={check} onAsked={onChange} />
    <Footer check={check} />
  </section>;
}

/** P16: a later check of a followed or developing post came to another verdict. */
function UpdateBanner({ check }: { check: LensCheck }) {
  const { navigate } = useRouter();
  const update = check.update!;
  return <div className="lens-update" role="status">
    <p><strong>Verdict changed</strong> · {ago(update.at)}</p>
    <p className="lens-update-change"><VerdictBadge verdict={update.from} /> <Icon name="right" className="inline-icon" /> <VerdictBadge verdict={update.to} /></p>
    {update.note && <p>{update.note}</p>}
    <button type="button" className="text-button" onClick={() => navigate({ screen: "lens-check", params: { check: update.checkId }, mode: "replace" })}>Read the new check</button>
  </div>;
}

/** P08: the draft's suggested wording, and Post as written when the check came from Post. */
function DraftActions({ check, posting }: { check: LensCheck; posting: boolean }) {
  const { back } = useRouter();
  const choose = (choice: Parameters<typeof chooseDraft>[0]) => { back(); chooseDraft(choice); };
  if (!check.rewrite && !posting) return null;
  return <div className="lens-draft">
    {check.rewrite && <><h3>Suggested wording</h3><p className="lens-rewrite" dir="auto">{check.rewrite}</p></>}
    <div className="lens-buttons">
      {check.rewrite && <button type="button" className="button primary" onClick={() => choose({ kind: "rewrite", text: check.rewrite })}>Use suggested wording</button>}
      {posting && <button type="button" className="button secondary" onClick={() => choose({ kind: "post" })}>Post as written</button>}
    </div>
  </div>;
}

/** P13: what Lens found about the post's photos. */
function MediaSection({ media }: { media: MediaCheck }) {
  return <section className="lens-media" aria-label="Photo check">
    <h3>Photo check</h3>
    {media.summary && <p>{media.summary}</p>}
    {media.findings.length > 0 && <ul className="lens-findings">
      {media.findings.map(finding => <li key={finding.label} className={finding.ok ? "ok" : "flag"}>
        <span className="lens-finding-mark" aria-hidden="true"><Icon name={finding.ok ? "check" : "close"} /></span>
        <span><strong>{finding.label}</strong><span className="visually-hidden">{finding.ok ? ", passes" : ", a concern"}</span>
          {finding.detail && <small>{finding.detail}</small>}</span>
      </li>)}
    </ul>}
    {media.timeline.length > 0 && <ol className="lens-timeline" aria-label="Where the photo appeared">
      {media.timeline.map(entry => <li key={`${entry.date}${entry.text}`}><strong>{entry.date}</strong> {entry.text}</li>)}
    </ol>}
  </section>;
}

/** Follow a post's check for corrections (L8), and share the check as text (M12). */
function PostTools({ check }: { check: LensCheck }) {
  const lens = useLens();
  const genesis = useGenesis();
  const { show } = useToast();
  const [follow, setFollow] = useState(check.follow);
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    const next = !follow;
    setBusy(true);
    setFollow(next);
    try {
      await lens.follow(check.checkId, next);
      show({ text: next ? "Lens will check this post again and tell you if the verdict changes." : "Lens stopped following this post." });
    } catch (error) {
      setFollow(!next);
      show({ text: lensMessage(error).title });
    } finally {
      setBusy(false);
    }
  };
  const share = async () => {
    try {
      await genesis.share({ text: shareText(check), url: check.url });
    } catch (error) {
      show({ text: actionMessage(error, "Couldn't share this check.") });
    }
  };
  return <div className="lens-tools">
    <button type="button" className="lens-filter" aria-pressed={follow} disabled={busy} onClick={() => void toggle()}>
      {follow ? "Following for changes" : "Tell me if this changes"}
    </button>
    {genesis.limits.userActions === true && <button type="button" className="lens-filter" onClick={() => void share()}>
      <Icon name="share" className="inline-icon" /> Share check
    </button>}
  </div>;
}

/** The check as plain text for the share sheet: verdict, summary and the top sources. */
function shareText(check: LensCheck): string {
  const verdict = VERDICT_LABELS[check.update?.to ?? check.verdict ?? "unverified"];
  const sources = check.sources.slice(0, 3).map(source => `• ${source.title || source.domain} (${source.domain}) ${source.url}`);
  return [`Lens check of @${check.author}'s post: ${verdict}`, check.summary, sources.length ? `Sources:\n${sources.join("\n")}` : "",
    "Checked with Lens in Xlet. Lens can make mistakes."].filter(Boolean).join("\n\n");
}

/** Questions to start from, by verdict; the reader can also write their own. */
function suggestions(check: LensCheck): string[] {
  const verdict = check.verdict ?? "unverified";
  if (verdict === "false") return ["What's actually true?", "Where did this claim come from?", "Which source is strongest?"];
  if (verdict === "context") return ["What context is missing?", "Is the number itself right?", "Which source is strongest?"];
  if (verdict === "supported") return ["Which source is strongest?", "Does anyone disagree?", "Is this still current?"];
  if (verdict === "opinion") return ["Is any of this checkable?", "What facts is this opinion about?"];
  return ["What would settle this?", "What do the sources agree on?", "Which source is strongest?"];
}

/** P12: follow-up questions, answered from the check's own sources with [S1] citations. */
function AskLens({ check, onAsked }: { check: LensCheck; onAsked(): void }) {
  const lens = useLens();
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const thread = check.thread ?? [];
  const waiting = thread.some(entry => entry.status === "running");
  const asked = new Set(thread.map(entry => entry.question));
  const send = async (text: string) => {
    const value = text.trim();
    if (!value || busy || waiting) return;
    setBusy(true);
    setError(null);
    try {
      await lens.ask(check.checkId, value);
      setQuestion("");
      onAsked();
    } catch (failure) {
      setError(lensMessage(failure).text);
    } finally {
      setBusy(false);
    }
  };
  return <section className="lens-ask" aria-label="Ask Lens">
    <h3>Ask Lens</h3>
    {thread.length > 0 && <ol className="lens-thread">
      {thread.map(entry => <ThreadRow key={entry.id} entry={entry} sources={check.sources} />)}
    </ol>}
    <div className="lens-filters" role="group" aria-label="Suggested questions">
      {suggestions(check).filter(text => !asked.has(text)).map(text =>
        <button type="button" key={text} className="lens-filter" disabled={busy || waiting} onClick={() => void send(text)}>{text}</button>)}
    </div>
    <form className="lens-ask-form" onSubmit={event => { event.preventDefault(); void send(question); }}>
      <label className="visually-hidden" htmlFor={`ask-${check.checkId}`}>Ask about this check</label>
      <input id={`ask-${check.checkId}`} type="text" maxLength={300} placeholder="Ask about this check" value={question}
        onChange={event => setQuestion(event.target.value)} enterKeyHint="send" />
      <button type="submit" className="button primary small" disabled={busy || waiting || !question.trim()} aria-busy={busy}>Ask</button>
    </form>
    {error && <p className="inline-error" role="alert">{error}</p>}
  </section>;
}

function ThreadRow({ entry, sources }: { entry: ThreadEntry; sources: Source[] }) {
  const { navigate } = useRouter();
  const byId = new Map(sources.map(source => [source.id, source]));
  return <li className="lens-thread-entry">
    <p className="lens-question" dir="auto">{entry.question}</p>
    {entry.status === "running"
      ? <p className="post-meta" role="status"><span className="spinner" aria-hidden="true" /> Lens is answering…</p>
      : <p className={entry.status === "failed" ? "inline-error" : "lens-answer"} dir="auto">{entry.answer}</p>}
    {entry.sourceIds.length > 0 && <p className="post-meta">
      {entry.sourceIds.map(id => byId.get(id)).filter((source): source is Source => !!source).map(source =>
        <button type="button" key={source.id} className="lens-cite" onClick={() => navigate({ url: source.url })}>{source.id} {source.domain}</button>)}
    </p>}
  </li>;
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
