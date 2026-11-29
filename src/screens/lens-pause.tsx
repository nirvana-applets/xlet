import { useMemo } from "react";
import { useCommand, useRouter, type CurrentScreen } from "@nirvanacp/sdk/react";
import { VerdictBadge } from "../components/verdict";
import { useLens, type PauseChoice } from "../lens";
import { setComposeText, verdictOf } from "../lens-store";
import { validId } from "../model";
import { useToast } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { Sheet } from "../ui/sheet";

interface PausedPost { postId: string; at: number | null; reposted: boolean }

function parsePost(value: string | undefined): PausedPost | null {
  try {
    const parsed = JSON.parse(value ?? "") as PausedPost;
    return validId(parsed?.postId) ? { postId: parsed.postId, at: typeof parsed.at === "number" ? parsed.at : null, reposted: false } : null;
  } catch {
    return null;
  }
}

/**
 * P14: a pause before reposting a post Lens found false or missing context. The reader can read
 * the check, quote the post with Lens's one-line note, or repost anyway; each choice is counted
 * for the Lens tab's week. Nothing is blocked: Repost anyway opens the usual repost sheet.
 */
export function LensPauseScreen({ screen }: { screen: CurrentScreen }) {
  const { navigate, back, active } = useRouter();
  const lens = useLens();
  const { show } = useToast();
  const quote = useCommand<{ id: string; at: number | null }>("quote", active);
  const post = useMemo(() => parsePost(screen.params.post), [screen.params.post]);
  const verdict = post ? verdictOf(post.postId) : null;

  if (!post || !verdict) {
    // Nothing to pause for: carry on to the repost sheet.
    return <Sheet title="Repost"><div className="sheet-actions">
      <button type="button" className="sheet-action row-press" onClick={() => navigate({ screen: "repost", params: { post: screen.params.post ?? "" }, mode: "replace" })}>
        <Icon name="repost" /><span>Continue to repost</span>
      </button>
    </div></Sheet>;
  }

  const record = (choice: PauseChoice) => { void lens.pause(verdict.checkId, choice).catch(() => undefined); };
  const read = () => { record("read"); navigate({ screen: "lens-check", params: { check: verdict.checkId }, mode: "replace" }); };
  const anyway = () => { record("anyway"); navigate({ screen: "repost", params: { post: screen.params.post ?? "" }, mode: "replace" }); };
  const withNote = async () => {
    record("note");
    setComposeText(verdict.note);
    back();
    const result = await quote({ id: post.postId, at: post.at });
    if (result.outcome !== "observed" && result.outcome !== "cancelled") {
      setComposeText("");
      show({ text: "Couldn't open the quote. Try again." });
    }
  };

  return <Sheet title="Before you repost">
    <div className="lens-pause">
      <VerdictBadge verdict={verdict.verdict} size="large" />
      <p className="lens-summary">Lens checked this post{screen.params.author ? ` by @${screen.params.author}` : ""}{verdict.chipText ? `: ${verdict.chipText}` : "."}</p>
      {verdict.note && <blockquote className="lens-pause-note" dir="auto">{verdict.note}</blockquote>}
      <p className="post-meta">You can still repost it. Lens asks once per post.</p>
    </div>
    <div className="sheet-actions">
      <button type="button" className="sheet-action row-press" onClick={read}>
        <Icon name="lens" /><span>Read the check</span>
      </button>
      {verdict.note && <button type="button" className="sheet-action row-press" onClick={() => void withNote()}>
        <Icon name="edit" /><span className="sheet-action-text"><span>Repost with the note</span><small>Quotes the post with Lens's note</small></span>
      </button>}
      <button type="button" className="sheet-action row-press" onClick={anyway}>
        <Icon name="repost" /><span>Repost anyway</span>
      </button>
    </div>
  </Sheet>;
}
