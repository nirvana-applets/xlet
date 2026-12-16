import {useContext,useEffect,useState} from "react";
import {useHacklet} from "hacklet/sdk/react";
import type {Lease} from "../../account/boundary";
import {RecoveryContext} from "../settings/Recovery";
import {useToast} from "../../ui/feedback";

type Info={title?:string;banner?:string;on?:boolean};
export function Collection({lease,path}:{lease:Lease;path:string}){
  const client=useHacklet(),journal=useContext(RecoveryContext)!;
  const {show}=useToast();
  const [item,set]=useState<Info>(),[busy,wait]=useState(false);
  const list=path.startsWith("/i/lists/");
  useEffect(()=>{
    if(busy)return;
    let active=true;
    const timers=[350,1800,4800,9000].map(ms=>setTimeout(async()=>{
      if(!active||lease.signal.aborted)return;
      const result=await client.context("primary").invoke<Info>("collectionRead",{owner:lease.owner,target:path}).catch(()=>null);
      if(active&&!lease.signal.aborted&&result?.value)set(result.value);
    },ms));
    return ()=>{active=false;timers.forEach(clearTimeout);};
  },[client,path,lease,busy]);
  if(!item)return null;
  return <section>
    {item.banner&&<img alt="" src={item.banner} referrerPolicy="no-referrer" style={{width:"100%",aspectRatio:3,objectFit:"cover"}}/>}
    <div className="row"><strong style={{flex:1}}>{item.title}</strong>
      {typeof item.on==="boolean"&&<button className="button secondary" disabled={busy} onClick={async e=>{
        if(busy||lease.signal.aborted)return;
        wait(true);
        try{
          const prior=(await journal.list(lease)).find(a=>a.action==="membership"&&a.target===path);
          const member=prior?!!prior.desired.member:!item.on;
          const result=prior?await journal.check(lease,prior):await journal.submit(e.nativeEvent,lease,{action:"membership",target:path,desired:{member}});
          if(lease.signal.aborted)return;
          if(result==="observed")set({...item,on:member});
          else show({text:result==="unknown"?"Unconfirmed. Check membership on X.":"Couldn’t change membership."});
        }catch{show({text:"Couldn’t verify membership."});}
        finally{wait(false);}
      }}>{busy?"Checking…":list?item.on?"Unfollow":"Follow":item.on?"Leave":"Join"}</button>}
    </div>
  </section>;
}
