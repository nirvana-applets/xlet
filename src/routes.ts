import type { CurrentScreen, RouterOptions } from "hacklet/sdk/router";

const reserved = new Set("home explore search notifications messages i settings compose hashtag account login logout signup tos privacy intent share jobs".split(" "));
export function destination(screen: CurrentScreen) {
  const { handle } = screen.params;
  if (handle !== undefined && (!/^[a-z0-9_]{1,15}$/i.test(handle) || reserved.has(handle.toLowerCase()))) return "unavailable";
  return screen.id;
}

const routes: RouterOptions["routes"] = [];
function add(screen: string, paths: string, query?: string[]) {
  for (const [i, pattern] of paths.split(" ").entries()) {
    routes.push({ id: i ? screen + "-" + i : screen, screen, pattern, query });
  }
}
export type Step = "login" | "signup" | "challenge" | "passcode";
const steps = new Map<string,Step>([
  ["/i/flow/login","login"], ["/login","login"], ["/i/flow/signup","signup"], ["/signup","signup"],
  ["/account/access","challenge"], ["/i/chat/passcode","passcode"], ["/i/chat/unlock","passcode"],
  ["/i/chat/pin/recovery","passcode"], ["/i/chat/pin","passcode"], ["/i/chat/setup","passcode"],
]);
export function protectedStep(raw:string|null) {
  if (!raw || !URL.canParse(raw)) return;
  const url = new URL(raw);
  if (url.origin === "https://x.com") return steps.get(url.pathname);
}
add("handoff", [...steps.keys()].join(" "));
add("site-action", "/logout /settings/security");
add("report", "/i/safety/:step");
add("home", "/home /");
add("explore", "/explore /explore/tabs/:tab");
add("search", "/search", ["q"]);
add("search-entry", "/search");
add("hashtag", "/hashtag/:tag");
add("notifications", "/notifications /notifications/verified /notifications/mentions");
add("message-new", "/i/chat/compose");
add("message-requests", "/i/chat/requests");
add("messages", "/i/chat /messages");
add("conversation", "/i/chat/:id /i/chat/:id/info /i/chat/:id/search");
add("bookmarks", "/i/bookmarks");
add("history", "/i/history /i/history/likes");
add("list-edit", "/i/lists/create /i/lists/:id/edit /i/lists/:id/members/suggested");
add("list", "/i/lists/:id /i/lists/:id/members /i/lists/:id/followers");
add("communities", "/i/communities/suggested");
add("community", "/i/communities/:id /i/communities/:id/about /i/communities/:id/members");

add("status-short", "/i/web/status/:id");
add("premium", "/i/premium_sign_up");
add("calls", "/i/calls");
add("grok", "/i/grok");
add("spaces", "/i/spaces /i/spaces/:id");
add("drafts", "/compose/post/unsent/drafts /compose/post/unsent/scheduled");
add("edit-profile", "/settings/profile");
const settings = [
  "about", "about_your_account", "accessibility", "account", "add_muted_keyword",
  "ads_preferences", "audience_and_tagging", "blocked/all", "connected_accounts",
  "contacts", "content_you_see", "data", "direct_messages", "display", "explore",
  "explore/location", "languages", "mute_and_block", "muted/all", "muted_keywords",
  "notifications", "notifications/advanced_filters", "notifications/email_notifications",
  "notifications/filters", "notifications/push_notifications", "off_twitter_activity",
  "privacy_and_safety", "screen_name", "security_and_account_access", "sessions",
  "spaces", "your_tweets",
];
add("settings", ["/settings", ...settings.map(name => "/settings/" + name)].join(" "));
add("post", "/:handle/status/:id /:handle/status/:id/photo/:n /:handle/status/:id/video/:n");
add("post-lists", ["quotes", "retweets", "likes", "hidden", "history"].map(s => "/:handle/status/:id/" + s).join(" "));


add("follow-lists", "/:handle/followers /:handle/following /:handle/verified_followers /:handle/followers_you_follow");
add("lists", "/:handle/lists /:handle/lists/memberships");

add("profile", "/:handle /:handle/with_replies /:handle/highlights /:handle/articles /:handle/media /:handle/likes /:handle/reposts /:handle/videos");
add("unavailable", "/*");

// A confirmed protected step is narrower than an explicit View website from the shell.
let chatUnlock=false;
export function chatPage(raw:string|null) {
  if (!raw || !URL.canParse(raw)) return false;
  const url=new URL(raw);
  return url.origin==="https://x.com" && (/^\/i\/chat(?:\/|$)/.test(url.pathname) || url.pathname==="/messages");
}
export function unlocking(){return chatUnlock;}
export function beginUnlock(){chatUnlock=true;limitedPin=true;}
let limitedPin = false;
export function limitWebsite(value:boolean) { limitedPin = value;chatUnlock=false; }

export const options: RouterOptions = {
  routes, decide: context => context.pin === "user" &&
    (!limitedPin || (chatUnlock?chatPage(context.url):protectedStep(context.url))) ? "website" : "custom",
  screens: ["setup","stats","ai-settings","keep","chat", "chat-thread", "compose",
    "recovery-journal", "search-entry", "gap"],
};
