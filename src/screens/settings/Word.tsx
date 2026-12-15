import {useState} from "react";
import {useHacklet,useRouter} from "hacklet/sdk/react";
import {useAccount} from "../../account/Account";
import {digest} from "../../shared/digest";
import {useToast} from "../../ui/feedback";
import {Panel} from "../../sheets/Panel";
import type {Entry} from "../../shared/sections";
export function Word({row}:{row?:Entry}){
  const {lease,boundary}=useAccount();
  const client=useHacklet();
  const {navigate}=useRouter();
  const {show}=useToast();
  const [word,type]=useState(row?.title??"");
  const [busy,wait]=useState(false);
  const [ask,confirm]=useState(false);
  const [unknown,lock]=useState(false);
  async function apply(){
    const phrase=word.trim();
    if(!lease||busy||!phrase||unknown)return;
    wait(true);
    try{
      const key="keyword:"+await digest(phrase);
      const current=()=>boundary.current(lease);
      if(!current())return;
      const ctx=client.context("primary");
      const result=await client.actions.perform(lease.owner,key,!row,current,async receipt=>{
        const r=await ctx.invoke<{blocked?:boolean}>("changeWord",{owner:lease.owner,id:row?.id,word:phrase,receipt},{deadlineMs:8000});
        if(r.value?.blocked||(r.outcome==="failed"&&!r.completedSteps))return "reject";
        return r.outcome==="observed"?"confirm":"unknown";
      },state=>state);
      if(!current())return;
      if(result.state==="confirm"){
        show({text:row?"Word unmuted":"Word muted"});
        if(!row && ctx.state.url?.endsWith("/settings/add_muted_keyword"))navigate({url:"/settings/muted_keywords",mode:"replace",sameDocument:true});
      }else if(result.state==="reject")show({text:"Couldn’t verify X’s controls. Check the muted words list."});
      else lock(true);
    }catch{lock(true);}
    finally{wait(false);confirm(false);}
  }
  const warning=unknown&&<p role="alert">Couldn’t confirm. Check Muted words before making another change.</p>;
  if(!lease)return <button className="row" onClick={()=>navigate({url:"/home",mode:"replace"})}>Return Home to verify your account</button>;
  if(!row)return <div className="search-entry">
    <input aria-label="Word or phrase" placeholder="Word or phrase" maxLength={140} value={word} disabled={busy||unknown} onChange={e=>type(e.target.value)}/>
    <p>Uses the default duration and filters in X’s editor.</p>
    <button className="button primary" disabled={!word.trim()||busy||unknown} onClick={()=>void apply()}>{busy?"Saving…":"Mute word"}</button>{warning}
  </div>;
  return <><button className="row" disabled={busy||unknown} onClick={()=>confirm(true)}>{row.title}<small>Unmute</small></button>{warning}
    {ask&&<Panel title="Unmute word" kind="dialog" close={()=>{if(!busy)confirm(false);}}>
      <h2>Unmute “{row.title}”?</h2>
      <button className="row" disabled={busy} onClick={()=>void apply()}>Unmute</button>
      <button className="row" disabled={busy} onClick={()=>confirm(false)}>Cancel</button>
    </Panel>}</>;
}
