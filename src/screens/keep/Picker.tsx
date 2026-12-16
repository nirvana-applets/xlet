import {Icon} from "../../ui/Icon";
import {Suggest} from "../../ai/Tools";
import {useEffect,useMemo,useState} from "react";
import {useHacklet} from "hacklet/sdk/react";
import type {Lease} from "../../account/boundary";
import type {Post} from "../../shared/post";
import {keep,type Folder,type Saved} from "../../data/keep";
import {Panel} from "../../sheets/Panel";
import {Skeleton} from "../../ui/states";
import {useToast} from "../../ui/feedback";

export function Picker({post,items,lease,mode,close,done}:{post?:Post;items?:Saved[];lease:Lease;mode:"File"|"Move"|"Add";close:()=>void;done:()=>void}){
  const client=useHacklet(),{show}=useToast();
  const store=useMemo(()=>keep(client,lease),[client,lease]);
  const [folders,set]=useState<Folder[]>(),[selected,choose]=useState<string[]>([]),[saved,read]=useState<Saved>();
  const [name,type]=useState(""),[error,fail]=useState(""),[busy,work]=useState(false),[revision,retry]=useState(0);
  useEffect(()=>{
    let active=true;
    fail("");set(undefined);
    void store.library().then(async lib=>{
      const item=post?await store.existing(post.id):items?.[0];
      const recent=(await store.preferences())?.value.recent??[];
      const rank=(f:Folder)=>recent.includes(f.id)?recent.indexOf(f.id):100;
      if(!active||lease.signal.aborted)return;
      set([...lib.folders].sort((a,b)=>rank(a)-rank(b)));read(item);
      choose(mode==="File"?item?.folderIds??[]:[]);
    }).catch(()=>{if(active)fail("Couldn’t load your folders");});
    return ()=>{active=false;};
  },[store,post,items,lease,mode,revision]);
  const toggle=(id:string)=>choose(old=>old.includes(id)?old.filter(v=>v!==id):old.length<20?[...old,id]:old);
  async function submit(create=false){
    if(!folders||busy)return;
    work(true);fail("");
    try{
      if(create){
        const folder=await store.create(name.trim());set([folder,...folders]);toggle(folder.id);type("");return;
      }
      if(mode==="File"){
        if(saved)await store.request("/bookmarks/"+saved.itemId+"/folders","PUT",{revision:saved.revision,folderIds:selected});
        else if(post){
          const result=await store.save(post,selected);
          if(result.folderIds.length!==selected.length||selected.some(id=>!result.folderIds.includes(id)))throw Error("Refresh to see newer changes");
        }else throw Error("No post selected");
      }else if(items?.length){
        const remove=[...new Set(items.flatMap(item=>item.folderIds))].filter(id=>!selected.includes(id));
        if(mode==="Move"&&remove.length>20){
          fail("These posts span more than 20 folders. Select fewer posts to move.");return;
        }
        if(mode==="Move"&&!selected.length&&!remove.length){done();return;}
        await store.request("/bookmarks/batch","POST",{itemIds:items.map(i=>i.itemId),addFolderIds:selected,
          ...(mode==="Move"?{removeFolderIds:remove}:{})});
      }
      await store.update({recent:selected.slice(0,5)}).catch(()=>{});
      if(!lease.signal.aborted){show({text:"Saved in Keep"});done();}
    }catch{fail("Couldn’t update folders. Check the name and limits or refresh.");}
    finally{work(false);}
  }
  return <Panel kind="sheet" title="Add to folder" close={()=>{if(!busy)close();}}>
    <div className="grabber"/><h2>{mode==="File"?"Add to folder":mode+" to folders"}</h2>
    <p>On this device · {selected.length} of 20 selected</p>
    {error&&<p role="alert">{error}<button className="row" onClick={()=>retry(n=>n+1)}>Refresh</button></p>}
    {!folders&&!error?<Skeleton retry={()=>retry(n=>n+1)} label="Loading folders" rows={2}/>:<>
      {post&&folders&&<Suggest lease={lease} post={post} folders={folders} choose={id=>{if(!selected.includes(id))toggle(id)}}/>}
      <form className="keep-form" onSubmit={e=>{e.preventDefault();void submit(true);}}>
        <input placeholder="New folder" aria-label="New folder" maxLength={80} value={name} onChange={e=>type(e.target.value)}/>
        <button disabled={busy||!name.trim()||!folders||folders.length>=200}>Create</button></form>
      <div className="folder-options">{folders?.map(f=><button className="row" role="checkbox" aria-checked={selected.includes(f.id)} key={f.id} disabled={busy||(!selected.includes(f.id)&&selected.length>=20)} onClick={()=>toggle(f.id)}>
        <span style={{color:f.color||undefined}}><Icon name="dot" size={14}/></span>{f.name}<b>{selected.includes(f.id)&&<Icon name="check" size={18}/>}</b></button>)}</div>
      <button className="button primary" disabled={!folders||busy||mode==="Add"&&!selected.length} onClick={()=>void submit()}>{busy?"Saving…":selected.length?"Save":"Save unfiled"}</button>
    </>}
    <button className="row" disabled={busy} onClick={close}>Cancel</button>
  </Panel>;
}
