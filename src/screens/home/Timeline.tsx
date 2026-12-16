import {Icon} from "../../ui/Icon";
import {wasDeleted} from "../../write/options";
import {setTarget} from "../../write/compose";
import {postList} from "../../shared/sections";
import {Picker} from "../keep/Picker";
import {keep} from "../../data/keep";
import {Viewer,type Selection} from "../media/Viewer";
import {useQuiet} from "../media/Quiet";
import {openBrowser} from "../../ui/Outside";
import { PostMenu,type Menu } from "./PostMenu";
import { useEngagement } from "./useEngagement";
import { useLayoutEffect, useCallback, useEffect, useState, useMemo, useRef } from "react";
import { useHacklet, useRouter, useRouterActions } from "hacklet/sdk/react";
import { useAccount } from "../../account/Account";
import {retainedPost} from "../../data";
import { articleStore,retainedArticles } from "../../data/articles";
import type {Feed} from "../../data/feed";
import { position, FeedList } from "../../ui/FeedList";
import {Ask} from "../../ai/Ask";
import {source} from "../../ai/stream";
import {Brief} from "../../ai/Tools";
import {settings as aiSettings} from "../../ai/provider";
import {Welcome} from "../../ai/Setup";
import { PostCell, type PostEvents } from "../../ui/PostCell";
import { useToast } from "../../ui/feedback";
import type { Post } from "../../shared/post";
import type { Lease } from "../../account/boundary";
import { Skeleton, Notice } from "../../ui/states";
import { Panel } from "../../sheets/Panel";

function estimatePost(post:Post,viewport:number) {
  const lines=post.text.slice(0,420).split("\n").reduce((n,line)=>n+Math.max(1,Math.ceil(line.length/39)),0);
  const width=Math.max(180,viewport-84);
  const quoted=post.quote?.media;
  const preview=post.quote?.sensitive?48:quoted?.length===1?width/(quoted[0].ratio||1.6):quoted?.length?190:0;
  const media=post.media?.length===1?width/(post.media[0].ratio||1.6):post.media?.length?190:0;
  return 107+lines*23+media+(post.repostedBy?24:0)+(post.quote?100+preview:0)+
    (post.card?64+(post.card.image?width/1.91:0):0)+(post.poll?.length??0)*48+(post.note?60:0);
}
function session() { return {home:new Map<string,Feed<Post>>(),searches:new Map<string,Feed<Post>>(),tab:"for-you",positions:new Map<string,ReturnType<typeof position>>()}; }
const sessions=new WeakMap<Lease,ReturnType<typeof session>>();
type Surface={retryUrl?:string;emptyAction?:React.ReactNode;search?:string;empty?:string;postId?:string;surface?:string;header?:React.ReactNode};
export function Timeline({retryUrl,search,postId,surface,header,empty,emptyAction}:Surface) {
  const {lease,state,checkingHandle}=useAccount();
  const {reload,state:route}=useRouter();
  if (!lease) return route.contexts.primary.page.status==="error" || state==="unavailable" || state==="clear-failed" || state==="signed-out" || state==="changed" ?
    <Notice title="Couldn’t verify this account"><button className="button" onClick={()=>reload()}>Retry</button></Notice> : <>
      {!postId && !surface && <div className="timelines" aria-hidden="true"><button disabled>For you</button><button disabled>Following</button></div>}
      <div className="startup" role="status">{checkingHandle?"Checking @"+checkingHandle:"Connecting to X…"}</div>
      <Skeleton retry={()=>reload()} label="Loading posts"/>
    </>;
  if (!sessions.has(lease)) sessions.set(lease,session());
  return <Reader retryUrl={retryUrl} emptyAction={emptyAction} search={search} key={lease.generation+":"+(surface?.startsWith("user-")?"profile":surface??postId??"home")} lease={lease} postId={postId} surface={surface} header={header} empty={empty}/>;
}
function Reader({retryUrl,search,lease,postId,surface,header,empty,emptyAction}:Surface & {lease:Lease}) {
  const engagement=useEngagement(lease);
  const memory=sessions.get(lease)!;
  const [tab,select]=useState(memory.tab);
  const filter=surface??postId??tab;
  const [menu,change]=useState<Menu>();
  const [question,ask]=useState<Post>();
  const [chooseFeed,showFeeds]=useState(false);
  const [filing,file]=useState<Post>();
  const [selection,view]=useState<Selection>();
  const [outside,setOutside]=useState("");
  const {navigate}=useRouterActions();
  const {show}=useToast();
  const client=useHacklet();

  function picker(post:Post){
    if(post.ad){show({text:"Can’t file an ad"});return;}
    file(post);
  }
  async function bookmark(post:Post,event:Event){
    const store=keep(client,lease);
    try{
      const also=(await store.preferences())?.value.also??true;
      if(lease.signal.aborted)return;
      if(post.ad){if(also)return engagement.toggle(post,"bookmark",event);return show({text:"Ads can’t be filed in Keep."});}
      if(also || post.actions?.bookmark==="unknown"){
        const result=await engagement.toggle(post,"bookmark",event);
        if(!result || lease.signal.aborted)return;
        if(!result.on){
          const saved=await store.existing(post.id);
          if(saved)await store.request("/bookmarks/"+post.id+"?revision="+saved.revision,"DELETE");
          return;
        }
      }
      await store.library();await store.save(post);
      if(!lease.signal.aborted)show({text:"Saved in Keep",action:{label:"Add to folder",run:()=>picker(post)}});
    }catch{if(!lease.signal.aborted)show({text:"Couldn’t save in Keep. Check your X bookmark separately."});}
  }
  const handlers=useRef({bookmark,toggle:engagement.toggle});
  handlers.current={bookmark,toggle:engagement.toggle};
  const events=useMemo<PostEvents>(()=>({
    file:picker,own:lease.handle,
    open:p=>{if(p.id!==postId) navigate({url:"/"+p.author.handle+"/status/"+p.id,sameDocument:true});},
    ask,profile:handle=>navigate({url:"/"+handle,sameDocument:true}),
    link:raw=>{
      const url=new URL(raw,"https://x.com");
      if(url.username||url.password)return;
      if (url.origin==="https://x.com") navigate({url:url.href,sameDocument:!!postList(url.pathname)});
      else if (/^https?:$/.test(url.protocol) && !url.username && !url.password) void openBrowser(client,url.href).then(ok=>{if(!ok&&!lease.signal.aborted)setOutside(url.href);});
    },
    media:(post,index,download)=>view({post,index,download}), menu:(post,related)=>change({post,related,events,kind:"more"}),
    action:(post,action,check,event)=>{
      if(action==="bookmark")void handlers.current.bookmark(post,event);
      else if (action==="like" || (action==="repost" && check)) void handlers.current.toggle(post,action,event);
      else if (action==="reply") {
        setTarget(lease,"reply",post);
        navigate({screen:"compose",skipGuard:true});
      } else if (action==="repost" || action==="share") change({post,events,kind:action});

    },
  }),[lease,client,navigate,postId,show]);
  return <>
    {!surface && !postId && <div className="timelines" role="tablist">{["for-you","following"].map(key=>
      <button role="tab" key={key} aria-selected={key===filter} onClick={()=>{if(key===filter)showFeeds(true);else {memory.tab=key;select(key);}}}>{key==="for-you"?<>For you <Icon name="down" size={14}/></>:"Following"}</button>)}
      {lease.handle&&<button onClick={()=>navigate({url:"/"+lease.handle+"/lists",sameDocument:true})}>Lists</button>}<button aria-label="Find people to follow" onClick={()=>navigate({screen:"search-entry",params:{people:"yes"}})}><Icon name="plus" size={18}/></button></div>}
    <Stream retryUrl={retryUrl} emptyAction={emptyAction} chooseFeed={chooseFeed} closeFeeds={()=>showFeeds(false)} search={search} empty={empty} header={header} render={engagement.render} key={filter.startsWith("user-")?"profile":filter} lease={lease} filter={filter} events={events}/>

    {question&&<Ask lease={lease} post={question.id} posts={[source(question)]} close={()=>ask(undefined)}/>}
    {filing&&<Picker post={filing} lease={lease} mode="File" close={()=>file(undefined)} done={()=>file(undefined)}/>}
    {selection && <Viewer events={events} render={engagement.render} lease={lease} value={selection} close={()=>view(undefined)}/>}
    {menu && <PostMenu menu={menu} change={change} file={picker} toggle={(p,a,e)=>a==="bookmark"?void bookmark(p,e):void engagement.toggle(p,a,e)}/>}
    {outside && <Panel title="Outside link" close={()=>setOutside("")} kind="sheet"><h2>Browser unavailable</h2><p>Outside links use your browser’s own sign-in.</p>
      <button className="row" onClick={()=>void navigator.clipboard.writeText(outside).then(()=>{setOutside("");show({text:"Link copied"});}).catch(()=>show({text:"Couldn’t copy link"}))}>Copy link</button><p style={{overflowWrap:"anywhere"}}>{outside}</p>
      <button className="row" onClick={()=>{void client.share({url:outside}).catch(()=>show({text:"Couldn’t share link"}));setOutside("");}}>Share</button>
      <button className="row" onClick={()=>setOutside("")}>Cancel</button></Panel>}
  </>;
}

function Stream({retryUrl,chooseFeed,closeFeeds,search,lease,filter,events,render,header,empty,emptyAction}:{retryUrl?:string;emptyAction?:React.ReactNode;chooseFeed:boolean;closeFeeds:()=>void;search?:string;empty?:string;header?:React.ReactNode;lease:Lease;filter:string;events:PostEvents;render:(post:Post)=>Post}) {
  const client=useHacklet();
  const {boundary}=useAccount();
  const ctx=client.context("primary");
  const {screen}=useRouter();
  const {positions,searches}=sessions.get(lease)!;
  const visit=filter.startsWith("search-") && screen ? screen.key+":"+filter : "";
  const positionKey=visit || filter;
  if (!positions.has(positionKey)) {
    if (positions.size>=22) positions.delete(positions.keys().next().value!);
    positions.set(positionKey,position());
  }
  const memory=positions.get(positionKey)!;
  const homeFeeds=sessions.get(lease)!.home;
  const isHome=filter==="for-you"||filter==="following";
  const [restored]=useState(()=>isHome?homeFeeds.get(filter):searches.get(visit));
  const [feed,set]=useState(()=>{
    const initial=restored??retainedArticles(lease,filter);
    const seed=/^\d+$/.test(filter) && !initial.rows.length && !initial.empty && retainedPost(lease,filter);
    return seed?{...initial,rows:[seed]}:initial;
  });
  useLayoutEffect(()=>{
    if(isHome && feed.rows.length && !lease.signal.aborted)homeFeeds.set(filter,feed);
  },[homeFeeds,isHome,lease,filter,feed]);
  // Keep the ordered result set for this history entry. A new SearchTimeline
  // response on Back can rank the very same query differently.
  useEffect(()=>{
    if (!visit || !feed.rows.length || lease.signal.aborted) return;
    searches.delete(visit);
    if (searches.size>=6) searches.delete(searches.keys().next().value!);
    searches.set(visit,feed);
  },[visit,feed,lease,searches]);
  const [request,start]=useState<{kind:string;count:number;tail?:string}>({kind:"open",count:0});
  const [busy,working]=useState(false);
  const [scope,scopeTo]=useState(filter);
  if(scope!==filter){scopeTo(filter);set(retainedArticles(lease,filter));start({kind:"open",count:0});}
  const storeRef=useRef<ReturnType<typeof articleStore>|null>(null);
  const loadingMore=useRef(false);
  useEffect(()=>{
    const store=articleStore(client,lease,filter,()=>memory.top>40 && !loadingMore.current);
    storeRef.current=store;
    return ()=>{storeRef.current=null;store.close();};
  },[client,lease,filter,memory]);
  const detail=/^\d+$/.test(filter);
  useEffect(()=>{
    let active=true;
    if (restored && !isHome && request.kind==="open") return;
    if (visit && request.kind==="refresh") searches.delete(visit);
    const more=request.kind==="more";
    if(request.kind==="refresh")set(old=>({...old,error:undefined}));
    working(request.kind!=="open");
    loadingMore.current=more;
    const store=storeRef.current!;
    const fail=()=>{
      if (!active || lease.signal.aborted) return;
      set(old=>({...old,error:more?"more":"failed"})); working(false);
    };
    const timeout=request.kind==="open"?undefined:setTimeout(fail,10000);
    const route=ctx.subscribe(()=>{if(ctx.state.error && !ctx.state.loading)fail();});
    const read=()=>{
      if (!active || lease.signal.aborted) return;
      const next=store.getSnapshot();
      if (!next.rows.length && !next.empty && !next.error) return;
      if (detail && !next.empty && !next.rows.some(p=>p.id===filter || p.focalAlias===filter)) return;
      if (more && next.rows.length<=request.count && next.rows.at(-1)?.id===request.tail && !next.end && !next.limited) return;
      clearTimeout(timeout);
      loadingMore.current=false;
      working(false);
      if(isHome && restored && request.kind==="open"){
        // Back can trigger a differently ranked response. Keep the viewport
        // and offer unseen rows separately until the reader refreshes.
        set(old=>{
          const byId=new Map([...next.incoming,...next.rows].map(row=>[row.id,row]));
          const known=new Set(old.rows.map(row=>row.id));
          const incoming=new Map([...old.incoming,...byId.values()].map(row=>[row.id,row]));
          return {...old,error:next.error,rows:old.rows.map(row=>byId.get(row.id)??row),
            incoming:[...incoming.values()].filter(row=>!known.has(row.id)).slice(0,120)};
        });
      } else if (visit && more) {
        set(old=>({...next,rows:[...new Map([...old.rows,...next.rows].map(p=>[p.id,p])).values()].slice(0,120)}));
      } else set(next);
    };
    const stop=store.subscribe(read);
    if (request.kind==="open") read();
    if (more || (request.kind==="open" && (filter==="for-you" || filter==="following"))) void boundary.ready().then(()=>{ if (!active || lease.signal.aborted) return; return ctx.invoke(more?"morePosts":"selectTimeline",{filter,refresh:request.kind==="refresh"}); }).then(result=>{
      if (!result || !active) return;
      if (result.outcome!=="observed" || (result.value as {blocked?:boolean})?.blocked) {
        // A restored feed may arrive before the site remounts its tab strip.
        if (more || request.kind==="refresh" || !store.getSnapshot().rows.length) fail();
      }
    }).catch(fail);
    else if (request.kind==="refresh") {
      const target=retryUrl??ctx.state.url;
      const reload=visit && target ? ctx.navigate(target,{mode:"replace",sameDocument:false}) : ctx.reload();
      void reload.then(async()=>{
        if(filter!=="following" && filter!=="for-you") return;
        await ctx.wait({target:{css:'[role=tab][aria-selected=true]'},state:"attached"},10000);
        if(!active || lease.signal.aborted)return;
        const result=await ctx.invoke<{blocked?:boolean}>("selectTimeline",{filter});
        if(result.outcome!=="observed" || result.value?.blocked)fail();
      }).catch(fail);
    }
    return ()=>{active=false;clearTimeout(timeout);route();stop();loadingMore.current=false;};
  },[client,ctx,lease,filter,request,detail,memory,restored,visit,searches,retryUrl]);
  const [threadError,threadFail]=useState("");
  const [choices,available]=useState<string[]>([]);
  useEffect(()=>{
    if (!detail || !feed.rows.length) return;
    let live=true;
    const timers=[350,2200].map(delay=>setTimeout(()=>void ctx.invoke<string[]>("threadChoices",{target:filter,owner:lease.owner})
      .then(r=>{if (live) available(r.value??[]);}).catch(()=>{}),delay));
    return ()=>{live=false;timers.forEach(clearTimeout);};
  },[ctx,detail,feed.rows,filter,lease]);
  async function expand(choice:string) {
    working(true);threadFail("");
    try {
      const result=await ctx.invoke<{blocked?:boolean}>("threadControl",{choice,owner:lease.owner,target:filter});
      if (result.value?.blocked || result.outcome!=="observed")threadFail(choice);
      else available((await ctx.invoke<string[]>("threadChoices",{target:filter,owner:lease.owner})).value??[]);
    } catch {threadFail(choice);}
    finally {working(false);}
  }
  const home=filter==="for-you"||filter==="following";
  const measured=useRef(false);
  useEffect(()=>{
    if(!home || measured.current || !feed.rows.length)return;
    measured.current=true;
    client.debug("start.time",{ms:Math.round(performance.now())});
  },[home,client,feed.rows.length]);
  const [mutes,mute]=useState<string[]>([]),[revealed,revealPost]=useState<string[]>([]);
  useEffect(()=>{if(home)void aiSettings(client,lease).then(s=>mute(s.mutes??[]),()=>{})},[home,lease]);
  const muted=useCallback((p:Post)=>home&&!p.ad&&!revealed.includes(p.id)&&mutes.some(x=>x.startsWith("@")?x.slice(1)===p.author.handle.toLowerCase():p.text.toLowerCase().includes(x)),[home,mutes,revealed]);
  const term=search?.trim().toLowerCase();
  const {prefs}=useQuiet();
  const hide=!detail && prefs.hideVideo;
  const visible=useMemo(()=>hide?feed.rows.filter(p=>p.text.trim()||p.quote||p.card||!p.media?.length||!p.media.every(m=>m.kind==="video")):feed.rows,[hide,feed.rows]);
  const rows=visible.filter(p=>!wasDeleted(lease,p.id) && (!term || [p.text,p.author.handle,p.author.name].some(t=>t.toLowerCase().includes(term))));
  const [latest,sortReplies]=useState(false);
  const main=detail?rows.findIndex(post=>post.id===filter||post.focalAlias===filter):-1;
  const replies=main<0?[]:rows.slice(main+1);
  // Keep each group of responses together, including nested replies.
  const groups:Post[][]=[];
  for(const reply of replies){
    if(reply.replyTo===rows[main].id || !groups.length)groups.push([]);
    groups.at(-1)!.push(reply);
  }
  const sortable=groups.length>1 && groups.every(group=>group[0].replyTo===rows[main].id && group[0].created);
  if(latest && sortable){
    groups.sort((a,b)=>b[0].created!-a[0].created!);
    rows.splice(main+1,replies.length,...groups.flat());
  }
  const filtered=(latest&&sortable||hide||term||rows.length!==feed.rows.length) && feed.rows.length?{...feed,rows,empty:!rows.length}:feed;
  const focal=detail && rows.find(post=>post.id===filter || post.focalAlias===filter);
  const heading=useMemo(()=>header??(home?<Welcome lease={lease}/>:undefined),[header,home,lease]);
  const tail=feed.rows.at(-1)?.id;
  const more=useCallback(()=>start({kind:"more",count:feed.rows.length,tail}),[feed.rows.length,tail]);
  const draw=(post:Post)=>{
    const next=detail?rows[rows.indexOf(post)+1]:undefined;
    const threadLine=next?.replyTo===post.id && next.author.handle===post.author.handle && post!==focal;
    return muted(post)?<button className="row" onClick={()=>revealPost(old=>[...old,post.id])}>Muted on this device · Show</button>:<><PostCell threadLine={threadLine} post={render(post)} events={events} focal={post===focal} related={post===focal?visible:undefined}/>
      {post===focal&&sortable&&<label className="reply-sort">
        <select aria-label="Sort loaded replies" value={latest?"latest":"relevant"} onChange={e=>sortReplies(e.target.value==="latest")}>
          <option value="relevant">Relevant</option><option value="latest">Latest loaded replies</option>
        </select>
      </label>}</>;
  };
  return <>{home&&chooseFeed&&<Panel kind="sheet" title="Timeline" close={closeFeeds}>
      <button className="row" onClick={()=>{closeFeeds();start({kind:"refresh",count:0});}}>Refresh posts</button>
      {filter==="following"&&<Brief lease={lease} rows={visible.filter(x=>!muted(x))}/>}
      <button className="row" onClick={closeFeeds}>Cancel</button>
    </Panel>}<FeedList emptyAction={emptyAction} avatar={post=>post.author.avatar} estimate={estimatePost} header={heading} footer={detail && <div>{choices.map(choice=>
    <button key={choice} className="row" disabled={busy} onClick={()=>void expand(choice)}>{threadError===choice?"Couldn’t load · Retry "+choice:choice}</button>)}</div>} feed={filtered} memory={memory} busy={busy} refresh={()=>start({kind:"refresh",count:0})}
    more={more} reveal={()=>set(old=>({...old,rows:[...old.incoming,...old.rows].slice(0,120),incoming:[]}))}
    empty={hide && feed.rows.length && !visible.length?"Video-only posts hidden":term?"No matching loaded posts":empty?empty:header?"No posts yet":detail?"Post unavailable":filter==="following"?"No posts from people you follow":"No posts yet"}
    render={draw}/>
    {focal && <button className="reply-bar" onClick={e=>events.action(focal,"reply",false,e.nativeEvent)}>{lease.avatar&&<img width={32} height={32} alt="" src={lease.avatar} referrerPolicy="no-referrer"/>}<span>Post your reply</span><Icon name="image" size={20}/><Icon name="gif" size={20}/><Icon name="expand" size={20}/></button>}</>;
}
