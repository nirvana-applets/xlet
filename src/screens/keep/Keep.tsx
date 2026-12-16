import {retainedPost} from "../../data";
import {mediaImage} from "../../shared/post";
import {Icon} from "../../ui/Icon";
import {Ask} from "../../ai/Ask";
import {useEffect,useMemo,useState} from "react";
import {useHacklet,useRouter} from "hacklet/sdk/react";
import {colors,keep,type Saved,type Library,type Folder} from "../../data/keep";
import type {Lease} from "../../account/boundary";
import {FeedList,position} from "../../ui/FeedList";
import {blank} from "../../data/feed";
import {Notice,Skeleton} from "../../ui/states";
import {Panel} from "../../sheets/Panel";
import {Picker} from "./Picker";
import {Export} from "./Export";
import {Import} from "./Import";
import "./keep.css";

type Modal="Ask"|"File"|"Add"|"Move"|"Export"|"Note"|"Remove"|"New"|"Edit"|"Delete"|"Import"|"Erase"|"Options";
export const keepOrigin=new WeakMap<Lease,{id:string;index:number;folder:string;query:string}>();
export const pendingImport=new WeakSet<Lease>();
const positions=new WeakMap<Lease,Map<string,ReturnType<typeof position>>>();
export function KeepScreen({lease,history=false}:{lease:Lease;history?:boolean}){
  const client=useHacklet(),{navigate,state}=useRouter();
  const store=useMemo(()=>keep(client,lease),[client,lease]);
  const [earlier,offer]=useState<Library>(),[notice,notify]=useState("");
  useEffect(()=>{
    let active=true;
    void store.earlier().then(info=>{if(active)offer(info);},()=>{if(active)notify("Earlier library unavailable.");});
    return ()=>{active=false;};
  },[store]);
  const [lib,read]=useState<Library>(),[rows,set]=useState<Saved[]>([]),[next,cursor]=useState<string|null>(null);
  const origin=!history?keepOrigin.get(lease):undefined;
  const [folder,choose]=useState(origin?.folder??""),[term,type]=useState(origin?.query??""),[query,search]=useState(origin?.query??"");
  useEffect(()=>{if(!history)keepOrigin.delete(lease);},[lease,history]);
  const [revision,reload]=useState(0),[busy,wait]=useState(false),[loading,load]=useState(true),[error,fail]=useState("");
  const [modal,open]=useState<Modal>(),[selected,select]=useState<Saved[]>([]),[multi,selecting]=useState(false);
  const [value,edit]=useState(""),[color,paint]=useState(""),[also,sync]=useState(true);
  useEffect(()=>{
    if(history && pendingImport.delete(lease))open("Import");
  },[history,lease]);
  function importFromX(){
    if(history)open("Import");
    else {pendingImport.add(lease);navigate({url:"/i/history",sameDocument:true,skipGuard:true});}
  }
  const [message,warn]=useState("");
  const active=lib?.folders.find(f=>f.id===folder);
  const refresh=()=>reload(n=>n+1);
  const reset=()=>{select([]);selecting(false);};
  const close=()=>{if(!busy){open(undefined);warn("");}};
  async function done(){
    open(undefined);warn("");reset();
    if(modal==="Import" || modal==="Delete"){refresh();return;}
    try {
      const info=await store.library();
      read(info);
      if(modal==="Options")sync((await store.preferences())?.value.also??true);
      if(!selected.length)return;
      const changes=new Map<string,Saved|undefined>();
      for(const item of selected)changes.set(item.itemId,modal==="Erase"?undefined:await store.existing(item.itemId));
      set(old=>old.flatMap(item=>{
        if(!changes.has(item.itemId))return [item];
        const fresh=changes.get(item.itemId);
        return fresh && (!folder || (folder==="unfiled"?!fresh.folderIds.length:fresh.folderIds.includes(folder)))?[fresh]:[];
      }));
    }catch{fail("Couldn’t refresh your changes. Refresh Keep to check.");}
  }
  const target=selected[0];
  if(!positions.has(lease))positions.set(lease,new Map());
  const cache=positions.get(lease)!;
  const key=folder+"|"+query;
  const [scope,scopeTo]=useState(key);
  if(scope!==key){scopeTo(key);set([]);cursor(null);load(true);reset();}
  if(!cache.has(key)){if(cache.size>=20)cache.delete(cache.keys().next().value!);cache.set(key,position());}
  useEffect(()=>{
    const t=setTimeout(()=>search(term.trim()),250);return ()=>clearTimeout(t);
  },[term]);
  useEffect(()=>{
    let current=true;load(!rows.length);fail("");reset();cursor(null);
    void store.library().then(async info=>{
      if(!current)return;
      read(info);
      const prefs=await store.preferences();
      if(!current)return;
      sync(prefs?.value.also??true);
      const page=await store.page(folder,query);
      if(current){set(page.bookmarks);cursor(page.next);}
    }).catch(()=>{if(current)fail("Couldn’t load Keep. Your X bookmarks are still available.");})
      .finally(()=>{if(current)load(false);});
    return ()=>{current=false;};
  },[store,folder,query,revision]);
  async function change(action:()=>Promise<unknown>){
    if(busy)return;
    wait(true);warn("");
    try{await action();if(!lease.signal.aborted)await done();}
    catch{warn("Couldn’t save. Check the limits or close and refresh.");}
    finally{wait(false);}
  }
  async function more(){
    if(!next||busy||term.trim()!==query)return;
    wait(true);
    try{
      const page=await store.page(folder,query,next);
      set(old=>[...new Map([...old,...page.bookmarks].map(i=>[i.itemId,i])).values()]);cursor(page.next);
    }catch{fail("Couldn’t read more saved copies.");}
    finally{wait(false);}
  }
  function pick(item:Saved){
    select(old=>old.some(i=>i.itemId===item.itemId)?old.filter(i=>i.itemId!==item.itemId):old.length<100?[...old,item]:old);
  }
  function manage(f?:Folder){edit(f?.name??"");paint(f?.color??"");open(f?"Edit":"New");}
  function reorder(by:number){
    if(!active||!lib)return;
    const ids=lib.folders.map(f=>f.id);
    const n=ids.indexOf(active.id);
    if(n+by<0||n+by>=ids.length)return;
    ids.splice(n,1);ids.splice(n+by,0,active.id);
    void change(()=>store.request("/folder-order","POST",{folderIds:ids}));
  }
  const batch=(action:object)=>store.request("/bookmarks/batch","POST",{itemIds:selected.map(i=>i.itemId),...action});
  const visitHistory=()=>navigate({url:"/i/history",sameDocument:true});
  const button=(title:string,run:()=>void,disabled=false)=><button disabled={busy||disabled} onClick={run}>{title}</button>;
  const matches=query&&lib?.folders.filter(f=>f.name.toLowerCase().includes(query.toLowerCase()));
  const controls=<div className="keep-tools">
    <div className="keep-form"><input type="search" maxLength={100} aria-label="Search Keep" placeholder="Search posts, people and folders" disabled={busy} value={term} onChange={e=>type(e.target.value)}/>
      {button("Options",()=>open("Options"))}</div>
    <div className="keep-rail">{[{id:"",name:"All",color:""},{id:"unfiled",name:"Unfiled "+(lib?.counts.unfiled??""),color:""},...((matches||lib?.folders)??[])].map(f=>
      <button key={f.id} disabled={busy} aria-pressed={folder===f.id} onClick={()=>{choose(f.id);type("");search("");}}>
        {f.color&&<span style={{color:f.color}}><Icon name="dot" size={14}/> </span>}{f.name}</button>)}
      {button("+ Folder",()=>manage(),!lib||lib.folders.length>=200)}</div>
    <div className={multi?"keep-rail keep-actions":"keep-rail"} key={multi?"batch":"normal"}>{multi?<>
      {button("Ask selected",()=>open("Ask"),!selected.length||selected.length>50)}
      {button("Done · "+selected.length,reset)}
      {button("Remove",()=>open("Erase"),!selected.length)}
      {button(rows.length>100?"Select first 100":"Select loaded",()=>select(rows.slice(0,100)),!rows.length)}
      {button("Add",()=>open("Add"),!selected.length)}
      {button("Move",()=>open("Move"),!selected.length)}
      {active&&button("Unfile",()=>open("Remove"),!selected.length)}
      {button("Export",()=>open("Export"),!selected.length)}
    </>:<>
      {button("Select",()=>selecting(true),!rows.length)}
      {active&&button("Ask · "+Math.min(50,rows.length)+" loaded",()=>{select(rows.slice(0,50));open("Ask")},!rows.length)}
      {active&&button("Edit folder",()=>manage(active))}
      {button(next?"Export loaded ("+rows.length+")":"Export",()=>{select(rows);open("Export");},!rows.length)}
      {button("Import from X",importFromX)}{!history&&button("History",visitHistory)}
    </>}</div>
  </div>;
  return <section className="keep">
    {controls}
    {!!earlier?.counts.all && <button className="row" disabled={busy||!lib} onClick={async()=>{
      wait(true);notify("Copying earlier bookmarks…");
      try{
        const copied=await store.bring(earlier);
        offer(undefined);notify(copied+" copied. Existing and earlier bookmarks are unchanged.");
      }catch{notify("Copy paused. Existing copies will be skipped when you try again.");}
      finally{wait(false);refresh();}
    }}>Bring over {earlier.counts.all} bookmarks</button>}
    {notice&&<small role="status">{notice}</small>}
    {error?<Notice role="alert" title={error}><button className="row" onClick={refresh}>Retry</button><button className="row" onClick={visitHistory}>History</button></Notice>:
      loading?<Skeleton retry={refresh} label="Loading Keep"/>:
      <FeedList key={key} memory={cache.get(key)!} feed={{...blank<Saved & {id:string}>(),rows:rows.map(i=>({...i,id:i.itemId})),empty:!rows.length}}
        busy={busy} refresh={refresh} more={next?more:undefined} label="saved copies" reveal={()=>{}} empty={query?"No matching saved posts":"No saved posts yet"}
        render={item=>{
          const live=retainedPost(lease,item.snapshot.id);
          return <article className="keep-row">
          <button className="keep-copy" aria-pressed={multi?selected.some(i=>i.itemId===item.itemId):undefined}
            onClick={()=>{if(multi)pick(item);else {
              if(!history)keepOrigin.set(lease,{id:item.snapshot.id,index:state.contexts.primary.index,folder,query});
              navigate({url:item.url,sameDocument:true});
            }}}>
            {live?.author.avatar?<img className="keep-avatar" alt="" src={live.author.avatar} referrerPolicy="no-referrer"/>:<span className="keep-avatar" aria-hidden="true">{Array.from(item.snapshot.name||item.snapshot.handle)[0]?.toUpperCase()}</span>}
            <b>{multi&&<span className="keep-check" aria-hidden="true">{selected.some(i=>i.itemId===item.itemId)&&<Icon name="check" size={16}/>}</span>}{item.snapshot.name}</b> <span>@{item.snapshot.handle}</span>
            <small>Saved copy · {new Date(item.savedAtMs).toLocaleDateString()} · Current status unknown</small>
            <p dir="auto">{item.snapshot.text}{item.snapshot.truncated?"…":""}</p>
            {item.snapshot.media?.map((m,i)=>!live?.sensitive && live?.media?.[i]?.poster?
              <img key={i} alt={m.alt} loading="lazy" referrerPolicy="no-referrer" style={{width:"100%",maxHeight:240,objectFit:"contain",borderRadius:12}} src={mediaImage(live.media[i].poster,"small")}/>:<small key={i}>{m.kind==="image"?"Photo":m.kind==="gif"?"GIF":"Video"} {m.alt?.toLowerCase()!==m.kind&&m.alt}</small>)}
            {item.note&&<p className="private-note">Private note · {item.note}</p>}
            <small>{lib?.folders.filter(f=>item.folderIds.includes(f.id)).map(f=>f.name).join(" · ")}</small>
          </button>
          {!multi&&<div className="keep-rail">{(["File","Note","Export","Erase"] as const).map(m=>
            <button key={m} onClick={()=>{select([item]);edit(item.note);open(m);}}>{m==="Erase"?"Remove":m}</button>)}</div>}
        </article>;}}/>}
    {modal==="Ask"&&<Ask lease={lease} close={close} posts={selected.map(s=>({id:s.itemId,url:s.url,author:s.snapshot.handle,time:s.snapshot.created,text:s.snapshot.text}))}/>}
    {modal==="Import"&&<Import lease={lease} close={done}/>}
    {(modal==="File"||modal==="Move"||modal==="Add")&&<Picker lease={lease} mode={modal} items={selected} close={close} done={done}/>}
    {modal==="Export"&&lib&&<Export rows={selected} folders={lib.folders} lease={lease} close={close}/>}
    {modal&&!(["Ask","Import","File","Move","Add","Export"] as Modal[]).includes(modal)&&<Panel title="Keep" kind="sheet" close={close}>
      {modal==="Options"&&<>
        <h2>Keep · On this device</h2>
        <button className="row setting" role="switch" aria-checked={also} disabled={!lib||busy} onClick={()=>void change(()=>store.update({also:!also}))}>
          <span>Also bookmark on X</span><i className={"sw"+(also?" on":"")}/></button>
        <p>Filing only changes your library. Tap a saved copy to open the live post.</p>
        {next&&<p>Export includes loaded copies only. Scroll for a larger selection.</p>}
        <button className="row" onClick={importFromX}>Import from X</button>
      </>}
      {(modal==="New"||modal==="Edit")&&<>
        <h2>{modal} folder</h2>
        <input className="keep-input" aria-label="Folder name" maxLength={80} value={value} onChange={e=>edit(e.target.value)}/>
        <div className="keep-rail">{colors.map(c=><button key={c} aria-label={c?"Folder colour "+c:"No folder colour"} aria-pressed={c===color} onClick={()=>paint(c)}><span style={{color:c||undefined}}><Icon name="dot" size={14}/></span>{c||"None"}</button>)}</div>
        <button className="button primary" disabled={busy||!value.trim()} onClick={()=>void change(()=>modal==="Edit"&&active?
          store.request("/folders/"+active.id,"PUT",{name:value,color,revision:active.revision}):store.create(value,color))}>Save folder</button>
        {modal==="Edit"&&active&&<>
          <button className="row" disabled={busy||active===lib?.folders[0]} onClick={()=>reorder(-1)}>Move left</button>
          <button className="row" disabled={busy||active===lib?.folders.at(-1)} onClick={()=>reorder(1)}>Move right</button>
          <button className="row" onClick={()=>open("Delete")}>Delete folder</button></>}
      </>}
      {modal==="Note"&&target&&<><h2>Private note</h2>
        <textarea className="keep-input" aria-label="Private note" value={value} onChange={e=>edit([...e.target.value].slice(0,280).join(""))}/>
        <small>{[...value].length} / 280</small>
        <button className="row" disabled={busy} onClick={()=>void change(()=>store.request("/bookmarks/"+target.itemId+"/note","PUT",{note:value,revision:target.revision}))}>Save note</button></>}
      {modal==="Delete"&&active&&<><h2>Delete {active.name}?</h2><p>Your saved posts will stay in Keep.</p>
        <button className="row" disabled={busy} onClick={()=>void change(async()=>{await store.request("/folders/"+active.id+"?revision="+active.revision,"DELETE");choose("");})}>Delete folder</button></>}
      {(modal==="Erase"||modal==="Remove")&&<><h2>Remove {selected.length} from {modal==="Erase"?"Keep":active?.name}?</h2>
        <p>{modal==="Erase"?"Saved copies and notes will be deleted.":"The saved copies will stay in Keep."} X bookmarks won’t change.</p>
        <button className="row" disabled={busy} onClick={()=>void change(()=>batch(modal==="Erase"?{remove:true}:{removeFolderIds:[active!.id]}))}>Remove</button></>}
      {message&&<p role="alert">{message}</p>}
      <button className="row" disabled={busy} onClick={close}>Close</button>
    </Panel>}
  </section>;
}
