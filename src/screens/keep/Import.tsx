import {useEffect,useRef,useState} from "react";
import {useHacklet} from "hacklet/sdk/react";
import type {Lease} from "../../account/boundary";
import {articleStore} from "../../data/articles";
import {keep} from "../../data/keep";
import {Panel} from "../../sheets/Panel";

export function Import({lease,close}:{lease:Lease;close:()=>void}){
  const client=useHacklet(),ctx=client.context("primary");
  const [status,report]=useState("Only posts on X’s Bookmarks pages will be copied. Your X bookmarks won’t change.");
  const [busy,wait]=useState(false);
  const task=useRef<AbortController|null>(null);
  useEffect(()=>{
    const stop=()=>task.current?.abort();
    const visibility=()=>{if(document.hidden)stop();};
    lease.signal.addEventListener("abort",stop);
    document.addEventListener("visibilitychange",visibility);
    return ()=>{stop();lease.signal.removeEventListener("abort",stop);document.removeEventListener("visibilitychange",visibility);};
  },[lease]);
  async function run(limit=200){
    if(task.current||lease.signal.aborted)return;
    const job=new AbortController();task.current=job;
    const generation=ctx.state.generation;
    const current=()=>!document.hidden&&!job.signal.aborted&&!lease.signal.aborted&&generation===ctx.state.generation&&
      /^https:\/\/x\.com\/i\/(history|bookmarks)(?:[?#]|$)/.test(ctx.state.url);
    wait(true);report("Reading Bookmarks…");
    const source=articleStore(client,lease,"history-bookmarks",()=>false);
    const store=keep(client,lease),seen=new Set<string>();
    let count=0;
    try{
      await store.library();
      const checkpoint=(await store.preferences())?.value.last;
      for(let page=0;page<8&&current();page++){
        let batch=source.getSnapshot();
        for(let i=0;i<25&&current()&&!batch.end&&!batch.rows.some(p=>!seen.has(p.id));i++){
          await new Promise(resolve=>setTimeout(resolve,200));batch=source.getSnapshot();
        }
        if(!current())break;
        const rows=batch.rows.filter(p=>!p.ad&&!seen.has(p.id));
        if(!rows.length&&!batch.end)break;
        for(const row of rows){
          if(!current())break;
          seen.add(row.id);
          // Re-check the checkpoint too. The reader may have removed its copy.
          if(!await store.existing(row.id)&&current()){
            await store.save(row);count++;
            if(limit===1){report("One new copy saved at the top of Keep.");return;}
          }
          if(!current())break;
          if(row.id!==checkpoint)await store.update({last:row.id});
          report(count+" saved · "+seen.size+" checked");
          if(seen.size>=200)break;
        }
        if(!current()||seen.size>=200)break;
        if(batch.end){await store.update({last:""});report("Complete · "+count+" saved");return;}
        const r=await ctx.invoke<{blocked?:boolean}>("morePosts",{filter:"history-bookmarks"},{deadlineMs:9500});
        if(r.outcome!=="observed"||r.value?.blocked)break;
      }
      report("Paused · "+count+" saved. A full import couldn’t be confirmed.");
    }catch{report("Paused · "+count+" saved. Check your connection and library.");}
    finally{source.close();task.current=null;wait(false);}
  }
  return <Panel title="Import bookmarks" kind="sheet" close={close}>
    <h2>Import from X</h2><p role="status">{status}</p>
    <p>Up to 200 posts or eight pages at a time. Keep stays on this device. Existing copies are skipped.</p>
    {busy?<button className="row" onClick={()=>task.current?.abort()}>Stop</button>:<button className="button primary" onClick={()=>void run()}>Start import</button>}
    {!busy&&<button className="row" onClick={()=>void run(1)}>Import one new bookmark</button>}
    <button className="row" onClick={close}>Close</button>
  </Panel>;
}
