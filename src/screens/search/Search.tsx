import {Panel} from "../../sheets/Panel";
import {WebsiteCue} from "../../ui/states";
import {UserRow} from "../profile/UserRow";
import {acquire,kept} from "../../data";
import {useEffect,useState} from "react";
import {useHacklet,useRouter} from "hacklet/sdk/react";
import {feedStore} from "hacklet/sdk/data";
import type {Lease} from "../../account/boundary";
import {searchScope,resultTabs,exploreTabs,resultsUrl,type Result,type Suggestions} from "../../shared/search";
import {blank,type Feed} from "../../data/feed";
import {FeedList,position,type Position} from "../../ui/FeedList";
import {Timeline} from "../home/Timeline";
import {Notice} from "../../ui/states";
import {Icon} from "../../ui/Icon";
import "./search.css";
// X can serve a repeated query without another network response. Keep
// exact matches briefly in memory, scoped to this viewer lease.
const matches=new WeakMap<Lease,Map<string,{value:Suggestions;time:number}>>();
const positions=new WeakMap<Lease,Map<string,Position>>();
function memory(lease:Lease,key:string) {
  if (!positions.has(lease)) positions.set(lease,new Map());
  const entries=positions.get(lease)!;
  if (!entries.has(key)) {
    if (entries.size>=24) entries.delete(entries.keys().next().value!);
    entries.set(key,position());
  }
  return entries.get(key)!;
}
export function SearchEntry({lease,initial,people=false}:{lease:Lease;initial:string;people?:boolean}) {
  const {navigate}=useRouter();
  const client=useHacklet();
  const [value,change]=useState(initial);
  const [recent,remember]=useState<string[]>([]);
  const [error,fail]=useState("");
  const [,redraw]=useState(0);
  if (!matches.has(lease)) matches.set(lease,new Map());
  const cache=matches.get(lease)!;
  const query=value.trim();
  const match=cache.get(query);
  const suggestions=match && Date.now()-match.time<120000?match.value:undefined;
  useEffect(()=>{
    let live=true;
    void client.storage.get<string[]>("searches",lease.owner).then(r=>{
      if (live && !lease.signal.aborted) remember(r.document?.value??[]);
    }).catch(()=>fail("Couldn’t load recent searches"));
    const store=feedStore<never,Suggestions>(client.context("primary"),"suggestions",{persist:false});
    const read=()=>{
      const s=store.getSnapshot();
      if (!live || lease.signal.aborted || s.status!=="ready" || !store.watch.get().bound || s.value?.owner!==lease.owner) return;
      const result=s.value;
      cache.delete(result.query);
      if (cache.size>=12) cache.delete(cache.keys().next().value!);
      cache.set(result.query,{value:result,time:Date.now()});
      redraw(n=>n+1);
    };
    const stop=store.subscribe(read);
    read();
    return ()=>{live=false;stop();store.close();};
  },[lease,client,cache]);
  useEffect(()=>{
    if (!query || query.length>100) return;
    const timer=setTimeout(()=>{
      if (!lease.signal.aborted) void client.context("primary").invoke("suggest",{owner:lease.owner,query}).catch(()=>{});
    },300);
    return ()=>clearTimeout(timer);
  },[client,lease,query]);
  async function save(term?:string) {
    const key={collection:"searches",key:lease.owner};
    const doc=(await client.storage.get<string[]>(key.collection,key.key)).document;
    if (lease.signal.aborted) return;
    const value=term?[term,...(doc?.value??[]).filter(s=>s!==term)].slice(0,20):[];
    await client.storage.commit({checks:[{...key,expectedRevision:doc?.revision??null}],puts:[{...key,value}]});
    if (!lease.signal.aborted) remember(value);
  }
  function submit(q:string) {
    if (!q || lease.signal.aborted) return;
    void save(q).catch(()=>fail("Couldn’t save this search"));
    navigate({url:resultsUrl(q,people?"user":"top"),sameDocument:true});
  }
  return <section className="search-entry">
    <form onSubmit={e=>{e.preventDefault();submit(query);}}><input aria-label="Search X" type="search" enterKeyHint="search" autoFocus
      placeholder={people?"Find people to follow":"Search X"} maxLength={200} value={value} onChange={e=>change(e.target.value)}/>
      <button aria-label="Search" className="icon-button" disabled={!query}><Icon name="search"/></button></form>
    {error&&<p role="alert">{error}</p>}
    {query?<><button className="row" onClick={()=>submit(query)}>Search for “{query}”</button>
      {suggestions?.query===query && suggestions.rows.map(row=><button className="row" key={row.id} onClick={()=>navigate({url:row.url,sameDocument:true})}>
        <span>{row.title}<small>{row.caption}</small></span></button>)}</>:
      <><div className="recent"><h2>Recent</h2>{recent.length>0&&<button onClick={()=>void save().catch(()=>fail("Couldn’t clear recent searches"))}>Clear all</button>}</div>
        {recent.length?recent.map(q=><button key={q} className="row" onClick={()=>submit(q)}><Icon name="clock"/>{q}</button>):<Notice title="No recent searches"/>}</>}
  </section>;
}
export function Discovery({lease,url}:{lease:Lease;url:URL}) {
  const key=searchScope(url);
  const [trend,selectTrend]=useState<Result>();
  const {viewWebsite,navigate}=useRouter();
  const client=useHacklet();
  const query=url.searchParams.get("q")??"";
  const explore=url.pathname.startsWith("/explore");
  const active=explore?url.pathname.split("/")[3]??"for-you":url.searchParams.get("f")||"top";
  const showPosts=!explore && ["top","live","media"].includes(active);
  function initial():Feed<Result>{
    const saved=key?kept<Result>(lease,"discovery",key):undefined;
    return {...blank<Result>(),rows:saved?.items??[],empty:!!saved?.complete&&!saved.items.length};
  }
  const [feed,set]=useState(initial);
  const [scope,scopeTo]=useState(key);
  if(scope!==key){scopeTo(key);set(initial());}
  const [revision,refresh]=useState(0);
  const go=(url:string)=>navigate({url,sameDocument:true});
  function retry(){set(old=>({...old,error:undefined}));refresh(n=>n+1);void client.context("primary").reload().catch(()=>set(old=>({...old,error:"failed"})));}
  useEffect(()=>{
    if (!key || showPosts) return;
    const store=acquire<Result>(client,lease,"discovery",key);
    function failed(){set(old=>({...old,error:"failed"}));}
    const route=client.context("primary").subscribe(()=>{if(client.context("primary").state.error)failed();});
    function read(){
      if (lease.signal.aborted) return;
      const next=store.getSnapshot();
      if (next.status==="error") failed();
      if (next.status!=="ready" || !store.watch.get().bound || (!next.items.length&&!next.complete)) return;
      set({...blank<Result>(),rows:next.items,empty:!next.items.length});
    }
    const stop=store.subscribe(read);read();
    return ()=>{route();stop();store.close();};
  },[lease,client,key,revision,showPosts]);
  if (!key) return <button className="row" onClick={()=>viewWebsite("primary")}>Continue on X <WebsiteCue/></button>;
  const tabs=<div role="tablist" className={explore?"profile-tabs":"profile-tabs results-tabs"}>{Object.entries(explore?exploreTabs:resultTabs).map(([label,id])=>
    <button key={id} role="tab" aria-selected={id===active} onClick={()=>navigate({url:explore?id==="for-you"?"/explore":"/explore/tabs/"+id:resultsUrl(query,id),sameDocument:true,mode:"replace"})}>{!explore&&active===id&&<Icon size={16} name={id==="user"?"people":id==="media"?"image":id==="list"?"list":id==="live"?"clock":"sparkle"}/>} {explore&&id==="for-you"?"Explore":label}</button>)}</div>;

  const broader=query.replace(/(?:^|\s)filter:gif(?=\s|$)/gi," gif").trim();
  return <>{trend&&<Panel kind="sheet" title="Trend" close={()=>selectTrend(undefined)}>
    <button className="row" onClick={()=>{selectTrend(undefined);navigate({url:trend.url,sameDocument:true,skipGuard:true});}}><Icon name="search"/>See posts</button>
    <button className="row" onClick={()=>void client.share({url:new URL(trend.url,"https://x.com").href}).catch(()=>{}).finally(()=>selectTrend(undefined))}><Icon name="share"/>Share trend</button>
  </Panel>}{tabs}{showPosts?<Timeline retryUrl={new URL(resultsUrl(query,active),url.origin).href} surface={key} header={<></>} emptyAction={broader!==query?<button className="button secondary" onClick={()=>go(resultsUrl(broader,active))}>Search for “{broader}”</button>:undefined} empty={"No results for “"+query+"”"}/>:<FeedList key={key} feed={feed} memory={memory(lease,key)} empty={explore?"No trends right now":"No results for “"+query+"”"}
    refresh={retry} reveal={()=>{}} busy={false} render={row=>active==="user"?<UserRow lease={lease} person={{id:row.id,handle:row.url.slice(1),name:row.title,avatar:row.avatar,bio:row.bio,verified:row.verified,isFollowing:row.isFollowing}}/>:explore?<div className="trend-wrap">
      <button className={"row trend"+(row.avatar&&row===feed.rows[0]?" trend-lead":"")} onClick={()=>go(row.url)}>
        <span>{row.caption&&<small>{row.caption.split(" · ").filter(s=>!/posts?$/i.test(s)).join(" · ")}</small>}
          <b>{row.title}</b><small>{row.faces?.map(src=><img key={src} referrerPolicy="no-referrer" width={20} height={20} alt="" src={src}/>)}{row.caption?.split(" · ").find(s=>/posts?$/i.test(s))}</small></span>
        {row.avatar&&<img className="trend-image" width={84} height={84} src={row.avatar} alt="" referrerPolicy="no-referrer"/>}
      </button>
      <button className="icon-button" aria-label="Trend options" onClick={()=>selectTrend(row)}><Icon name="more-v"/></button>
    </div>:<button className="row trend" onClick={()=>go(row.url)}>
      {active==="list"&&(row.avatar?<img alt="" className="portrait" width={40} height={40} loading="lazy" decoding="async" referrerPolicy="no-referrer" src={row.avatar}/>:<Icon name={"list"}/>)}
      <span><b>{row.title}</b>{row.caption&&<small>{row.caption}</small>}</span>{active==="list"&&<small>View List</small>}</button>}/>}</>;
}
