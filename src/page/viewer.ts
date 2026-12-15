import {enableSettings} from './settings';
import { observeSections } from "./sections";
import { observeSearch } from "./search";
import { observeEdit } from "./edit";
import { observeRelationship } from "./relationship";
import { observeProfile } from "./profile";
import { observeCompose } from "./compose";
import { observeOptions } from "./options";
import { observeEngagement } from "./engagement";
import { readBatch, type Command, type PageRuntime } from "hacklet/sdk/page";
import { observeArticles } from "./articles";
import { accountDialog, bootstrap, closeMenu, controls, menu, numeric, signedOut } from "./identity";

let scope:(owner:string)=>void=()=>{};
export const scopeReads:Command=({document:doc},{owner}:{owner:string})=>{
  if (doc.location.origin==="https://x.com" && !signedOut(doc) &&
      /^x_(?:handle_[a-z0-9_]{1,15}|[1-9][0-9]{0,19})$/.test(owner)) scope(owner.slice(2));
  return {satisfied:true};
};

let proofFromMenu:(name:string)=>void=()=>{};
export const openViewer:Command = ({document:doc}) => {
  const available = () => !signedOut(doc) && !doc.querySelector('[role="dialog"]') &&
    doc.querySelectorAll(menu).length === 1;
  if (!available()) return {satisfied:true};
  return {
    steps:[{op:"click",target:{css:menu,strict:true}}],
    guard:available,
    until:(current:Document) => {
      const name=accountDialog(current)?.name;
      if (name) proofFromMenu(name);
      return !!name;
    },
    deadlineMs:3500,
  };
};

export const closeViewer:Command = ({document:doc}) => {
  const dialog = doc.querySelector('[role="dialog"]');
  const available = () => dialog?.isConnected && !!accountDialog(doc);
  if (!available()) return {satisfied:true};
  const step = doc.querySelectorAll(closeMenu).length === 1
    ? {op:"click",target:{css:closeMenu,strict:true}}
    : {op:"press",key:"Escape",target:{css:'[role="dialog"]',strict:true}};
  return {steps:[step],guard:available,until:() => !dialog?.isConnected,deadlineMs:2000};
};

export function observeViewer(page: PageRuntime) {
  const viewer = page.feed("viewer");
  let id:string|undefined;
  let name:string|undefined;
  let owner:string|null = null;
  let retired = false;
  let requested = false;
  let interactive = false;
  let parsed = false;
  observeEngagement(page,()=>owner);
  proofFromMenu=name=>accept(undefined,name);
  enableSettings(()=>owner);
  observeEdit(page,()=>owner);
  observeRelationship(page,()=>owner);
  observeCompose(page,()=>owner);
  observeOptions(page,()=>owner);
  let inherited:string|null=null;
  const reader=()=>owner??inherited;
  const scanSections=observeSections(page,reader);
  const scanSearch=observeSearch(page,reader);
  const scanProfile=observeProfile(page,reader);
  const scan = observeArticles(page, reader);
  scope=key=>{
    if (retired || owner || inherited) return;
    inherited=key;
    scan();scanProfile();scanSearch();scanSections();
  };
  const batch = readBatch(inspect);
  const observer = new MutationObserver(records => {
    if (retired) return;
    if (records.some(r => r.target === page.document.body)) watchRoots(page.document);
    // Capture the menu before the foreground closes it. Ignore timeline churn.
    if (requested && !owner) inspect();
    else if (records.some(r => !(r.target as Element).closest?.("article"))) batch.schedule();
  });
  function watchRoots(doc:Document) {
    observer.observe(doc.body,{childList:true});
    for (const root of doc.body.children) {
      if (root.matches("div,main,header,nav")) observer.observe(root,{childList:true,subtree:true,
        attributes:true,attributeFilter:["href","aria-label"]});
    }
  }
  function retire(state:"changed"|"signed-out") {
    retired = true;
    owner = inherited = null;
    observer.disconnect();
    batch.cancel();
    viewer.set({state});
  }
  function accept(nextId?:string, nextName?:string) {
    if (retired) return;
    if ((id && nextId && nextId !== id) || (name && nextName && nextName !== name)) {
      retire("changed");
      return;
    }
    id ??= nextId;
    name ??= nextName;
    // Keep one partition for this document even if the second form arrives later.
    if (!owner && (id || name)) {
      owner = id ?? "handle_" + name;
      viewer.set({state:"verified",id:owner});
      scan();scanProfile();scanSearch();scanSections();
    }
  }
  page.net.tap(["/viewerQuery", "/fetchNotificationBadgeCountsQuery", "/HomeTimeline", "/HomeLatestTimelineQuery"], response => {
    const url = new URL(response.url);
    if (retired || !["https://x.com","https://api.x.com"].includes(url.origin)
      || !/^(?:\/i\/api)?\/graphql\/[^/]+\/(viewerQuery|fetchNotificationBadgeCountsQuery|HomeTimeline|HomeLatestTimelineQuery)$/.test(url.pathname)) return;
    let data;
    try { data = JSON.parse(response.body)?.data; } catch { return; }
    if (url.pathname.endsWith("/viewerQuery") && data?.viewer === null) return retire("signed-out");
    if (response.status === 200) {
      interactive = true;
      batch.schedule();
    }
    const result = data?.viewer?.user_results?.result;
    const handle = result?.core?.screen_name ?? result?.legacy?.screen_name;
    if (numeric(result?.rest_id)) accept(result.rest_id,
      typeof handle === "string" && /^\w{1,15}$/.test(handle) ? handle.toLowerCase() : undefined);
  });

  function inspect() {
    if (retired) return;
    const doc = page.document;
    if (signedOut(doc)) return retire("signed-out");
    const names = controls(doc);
    const button = doc.querySelector(menu);
    const dialog = button && requested && accountDialog(doc);
    if (dialog && dialog.name) names.add(dialog.name);
    // Back, detail and tab transitions can all remove the menu. Only
    // contradictory viewer evidence invalidates this document.
    if (names.size > 1) return retire("changed");
    if (names.size) accept(undefined, [...names][0]);
    if (!retired && !owner && !requested && button && (interactive || doc.querySelector("article")) && !doc.querySelector('[role="dialog"]')) {
      requested = true;
      viewer.set({state:"menu"});
    }
  }
  page.onDocument(doc => {
    observer.disconnect();
    batch.cancel();
    if (retired) return;
    if (signedOut(doc)) return retire("signed-out");
    const initial = parsed ? undefined : bootstrap(doc);
    parsed = true;
    if (initial) accept(initial.id,initial.name);
    if (retired) return;
    if (!owner && !requested) viewer.set({state:"unverified"});
    inspect();
    if (retired) return;
    // X mounts its navigation and its dialog in separate containers.
    watchRoots(doc);
  });
}
