import {changeWord} from "./page/words";
import {messageAction} from "./page/messages";
import {settingRead,settingLocate,settingChange} from './page/settings';
import { suggest } from "./page/search";
import { profileTools,editFields,editReceipt,editLocate,editSave } from "./page/edit";
import { relationshipLocate,relationshipRead,relationshipChange } from "./page/relationship";
import { composeReplies,composeTools,composeExtras,composeOwner,composeOpen,composeLocate,composeSend,composeEvidence,composeReceipt } from "./page/compose";
import { collectionRead,collectionChange,dismissReport,openReport,readReport,submitReport,socialLocate,socialChange,openOptions,optionEditor,optionList,closeOptions,locateOption,activateOption,threadChoices,threadControl } from "./page/options";
import { cancelRepost,engagementReceipt,postState,locateEngagement,activateEngagement } from "./page/engagement";
import { selectTimeline, morePosts } from "./page/articles";
import { definePageModule, feed, value, type PageRuntime } from "hacklet/sdk/page";

import { bindViewer, observeViewer, openViewer, closeViewer } from "./page/viewer";

declare const __HACKLET_DEBUG__: boolean;

// The diagnostic reader only returns fixed selector names and response structure.
const operations = new Set<string>();
function observe(page: PageRuntime) {
  page.net.tap(["https://video.twimg.com/"], () => operations.add("video response"));
  operations.add(page.net.supported ? "taps" : "DOM only");
  page.net.tap(["/graphql/", "/1.1/account/settings.json", "/1.1/search/typeahead.json", "/2/timeline/"], response => {
    const url = new URL(response.url);
    if (!["x.com", "api.x.com"].includes(url.hostname)) return;
    const path = url.pathname;
    const op = path.match(/\/graphql\/[^/]+\/([A-Za-z][A-Za-z0-9_]{1,72})$/)?.[1]
      ?? path.match(/\/([a-z_]+)\.json$/)?.[1];
    if (!op || /jwt|token|credential|password/i.test(op) || operations.size >= 50) return;
    try {
      const body = JSON.parse(response.body);
      if (response.body.includes("https://video.twimg.com/")) operations.add("video.twimg.com");
      if (Array.isArray(body?.data?.home?.home_timeline_urt?.instructions)) operations.add("home.home_timeline_urt.instructions[]");
      for (const key of ["rest_id", "id_str", "user_id", "user_results", "screen_name", "user", "account", "viewer_id"]) {
        if (Object.hasOwn(body?.data?.viewer ?? {}, key)) operations.add(op + ".viewer." + key);
      }
      const fields = Object.keys(body?.data ?? {}).filter(k => /^[a-z_]{2,48}$/i.test(k)).slice(0, 4);
      operations.add(op + (fields.length ? "." + fields.join("+") : ""));
      if (typeof body?.data?.viewer?.user_results?.result?.rest_id === "string")
        operations.add("viewer.user_results.result.rest_id");
    } catch { operations.add(op + " nonJSON"); }
  });
}

function inspect(doc: Document) {
  const first = doc.querySelector("article");
  const target = first?.querySelector("a[href*='/status/']")?.getAttribute("href");
  const exactPost = !!target && /^\/[a-zA-Z0-9_]{1,15}\/status\/\d+$/.test(target);
  const ids = "loginButton signupButton AppTabBar_Home_Link SideNav_AccountSwitcher_Button primaryColumn tweet tweetText User-Name like unlike retweet unretweet bookmark removeBookmark reply caret unretweetConfirm retweetConfirm SearchBox_Search_Input typeaheadResult cellInnerDiv UserCell tweetTextarea_0 tweetButton tweetButtonInline addButton fileInput gifSearchButton createPollButton addPollButton scheduleOption settingsDetailSave DMDrawer NewDM_Button conversation messageEntry DmActivityContainer notification editProfileButton profileEditButton UserAvatar-Container".split(" ");
  const shapes = ids.filter(id => doc.querySelector('[data-testid="' + id + '"]'));
  for (const selector of ['button[aria-label="Account menu"]','[role="tab"][aria-selected="true"]','[role="switch"]','[role="radio"]','[role="checkbox"]','[role="dialog"]','a[href="/i/flow/login"]','img[src^="https://pbs.twimg.com/"]','video[src^="https://video.twimg.com/"]','[data-testid$="-follow"]','[data-testid$="-unfollow"]']) {
    if (doc.querySelector(selector)) shapes.push(selector);
  }
  for (const selector of ["article","[role=listitem]","[role=list]","[contenteditable=true]","[role=combobox]","[role=searchbox]","[role=textbox]","input[type=search]","textarea","[aria-pressed]","[aria-checked]","[role=menuitem]","[aria-haspopup=menu]","[id$=-text]","[id$=-author]","[id$=-counts]","a[href*='/status/']","a[href^='/i/chat/']","a[href^='/settings/']","a[href^='/i/lists/']","a[href^='/i/communities/']","button[aria-label$='. Reply']","button[aria-label='Post']","button[aria-label='Show more']","button[aria-label='View media']","button[aria-label='Follow']","button[aria-label='Edit profile']"]) {
    if (doc.querySelector(selector)) shapes.push(selector);
  }
  for (const name of ["For you", "Following"]) {
    if (Array.from(doc.querySelectorAll('[role=tab][aria-selected=true]')).some(el => el.textContent?.trim() === name)) shapes.push(name);
  }
  for (const label of ["Like", "Unlike", "Repost", "Undo repost", "Bookmark", "Remove Bookmark", "Share post", "Share", "More", "Add a GIF", "Add photos or video", "Add a poll", "Schedule post", "Post", "Post all", "Save", "Search", "New message", "Follow", "Unfollow", "Edit profile", "Next", "Add post", "Add another post"]) {
    const selector = 'button[aria-label="' + label + '"],button[aria-label$=". ' + label + '"]';
    if (doc.querySelector(selector)) shapes.push("button:" + label);
    if (exactPost && first?.querySelectorAll(selector).length === 1 && !first.querySelector(selector)?.matches(":disabled,[aria-disabled=true]"))
      shapes.push("article:" + label);
  }
  for (const label of ["Enter your passcode", "Create a passcode", "Enter passcode", "Create passcode", "Set up a passcode", "Sign in to X", "Something went wrong"]) {
    if (Array.from(doc.querySelectorAll("h1,h2,[role=heading]")).some(node => node.textContent?.trim() === label)) shapes.push(label);
  }
  if (doc.querySelector("article time")) shapes.push("article.time");
  if (doc.querySelector("article a[href*='/status/'] time")) shapes.push("status.time");
  if (doc.querySelector("article a[href^='/'][role=link]")) shapes.push("article.link");
  if (doc.querySelector('a[href^="/i/jf/onboarding/web?mode=login"],a[href="/login"],a[href^="/i/flow/login"]')) shapes.push("sign-in-link");
  if (Array.from(doc.querySelectorAll("a,button,[role=button]")).some(el => /^(sign in|log in|create account)$/i.test(el.textContent?.trim() ?? ""))) shapes.push("sign-in-control");
  if (exactPost) shapes.push("article.status-id");
  if (/^\/[a-zA-Z0-9_]{1,15}\/status\/\d+$/.test(doc.location.pathname)) shapes.push("post-page");
  if (/^\/i\/chat\/[^/]+$/.test(doc.location.pathname)) shapes.push("chat-child");
  for (const path of ["/i/chat/pin", "/i/chat/passcode", "/i/chat/onboarding", "/i/chat/unlock", "/i/chat/setup", "/i/chat/requests", "/i/flow/login", "/i/chat/compose"]) {
    if (doc.location.pathname === path) shapes.push(path);
  }
  if (Array.from(doc.querySelectorAll("main h1,main h2,main span,[role=dialog] span")).some(el => /^(?:enter|create|set up|confirm|forgot|unlock).{0,20}(?:passcode|pin)\b/i.test(el.textContent?.trim() ?? ""))) shapes.push("passcode-prompt");
  return [...operations, ...shapes].join(" ");
}
export default definePageModule({
  start(page) {
    page.net.block({types:["media"],urls:["https://video.twimg.com/*"]});
    observeViewer(page);
    if (__HACKLET_DEBUG__) observe(page);
  },
  commands:{collectionRead,collectionChange,changeWord,messageAction,settingRead,settingLocate,settingChange,bindViewer,suggest,profileTools,editFields,editReceipt,editLocate,editSave,relationshipLocate,relationshipRead,relationshipChange,composeReplies,composeTools,composeExtras,composeOwner,composeOpen,composeLocate,composeSend,composeEvidence,composeReceipt,dismissReport,openReport,readReport,submitReport,socialLocate,socialChange,openOptions,optionEditor,optionList,closeOptions,locateOption,activateOption,threadChoices,threadControl,cancelRepost,engagementReceipt,postState,locateEngagement,activateEngagement,selectTimeline,morePosts,openViewer,closeViewer},
  readers: __HACKLET_DEBUG__
    ? { sections: feed({keyed:true,max:120}), discovery: feed({keyed:true,max:60}), suggestions: feed({shape:"value"}), profile: feed({keyed:true,shape:"value"}), people: feed({keyed:true,max:160}), articles: feed({keyed:true,max:120}), interactive: feed({shape:"value"}), profileIdentity: feed({shape:"value"}), viewer: feed({shape:"value"}), siteCensus: value(inspect),
        feedPhoto: value((doc: Document) => {
          const image = doc.querySelector<HTMLImageElement>('article img[src^="https://pbs.twimg.com/media/"]');
          return image?.src ?? "";
        }) }
    : { sections: feed({keyed:true,max:120}), discovery: feed({keyed:true,max:60}), suggestions: feed({shape:"value"}), profile: feed({keyed:true,shape:"value"}), people: feed({keyed:true,max:160}), articles: feed({keyed:true,max:120}), interactive: feed({shape:"value"}), profileIdentity: feed({shape:"value"}), viewer: feed({shape:"value"}) },
});
