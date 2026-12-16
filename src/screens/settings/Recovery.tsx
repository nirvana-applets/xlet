import {useRouter} from "hacklet/sdk/react";
import { engagementStore, reconcile } from "../../data/engagement";
import { Button } from "../../ui/Controls";
import { createContext, useContext, useEffect, useState } from "react";
import { useAccount } from "../../account/Account";
import type { Attempt, Journal } from "../../write/journal";
import { Notice, Skeleton } from "../../ui/states";
import { useToast } from "../../ui/feedback";

export const RecoveryContext = createContext<Journal | null>(null);
export function Recovery() {
  const {navigate}=useRouter();
  const {boundary,lease} = useAccount();
  const journal = useContext(RecoveryContext)!;
  const [revision,refresh] = useState(0);
  const [result,set] = useState<{generation:number; rows:Attempt[]|null}>();
  const [confirmed,remember]=useState<Attempt>();
  const [busy,checking] = useState("");
  const {show} = useToast();
  useEffect(() => {
    if (!lease) return;
    let live = true;
    void journal.list(lease).catch(() => null).then(rows => {
      if (live && boundary.current(lease)) set({generation:lease.generation,rows});
    });
    return () => { live=false; };
  },[lease,boundary,journal,revision]);
  if (!lease) return <Notice title="Verify your account to see unconfirmed actions"/>;
  if (result?.generation !== lease.generation) return <Skeleton retry={()=>refresh(n=>n+1)} label="Loading actions" avatar={false}/>;
  if (!result.rows) return <Notice title="Couldn’t load actions"><button onClick={() => refresh(n=>n+1)}>Retry</button></Notice>;
  return <section style={{padding:"var(--edge)"}}>
    <p>These actions may or may not have reached X. Check reads the current state without sending anything again. Dismiss removes only the local record. It won’t undo an action on X.</p>
    {!result.rows.length && <Notice title="No unconfirmed actions"/>}
    {confirmed?.owner===lease.owner && <button className="row" disabled={!!busy} onClick={async e=>{
      checking(confirmed.id);
      try {
      const result=await journal.submit(e.nativeEvent,lease,{action:confirmed.action,target:confirmed.target,desired:{[confirmed.action]:false}});
      if (!boundary.current(lease)) return;
      if (result==="observed" || result==="unknown") remember(undefined);
      if (result==="observed") reconcile(lease,confirmed.target,confirmed.action,false);
      show({text:result==="observed"?"Action undone":result==="unknown"?"Couldn’t confirm. Check the action.":"Couldn’t undo the action"});
      refresh(n=>n+1);
      }catch{show({text:"Couldn’t confirm Undo. Check before continuing."});}finally{checking("");}
    }}>Undo confirmed {confirmed.action} · {confirmed.target}</button>}
    {result.rows.map(a => <div key={a.id} className="row recovery-entry">
      <span>{a.action} · {a.target}<small>{new Date(a.time).toLocaleString()} · {Object.keys(a.desired).join(", ")} unknown</small></span>
      {a.action==="quote" && /^\d{1,20}$/.test(a.target) && <button className="button secondary" onClick={()=>navigate({url:"/i/web/status/"+a.target,sameDocument:true})}>Original post</button>}
      <button className="button secondary" disabled={!!busy} onClick={async()=>{
        checking(a.id);
        try {
          const removed=await journal.dismiss(lease,a);
          if (!boundary.current(lease)) return;
          if (!removed) {show({text:"This action is still pending"});return;}
          engagementStore(lease).dismiss(a.action+a.target);
          refresh(n=>n+1);
        } catch {show({text:"Couldn’t dismiss this action"});}
        finally {checking("");}
      }}>Dismiss</button>
      <Button label="Check" working="Checking" variant="secondary" disabled={!!busy} run={async () => {
        checking(a.id);
        try {
        const outcome = await journal.check(lease,a);
          if (!boundary.current(lease)) return;
        if (outcome!=="unknown" && ["like","bookmark","repost"].includes(a.action)) {
          const on=!!a.desired[a.action];
          reconcile(lease,a.target,a.action,outcome==="observed"?on:!on);
          if (outcome==="observed" && on) remember(a);
        }
        show({text:outcome === "observed" ? "Confirmed" : outcome === "failed" ? "Action failed" : "Couldn’t confirm this action"});
        refresh(n=>n+1);
        }catch{show({text:"Couldn’t check this action"});}finally{checking("");}
      }}/>
    </div>)}
  </section>;
}
