import {names,profileFields,type Values} from "../../shared/edit";
import {Skeleton,WebsiteCue} from "../../ui/states";
import {useContext,useEffect,useState,useRef} from "react";
import {useHacklet,useRouter} from "hacklet/sdk/react";
import {useAccount} from "../../account/Account";
import {RecoveryContext} from "../settings/Recovery";
import {Panel} from "../../sheets/Panel";
import {Notice} from "../../ui/states";
import {bioEdits} from "../../write/relationship";
export function Edit() {
  const {lease}=useAccount();
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
  const journal=useContext(RecoveryContext)!;
  const {back,viewWebsite,setLeaveGuard,onConfirmLeave}=useRouter();
  const client=useHacklet();
  const [text,change]=useState<Values>({});
  const [tools,offer]=useState<string[]>([]);
  const [original,store]=useState<Values>();
  const [attempt,retry]=useState(0);
  const [error,set]=useState("");
  const [busy,work]=useState(false);
  const [preview,select]=useState<{kind:string;url:string;id:string}>();
  useEffect(()=>()=>{if(preview)void client.files.release([preview.id]).catch(()=>{});},[client,preview]);
  async function pick(kind:string){
    if(!lease||lease.signal.aborted||busy)return;
    work(true);
    try{
      const [file]=await client.files.pick({accept:["image/jpeg","image/png"],multiple:false});
      if(!file)return;
      if(!mounted.current||lease.signal.aborted){await client.files.release([file.id]);return;}
      select({kind,url:file.previewUrl,id:file.id});
    }catch{set("Couldn’t open the image picker.");}
    finally{if(mounted.current)work(false);}
  }
  const [ask,confirm]=useState(false);
  const [unknown,lock]=useState(false);
  useEffect(()=>{
    if(!lease?.handle)return;
    let active=true;
    async function load(){
      for(let n=0;n<24 && active && lease&&!lease.signal.aborted;n++){
        const r=await client.context("primary").invoke<Values>("editFields",{owner:lease.owner,target:lease.handle}).catch(()=>null);
        if(!active||lease.signal.aborted)return;
        if(r?.value){
          store(r.value);change(r.value);
          const tools=await client.context("primary").invoke<string[]>("profileTools",{owner:lease.owner,target:lease.handle}).catch(()=>null);
          if(active&&!lease.signal.aborted)offer(tools?.value??[]);
          return;
        }
        await new Promise(resolve=>setTimeout(resolve,500));
      }
      if(active)set("Couldn’t read your profile editor.");
    }
    void load();
    return ()=>{active=false;};
  },[lease,attempt,client]);
  const dirty=!!original&&names.some(key=>text[key]!==original[key]);
  useEffect(()=>{
    if (!dirty || ask) return;
    setLeaveGuard("Discard changes?");
    const stop=onConfirmLeave(()=>{if (!busy) confirm(true);});
    return ()=>{stop();setLeaveGuard(null);};
  },[dirty,busy,ask]);
  if(!lease?.handle||!original)return error?<Notice title={error}><button className="row" onClick={()=>{set("");retry(n=>n+1);}}>Retry</button></Notice>:<Skeleton retry={()=>retry(n=>n+1)} label="Opening profile editor"/>;
  return <div style={{padding:16,overflowY:"auto"}}><h2>Edit profile</h2>
    <div className="profile-previews">
      {["Profile photo","Banner"].map(kind=><button className="button secondary" key={kind} disabled={busy||unknown} onClick={()=>void pick(kind)}>Preview {kind.toLowerCase()}</button>)}
    </div>
    {tools.length>0&&<button className="row" disabled={dirty||busy||unknown} onClick={()=>viewWebsite("primary")}>
      {tools.join(" · ")} on X <WebsiteCue/>
    </button>}
    {preview&&<Panel kind="dialog" title={preview.kind} close={()=>select(undefined)}>
      <img src={preview.url} alt={preview.kind} style={{display:"block",objectFit:"cover",width:preview.kind==="Banner"?"100%":120,aspectRatio:preview.kind==="Banner"?"3":"1",borderRadius:preview.kind==="Banner"?0:"50%"}}/>
      <p>Preview only. Saving text won’t change your images.</p>
      <button className="button secondary" onClick={()=>select(undefined)}>Close</button>
    </Panel>}
    {names.map(key=>original[key]!==undefined&&<label key={key} className="profile-field">{profileFields[key][0]}
      <textarea aria-label={profileFields[key][0]} rows={key==="description"?4:1} maxLength={profileFields[key][1]}
        value={text[key]} disabled={busy||unknown} onChange={e=>change({...text,[key]:e.target.value})}/>
      <small>{text[key]?.length}/{profileFields[key][1]}</small></label>)}
    <button className="button primary" disabled={!dirty||busy||unknown} onClick={async e=>{
      work(true);
      bioEdits.set(lease,{original,value:text});
      const outcome=await journal.submit(e.nativeEvent,lease,{action:"bio",target:lease.handle!,desired:{bio:true}});
      bioEdits.delete(lease);
      if (lease.signal.aborted) return;
      work(false);
      if (outcome==="observed") {
        // X normally closes its own dialog and navigates back on Save.
        // Do not pop the profile again when that transition already ran.
        setLeaveGuard(null);
        if (mounted.current) back();
      }
      else if (outcome==="unknown") {lock(true);set("Couldn’t confirm. Check your profile before editing again.");}
      else set("Couldn’t verify the profile fields on X. Your changes haven’t been sent.");
    }}>{busy?"Saving…":"Save"}</button>
    {error&&<p role="alert">{error}</p>}
    {ask&&<Panel kind="dialog" title="Discard changes?" close={()=>confirm(false)}><h2>Discard changes?</h2>
      <button className="row" onClick={()=>{setLeaveGuard(null);back();}}>Discard</button><button className="row" onClick={()=>confirm(false)}>Keep editing</button></Panel>}
  </div>;
}
