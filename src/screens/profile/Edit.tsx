import {useContext,useEffect,useState,useRef} from "react";
import {useRouter} from "hacklet/sdk/react";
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
  const {back,setLeaveGuard,onConfirmLeave}=useRouter();
  const [text,change]=useState<string>();
  const [error,set]=useState("");
  const [busy,work]=useState(false);
  const [ask,confirm]=useState(false);
  const [unknown,lock]=useState(false);
  const original=lease?bioEdits.get(lease)?.original:undefined;
  useEffect(()=>{if (original!==undefined) change(original);},[original]);
  const dirty=text!==original;
  useEffect(()=>{
    if (!dirty || ask) return;
    setLeaveGuard("Discard changes?");
    const stop=onConfirmLeave(()=>{if (!busy) confirm(true);});
    return ()=>{stop();setLeaveGuard(null);};
  },[dirty,busy,ask]);
  if (!lease?.handle || original===undefined || text===undefined) return <Notice title="Open Edit profile from your profile"/>;
  return <div style={{padding:16}}><h2>Edit profile</h2><label>Bio
    <textarea style={{display:"block",width:"100%",minHeight:120,background:"var(--canvas)",border:"1px solid var(--line)",padding:12}} maxLength={160}
      value={text} disabled={busy||unknown} onChange={e=>change(e.target.value)}/></label><p>{text.length}/160</p>
    <button className="button primary" disabled={!dirty||busy||unknown} onClick={async e=>{
      work(true);
      bioEdits.set(lease,{original,value:text});
      const outcome=await journal.submit(e.nativeEvent,lease,{action:"bio",target:lease.handle!,desired:{bio:true}});
      if (lease.signal.aborted) return;
      work(false);
      if (outcome==="observed") {
        // X normally closes its own dialog and navigates back on Save.
        // Do not pop the profile again when that transition already ran.
        setLeaveGuard(null);
        if (mounted.current) back();
      }
      else if (outcome==="unknown") {lock(true);set("Couldn’t confirm. Check your profile before editing again.");}
      else set("Couldn’t verify the Bio field on X. Your changes haven’t been sent.");
    }}>{busy?"Saving…":"Save"}</button>
    {error&&<p role="alert">{error}</p>}
    {ask&&<Panel kind="dialog" title="Discard changes?" close={()=>confirm(false)}><h2>Discard changes?</h2>
      <button className="row" onClick={()=>{setLeaveGuard(null);back();}}>Discard</button><button className="row" onClick={()=>confirm(false)}>Keep editing</button></Panel>}
  </div>;
}
