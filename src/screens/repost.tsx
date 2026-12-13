import { useMemo } from "react";
import { useRouter, type CurrentScreen } from "hacklet/sdk/react";
import { validHandle, validId } from "../shared/links.ts";
import { useToast } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { Sheet } from "../ui/sheet";
import { Notice } from "../ui/states";
import { useAppData } from "../view/renderer.ts";

interface RepostPost { postId: string; handle: string | null; at: number | null; reposted: boolean }

function parsePost(value: string | undefined): RepostPost | null {
  try {
    const parsed = JSON.parse(value ?? "") as RepostPost;
    if (!validId(parsed?.postId) || typeof parsed.reposted !== "boolean") return null;
    return { ...parsed, handle: validHandle(parsed.handle) ? parsed.handle : null, at: typeof parsed.at === "number" ? parsed.at : null };
  } catch {
    return null;
  }
}

/**
 * Repost and Quote, as X's app offers them in a sheet from the repost button. Repost closes the
 * sheet at once: the row shows the new state from the post table's overlay until X confirms it,
 * and a failed write rolls it back. Quote opens X's composer holding the post, under the applet's
 * composer, which shows the quote.
 */
export function RepostScreen({ screen }: { screen: CurrentScreen }) {
  const { back } = useRouter();
  const { show } = useToast();
  const data = useAppData();
  const post = useMemo(() => parsePost(screen.params.post), [screen.params.post]);

  if (!post) return <Sheet title="Repost"><Notice title="Can't repost this post" role="alert"><p>The post details are missing.</p></Notice></Sheet>;
  const target = { id: post.postId, handle: post.handle };

  const repost = async () => {
    back();
    const next = !post.reposted;
    const { outcome, checked, current } = await data.actions.set(target, "repost", next);
    if (!current()) return;
    if (outcome === "failed") show({ text: `Couldn't ${next ? "repost" : "undo the repost"}. Try again.` });
    else if (outcome === "unknown") show({ text: "X didn't confirm the repost. Check X once the post reloads.", ...(checked ? { action: { label: "I checked", run: checked } } : {}) });
  };
  const openQuote = async () => {
    back();
    if (!await data.actions.quote(target)) show({ text: "Couldn't open the quote. Try again." });
  };

  return <Sheet title="Repost">
    <div className="sheet-actions">
      <button type="button" className="sheet-action row-press" onClick={() => void repost()}>
        <Icon name="repost" /><span>{post.reposted ? "Undo repost" : "Repost"}</span>
      </button>
      <button type="button" className="sheet-action row-press" onClick={() => void openQuote()}>
        <Icon name="edit" /><span>Quote</span>
      </button>
    </div>
  </Sheet>;
}
