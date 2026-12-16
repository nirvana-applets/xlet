import {useContext,useState} from "react";
import {useRouter,useHacklet} from "hacklet/sdk/react";
import type {Lease} from "../../account/boundary";
import {menuScopes} from "../../write/options";
import {Icon,type Glyph} from "../../ui/Icon";
import {useToast} from "../../ui/feedback";
import {RecoveryContext} from "../settings/Recovery";

const verbs:Record<string,[string,Glyph]>={
  follow:["Follow","person"],unfollow:["Unfollow","person"],
  mute:["Mute","eye-off"],unmute:["Unmute","eye-off"],
  block:["Block","ban"],unblock:["Unblock","ban"],
};
export function AccountActions({lease,handle,scope,options,close}:{lease:Lease;handle:string;scope:string;options:string[];close():void}){
  const client=useHacklet();
  const journal=useContext(RecoveryContext)!;
  const {show}=useToast();
  const [busy,wait]=useState(false),[confirm,ask]=useState("");
  const target=handle.toLowerCase();
  async function change(event:Event,verb:string) {
    if(busy || lease.signal.aborted)return;
    wait(true);
    const name=verb.replace(/^un/,""),action=name==="follow"?"menuFollow":name;
    if (!menuScopes.has(lease)) menuScopes.set(lease,new Map());
    const scopes=menuScopes.get(lease)!;
    scopes.set(target,scope);
    try {
      const prior=(await journal.list(lease)).find(a=>a.action===action&&a.target===target);
      const result=prior?await journal.check(lease,prior):
        await journal.submit(event,lease,{action,target,desired:{[action]:!verb.startsWith("un")}});
      if(lease.signal.aborted)return;
      show({text:result==="observed"?"Account updated":result==="unknown"?"Couldn’t confirm. Check the account before continuing.":"Couldn’t update this account."});
      close();
    } finally {scopes.delete(target);wait(false);}
  }
  if(confirm)return <section>
    <h2>{verbs[confirm][0]} @{handle}?</h2>
    <button className="row" disabled={busy} onClick={e=>void change(e.nativeEvent,confirm)}>{verbs[confirm][0]}</button>
    <button className="row" disabled={busy} onClick={()=>ask("")}>Cancel</button>
  </section>;
  return <>
    {options.includes("report") && <button style={{borderTop:"1px solid var(--divider)"}} className="row" disabled={busy} onClick={async()=>{
      if(busy || lease.signal.aborted)return;
      wait(true);
      try{
        const r=await client.context("primary").invoke<{blocked:boolean}>("openReport",{owner:lease.owner,target:scope});
        if(r.value?.blocked || r.outcome!=="observed")show({text:"Couldn’t open the report."});
      }finally{wait(false);}
    }}><Icon name="alert"/>{scope.startsWith("profile:")?"Report account":"Report post"}</button>}
    {Object.entries(verbs).filter(([verb])=>options.includes(verb)).map(([verb,[label,icon]])=>
    <button key={verb} className="row" disabled={busy} onClick={e=>{
      if(verb==="block"||verb==="unblock"||verb==="unfollow")ask(verb);
      else void change(e.nativeEvent,verb);
    }}><Icon name={icon}/>{label} @{handle}</button>)}</>;
}

export function OptionEditors({lease,scope,options,close}:{lease:Lease;scope:string;options:string[];close():void}){
  const client=useHacklet(),{viewWebsite}=useRouter(),{show}=useToast();
  const [busy,set]=useState(false);
  return Object.entries({lists:"Add/remove from Lists",replies:"Change who can reply",note:"Request Community Note",disclosure:"Content disclosure"})
    .filter(([action])=>options.includes(action)).map(([action,label])=>
      <button key={action} className="row" disabled={busy} onClick={async()=>{
        if(busy||lease.signal.aborted)return;
        set(true);
        const result=await client.context("primary").invoke("optionEditor",{owner:lease.owner,target:scope,action}).catch(()=>null);
        set(false);
        if(lease.signal.aborted)return;
        if(result?.outcome==="observed"){close();viewWebsite("primary");}
        else show({text:"Couldn’t open this option on X."});
      }}><Icon name={action==="lists"?"list":action==="note"?"note":action==="replies"?"reply":"info"}/>{label}</button>);
}
