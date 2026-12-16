import {enableWords,words} from "./words";
import {messages,chatRoot,bindMessages} from "./messages";
import {imageUrl} from "../shared/post";
import {readBatch,type PageRuntime} from "hacklet/sdk/page";
import {section,postList,type Entry} from "../shared/sections";
import {settingKey,settingLabel} from './settings';
import {signedOut} from "./identity";
import {people} from "./profile";
import {timeline} from "./timeline";
import {articles} from "./articles";

function alerts(doc:Document,key:string) {
  const tab=doc.querySelector('[role=tab][aria-selected=true]');
  const href=tab?.getAttribute("href");
  if (!tab || (href?href!==doc.location.pathname:!tab.textContent?.trim().toLowerCase().startsWith(key.slice(7)))) return;
  const rows=new Map<string,Entry>();
  for (const el of [...doc.querySelectorAll('main article,[role=main] article,[data-testid=notification],[data-notification-type],[data-notification-id],main [data-testid=cellInnerDiv],main [role=listitem],main [role=link]:has(img)')].slice(0,80)) {
    if (el.closest("nav,aside,[role=tablist]") || el.parentElement?.closest("article") || el.querySelector("article")) continue;
    // Normal posts have their own reader. Activity articles often have no time element.
    if (el.matches("article") && el.querySelector("a[href*='/status/'] time")) continue;
    const title=(el.getAttribute("aria-label") || (el as HTMLElement).innerText || el.textContent)?.trim().slice(0,350);
    if (!title || !el.matches("[data-testid=notification],[data-notification-id],[data-notification-type]") && !el.querySelector('[data-icon],time,img[src*="profile_images"]')) continue;
    // Some activity cards keep the permalink beside the article.
    const parent=el.parentElement;
    const card=el.matches("article") && parent?.querySelectorAll("article").length===1?parent:el;
    const urls=[card,...card.querySelectorAll("a[href]")].map(a=>a.getAttribute("href")||"");
    const people=[...new Set(urls.filter(h=>/^\/\w{1,15}$/.test(h)).map(h=>h.slice(1)))].slice(0,15);
    const path=urls.find(h=>/^\/\w{1,15}\/status\/\d{1,20}$/.test(h));
    const id=el.getAttribute("data-notification-id")??urls.find(h=>/^\/i\/timeline\/[\w-]+$/.test(h))??path??
      (people.length && el.querySelector("time") ? "activity-"+people[0]+"-"+el.querySelector("time")?.getAttribute("datetime") : undefined);
    if (!id || rows.has(id)) continue;
    const avatars=[...el.querySelectorAll<HTMLImageElement>('img[src*="profile_images"]')].slice(0,6)
      .flatMap(img=>imageUrl(img.src)??[]);
    const type=el.getAttribute("data-notification-type")??el.querySelector("[data-icon]")?.getAttribute("data-icon");
    const activity=type && /^(favorite|heart|like)$/i.test(type)?"Likes":
      type && /^(follow|person|userPlus)$/i.test(type)?"Follows":
      type && /^mention$/i.test(type)?"Mentions":undefined;
    const unread=el.matches('[data-unread=true],[aria-current=true]') || !!el.querySelector('[data-testid="unreadIndicator"]');
    const time=el.querySelector("time")?.textContent?.trim().slice(0,40) ??
      [...el.querySelectorAll("span")].find(span=>/^\d{1,3}[smhdw]$/.test(span.textContent?.trim()??""))?.textContent?.trim();
    const detail=el.querySelector('[data-testid="tweetText"],[data-testid="notificationText"],[lang]')?.textContent?.trim().slice(0,450);
    const lines=(el as HTMLElement).innerText?.split("\n").map(line=>line.trim()).filter(line=>line && line!==time)??[];
    const preview=lines.slice(1).join(" ").slice(0,450);
    const summary=lines[0]?.slice(0,350)||title;
    rows.set(id,{id,title:summary,path,people,avatars,unread,activity,time,detail:preview || (detail!==summary?detail:undefined)});
  }
  for (const post of articles(doc)) {
    const path="/"+post.author.handle+"/status/"+post.id;
    if (post.ad) continue;
    const node=doc.querySelector('article:has(a[href$="/status/'+post.id+'"])');
    const detail=post.text || node?.querySelector('[lang]')?.textContent?.trim() || "";
    if (![...rows.values()].some(row=>row.path===path)) rows.set(path,{id:path,time:post.time??(post.created?new Date(post.created).toLocaleDateString():undefined),title:post.author.name+(key==="alerts-mentions"?" mentioned you":" posted")+" · @"+post.author.handle,detail:detail.slice(0,450),path,avatars:post.author.avatar?[post.author.avatar]:[],people:[post.author.handle]});
  }
  const empty=!!doc.querySelector('main [data-testid="emptyState"],[role=main] [data-testid="emptyState"]') || [...doc.querySelectorAll('main h1,main h2,[role=heading],main span,[data-testid=emptyState] span')].some(n=>!n.closest("article") &&
    /^(nothing to see|no notifications|nothing here|no mentions|join the conversation|you.re all caught up|stay in the know|no verified|when someone mentions|when people mention|you haven.t been mentioned)/i.test(n.textContent?.trim()??""));
  return {rows:[...rows.values()],empty};
}

function overview(doc:Document,key:string) {
  const rows=new Map<string,Entry>();
  if (key.startsWith("settings-")) {
    if (["settings-blocked-all","settings-muted-all","settings-muted_keywords"].includes(key)) {
      const pane=[...doc.querySelectorAll('[role=dialog],[role=alertdialog]')].at(-1)??doc.querySelector('main,[role=main]');
      if (!pane || pane.querySelector('[role=progressbar],[aria-busy=true]')) return;
      if(key==="settings-muted_keywords"){
        for(const row of words(doc))rows.set(row.id,row);
      }else{
        for(const person of people(doc))rows.set(person.id,{id:person.id,title:person.name,detail:"@"+person.handle,path:"/"+person.handle});
      }
      const empty=!!pane.querySelector('[data-testid=emptyState]') ||
        key==="settings-muted-all"&&/(?:posts|tweets) from muted accounts|you (?:aren.t|are not) muting|you haven.t muted/i.test(pane.textContent??"") ||
        [...pane.querySelectorAll('h1,h2,span,div,p,[role=heading]')].some(el=>!el.children.length&&/^(?:(?:posts|tweets) from muted accounts|(?:block|mute) (?:unwanted |other )?(?:accounts|words)|when you (?:mute|block)|you.{1,10}(?:muted|blocked|muting|blocking)|no (?:muted|blocked)|nothing (?:to see|here)|when you (?:mute|block)|mute words and phrases)/i.test(el.textContent?.trim()??""));
      return {rows:[...rows.values()],empty};
    }
    if (key==="settings-languages") {
      const pane=[...doc.querySelectorAll('[role=dialog]')].at(-1)??doc.querySelector('main,[role=main]');
      if (!pane) return;
      for (const link of [...pane.querySelectorAll('a[href^="/settings/"]')].slice(0,40)) {
        const path=link.getAttribute("href")??"";
        if (!/^\/settings\/(?:display_language|language|content_languages|languages\/\w+|your_twitter_data\/languages)$/.test(path)) continue;
        const title=link.textContent?.trim().slice(0,160);
        if (title) rows.set(path,{id:path,title,detail:"Read only"});
      }
      if (rows.size) return {rows:[...rows.values()],empty:false};
      if ([...pane.querySelectorAll('h1,h2,[role=heading]')].some(node=>node.textContent?.trim()==="Languages") &&
          !pane.querySelector('[role=progressbar],[aria-busy=true],[aria-checked]')) return {rows:[],empty:true};
    }
    const dialog=[...doc.querySelectorAll('[role=dialog],[role=alertdialog]')].at(-1)??doc.querySelector('main');
    if (!dialog) return;
    const switches=dialog.querySelectorAll('[role=switch][aria-checked],[role=radio][aria-checked],[role=checkbox][aria-checked]');
    for (const node of [...switches].slice(0,40)) {
      const title=settingLabel(node);
      const setting=settingKey(doc,node);
      const value=node.getAttribute("aria-checked");
      if (!title || !["true","false"].includes(value??"")) continue;
      rows.set(title,{id:"s"+rows.size,title,setting,enabled:value==="true",detail:setting?undefined:(value==="true"?"On":"Off")+" · Read only"});
    }
  } else if (key==="communities-suggested") {
    for (const el of [...doc.querySelectorAll('a[href^="/i/communities/"]')].slice(0,100)) {
      const path=el.getAttribute("href")??"";
      if (!/^\/i\/communities\/\d{1,20}$/.test(path) || el.closest("nav,aside")) continue;
      const title=(el.textContent || el.getAttribute("aria-label") || el.parentElement?.textContent)?.trim().slice(0,110);
      if (title) rows.set(path,{id:path,title,path});
    }
  } else if (key.endsWith("-members")) {
    for (const p of people(doc)) rows.set(p.id,{id:p.id,title:p.name,detail:"@"+p.handle,path:"/"+p.handle});
  } else {
    const premium=key==="premium";
    const selector=premium?'main [role=heading],main h2,[role=dialog] [role=heading],[role=dialog] [role=radio]':'main [role=heading],main [role=listitem],[role=dialog] [role=heading],[role=dialog] [role=listitem]';
    for (const el of [...doc.querySelectorAll(selector)].slice(0,40)) {
      if (el.closest('article,nav,aside,form')) continue;
      const title=el.textContent?.trim().slice(0,280);
      if (!title || (premium && !/premium|basic|annual|monthly|verified|ads|subscription/i.test(title))) continue;
      rows.set(title,{id:"item"+rows.size,title});
    }
  }
  return {rows:[...rows.values()],empty:false};
}
function lists(doc:Document) {
  const rows=new Map<string,Entry>();
  const membership=doc.location.pathname.endsWith("/memberships");
  const pane=membership?doc.querySelector('[role=dialog]')??doc.querySelector('main,[role=main]'):doc;
  if (membership && (!pane || ![...pane.querySelectorAll('span,h1,h2,[role=heading]')].some(n=>/^Lists you.re on$/i.test(n.textContent?.trim()??"")))) return;
  if (/^\/i\/lists\/\d+\/(members|followers)$/.test(doc.location.pathname)) {
    for (const p of people(doc)) rows.set(p.id,{id:p.id,title:p.name,detail:"@"+p.handle,path:"/"+p.handle});
  } else {
    for (const el of [...doc.querySelectorAll('a[href^="/i/lists/"]')].slice(0,100)) {
      const path=el.getAttribute("href")??"";
      if (membership && (!pane?.contains(el) || pane.querySelector('a[href="/i/lists/create"]'))) continue;
      let card:Element=el;
      for (let depth=0;depth<5 && !card.textContent?.trim() && card.parentElement;depth++) {
        if (card.parentElement.querySelectorAll('a[href^="/i/lists/"]').length>1) break;
        card=card.parentElement;
      }
      const parts=[...card.querySelectorAll("span")].filter(n=>!n.children.length).map(n=>n.textContent?.trim()).filter(Boolean);
      const label=parts.join(" ") || card.textContent?.trim() || el.getAttribute("aria-label") || el.querySelector("img")?.getAttribute("alt");
      const text=label?.trim()??"";
      const fields=text.split(/(?<![\d,.])(?=\d[\d,.]*[KM]?\s+(?:members?|followers?)\b)/i);
      const title=fields.shift()?.trim().slice(0,140) || "List ending in "+path.slice(-4);
      const detail=fields.map(value=>value.trim()).filter(Boolean).join(" · ").slice(0,240);
      if (title && /^\/i\/lists\/\d{1,20}$/.test(path) && !el.closest("article,nav"))
        rows.set(path,{id:path,title,detail,path});
    }
  }
  const empty=!!(pane??doc).querySelector('[data-testid="emptyState"]') || (membership ? [...pane!.querySelectorAll('span,h1,h2,[role=heading]')].some(el=>!el.closest('article,aside,nav') && /^You haven.t been added to any Lists yet[.]?$/i.test(el.textContent?.trim()??"")) : [...doc.querySelectorAll('main span,[role=heading],[role=dialog] span')].some(el=>!el.closest("article") &&
    /^(you haven.t created any lists|you.re not a member of any lists|no members|no followers|you haven.t been added|nothing to see here|you aren.t a member|create your first list|there aren.t any lists)/i.test(el.textContent?.trim()??"")));
  return {rows:[...rows.values()],empty};
}
function activityRows(doc:Document,handle?:string){
  const list=postList(doc.location.pathname);
  if(!list||list.kind==="likes"&&handle!==list.handle)return;
  const root=doc.querySelector('[role=dialog]')??doc.querySelector('main,[role=main]');
  if(!root)return;
  const heading={quotes:"Quotes",retweets:"Reposts",likes:"Likes",history:"Edit history",hidden:"Hidden replies"}[list.kind];
  const tabs=[...doc.querySelectorAll('[role=tab]')].filter(n=>!n.closest("article,aside"));
  const selected=tabs.length && !["hidden","history"].includes(list.kind)
    ? tabs.some(n=>n.getAttribute("aria-selected")==="true" &&
        (n.hasAttribute("href") ? n.getAttribute("href")===doc.location.pathname : n.textContent?.trim()===heading))
    : [...doc.querySelectorAll('h1,h2,[role=heading]')].some(n=>!n.closest("article,aside,nav") &&
        [n,...n.querySelectorAll("span")].some(el=>el.textContent?.trim()===heading));
  if(!selected)return;
  const empty=!!root.querySelector('[data-testid="emptyState"]') || [...root.querySelectorAll("h1,h2,span,[role=heading]")].some(n=>!n.closest("article,nav,aside")&&
    /^(?:No (?:quotes|reposts|likes|hidden replies)(?: yet)?|Nobody has (?:reposted|liked|quoted) this post yet|Nothing to see here)[.!]?$/i.test(n.textContent?.trim()??""));
  if(list.kind==="quotes"||list.kind==="hidden"){
    const posts=articles(doc).filter(p=>p.id!==list.id && root.querySelector('article a[href$="/status/'+p.id+'"]'));
    return {posts,rows:[],empty};
  }
  const rows:Entry[]=[];
  if(list.kind==="history"){
    for(const post of articles(doc))if(post.author.handle.toLowerCase()===list.handle&&post.text)
      rows.push({id:post.id,title:post.text,detail:"Version on X"});
  }else{
    for(const person of people(doc)){
      if(![...root.querySelectorAll('a[href="/'+person.handle+'" i]')].some(el=>!el.closest('article,aside,nav')))continue;
      rows.push({id:person.id,title:person.name,detail:"@"+person.handle,path:"/"+person.handle});
    }
  }
  return {rows,empty};
}
export function observeSections(page:PageRuntime,viewer:()=>string|null,viewerHandle:()=>string|undefined) {
  bindMessages(viewer);
  enableWords(viewer);
  let watched:ParentNode|undefined;
  const changes=new MutationObserver(()=>batch.schedule());
  const previous=new Map<string,string>();
  function unchanged(scope:string,signature:string){
    if(previous.get(scope)===signature)return true;
    if(previous.size>=12)previous.delete(previous.keys().next().value!);
    previous.set(scope,signature);
    return false;
  }
  // X sends activity cards separately from ordinary timeline posts.
  // Merge by the linked status, never by viewport position.
  let activityScope="";
  const cards=new Map<string,Partial<Entry>>();
  page.net.tap(["/NotificationsTimeline"],r=>{
    const url=new URL(r.url),owner=viewer(),key=section(page.location.pathname);
    if(!owner || !key?.startsWith("alerts-") || r.status!==200 ||
       !["https://x.com","https://api.x.com"].includes(url.origin) || !url.pathname.endsWith("/NotificationsTimeline"))return;
    try {
      const variables=JSON.parse(url.searchParams.get("variables")??"{}");
      if(String(variables.timelineType).toLowerCase()!==key.slice(7))return;
      const body=JSON.parse(r.body),data=body.data??body;
      const user=data.viewer_v2?.user_results?.result;
      if(user?.rest_id && user.rest_id!==owner)return;
      const scope=owner+"-"+key;
      const activity=user?.notification_timeline?.timeline?.instructions;
      if(Array.isArray(activity)){
        if(scope!==activityScope || !variables.cursor)cards.clear();
        activityScope=scope;
        for(const instruction of activity){
          if(!Array.isArray(instruction.entries))continue;
          for(const entry of instruction.entries.slice(0,80)){
            if(!entry?.entry_id?.startsWith("notification-"))continue;
            const item=entry.content?.itemContent;
            const template=item?.template;
            // Digests link several posts in the context instead of one in the headline.
            const entities=template?.additional_context?.entities;
            const links:unknown[]=[item?.url];
            if(Array.isArray(entities)){
              for(const entity of entities.slice(0,16)){
                if(entity && typeof entity==="object")links.push(...Object.values(entity));
              }
            }
            const statuses=links.flatMap(link=>{
              const url=typeof link==="object" && link && "url" in link?link.url:link;
              if(typeof url!=="string")return [];
              const id=url.match(/\/status\/(\d{1,20})(?:[/?#]|$)/)?.[1];
              return id?[id]:[];
            });
            if(!statuses.length)continue;
            const author=template?.target_objects?.[0]?.tweet_results?.result?.core?.user_results?.result;
            const actor=template?.from_users?.[0]?.user_results?.result??author;
            const avatar=imageUrl(actor?.avatar?.image_url??actor?.legacy?.profile_image_url_https);
            const title=item.rich_message?.text;
            const detail=template?.additional_context?.text;
            const created=Number(item.timestamp_ms)||Date.parse(item.timestamp_ms);
            const age=(Date.now()-created)/60000;
            const time=created>0 && age>=0 ? age<1?"now":age<60?Math.floor(age)+"m":age<1440?Math.floor(age/60)+"h":
              new Date(created).toLocaleDateString(undefined,{month:"short",day:"numeric"}):undefined;
            for(const status of statuses.slice(0,8)){
              if(cards.size>=80)cards.delete(cards.keys().next().value!);
              cards.set(status,{title:typeof title==="string"?title.slice(0,350):undefined,
                detail:typeof detail==="string"?detail.slice(0,450):undefined,time,avatars:avatar?[avatar]:[]});
            }
          }
        }
        batch.schedule();
      }
      const instructions=data.viewer?.notifications_timeline?.timeline?.instructions??
        data.notifications_timeline?.timeline?.instructions??data.timeline?.instructions;
      if(!Array.isArray(instructions))return;
      const posts=timeline({threaded_conversation_with_injections_v2:{instructions}}).rows;
      const records=posts.filter(post=>!post.ad).slice(0,80).map(post=>{
        const path="/"+post.author.handle+"/status/"+post.id;
        const value:Entry={id:path,path,time:post.time??(post.created?new Date(post.created).toLocaleDateString():undefined),title:post.author.name+" · @"+post.author.handle,detail:post.text.slice(0,450),avatars:post.author.avatar?[post.author.avatar]:[],people:[post.author.handle]};
        return {key:path,value};
      });
      if(records.length)page.feed("sections",owner+"-"+key).publish(records,{replace:false});
    }catch{ /* Keep notifications from the selected document tab. */ }
  });
  const batch=readBatch(()=>{
    const doc=page.document,path=page.location.pathname,key=section(path),owner=viewer();
    const chat=!!key?.startsWith("messages");
    const root=chat?chatRoot(doc):undefined;
    if(watched!==root){
      changes.disconnect();
      watched=root;
      if(root && root!==doc)changes.observe(root,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["aria-pressed","aria-label","data-message-id"]});
    }
    if (!owner || !key || signedOut(doc)) return;
    if(key.startsWith("post-")){
      const activity=activityRows(doc,viewerHandle());
      if(!activity)return;
      const scope=owner+"-"+key;
      const signature=JSON.stringify([scope,activity]);
      if(unchanged(scope,signature))return;
      const records=activity.posts??activity.rows;
      if(records.length||activity.empty)page.feed(activity.posts?"articles":"sections",scope).publish(records.slice(0,50).map(value=>({key:value.id,value})),{replace:!records.length,complete:!records.length});
      return;
    }
    const result=chat?messages(doc):key.startsWith("lists-")?lists(doc):key.startsWith("alerts-")?alerts(doc,key):overview(doc,key);
    if (!result || (!result.rows.length && !result.empty)) return;
    const scope=owner+"-"+key;
    if(scope===activityScope){
      for(const row of result.rows as Entry[]){
        const card=cards.get(row.path?.split("/").pop()??"");
        if(!card)continue;
        row.time=card.time??row.time;
        if(card.title)row.title=card.title;
        if(card.detail && card.detail!==row.title)row.detail=card.detail;
        if(!row.avatars?.length && card.avatars?.length)row.avatars=card.avatars;
      }
    }
    const signature=JSON.stringify([scope,result]);
    if(unchanged(scope,signature))return;
    page.feed("sections",scope).publish(result.rows.slice(0,60).map(value=>({key:value.id,value})),
      {replace:key.startsWith("settings-") || chat || result.rows.some(row=>/^item\d+$/.test(row.id)) || !result.rows.length,complete:!result.rows.length});
  });
  return batch.schedule;
}
