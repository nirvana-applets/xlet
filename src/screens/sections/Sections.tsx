import {WebsiteCue} from "../../ui/states";
import {Word} from "../settings/Word";
import {acquire,kept} from "../../data";
import {RecoveryContext} from "../settings/Recovery";
import {useToast} from "../../ui/feedback";
import {useContext,useEffect,useState} from "react";
import {useHacklet,useRouter} from "hacklet/sdk/react";
import type {Lease} from "../../account/boundary";
import {section,type Entry} from "../../shared/sections";
import {blank,type Feed} from "../../data/feed";
import {FeedList,position,type Position} from "../../ui/FeedList";
import {Panel} from "../../sheets/Panel";
import {Icon} from "../../ui/Icon";
import {Notice} from "../../ui/states";

const titles=new WeakMap<Lease,Map<string,string>>();
export const listTitle=(lease:Lease|null,id:string)=>lease && titles.get(lease)?.get("/i/lists/"+id);
const positions=new WeakMap<Lease,Map<string,Position>>();
function NotificationRow({row,open}:{row:Entry;open:()=>void}) {
  const icon=/liked/i.test(row.title)?"like":/reposted/i.test(row.title)?"repost":/followed/i.test(row.title)?"person":"bell";
  return <button className="row alert-row" disabled={!row.path&&!row.people?.length} onClick={open}>
    <Icon name={icon} size={32}/>
    <span>{row.time&&<time style={{float:"right"}}>{row.time}</time>}{row.avatars?.map((src,i)=><img key={i} width={32} height={32} alt="" referrerPolicy="no-referrer" src={src}/>)}
      <strong>{row.title}</strong>{row.detail&&<small>{row.detail}</small>}</span>
  </button>;
}
export function Sections({lease,path}:{lease:Lease;path:string}) {
  const {viewWebsite,navigate,reload}=useRouter();
  const client=useHacklet();
  const key=section(path);
  const journal=useContext(RecoveryContext)!;
  const [saving,save]=useState("");
  const {show:toast}=useToast();
  async function toggle(event:Event,row:Entry){
    if (!row.setting || saving || lease.signal.aborted) return;
    save(row.id);
    try {
      const prior=(await journal.list(lease)).find(a=>a.action==="setting" && a.target===row.setting);
      const result=prior?await journal.check(lease,prior):await journal.submit(event,lease,{action:"setting",target:row.setting,desired:{enabled:!row.enabled}});
      if (!lease.signal.aborted) toast({text:result==="observed"?"Setting confirmed":result==="unknown"?"Reopen this settings page to check this change.":"Setting wasn’t changed"});
    } catch {toast({text:"Couldn’t check this setting"});}
    finally {save("");}
  }
  function initial():Feed<Entry>{
    const saved=key?kept<Entry>(lease,"sections",key):undefined;
    return {...blank<Entry>(),rows:saved?.items??[],empty:!!saved?.complete&&!saved.items.length};
  }
  const [feed,set]=useState(initial);
  const [scope,scopeTo]=useState(key);
  if(scope!==key){scopeTo(key);set(initial());}
  const verified=path.startsWith("/settings/") && feed.rows.some(row=>row.setting);
  useEffect(()=>{
    if (!verified || lease.signal.aborted) return;
    let live=true;
    void journal.list(lease).then(async rows=>{
      for(const a of rows.filter(row=>row.action==="setting" && feed.rows.some(entry=>entry.setting===row.target))){
        if (!live || lease.signal.aborted) break;
        const result=await journal.check(lease,a);
        if(live && result==="observed") toast({text:"Setting confirmed"});
      }
    }).catch(()=>{});
    return ()=>{live=false;};
  },[lease,verified,journal,toast,path]);
  const [revision,retry]=useState(0);
  const [group,show]=useState<Entry>();
  const go=(url:string)=>navigate({url,sameDocument:true,skipGuard:!!group});
  useEffect(()=>{
    if (!key) return;
    const store=acquire<Entry>(client,lease,"sections",key);
    const fail=()=>set(old=>({...old,error:"failed"}));

    const route=client.context("primary").subscribe(()=>{if(client.context("primary").state.error)fail();});
    function read(){
      if (lease.signal.aborted) return;
      const next=store.getSnapshot();
      if (next.status==="error") fail();
      if (next.status!=="ready" || !store.watch.get().bound || (!next.items.length&&!next.complete)) return;
      if (key?.startsWith("lists-") && !key.endsWith("-members") && !key.endsWith("-followers")) {
        if (!titles.has(lease)) titles.set(lease,new Map());
        const names=titles.get(lease)!;
        for (const row of next.items) if (row.path?.startsWith("/i/lists/")) {
          if (names.size>=160) names.delete(names.keys().next().value!);
          names.set(row.path,row.title);
        }
      }
      set({...blank<Entry>(),rows:next.items,empty:!next.items.length});
    }
    const stop=store.subscribe(read);read();
    return ()=>{route();stop();store.close();};
  },[lease,key,revision,client]);
  if (!key) return <button className="row" onClick={()=>viewWebsite("primary")}>Continue on X <WebsiteCue/></button>;
  if (!positions.has(lease)) positions.set(lease,new Map());
  const cache=positions.get(lease)!;
  if (!cache.has(key)) {
    if (cache.size>=24) cache.delete(cache.keys().next().value!);
    cache.set(key,position());
  }
  const refresh=()=>{retry(n=>n+1);set(old=>({...old,error:undefined}));reload();};
  if(key==="settings-languages" && feed.empty)return <Notice title="Couldn’t verify language settings"><button className="button secondary" onClick={refresh}>Retry</button></Notice>;
  const list=!key.startsWith("alerts-");
  const settings=key.startsWith("settings-"),community=key.startsWith("communities-");
  const label=key.startsWith("post-")?"post activity":settings?"settings":community?"Communities":key==="premium"?"Premium":list?"Lists":"notifications";
  return <>
    {!list&&<div className="timelines" role="tablist">{["All","Verified","Mentions"].map(label=>
      <button role="tab" key={label} aria-selected={key==="alerts-"+label.toLowerCase()}
        onClick={()=>navigate({url:label==="All"?"/notifications":"/notifications/"+label.toLowerCase(),sameDocument:true,mode:"replace"})}>{label}</button>)}</div>}
    <FeedList key={key} feed={feed} memory={cache.get(key)!} empty={key.endsWith("-memberships")?"You haven’t been added to any Lists yet":list?"Nothing here yet":key==="alerts-mentions"?"No mentions yet":key==="alerts-verified"?"Nothing to see here yet":"Join the conversation"}
      label={label} busy={false} refresh={refresh} reveal={()=>{}}
      render={row=>key==="settings-muted_keywords"?<Word row={row}/>:row.setting?<button className="row setting" role="switch" aria-checked={row.enabled} disabled={!!saving} onClick={e=>void toggle(e.nativeEvent,row)}>
        <span>{row.title}{saving===row.id&&<small>Checking…</small>}</span><i className={"sw"+(row.enabled?" on":"")}/>
      </button>:<div style={{borderBottom:"1px solid var(--divider)",background:row.unread?"var(--press)":undefined}}>
        {!list?<NotificationRow row={row} open={()=>row.path?go(row.path):show(row)}/>:<button className="row" style={!row.path && !row.people?.length?{opacity:1}:undefined} disabled={!row.path && !row.people?.length}
          onClick={()=>row.path?go(row.path):show(row)}>
          <Icon name={key.startsWith("post-")?key.endsWith("-history")?"clock":"person":settings?"gear":community?"community":key==="premium"?"verified":list?"list":/liked/i.test(row.title)?"like":/reposted/i.test(row.title)?"repost":"bell"}/>
          <span className="section-summary" style={{overflowWrap:"anywhere"}}>{row.title}{row.detail&&<small>{row.detail}</small>}</span>
        </button>}
        {(row.people?.length??0)>1&&<button className="row" onClick={()=>show(row)}>View people</button>}
      </div>}/>
    {group&&<Panel kind="sheet" title="People" close={()=>show(undefined)}>
      <h2>People</h2>{group.people?.map(handle=><button key={handle} className="row" onClick={()=>go("/"+handle)}>@{handle}</button>)}
      <button className="button secondary" onClick={()=>show(undefined)}>Close</button>
    </Panel>}
  </>;
}
