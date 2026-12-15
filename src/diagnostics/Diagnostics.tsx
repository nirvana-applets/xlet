import {WebsiteCue} from "../ui/states";
import { SelfTest } from "./SelfTest";
import { Platform } from "./Platform";
import { useState } from "react";
import type { Hacklet } from "hacklet/sdk";

const destinations = [
  "/home", "/explore", "/search?q=space", "/i/bookmarks", "/i/history", "/i/chat",
  "/i/chat/requests", "/i/chat/compose", "/i/lists/create", "/i/communities/suggested",
  "/i/connect_people", "/i/premium_sign_up", "/compose/post/unsent/drafts", "/settings/profile",
  "/settings", "/settings/account", "/settings/privacy_and_safety", "/settings/direct_messages",
  "/settings/muted_keywords", "/settings/notifications", "/settings/display", "/settings/accessibility",
  "/settings/content_you_see", "/settings/security_and_account_access", "/settings/contacts",
  "/settings/audience_and_tagging", "/settings/data", "/settings/explore", "/settings/languages",
  "/settings/mute_and_block", "/settings/your_tweets", "/settings/spaces", "/settings/ads_preferences",
  "/settings/blocked/all", "/settings/muted/all", "/settings/sessions", "/settings/connected_accounts",
  "/settings/off_twitter_activity", "/settings/notifications/filters", "/settings/notifications/advanced_filters",
  "/settings/notifications/email_notifications", "/settings/notifications/push_notifications",
  "/settings/about", "/settings/about_your_account", "/settings/screen_name", "/settings/add_muted_keyword",
  "/settings/explore/location", "/i/history/likes", "/compose/post/unsent/scheduled", "/i/grok"
];

export function Diagnostics({ client, openSignIn }: { client: Hacklet; openSignIn: () => void }) {
  const [report, show] = useState("");
  const [index, select] = useState(0);
  const primary = client.context("primary");
  async function inspect(id: string) {
    const ctx = client.context(id);
    const path = new URL(ctx.state.url).pathname;
    const known = [...destinations, "/compose/post", "/", "/i/flow/login", "/login", "/account/access"];
    const landing = known.some(p => p.split("?")[0] === path) ? path : "other";
    try {
      show(landing + " " + await ctx.read<string>({ reader: "siteCensus" }));
    } catch { show(landing + " unavailable"); }
  }
  function go(path: string, id = "primary") {
    show("Opening " + path.split("?")[0]);
    client.context(id).navigate("https://x.com" + path).catch(() => show("Navigation failed"));
  }
  return <main style={{ padding: "56px 16px", font: "14px system-ui", overflowWrap: "anywhere" }}>
    <h1>X diagnostics</h1>
    <style>{"button{min-height:48px;min-width:48px}"}</style>
    <SelfTest client={client}/>
    <Platform client={client} />
    <button onClick={() => inspect("primary")}>Inspect</button>
    <button onClick={() => { const next = (index + 1) % destinations.length; select(next); go(destinations[next]); }}>Next</button>
    <button onClick={() => go("/compose/post", "act")}>Composer</button>
    <button onClick={() => inspect("act")}>Inspect act</button>
    <button onClick={() => primary.click({ role: "tab", name: "For you" }).then(() => inspect("primary"), () => show("Tab unavailable"))}>For you</button>
    <button onClick={() => primary.click({ role: "tab", name: "Following" }).then(() => inspect("primary"), () => show("Tab unavailable"))}>Following</button>
    <button onClick={() => primary.click({ css: 'button[aria-label="Account menu"]', strict: true }).catch(() => show("Menu unavailable"))}>Account</button>
    <button onClick={() => primary.click({ css: "article a[href*='/status/']", nth: 0 }).catch(() => show("Time unavailable"))}>Detail</button>
    <button onClick={() => primary.click({ css: "article a[href^='/']", nth: 0 }).catch(() => show("Profile unavailable"))}>Author</button>
    <button onClick={() => go("/home")}>Home</button>
    <button onClick={() => go("/i/chat/requests")}>Requests</button>
    <button onClick={() => go("/i/chat")}>Inbox</button>
    <button onClick={() => go("/explore")}>Explore</button>
    <button onClick={() => primary.fill({ css: 'input[type=search],input[role=combobox],input[role=searchbox]', strict: true }, "space").catch(() => show("Search unavailable"))}>Suggest</button>
    <button onClick={() => client.context("act").click({ css: 'button[aria-label="Add a GIF"]', strict: true }).catch(() => show("GIF unavailable"))}>GIF</button>
    {["light", "dim", "lightsout"].map(theme => <button key={theme} onClick={() => {
      document.documentElement.dataset.theme = theme;
      show("Palette " + theme);
    }}>{theme}</button>)}
    <style>{"[data-theme=light]{background:#fff;color:#0f1419}[data-theme=dim]{background:#15202b;color:#f7f9f9}[data-theme=lightsout]{background:#000;color:#e7e9ea}"}</style>
    <button onClick={() => primary.scroll({ by: { y: 740 } }).catch(() => show("Scroll unavailable"))}>Scroll</button>
    {/^\/ taps .*sign-in-(link|control)/.test(report) && <button onClick={() => {
      if (new URL(primary.state.url).pathname === "/") openSignIn();
    }}>Sign in <WebsiteCue/></button>}
    <p role="status">{report}</p>
  </main>;
}
