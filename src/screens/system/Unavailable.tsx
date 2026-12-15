import { useRouterActions } from "hacklet/sdk/react";
import { useToast } from "../../ui/feedback";

export function Unavailable({ url }: { url: string | null }) {
  const { back } = useRouterActions();
  const { show } = useToast();
  const page = url ? new URL(url) : null;
  async function copy() {
    try {
      await navigator.clipboard.writeText(page!.href);
      show({ text: "Link copied" });
    } catch { show({ text: "Couldn't copy the link" }); }
  }
  return <section className="unavailable">
    <h2>This page isn't available in the app yet</h2>
    {page?.origin === "https://x.com" && <p>{page.host}{page.pathname}</p>}
    <button className="button secondary" onClick={() => back()}>Back</button>
    {page?.origin === "https://x.com" && <button className="button" onClick={copy}>Copy link</button>}
  </section>;
}
