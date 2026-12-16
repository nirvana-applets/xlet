import {readBatch,type Command,type PageRuntime} from "hacklet/sdk/page";
import {searchScope,resultsUrl,resultTabs,exploreTabs,type Result} from "../shared/search";
import {normalize} from "./timeline";
import {imageUrl,type Post} from "../shared/post";
import {articles} from "./articles";
import {people} from "./profile";
import {signedOut} from "./identity";
let viewer:()=>string|null=()=>null;
const input='input[role="combobox"],input[data-testid="SearchBox_Search_Input"],input[type="search"]';
export const suggest:Command=({document:doc},a:{owner:string;query:string})=>{
  const field=doc.querySelector<HTMLInputElement>(input);
  if (!field || !a.query || a.query.length>100 || !doc.location.pathname.startsWith("/explore")) return {blocked:true};
  return {steps:[{op:"fill",target:{css:input,strict:true},value:a.query}],
    guard:(el:Element)=>el===field && !!viewer() && "x_"+viewer()===a.owner && !signedOut(doc) && !field.disabled,
    until:()=>field.value===a.query,deadlineMs:2200};
};
function links(doc:Document,selector:string) {
  const rows=new Map<string,Result>();
  for (const node of [...doc.querySelectorAll(selector)].slice(0,100)) {
    if (node.closest("nav,article,[role=tablist]")) continue;
    const href=node.getAttribute("href");
    if (!href || !URL.canParse(href,doc.location.origin)) continue;
    const url=new URL(href,doc.location.origin);
    if (url.origin!=="https://x.com") continue;
    const query=url.searchParams.get("q");
    const text=(node.textContent??"").trim().slice(0,200);
    if (!text) continue;
    const title=query || text;
    const target=query?resultsUrl(query):url.pathname;
    if (!query && !/^\/i\/lists\/\d+$/.test(target)) continue;
    rows.set(target,{id:target,title,avatar:imageUrl(node.querySelector("img")?.src),caption:text!==title?text:undefined,url:target});
  }
  return rows;
}
function trends(doc:Document) {
  const rows=links(doc,'a[href*="/search?"]');
  for (const el of [...doc.querySelectorAll('[data-testid=trend],a[href*="/search?"],[role=link],button')].slice(0,120)) {
    if (el.closest("article,[role=tablist],nav") || el.querySelector("article")) continue;
    const parts=[...new Set([...el.querySelectorAll("span")].filter(n=>!n.children.length).map(n=>n.textContent?.trim()??"").filter(Boolean))];
    if (!parts.length || parts.length>12 || !el.matches('[data-testid="trend"]') && !parts.some(p=>/trending|[\d.,]+[KM]? posts?$/i.test(p))) continue;
    const title=parts.find(p=>!/^\d+$|^·$|trending|[\d.,]+[KM]? posts?$/i.test(p));
    if (!title || title.length>100) continue;
    const url=resultsUrl(title);
    const image=el.querySelector<HTMLImageElement>('img[src*="/media/"],img[src*="/card_img/"],img[src*="_thumb/"]');
    const faces=[...el.querySelectorAll<HTMLImageElement>('img[src*="profile_images"]')].slice(0,3).flatMap(img=>imageUrl(img.src)??[]);
    rows.set(url,{id:url,title,url,avatar:imageUrl(image?.src),faces,caption:parts.filter(p=>p!==title).join(" · ").slice(0,130)});
  }
  return rows;
}
// Only decode trend placements. The response may contain several unrelated
// timeline modules, including ordinary posts with similarly named fields.
function trendRecords(root:unknown) {
  const out=new Map<string,Result>();
  let budget=12000;
  function visit(node:unknown,level:number) {
    if (--budget<0 || level>24 || !node || typeof node!=="object" || out.size>=50) return;
    const item=node as Record<string,any>;
    if (item.itemType==="TimelineTrend" || item.__typename==="TimelineTrend") {
      const title=item.name;
      if (typeof title!=="string" || !title || title.length>160) return;
      const metadata=item.trend_metadata;
      let q=title;
      try {
        const params=new URL(item.trend_url?.url??metadata?.url?.url??item.url?.url,"https://x.com").searchParams;
        q=params.get("query")||params.get("q")||title;
      } catch { /* The trend name remains searchable. */ }
      const caption=[metadata?.domain_context??item.social_context?.text??item.domain_context,metadata?.meta_description??item.meta_description]
        .filter(v=>typeof v==="string").join(" · ").slice(0,180);
      const id=resultsUrl(q.slice(0,200));
      const avatar=imageUrl(item.image?.url??item.image?.original_img_url??metadata?.image?.url);
      out.set(id,{id,title,caption,url:id,avatar});
      return;
    }
    for (const child of Object.values(item)) {
      if (budget<1 || out.size>=50) break;
      if (child && typeof child==="object") visit(child,level+1);
    }
  }
  visit(root,0);
  return out;
}
function placements(value:unknown,visit:(item:Record<string,any>,ad:boolean)=>boolean) {
  let remaining=16000;
  function walk(node:unknown,depth:number,promoted=false) {
    if (!node || typeof node!=="object" || depth>24 || --remaining<0) return;
    const item=node as Record<string,unknown>;
    const ad=promoted || !!item.promotedMetadata || (typeof item.entryId==="string" && item.entryId.startsWith("promoted"));
    if (visit(item,ad)) return;
    for (const child of Object.values(node)) {
      if (!remaining || remaining<0) break;
      if (child && typeof child==="object") walk(child,depth+1,ad);
    }
  }
  walk(value,0);
}
export function observeSearch(page:PageRuntime,owner:()=>string|null,rememberUser:(user:Record<string,any>)=>void) {
  viewer=owner;
  const initialUrl=new URL(page.location.href);
  let initialSearch=searchScope(initialUrl);
  const promoted=new Set<string>();
  const previous=new Map<string,string>();
  const seen=new Map<string,Map<string,Post>>();
  const responses=new Map<string,Map<string,Result>>();
  page.net.tap(["/explorePageQuery","/genericTimelineQuery","/ExplorePage","/GenericTimelineById"],r=>{
    const url=new URL(r.url),live=new URL(page.location.href),key=searchScope(live);
    if (!key?.startsWith("explore-") || !["https://x.com","https://api.x.com"].includes(url.origin) || r.status!==200) return;
    if (/explorepage/i.test(url.pathname) && key!=="explore-for-you") return;
    try {
      const rows=trendRecords(JSON.parse(r.body)?.data);
      if (rows.size) {responses.set(key,rows);batch.schedule();}
    } catch { /* Fall back to scoped document rows. */ }
  });
  page.net.tap(["/SearchTimeline","/SearchByRawQuery","/searchTimelineQuery","/searchByRawQuery"],r=>{
    const request=new URL(r.url),live=new URL(page.location.href),key=searchScope(live),user=owner();
    if (!user || !key?.startsWith("search-") || r.status!==200 || !["https://x.com","https://api.x.com"].includes(request.origin)) return;
    try {
      const variables=request.searchParams.has("variables")?JSON.parse(request.searchParams.get("variables")!):
        JSON.parse(r.requestBody??"{}").variables;
      const args=typeof variables==="string"?JSON.parse(variables):variables;
      const mode=live.searchParams.get("f")||"top";
      if (!args?.rawQuery || args.rawQuery!==live.searchParams.get("q") || !Object.hasOwn(resultTabs,args.product) || resultTabs[args.product]!==mode) return;
      const rows=new Map<string,Result>(),posts=new Map<string,Post>();
      const {data,errors}=JSON.parse(r.body);
      if (!data) return;
      const search=data.search_by_raw_query??data.search_by_rawQuery??data.searchByRawQuery;
      const instructions=search?.search_timeline?.timeline?.instructions??search?.timeline?.instructions;
      // X can return only pagination cursors for a successful empty search.
      // Neither a failed response nor unfamiliar placements prove emptiness.
      const empty=!errors?.length && Array.isArray(instructions) && instructions.some((i:any)=>
        i.type==="TimelineAddEntries" && Array.isArray(i.entries) && i.entries.every((entry:any)=>
          entry?.content?.entryType==="TimelineTimelineCursor" || /^cursor-(top|bottom)-/.test(entry?.entryId??"")));
      placements(data,(item,ad)=>{
        if(mode==="user"){
          const person=(item.user_results??item.userResult??item.user_result)?.result;
          if(person){rememberUser(person);return true;}
        }
        if ((item.tweet_results || item.tweetResult || item.tweet_result) && ["top","live","media"].includes(mode)) {
          const row=normalize((item.tweet_results??item.tweetResult??item.tweet_result).result);
          if (row && posts.size<40) {
            if (ad) promoted.add(row.id);
            if (promoted.has(row.id)) row.ad=true;
            posts.set(row.id,row);
          }
          return true;
        }
        if (mode==="list" && (item.itemType==="TimelineTwitterList" || item.__typename==="TimelineTwitterList" || item.itemType==="TimelineList")) {
          const list=item.list??item.list_results?.result,id=list?.id_str??list?.rest_id;
          if (typeof id==="string" && /^\d{1,20}$/.test(id) && typeof list.name==="string") rows.set(id,{id,title:list.name.slice(0,120),avatar:imageUrl(list.default_banner_media?.media_info?.original_img_url),url:"/i/lists/"+id});
          return true;
        }
        return false;
      });
      const replace=!args.cursor;
      if (["top","live","media"].includes(mode)) {
        const scope=user+"-"+key;
        if (!seen.has(scope) && seen.size>=12) seen.delete(seen.keys().next().value!);
        const ids=replace?new Map<string,Post>():seen.get(scope)??new Map<string,Post>();
        for(const id of posts.keys()){
          ids.delete(id);
          if(ids.size>=120)ids.delete(ids.keys().next().value!);
          ids.set(id,posts.get(id)!);
        }
        seen.delete(scope);
        seen.set(scope,ids);
        if(replace)previous.delete(scope);
        if(posts.size || (replace && empty))page.feed("articles",scope).publish(
          [...posts.values()].map(value=>({key:value.id,value})),{replace,complete:!posts.size});
        batch.schedule();
      } else if (rows.size) page.feed("discovery",user+"-"+key).publish([...rows.values()].slice(0,50).map(value=>({key:value.id,value})),{replace});
    } catch { /* A different query cannot authorize document rows. */ }
  },{requestBody:true});
  const batch=readBatch(()=>{
    const doc=page.document,url=new URL(doc.location.href),key=searchScope(url),user=owner();
    if(key!==initialSearch || url.searchParams.get("q")!==initialUrl.searchParams.get("q"))initialSearch=undefined;
    if (!key || !user || signedOut(doc)) return;
    const selected=doc.querySelector('[role=tab][aria-selected=true]')?.textContent?.trim();
    const query=url.searchParams.get("q")||"";
    const explore=key.startsWith("explore-");
    const mode=url.searchParams.get("f")||"top";
    const selectedKey=selected && (explore?exploreTabs:resultTabs)[selected];
    if (selectedKey && (explore?key!=="explore-"+selectedKey:mode!==selectedKey)) return;
    const box=doc.querySelector<HTMLInputElement>(input);
    if (!explore && box && box.value!==query) {
      // The first combobox is not necessarily the query input on mobile.
      // Require a matched response or a fresh document and the selected tab.
      if(!seen.has(user+"-"+key) && (initialSearch!==key || selectedKey!==mode))return;
    }
    const scope=user+"-"+key;
    const rows=new Map<string,Result>();
    if (explore) {
      const local=trends(doc);
      for (const [id,row] of responses.get(key)??local){
        const match=local.get(id)??[...local.values()].find(r=>r.title===row.title);
        rows.set(id,{...row,avatar:row.avatar??match?.avatar,faces:match?.faces});
      }
    }
    else if (mode==="user") for (const p of people(doc)) rows.set(p.id,{id:p.id,title:p.name,avatar:p.avatar,isFollowing:p.isFollowing,bio:p.bio,verified:p.verified,caption:"@"+p.handle,url:"/"+p.handle});
    else if (mode==="list") for (const [id,row] of links(doc,'a[href^="/i/lists/"]')) rows.set(id,row);
    const cached=seen.get(scope);
    if(cached){seen.delete(scope);seen.set(scope,cached);}
    // A full reload can finish the search before the viewer binds.
    const fresh=initialSearch===key && (!box || box.value===query) && selectedKey===mode && !cached?.size;
    const posts=!explore && mode!=="user" && mode!=="list"?articles(doc).filter(post=>fresh || cached?.has(post.id)):[];
    for (const post of posts) {
      const source=cached?.get(post.id);
      if (source) {
        cached!.delete(post.id);
        cached!.set(post.id,source);
        const ad=post.ad||source.ad;
        Object.assign(post,source,{ad});
      }
      if (post.ad) promoted.add(post.id);
      if (promoted.has(post.id)) post.ad=true;
    }
    const empty=!explore && !posts.length && !cached?.size && (!!doc.querySelector('main [data-testid="emptyState"],[role=main] [data-testid="emptyState"]') || [...doc.querySelectorAll('h1,h2,[role=heading],main span,main p,[role=main] span,[role=main] p')].some(n=>!n.closest("article") && /^(?:No results|Try searching for)/i.test(n.textContent?.trim()??"")));
    const signature=JSON.stringify([scope,query,[...rows.values()],posts,empty]);
    if (signature===previous.get(scope)) return;
    if(previous.size>=12)previous.delete(previous.keys().next().value!);
    previous.set(scope,signature);
    if (posts.length || empty) page.feed("articles",scope).publish(posts.map(value=>({key:value.id,value})),{replace:empty,...empty?{complete:true}:{}});
    if (rows.size || empty) page.feed("discovery",scope).publish([...rows.values()].slice(0,50).map(value=>({key:value.id,value})),{replace:true,...empty?{complete:true}:{}});
  });
  page.net.tap(["/globalSearchTypeaheadQuery","/search/typeahead.json"],r=>{
    const user=owner(),url=new URL(r.url),doc=page.document;
    if (!user || r.status!==200 || !["https://x.com","https://api.x.com"].includes(url.origin) || !doc.location.pathname.startsWith("/explore")) return;
    try {
      const vars=JSON.parse(url.searchParams.get("variables")??"{}");
      const q=url.searchParams.get("q")??vars.query??vars.rawQuery;
      if (typeof q!=="string" || !q || q.length>100 || doc.querySelector<HTMLInputElement>(input)?.value!==q) return;
      const body=JSON.parse(r.body),root=body.data?.viewer?.typeahead??body.data?.viewer?.search_typeahead??body;
      const rows:Result[]=[];
      for (const item of (root.topics??[]).slice(0,5)) if (typeof item.topic==="string") rows.push({id:"q"+item.topic,title:item.topic,url:resultsUrl(item.topic)});
      for (const item of (root.users??[]).slice(0,6)) {
        const user=item.user_results?.result?.core??item;
        if (typeof user.screen_name==="string" && /^\w{1,15}$/.test(user.screen_name))
          rows.push({id:"u"+user.screen_name,title:user.name||user.screen_name,caption:"@"+user.screen_name,url:"/"+user.screen_name});
      }
      if (!rows.length && body.data?.viewer) placements(body.data.viewer,item=>{
        if (rows.length>=10) return true;
        const core=item.user_results?.result?.core??item.user?.result?.core??item.core;
        const handle=core?.screen_name;
        if (typeof handle==="string" && /^\w{1,15}$/.test(handle) && typeof core.name==="string") {
          if (!rows.some(row=>row.id==="u"+handle)) rows.push({id:"u"+handle,title:core.name.slice(0,80),caption:"@"+handle,url:"/"+handle});
          return true;
        }
        if (typeof item.topic==="string" && item.topic.length<=100 && !rows.some(row=>row.id==="q"+item.topic)) {
          rows.push({id:"q"+item.topic,title:item.topic,url:resultsUrl(item.topic)});
          return true;
        }
        return false;
      });
      if (rows.length) page.feed("suggestions").set({owner:"x_"+user,query:q,rows});
    } catch { /* Keep local search available. */ }
  });
  return batch.schedule;
}
