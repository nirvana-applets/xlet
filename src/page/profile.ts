import {readBatch,type PageRuntime} from "hacklet/sdk/page";
import {profileScope,type Person,type Profile} from "../shared/profile";
import {imageUrl} from "../shared/post";
import {articles} from "./articles";
import {timeline} from "./timeline";
import {signedOut} from "./identity";

function biography(cell:Element,handle:string){
  const explicit=cell.querySelector('[data-testid="UserDescription"],[data-testid="UserCellDescription"]')?.textContent?.trim();
  if(explicit)return explicit.slice(0,300);
  const lines=(cell as HTMLElement).innerText?.split("\n").map(line=>line.trim())??[];
  const index=lines.findIndex(line=>line.toLowerCase()==="@"+handle.toLowerCase());
  if(index<0)return;
  return lines.slice(index+1).filter(line=>line && !/^(Follow|Following|Pending|Follows you|Verified)$/i.test(line)).join(" ").slice(0,300);
}
export function people(doc:Document) {
  const rows=new Map<string,Person>();
  for (const node of [...doc.querySelectorAll('[data-testid=UserCell],[role=listitem],button:has(a[href^="/"])')].slice(0,60)) {
    if (node.closest("article")) continue;
    const handle=node.querySelector('a[href^="/"]')?.getAttribute("href")?.match(/^\/(\w{1,15})$/)?.[1];
    if (!handle || !node.textContent?.toLowerCase().includes("@"+handle.toLowerCase())) continue;
    const name=node.textContent.split("@")[0].trim().slice(0,80)||handle;
    rows.set(handle,{id:handle,handle,name,bio:biography(node,handle),avatar:imageUrl(node.querySelector("img")?.src)});
  }
  for (const link of [...doc.querySelectorAll('a[href^="/"]')].slice(0,160)) {
    if (link.closest("article,nav,[role=tablist]")) continue;
    const handle=link.getAttribute("href")?.match(/^\/(\w{1,15})$/)?.[1];
    if (!handle || rows.has(handle)) continue;
    const box=link.closest('[role=link]')??link;
    const name=box.textContent?.split("@")[0]?.trim().slice(0,80);
    if (!name || !box.textContent?.toLowerCase().includes("@"+handle.toLowerCase())) continue;
    rows.set(handle,{id:handle,handle,name,avatar:imageUrl(box.querySelector("img")?.src)});
  }
  for (const span of [...doc.querySelectorAll("span")].slice(0,600)) {
    const handle=span.textContent?.trim().match(/^@(\w{1,15})$/)?.[1];
    if (!handle || rows.has(handle) || span.closest("article,nav,header,[role=tablist]")) continue;
    const box=span.closest('[role=link],[role=button],[data-testid=UserCell],a,button');
    if (!box || box.querySelectorAll("img").length>2) continue;
    const name=box.textContent?.split("@")[0].trim().slice(0,80);
    if (name) rows.set(handle,{id:handle,handle,name,avatar:imageUrl(box.querySelector("img")?.src)});
  }
  for (const cell of [...doc.querySelectorAll('[role=link],[data-testid=UserCell]')].slice(0,100)) {
    if (cell.closest('article,header,nav,[role=tablist]')) continue;
    const label=cell.textContent??"";
    const match=label.match(/^([^@]{1,80})@(\w{1,15})(?=Following|Follow|Pending|$)/);
    if (!match || rows.has(match[2])) continue;
    rows.set(match[2],{id:match[2],handle:match[2],name:match[1].trim(),avatar:imageUrl(cell.querySelector("img")?.src)});
  }
  for (const person of rows.values()) {
    const button=personButton(doc,person.handle);
    const cell=button?.closest('[data-testid="UserCell"],[role=link],[role=listitem]');
    if(cell){
      person.bio=biography(cell,person.handle) || person.bio;
      person.verified=!!cell.querySelector('[data-testid="icon-verified"],svg[aria-label="Verified account"]');
    }
    if (button) person.isFollowing=relationshipLabel(button,person.handle)==="Following";
  }
  return [...rows.values()];
}
function mediaTiles(doc:Document,handle:string) {
  const tiles=new Map<string,ReturnType<typeof articles>[number]>();
  for (const link of [...doc.querySelectorAll('main a[href*="/status/"],[role=main] a[href*="/status/"]')].slice(0,100)) {
    const target=link.getAttribute("href")?.match(/^\/(\w{1,15})\/status\/(\d{1,20})(?:\/(photo|video)\/\d+)?$/);
    if (!target || target[1].toLowerCase()!==handle || link.closest("article,nav,aside")) continue;
    const image=link.querySelector("img"),poster=imageUrl(image?.src);
    if (!poster || !/^\/(media|ext_tw_video_thumb|amplify_video_thumb|tweet_video_thumb)\//.test(new URL(poster).pathname)) continue;
    const id=target[2];
    tiles.set(id,{id,author:{handle,name:handle},text:"",media:[{poster,alt:image?.alt??"",kind:target[3]==="video"?"video":"image"}]});
  }
  return [...tiles.values()];
}
function decode(user:Record<string,any>):Profile|undefined {
  const legacy=user?.legacy??{},core=user?.core??{};
  const handle=core.screen_name??legacy.screen_name;
  if (typeof handle!=="string" || !/^\w{1,15}$/.test(handle)) return;
  return {id:handle,handle,name:String(core.name??legacy.name??handle).slice(0,80),tabs:[],
    verified:user.is_blue_verified===true||user.verification?.is_blue_verified===true,
    category:typeof user.professional?.category?.[0]?.name==="string"?user.professional.category[0].name.slice(0,90):undefined,
    isFollowing:user.relationship_perspectives?.following??legacy.following,
    avatar:imageUrl(user.avatar?.image_url??legacy.profile_image_url_https),banner:imageUrl(legacy.profile_banner_url??user.profile_banner?.image_url??user.profile_banner?.media_info?.original_img_url??user.banner?.image_url),
    bio:String(user.profile_bio?.description??legacy.description??"").slice(0,500),
    location:String(user.location?.location??legacy.location??"").slice(0,100),
    joined:core.created_at??legacy.created_at,link:legacy.entities?.url?.urls?.[0]?.expanded_url,
    followers:user.relationship_counts?.followers??legacy.followers_count,following:user.relationship_counts?.following??legacy.friends_count};
}
export function relationshipLabel(el:Element,handle:string) {
  const label=el.getAttribute("aria-label")?.trim()??"";
  const match=label.match(/^(Follow|Following|Unfollow|Pending) @(\w{1,15})$/i);
  if (match && match[2].toLowerCase()!==handle.toLowerCase()) return;
  if (match) return /^(Following|Unfollow)$/i.test(match[1])?"Following":match[1];
  const text=el.textContent?.trim();
  return text && /^(Follow|Following|Pending|Edit profile)$/.test(text)?text:undefined;
}
export function personButton(doc:Document,handle:string) {
  if (!/^\w{1,15}$/.test(handle))return;
  const found=[...doc.querySelectorAll('button[aria-label],[role=button][aria-label]')].filter(el=>{
    const label=el.getAttribute("aria-label")??"";
    return !el.closest("article,nav,[role=dialog],aside") &&
      /^(Follow|Following|Unfollow) @/i.test(label) && label.split("@")[1]?.toLowerCase()===handle.toLowerCase();
  });
  return found.length===1?found[0]:undefined;
}
export function profileButtons(doc:Document,handle:string) {
  const tabs=doc.querySelector('[role=tablist]');
  if (!tabs || !/^\w{1,15}$/.test(handle) || doc.location.pathname.split("/")[1]?.toLowerCase()!==handle.toLowerCase()) return [];
  const identity=[...doc.querySelectorAll('main span,[role=main] span')].find(n=>
    !n.closest('article,nav,[role=listitem],[role=dialog]') && n.textContent?.trim().toLowerCase()==="@"+handle.toLowerCase() &&
    (n.compareDocumentPosition(tabs)&4));
  if (!identity) return [];
  return [...doc.querySelectorAll('button,[role=button],a[href="/settings/profile"]')].filter(n=>
    !n.closest("article,nav,[role=listitem],[role=dialog],aside,[role=tablist]") &&
    (n.compareDocumentPosition(tabs)&4) && relationshipLabel(n,handle));
}
// The relationship list renders one link per account and duplicate nested
// anchors for the name and avatar. Only take handles backed by a profile link.
function relationshipRows(doc:Document) {
  const rows=new Map<string,Person>();
  for (const cell of [...doc.querySelectorAll('[role=link],[data-testid=UserCell]')].slice(0,100)) {
    if (cell.closest("article,header,nav,[role=tablist]")) continue;
    const names=new Map<string,string>();
    for (const span of cell.querySelectorAll("span")) {
      const handle=span.textContent?.trim().match(/^@(\w{1,15})$/)?.[1];
      if (handle) names.set(handle.toLowerCase(),handle);
    }
    const links=[cell,...cell.querySelectorAll('a[href^="/"]')];
    const handle=links.map(a=>a.getAttribute("href")?.match(/^\/(\w{1,15})$/)?.[1])
      .find(h=>h && names.has(h.toLowerCase()))??(names.size===1?[...names.values()][0]:undefined);
    if (!handle) continue;
    const id=handle.toLowerCase();
    const name=cell.textContent?.split("@")[0].trim().slice(0,80)||handle;
    rows.set(id,{id,handle,name,bio:biography(cell,handle),avatar:imageUrl(cell.querySelector("img")?.src)});
  }
  for (const person of rows.values()) {
    const button=personButton(doc,person.handle);
    const cell=button?.closest('[data-testid="UserCell"],[role=link],[role=listitem]');
    if(cell){
      person.bio=biography(cell,person.handle) || person.bio;
      person.verified=!!cell.querySelector('[data-testid="icon-verified"],svg[aria-label="Verified account"]');
    }
    if (button) person.isFollowing=relationshipLabel(button,person.handle)==="Following";
  }
  return [...rows.values()];
}
export function observeProfile(page:PageRuntime,viewer:()=>string|null,viewerHandle:()=>string|undefined,rememberUser:(user:Record<string,any>)=>void) {
  const signatures=new Map<string,string>();
  const profiles=new Map<string,Profile>();
  const pending=new Map<string,ReturnType<typeof timeline>>();
  function unchanged(scope:string,next:string){
    if(signatures.get(scope)===next)return true;
    if(signatures.size>=12)signatures.delete(signatures.keys().next().value!);
    signatures.set(scope,next);
    return false;
  }
  const batch=readBatch(()=>{
    const doc=page.document,owner=viewer(),path=doc.location.pathname,key=profileScope(path);
    if (!key || !owner || signedOut(doc)) return;
    const handle=path.split("/")[1].toLowerCase();
    const scope=owner+"-"+key;
    if (/\/(followers|following|verified_followers|followers_you_follow)$/.test(path)) {
      const selected=doc.querySelector('[role=tab][aria-selected=true]');
      if (!selected || doc.querySelector("article")) return;
      const href=selected.getAttribute("href");
      if (href && profileScope(new URL(href,doc.location.origin).pathname)!==key) return;
      const rows=relationshipRows(doc);
      const empty=!rows.length && [...doc.querySelectorAll('main [role=heading],main h2,[role=main] [role=heading]')].some(n=>
        !n.closest("article") && /^(?:No (?:verified )?followers(?: yet)?|You aren.t following anyone yet|@\w+ (?:isn.t following anyone|doesn.t have any followers)(?: yet)?|Looking for followers\?)$/i.test(n.textContent?.trim()??""));
      const signature=JSON.stringify([scope,rows,empty]);
      if(unchanged(scope,signature))return;
      if(empty) page.feed("people",scope).publish([],{replace:true,complete:true});
      else if (rows.length) page.feed("people",scope).publish(rows.map(value=>({key:value.id,value})),{replace:false});
      return;
    }
    const tabs=[...doc.querySelectorAll('[role=tab]')].map(t=>t.textContent?.trim()??"").filter(t=>/^(Posts|Replies|Media|Articles|Highlights|Reposts|Videos|Likes)$/.test(t));
    const name=[...doc.querySelectorAll('main span,[role=main] span')].find(n=>!n.closest('article') && n.textContent?.trim().toLowerCase()==="@"+handle);
    const state=[...doc.querySelectorAll('h1,h2,[role=heading]')].map(n=>n.textContent?.trim()).find(t=>t && /^(This account doesn’t exist|Account suspended|These posts are protected|You’re blocked)$/.test(t));
    const profile=profiles.get(handle);
    if (!profile && !name && !state) return;
    const info:Profile={...(profile??{id:handle,handle,name:handle}),tabs,state};
    info.joined??=doc.querySelector('[data-testid="UserJoinDate"] time')?.getAttribute("datetime")??
      doc.querySelector('[data-testid="UserJoinDate"]')?.textContent?.trim().replace(/^Joined\s+/i,"");
    const webLink=[...doc.querySelectorAll<HTMLAnchorElement>('a[href^="https://"],a[href^="http://"]')]
      .find(a=>!a.closest("article,aside,nav,header,[role=tablist]") && a.origin!=="https://x.com" &&
        a.compareDocumentPosition(doc.querySelector("[role=tablist]")??doc.body)&4);
    info.link??=webLink?.href;
    if(webLink && info.link===webLink.href)info.linkLabel=webLink.textContent?.trim().slice(0,120);
    const banner=[...doc.querySelectorAll<HTMLImageElement>('img[src*="/profile_banners/"]')].find(img=>!img.closest("article,aside,nav"));
    info.banner??=imageUrl(banner?.src);
    info.born=doc.querySelector('[data-testid="UserBirthdate"]')?.textContent?.trim().slice(0,80);
    info.category??=doc.querySelector('[data-testid="UserProfessionalCategory"]')?.textContent?.trim().slice(0,90);
    const header=profileButtons(doc,handle);
    info.relationship=header.map(b=>relationshipLabel(b,handle)).find(Boolean);
    const response=pending.get(key);
    const media=path.endsWith("/media");
    const selected=doc.querySelector('[role=tab][aria-selected=true]')?.textContent?.trim();
    const onMedia=!selected || selected==="Media" || selected==="Videos";
    const candidates=response?.rows.length?response.rows:media?onMedia?[...mediaTiles(doc,handle),...articles(doc)]:[]:articles(doc);
    const metadata=new Map(response?.rows.length?articles(doc).map(row=>[row.id,row]):[]);
    for(const candidate of candidates){
      const local=metadata.get(candidate.id);
      if(!local)continue;
      candidate.created??=local.created;
      candidate.time??=local.time;
      candidate.pinned??=local.pinned;
      candidate.counts={...local.counts,...candidate.counts};
    }
    const rows=candidates.filter(row=>!media || !!row.media?.length).filter(row=>
      row.author.handle.toLowerCase()===handle || !!row.repostedBy || path.endsWith("/likes") && !!response);
    const empty=media ? [...doc.querySelectorAll('span,h1,h2,[role=heading]')].some(n=>!n.closest('article') && /^(?:you haven.t posted videos yet|photos and videos you post|when you post photos|you haven.t (?:posted|shared) any (?:media|photos)|no media yet)/i.test(n.textContent?.trim()??'')) : [...doc.querySelectorAll('h1,h2,[role=heading]')].some(n=>!n.closest("article") && /hasn.t posted|hasn.t reposted|no posts yet|hasn.t liked|hasn.t shared/i.test(n.textContent??""));
    if (media && empty && !rows.length) info.state='No media to show';
    const next=JSON.stringify([scope,info,rows,empty]);
    if(unchanged(scope,next))return;
    page.feed("profile",scope).set(info);
    if (rows.length || response?.end || empty) page.feed("articles",scope).publish(rows.map(value=>({key:value.id,value})),{replace:empty && !rows.length,...(response?.end || empty)?{complete:true}:{}});
  });
  page.net.tap(["/update_profile.json","/UpdateProfile"],r=>{
    if (r.status!==200 || r.method!=="POST" || !["https://x.com","https://api.x.com"].includes(new URL(r.url).origin)) return;
    try {
      const body=JSON.parse(r.body);
      const user=body.data?.update_profile?.user_results?.result?.legacy??body;
      const handle=user.screen_name?.toLowerCase();
      if (body.errors?.length || !handle || !viewer() || viewerHandle()!==handle || typeof user.description!=="string") return;
      const profile=profiles.get(handle);
      if(profile){
        profiles.set(handle,{...profile,bio:user.description.slice(0,500),
          name:typeof user.name==="string"?user.name:profile.name,
          location:typeof user.location==="string"?user.location:profile.location,
          link:user.entities?.url?.urls?.[0]?.expanded_url??user.url??profile.link});
        batch.schedule();
      }
    } catch { /* The next profile response can refresh the header. */ }
  });
  page.net.tap(["/Following","/Followers","/UserFollowing","/UserFollowers","/BlueVerifiedFollowers"],r=>{
    const url=new URL(r.url),scope=profileScope(page.location.pathname),owner=viewer();
    if (!owner || !scope || r.status!==200 || !["https://x.com","https://api.x.com"].includes(url.origin)) return;
    const kind=scope.split("-").at(-1);
    if (!kind || !["following","followers","verified_followers","followers_you_follow"].includes(kind)) return;
    try {
      const args=JSON.parse(url.searchParams.get("variables")??"{}");
      const data=JSON.parse(r.body).data;
      const user=data?.user?.result??data?.user_result_by_screen_name?.result;
      const instructions=user?.timeline?.timeline?.instructions??user?.timeline_v2?.timeline?.instructions??user?.timeline?.instructions;
      const items:Person[]=[];
      for (const i of instructions??[]) for (const entry of i.entries??[]) {
        const result=entry.content?.itemContent?.user_results?.result;
        if(result)rememberUser(result);
        const person=decode(result);
        if (person) items.push(person);
      }
      if (items.length && decode(user)?.handle.toLowerCase()===scope.split("-")[1])
        page.feed("people",owner+"-"+scope).publish(items.slice(0,160).map(value=>({key:value.id,value})),{replace:!args.cursor});
    } catch { /* No recognized relationship list. */ }
  });
  page.net.tap(["/UserByScreenName","/UserOriginalsTimeline","/UserTweets","/UserMedia","/UserReplies","/Likes"],r=>{
    if (r.status!==200 || !["https://x.com","https://api.x.com"].includes(new URL(r.url).origin)) return;
    try {
      const data=JSON.parse(r.body).data;
      const user=data?.user_result_by_screen_name?.result??data?.user?.result;
      const media=/\/UserMedia/.test(new URL(r.url).pathname);
      const info=decode(user);
      if (media && user) {
        const instructions=user.timeline_v2?.timeline?.instructions??user.timeline?.timeline?.instructions??user.timeline?.instructions;
        const result=timeline({threaded_conversation_with_injections_v2:{instructions}});
        const key=profileScope(page.location.pathname);
        if (key?.endsWith("-media") && (result.rows.some(row=>key==="user-"+row.author.handle.toLowerCase()+"-media") || (info && key==="user-"+info.handle.toLowerCase()+"-media"))) {
          if (pending.size>=8) pending.clear();
          pending.set(key,result);
          batch.schedule();
        }
      }
      if (!info) return;
      if (profiles.size>=12) profiles.clear();
      profiles.set(info.handle.toLowerCase(),info);
      const key=profileScope(page.location.pathname);
      const instructions=user.timeline_v2?.timeline?.instructions??user.timeline?.timeline?.instructions??user.timeline?.instructions;
      if (!media && key && !key.endsWith("-media") && key.startsWith("user-"+info.handle.toLowerCase()+"-") && instructions) {
        if (pending.size>=8) pending.clear();
        pending.set(key,timeline({threaded_conversation_with_injections_v2:{instructions}}));
      }
      batch.schedule();
    } catch { /* Keep recognized data. */ }
  });
  return batch.schedule;
}
