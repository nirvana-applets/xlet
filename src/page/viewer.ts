import {profileScope} from "../shared/profile";
import {searchScope} from "../shared/search";
import {section} from "../shared/sections";
import {enableSettings} from './settings';
import { observeSections } from "./sections";
import { observeSearch } from "./search";
import { observeEdit } from "./edit";
import { observeRelationship } from "./relationship";
import { observeProfile } from "./profile";
import { observeCompose, retireComposer } from "./compose";
import { observeOptions } from "./options";
import { observeEngagement } from "./engagement";
import { readBatch, type Command, type PageRuntime } from "hacklet/sdk/page";
import { observeArticles } from "./articles";
import { accountDialog, bootstrap, closeMenu, controls, menu, numeric, signedOut } from "./identity";

let bind:(id:string,handle:string)=>void=()=>{};
export const bindViewer:Command=({document:doc},{id,handle})=>{
  if (!signedOut(doc) && numeric(id)) bind(id,handle);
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
  observeEdit(page,()=>owner,()=>name);
  observeRelationship(page,()=>owner,()=>name);
  observeCompose(page,()=>owner);
  observeOptions(page,()=>owner,()=>name);
  const reader=()=>owner;
  const scanSections=observeSections(page,reader,()=>name);
  const scanSearch=observeSearch(page,reader);
  const scanProfile=observeProfile(page,reader,()=>name);
  const scan = observeArticles(page, reader);
  bind=(key,handle)=>{
    if (name && name===handle) accept(key,name);
  };
  // A public profile resolves a verified handle. It never proves the viewer.
  let profile:{handle:string;id:string}|undefined;
  function matchProfile() {
    if (!profile || retired || signedOut(page.document) || page.location.pathname.toLowerCase()!=="/"+profile.handle ||
        !page.document.querySelector('[data-testid="editProfileButton"],button[aria-label="Edit profile"]')) return;
    page.feed("profileIdentity").set(profile);
    profile=undefined;
  }
  page.net.tap(["/UserByScreenName","/UserOriginalsTimeline"],r=>{
    const url=new URL(r.url);
    if (retired || r.status!==200 || !["https://x.com","https://api.x.com"].includes(url.origin) ||
        !/\/(?:UserByScreenName|UserOriginalsTimeline)$/.test(url.pathname)) return;
    try {
      const {data,errors}=JSON.parse(r.body);
      const user=data?.user_result_by_screen_name?.result??data?.user?.result;
      const vars=JSON.parse(url.searchParams.get("variables")??"{}");
      const handle=(user?.core?.screen_name??user?.legacy?.screen_name??vars.screen_name??vars.screenName)?.toLowerCase();
      const id=numeric(user?.rest_id)??numeric(user?.id)??numeric(atob(user?.id??"").match(/^User:(\d+)$/)?.[1]);
      if (!errors?.length && id && typeof handle==="string" && /^\w{1,15}$/.test(handle)) {
        profile={handle,id};
        matchProfile();
      }
    } catch { /* No mapping. */ }
  });
  function dispatch() {
    matchProfile();
    if (!owner || retired) return;
    const path=page.location.pathname;
    if (section(path)) scanSections();
    else if (profileScope(path)) scanProfile();
    else if (searchScope(new URL(page.location.href))) scanSearch();
    else scan();
  }
  const batch = readBatch(inspect);
  const observer = new MutationObserver(records => {
    if (retired) return;
    if (records.some(r => r.target === page.document.body)) watchRoots(page.document);
    retireComposer();
    dispatch();
    // Capture the menu before the foreground closes it. Ignore timeline churn.
    if (requested && !owner) inspect();
    else if (records.some(r => !(r.target as Element).closest?.("article"))) batch.schedule();
  });
  function watchRoots(doc:Document) {
    observer.observe(doc.body,{childList:true});
    for (const root of doc.body.children) {
      if (root.matches("div,main,header,nav")) observer.observe(root,{childList:true,subtree:true,
        attributes:true,attributeFilter:["href","aria-label","aria-selected","aria-checked"]});
    }
  }
  function retire(state:"changed"|"signed-out") {
    retired = true;
    owner = null;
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
    const changed=(!id && nextId) || (!name && nextName);
    id ??= nextId;
    name ??= nextName;
    if (!changed) return;
    if (!id && name) viewer.set({state:"handle",handle:name});
    if (id) {
      owner=id;
      viewer.set({state:"verified",id,...(name?{handle:name}:{})});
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
    if (!retired && !name && !requested && button && (interactive || doc.querySelector("article")) && !doc.querySelector('[role="dialog"]')) {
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
    if (!owner && !name && !requested) viewer.set({state:"unverified"});
    inspect();
    if (retired) return;
    // X mounts its navigation and its dialog in separate containers.
    watchRoots(doc);
    dispatch();
  });
}
