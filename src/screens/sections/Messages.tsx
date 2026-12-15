import {useEffect,useState,useRef} from "react";
import {useHacklet,useRouter} from "hacklet/sdk/react";
import {feedStore} from "hacklet/sdk/data";
import {Skeleton} from "../../ui/states";
import {Icon} from "../../ui/Icon";
import type {Lease} from "../../account/boundary";
import type {Entry} from "../../shared/sections";

export function Messages({lease}:{lease:Lease}) {
  const client=useHacklet();
  const {reload,navigate}=useRouter();
  const [state,set]=useState<"loading"|"locked"|"unavailable">("loading");
  const [attempt,retry]=useState(0);
  const current=useRef(0);
  useEffect(()=>{
    const store=feedStore<Entry>(client.context("primary"),"sections",{key:lease.owner.slice(2)+"-messages",persist:false});
    const timer=setTimeout(()=>{if(current.current===attempt)set("unavailable");},9000);
    function read(){
      const snap=store.getSnapshot();
      if (current.current!==attempt || lease.signal.aborted || !store.watch.get().bound || snap.status!=="ready") return;
      clearTimeout(timer);
      set(snap.items.some(i=>i.id==="locked")?"locked":"unavailable");
    }
    const stop=store.subscribe(read);
    read();
    return ()=>{clearTimeout(timer);stop();store.close();};
  },[lease,client,attempt]);
  if(state==="loading") return <Skeleton label="Checking Messages"/>;
  return <section className="unavailable">
    <Icon name="mail" size={40}/>
    <h2>{state==="locked"?"Unlock Messages":"Messages are unavailable"}</h2>
    <p>{state==="locked"?"X requires a passcode. Only enter it on X. The inbox can’t open here until X offers a separate unlock page.":"We couldn’t load your inbox. Try checking again later."}</p>
    <button className="button primary" onClick={()=>{set("loading");retry(++current.current);reload();}}>Check again</button>
    <button className="button secondary" onClick={()=>navigate({url:"/home",mode:"replace",sameDocument:true})}>Return Home</button>
  </section>;
}
