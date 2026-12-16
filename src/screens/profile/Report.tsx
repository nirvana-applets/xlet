import {Icon} from "../../ui/Icon";
import {useContext,useEffect,useRef,useState} from "react";
import {useHacklet,useRouter} from "hacklet/sdk/react";
import type {Lease} from "../../account/boundary";
import {Panel} from "../../sheets/Panel";
import {reportChoices} from "../../write/options";
import {RecoveryContext} from "../settings/Recovery";

type Step={target:string;labels:string[];done:boolean};
export function Report({lease}:{lease:Lease}){
  const client=useHacklet(),journal=useContext(RecoveryContext)!;
  const {navigate,setLeaveGuard,back}=useRouter();
  const [step,set]=useState<Step>(),[issue,fail]=useState("");
  const [index,choose]=useState(-1),[busy,wait]=useState(false);
  const locked=useRef(false);
  const [revision,refresh]=useState(0);
  useEffect(()=>{
    let live=true;
    const ctx=client.context("primary");
    async function read(){
      for(let i=0;i<20 && live && !lease.signal.aborted;i++){
        const result=await ctx.invoke<Step>("readReport",{owner:lease.owner});
        if(!live || lease.signal.aborted)return;
        if(result.value){set(result.value);return;}
        await new Promise(resolve=>setTimeout(resolve,300));
      }
      if(live)fail("Couldn’t read this report step.");
    }
    void read().catch(()=>{if(live)fail("Couldn’t read this report step.");});
    return ()=>{live=false;};
  },[lease,client,revision]);
  const target=useRef("");
  if(step)target.current=step.target;
  useEffect(()=>()=> {
    if(target.current)void client.context("primary").invoke("dismissReport",{owner:lease.owner,target:target.current}).catch(()=>{});
  },[client,lease]);
  function close(){
    if(locked.current)return;
    setLeaveGuard(null);
    if(revision)navigate({url:"/home",mode:"replace",sameDocument:true,skipGuard:true});
    else back();
  }
  async function submit(event:Event){
    if(!step || !step.labels[index] || locked.current || issue || lease.signal.aborted)return;
    locked.current=true;wait(true);
    reportChoices.set(lease,step.labels);
    try {
      const result=await journal.submit(event,lease,{target:step.target,action:"report",desired:{index}});
      if(result==="observed"){set(undefined);choose(-1);refresh(n=>n+1);}
      else fail(result==="unknown"?"X may have received the report. Check Unconfirmed actions before trying again.":"Couldn’t advance this report.");
    }catch{fail("Couldn’t confirm the report. Don’t submit it again.");}
    finally{reportChoices.delete(lease);locked.current=false;wait(false);}
  }
  return <Panel kind="sheet" title="Report" close={close}>
    <button className="row" disabled={busy} onClick={close}>Close report</button>
    {issue?<p role="alert">{issue}</p>:!step?<p role="status">Loading report…</p>:step.done?<h2>Report submitted</h2>:<>
      <h2>What are you reporting?</h2>
      {step.labels.map((label,i)=><button className="row" key={label} disabled={busy} aria-pressed={index===i}
        onClick={()=>choose(i)}><Icon name={index===i?"dot":"circle"} size={18}/> {label}</button>)}
      <p>X may submit immediately. You can’t undo a submitted report.</p>
      <button className="button primary" disabled={busy || index<0} onClick={e=>void submit(e.nativeEvent)}>Submit report</button>
    </>}
  </Panel>;
}
