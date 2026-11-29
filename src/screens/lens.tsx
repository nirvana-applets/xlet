import { useCallback, useEffect, useState } from "react";
import { useAppResume, useRouter, type CurrentScreen } from "@nirvanacp/sdk/react";
import { VerdictIcon } from "../components/verdict";
import { ago, DEPTH_LABELS, ENDED, lensMessage, VERDICT_LABELS, useLens, type CheckSummary } from "../lens";
import { TopBar } from "../ui/frame";
import { Icon } from "../ui/icons";
import { rememberOpener } from "../ui/sheet";
import { Notice } from "../ui/states";
import { LensFailure } from "./lens-check";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * P15: the Lens tab. It counts this week's checks and lists every check, newest first. A check
 * opens in the check sheet. The list comes from the Lens service, so it is the same on every visit.
 */
export function LensScreen({ screen: _screen }: { screen: CurrentScreen }) {
  const lens = useLens();
  const { navigate } = useRouter();
  const [checks, setChecks] = useState<CheckSummary[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  const load = useCallback(() => {
    let live = true;
    lens.list().then(
      answer => { if (live) { setChecks(answer.checks); setError(null); } },
      failure => { if (live) setError(failure); });
    return () => { live = false; };
  }, [lens]);
  useEffect(load, [load, attempt]);
  useAppResume(() => setAttempt(count => count + 1));

  // A running check moves on while the list shows it: read again until none runs.
  const runs = checks?.some(check => !ENDED.has(check.status)) ?? false;
  useEffect(() => {
    if (!runs) return;
    const timer = window.setTimeout(() => setAttempt(count => count + 1), 2000);
    return () => window.clearTimeout(timer);
  }, [runs, checks]);

  const open = (check: CheckSummary) => {
    rememberOpener();
    navigate({ screen: "lens-check", params: { check: check.checkId } });
  };

  const since = Date.now() - WEEK_MS;
  const week = (checks ?? []).filter(check => Date.parse(check.createdAt) >= since);
  const flagged = week.filter(check => check.verdict === "false" || check.verdict === "context").length;
  const held = week.filter(check => check.held).length;
  const followed = (checks ?? []).filter(check => check.follow);
  const settings = <button type="button" className="icon-button" aria-label="Lens settings" onClick={() => navigate({ screen: "lens-settings" })}>
    <Icon name="settings" /></button>;

  return <div className="screen lens-hub">
    <TopBar title="Lens" sub="Fact checks of posts" actions={settings} />
    {error && !checks ? <LensFailure error={error} onRetry={() => setAttempt(count => count + 1)} />
      : !checks ? <div className="notice" role="status" aria-busy="true"><span className="spinner" aria-hidden="true" /><p>Loading your checks…</p></div>
      : checks.length === 0 ? <Notice title="No checks yet">
        <p>Tap <Icon name="lens" className="inline-icon" /> Verify on any post. Lens finds the claims, searches for sources and tells you what they say.</p>
      </Notice>
      : <>
        <section className="lens-week" aria-label="Your week">
          <h2>Your week</h2>
          <div className="lens-stats">
            <p><strong>{week.length}</strong><span>{week.length === 1 ? "check you ran" : "checks you ran"}</span></p>
            <p><strong>{flagged}</strong><span>{flagged === 1 ? "post false or missing context" : "posts false or missing context"}</span></p>
            <p><strong>{held}</strong><span>{held === 1 ? "repost you paused on" : "reposts you paused on"}</span></p>
          </div>
        </section>
        {followed.length > 0 && <section aria-label="Posts you follow">
          <h2 className="lens-heading">Posts you follow</h2>
          <ul className="lens-history">{followed.map(check => <HistoryRow key={check.checkId} check={check} open={open} />)}</ul>
        </section>}
        {error && <p className="hint" role="status">{lensMessage(error).title}. Showing the last list.</p>}
        <section aria-label="History">
          <h2 className="lens-heading">History</h2>
          <ul className="lens-history">
            {checks.map(check => <HistoryRow key={check.checkId} check={check} open={open} />)}
          </ul>
        </section>
      </>}
  </div>;
}

function HistoryRow({ check, open }: { check: CheckSummary; open(check: CheckSummary): void }) {
  const who = check.kind === "draft" ? "Your draft" : `@${check.author}`;
  const meta = [ago(check.update?.at ?? check.checkedAt ?? check.createdAt), DEPTH_LABELS[check.depth].label];
  if (check.update) meta.unshift(`Changed from ${VERDICT_LABELS[check.update.from]}`);
  return <li>
    <button type="button" className="lens-row row-press" onClick={() => open(check)}>
      <HistoryMark check={check} />
      <span className="lens-row-main">
        <span className="lens-row-title">{rowTitle(check)}</span>
        <span className="lens-row-text" dir="auto">{who} · {check.excerpt}</span>
        <span className="post-meta">{meta.join(" · ")}</span>
      </span>
    </button>
  </li>;
}

function HistoryMark({ check }: { check: CheckSummary }) {
  if (!ENDED.has(check.status)) return <span className="lens-row-mark"><span className="spinner" aria-hidden="true" /></span>;
  return <span className="lens-row-mark"><VerdictIcon verdict={check.update?.to ?? check.verdict ?? "unverified"} size={24} /></span>;
}

function rowTitle(check: CheckSummary): string {
  if (!ENDED.has(check.status)) return "Checking…";
  if (check.status === "failed") return "Lens couldn't finish";
  if (check.status !== "done") return "Partial check";
  const verdict = VERDICT_LABELS[check.update?.to ?? check.verdict ?? "unverified"];
  if (check.update) return check.update.chipText ? `${verdict} · ${check.update.chipText}` : verdict;
  return check.chipText ? `${verdict} · ${check.chipText}` : verdict;
}
