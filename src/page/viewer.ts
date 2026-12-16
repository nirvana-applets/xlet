import {imageUrl} from "../shared/post";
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
import { observeOptions, observeSocial } from "./options";
import { observeEngagement } from "./engagement";
import { readBatch, type Command, type PageRuntime } from "hacklet/sdk/page";
import { observeArticles } from "./articles";
import { accountDialog, bootstrap, closeMenu, controls, menu, numeric, signedOut } from "./identity";

let bind:(id:string,handle:string,avatar?:string,displayName?:string,following?:number,followers?:number)=>void=()=>{};
export const bindViewer:Command=({document:doc},{id,handle,avatar,displayName,following,followers})=>{
  if (!signedOut(doc) && numeric(id)) bind(id,handle,imageUrl(avatar),displayName,following,followers);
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
      const dialog=current.querySelector('[role="dialog"]');
      return !!name && !!dialog && !dialog.getAnimations({subtree:true}).some(animation=>
        animation.playState==="running" && animation.effect?.getTiming().iterations!==Infinity);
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
  proofFromMenu=name=>{
    const photos=[...page.document.querySelectorAll<HTMLImageElement>('[role="dialog"] img,button[aria-label="Account menu"] img')];
    const sources=new Set(photos.map(img=>imageUrl(img.src)).filter(url=>url && /\/(?:default_)?profile_images\//.test(url)));
    if(sources.size===1)avatar=[...sources][0];
    const drawer=page.document.querySelector('[role="dialog"]');
    const lines=(drawer as HTMLElement|null)?.innerText.split("\n").map(line=>line.trim()).filter(Boolean)??[];
    const index=lines.findIndex(line=>line.toLowerCase()==="@"+name);
    if(index>0)displayName=lines[index-1].slice(0,80);
    for(const link of drawer?.querySelectorAll("a[href]")??[]){
      const path=link.getAttribute("href")?.toLowerCase();
      const count=link.textContent?.trim().match(/^([0-9,]+)\s*(?:Following|Followers?)$/i)?.[1];
      if(!count)continue;
      if(path==="/"+name+"/following")following=Number(count.replaceAll(",",""));
      if(path==="/"+name+"/followers"||path==="/"+name+"/verified_followers")followers=Number(count.replaceAll(",",""));
    }
    accept(undefined,name);
  };
  enableSettings(()=>owner);
  observeEdit(page,()=>owner,()=>name);
  const userIds=new Map<string,string>();
  function rememberUser(user:Record<string,any>|undefined){
    const handle=user?.core?.screen_name??user?.legacy?.screen_name;
    const id=numeric(user?.rest_id)??numeric(user?.id)??numeric(user?.legacy?.id_str);
    if(!id || typeof handle!=="string" || !/^\w{1,15}$/.test(handle))return;
    const key=handle.toLowerCase();
    userIds.delete(key);
    if(userIds.size>=256)userIds.delete(userIds.keys().next().value!);
    userIds.set(key,id);
  }
  observeSocial(page,handle=>userIds.get(handle));
  observeRelationship(page,()=>owner,()=>name,handle=>userIds.get(handle));
  observeCompose(page,()=>owner);
  observeOptions(page,()=>owner,()=>name);
  const reader=()=>owner;
  const scanSections=observeSections(page,reader,()=>name);
  // Attaching an open shadow root does not notify a light DOM observer.
  let chatPath="";
  function watchChat(){
    const path=page.location.pathname;
    if(chatPath===path)return;
    chatPath=path;
    if(!section(path)?.startsWith("messages"))return;
    for(const ms of [120,400,850,1500,2300,3200,4500,6500,10000,15000])setTimeout(()=>{
      if(!retired && owner && page.location.pathname===path)scanSections();
    },ms);
  }
  const scanSearch=observeSearch(page,reader,rememberUser);
  const scanProfile=observeProfile(page,reader,()=>name,rememberUser);
  const scan = observeArticles(page, reader);
  let avatar:string|undefined,displayName:string|undefined;
  let following:number|undefined,followers:number|undefined;
  bind=(key,handle,photo,label,follows,fans)=>{
    following=Number.isSafeInteger(follows)?follows:following;
    followers=Number.isSafeInteger(fans)?fans:followers;
    if (retired || typeof handle!=="string" || !/^\w{1,15}$/.test(handle)) return;
    avatar=photo??avatar;
    displayName=label && label.toLowerCase()!==handle.toLowerCase()?label:displayName??label;
    accept(key,handle);
  };
  // A public profile resolves a verified handle. It never proves the viewer.
  let profile:{handle:string;id:string;displayName?:string;avatar?:string;following?:number;followers?:number}|undefined;
  function matchProfile() {
    if (!profile || retired || signedOut(page.document) || page.location.pathname.toLowerCase()!=="/"+profile.handle ||
        !page.document.querySelector('[data-testid="editProfileButton"],button[aria-label="Edit profile"]')) return;
    const portrait=[...page.document.querySelectorAll<HTMLImageElement>('img[src*="/profile_images/"],img[src*="/default_profile_images/"]')]
      .find(img=>!img.closest("article,aside,nav") && img.closest("a")?.getAttribute("href")?.toLowerCase()==="/"+profile?.handle+"/photo");
    profile.avatar??=imageUrl(portrait?.src);
    const count=(path:string)=>{
      const link=[...page.document.querySelectorAll('a[href="/'+profile!.handle+'/'+path+'" i]')].find(el=>!el.closest("nav,article,aside"));
      const value=link?.textContent?.trim().match(/^([0-9,]+)\s*(?:Following|Followers?)$/i)?.[1];
      return value?Number(value.replaceAll(",","")):undefined;
    };
    profile.following??=count("following");
    profile.followers??=count("verified_followers")??count("followers");
    const identity=page.document.querySelector('[data-testid="UserName"]');
    const title=identity?.querySelector("span")?.textContent?.trim();
    if(title && identity?.textContent?.toLowerCase().includes("@"+profile.handle))profile.displayName=title.slice(0,80);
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
        if(userIds.size>=256)userIds.delete(userIds.keys().next().value!);
        userIds.set(handle,id);
        profile={handle,id,following:user.relationship_counts?.following??user.legacy?.friends_count,followers:user.relationship_counts?.followers??user.legacy?.followers_count,displayName:String(user.core?.name??user.legacy?.name??handle).slice(0,80),avatar:imageUrl(user.avatar?.image_url??user.legacy?.profile_image_url_https)};
        matchProfile();
      }
    } catch { /* No mapping. */ }
  });
  function dispatch() {
    matchProfile();
    if (!owner || retired) return;
    const path=page.location.pathname;
    watchChat();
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
      viewer.set({state:"verified",id,avatar,displayName,following,followers,...(name?{handle:name}:{})});
      scan();scanProfile();scanSearch();scanSections();
    }
  }
  page.net.tap(["/graphql/"], response => {
    const url = new URL(response.url);
    if (retired || !["https://x.com","https://api.x.com"].includes(url.origin)
      || !url.pathname.includes("/graphql/")) return;
    let data;
    try { data = JSON.parse(response.body)?.data; } catch { return; }
    if (url.pathname.endsWith("/viewerQuery") && data?.viewer === null) return retire("signed-out");
    if (response.status === 200 && /\/(viewerQuery|fetchNotificationBadgeCountsQuery|HomeTimeline|HomeLatestTimelineQuery)$/.test(url.pathname)) {
      if (!interactive) page.feed("interactive").set(true);
      interactive = true;
      batch.schedule();
    }
    const result = data?.viewer?.user_results?.result;
    const handle = result?.core?.screen_name ?? result?.legacy?.screen_name;
    const viewerId=numeric(result?.rest_id)??numeric(data?.viewer?.user_id)??numeric(data?.viewer_id);
    if (viewerId || handle) accept(viewerId,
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
