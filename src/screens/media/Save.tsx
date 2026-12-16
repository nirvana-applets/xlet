import {Icon} from "../../ui/Icon";
import {count} from "../../ai/stats";
import {useState,useSyncExternalStore} from "react";
import {useHacklet} from "hacklet/sdk/react";
import type {Hacklet} from "hacklet/sdk";
import type {Lease} from "../../account/boundary";

import {imageUrl,videoUrl,type Quoted} from "../../shared/post";
import {useQuiet} from "./Quiet";

type Progress={text:string;busy:boolean;fraction?:number;cancel?:()=>void};
function createSave(client:Hacklet,lease:Lease){
  let state:Progress={text:"",busy:false};
  const listeners=new Set<()=>void>();
  function emit(text:string,busy=false,fraction?:number,cancel?:()=>void){
    state={text,busy,fraction,cancel};
    if (!lease.signal.aborted) listeners.forEach(f=>f());
  }
  async function start(url:string,kind:"video"|"image",name:string){
    if(state.busy || lease.signal.aborted || !(kind==="image"?imageUrl(url):videoUrl(url))) return;
    emit("Starting download…",true);
    if(!client.limits.mediaSave){
      try {await client.downloads.save({context:"primary",url,filename:name+(kind==="image"?".jpg":".mp4")});emit("Saving to Downloads");}
      catch {emit("Couldn’t start download");}
      return;
    }
    const api=client.media;
    let id:number|undefined,ended=false;
    const early=new Map<number,()=>void>();
    const receive=(key:number,run:()=>void)=>{
      if(ended) return;
      if(id===undefined && early.size<10) early.set(key,run);
      else if(key===id) run();
    };
    function cancel(){
      if(id!==undefined && !ended) void api.cancel({saveId:id}).catch(()=>{if(!ended) emit("Can’t confirm cancellation",true,undefined,cancel);});
    }
    function finish(message:string){
      if(ended)return;
      ended=true;
      clearTimeout(timer);off.forEach(f=>f());lease.signal.removeEventListener("abort",cancel);
      if(message==="Saved to gallery")count(client,lease,"downloaded");
      emit(message);
    }
    const off=[
      api.onProgress(e=>receive(e.saveId,()=>{
        const fraction=e.total?Math.min(1,e.received/e.total):undefined;
        emit(fraction===undefined?Math.ceil(e.received/1024)+" KB":Math.round(fraction*100)+"%",true,fraction,cancel);
      })),
      api.onSaved(e=>receive(e.saveId,()=>finish("Saved to gallery"))),
      api.onFailed(e=>receive(e.saveId,()=>finish(e.reason==="cancelled"?"Cancelled":"Save failed · "+e.reason)))
    ];
    const timer=setTimeout(()=>finish("Couldn’t confirm save"),10*60*1000);
    lease.signal.addEventListener("abort",cancel,{once:true});
    try{
      const result=await api.save({url,kind,name});
      if(!("saveId" in result))return finish("Gallery unavailable");
      id=result.saveId;
      if(lease.signal.aborted)cancel();
      emit("Saving…",true,undefined,cancel);
      early.get(id)?.();early.clear();
    }catch{finish("Couldn’t confirm save");}
  }
  return {get:()=>state,start,subscribe(fn:()=>void){listeners.add(fn);return ()=>{listeners.delete(fn);};}};
}
const sessions=new WeakMap<Lease,ReturnType<typeof createSave>>();
export function SavePanel({post,index,lease}:{post:Quoted;index:number;lease:Lease}){
  const client=useHacklet();
  if(!sessions.has(lease))sessions.set(lease,createSave(client,lease));
  const session=sessions.get(lease)!;
  const state=useSyncExternalStore(session.subscribe,session.get);
  const {prefs,update}=useQuiet();
  const media=post.media![index],video=media.kind!=="image";
  const variants=media.variants??[];
  const [choice,pick]=useState<number>();
  const selected=choice??(prefs.quality==="Data saver"?variants.length-1:0);
  const [remember,set]=useState(false);
  const url=video?variants[selected]?.url:media.poster;
  const [requested,started]=useState(false);
  return <section className="save-panel">
    <h3>Download {video?"video":"photo"} {post.media!.length>1&&"· "+(index+1)+" of "+post.media!.length}</h3>
    {!prefs.notice&&<p>Media belongs to its author. Get permission before sharing it.</p>}
    {video&&variants.length>0&&<>
      {variants.map((v,i)=><button className="row" key={i} aria-pressed={selected===i} onClick={()=>pick(i)}><Icon name={selected===i?"dot":"circle"} size={18}/> {v.label} · Size unknown</button>)}
      {(selected===0||selected===variants.length-1)&&<label><input type="checkbox" checked={remember} onChange={e=>set(e.target.checked)}/> Remember {selected===0?"Highest":"Data saver"}</label>}
      {prefs.wifi&&<p>Wi-Fi status unknown. Download once using this connection?</p>}
    </>}
    <small>Saved without author metadata.</small>
    {state.busy||requested?<div role="status">{state.text} {state.busy&&<progress max="1" value={state.fraction}/>}</div>:null}
    {state.busy?<button className="button secondary" onClick={state.cancel} disabled={!state.cancel}>Cancel download</button>:requested&&["Saved to gallery","Saving to Downloads"].includes(state.text)?null:url?
      <button className="button primary" onClick={()=>{
        if(requested&&state.text!=="Couldn’t confirm save"&&state.text!=="Cancelled"&&!state.text.includes("failed")&&!state.text.includes("unavailable"))return;
        started(true);
        void session.start(url,video?"video":"image",post.author.handle+"_"+post.id+"_"+(index+1));
        update({notice:true,...(remember&&(selected===0||selected===variants.length-1)?{quality:selected===0?"Highest":"Data saver"}:{})});
      }}>{requested&&state.text==="Couldn’t confirm save"?"Retry · may save a duplicate":requested&&state.text.includes("failed")?"Retry":video&&prefs.wifi?"Download once":"Download"}</button>:<p>Download unavailable for this stream</p>}
  </section>;
}
