import {WebsiteCue} from "../../ui/states";
import { useRouterActions } from "hacklet/sdk/react";
import { useToast } from "../../ui/feedback";

export function Unavailable({ url }: { url: string | null }) {
  const { back,viewWebsite,navigate } = useRouterActions();
  const { show } = useToast();
  const page = url ? new URL(url) : null;
  async function copy() {
    try {
      await navigator.clipboard.writeText(page!.href);
      show({ text: "Link copied" });
    } catch { show({ text: "Couldn't copy the link" }); }
  }
  return <section className="unavailable">
    {page?.origin==="https://x.com"?
      <button className="button primary" onClick={()=>viewWebsite("primary")}>Continue on X <WebsiteCue/></button>:
      <button className="button primary" onClick={()=>navigate({url:"/home",mode:"replace",sameDocument:true})}>Return Home</button>}
    <button className="button secondary" onClick={() => back()}>Back</button>
    {page?.origin === "https://x.com" && <button className="button" onClick={copy}>Copy link</button>}
  </section>;
}
