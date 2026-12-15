import {Ask} from "../../ai/Ask";
import {useContext,useEffect,useRef,useState} from "react";
import {useHacklet,useRouter} from "hacklet/sdk/react";
import type {PickedFile} from "hacklet/sdk";
import type {Lease} from "../../account/boundary";
import {RecoveryContext} from "../settings/Recovery";
import {prepareComposer,sendDraft,targetFor,setTarget} from "../../write/compose";
import {Panel} from "../../sheets/Panel";
import {Icon} from "../../ui/Icon";
import {useToast} from "../../ui/feedback";
import "./compose.css";

type Saved={id:string;text:string;time:number};
function lengthOf(text:string) {
  return [...text.replace(/https?:\/\/\S+/g,"x".repeat(23))].reduce((n,c)=>n+(c.codePointAt(0)!>4351?2:1),0);
}
export function Composer({lease,list=false}:{lease:Lease;list?:boolean}) {
  const client=useHacklet();
  const journal=useContext(RecoveryContext)!;
  const {back,navigate,setLeaveGuard,onConfirmLeave}=useRouter();
  const {show}=useToast();
  const [target]=useState(()=>targetFor(lease));
  useEffect(()=>()=>setTarget(lease,"post"),[lease]);
  const action=target?.action??"post",parent=target?.post;
  const [id,identify]=useState<string>(()=>crypto.randomUUID());
  const [text,edit]=useState("");
  const [files,attach]=useState<PickedFile[]>([]);
  const held=useRef<PickedFile[]>([]);
  const [panel,open]=useState(list?"drafts":"");
  const [drafts,load]=useState<Saved[]>();
  const [error,fail]=useState("");
  const [busy,work]=useState(false);
  const [unknown,lock]=useState(false);
  const [generation,ready]=useState<number>();
  const [attempt,retry]=useState(0);
  const dirty=!!(text || files.length);
  const count=lengthOf(text);
  const key={collection:"drafts",key:lease.owner};
  const leave=()=>{setTarget(lease,"post");setLeaveGuard(null);back();};
  const cancel=()=>{if (!busy) dirty&&!unknown?open("discard"):leave();};
  useEffect(()=>{
    if (panel==="review"||(!dirty && !busy)) return;
    setLeaveGuard("Discard post?");
    const stop=onConfirmLeave(cancel);
    return ()=>{stop();setLeaveGuard(null);};
  },[panel,dirty,busy,unknown,setLeaveGuard,onConfirmLeave]);
  useEffect(()=>()=>{void client.files.release(held.current.map(f=>f.id)).catch(()=>{});},[client]);
  useEffect(()=>{
    let live=true;
    if (panel==="drafts") void client.storage.get<Saved[]>("drafts",lease.owner).then(r=>{
      if (live && !lease.signal.aborted) load(r.document?.value??[]);
    }).catch(()=>{if (live) fail("Couldn’t load drafts");});
    return ()=>{live=false;};
  },[panel,lease,client]);
  useEffect(()=>{
    let live=true;
    ready(undefined);
    void prepareComposer(client,lease,action,parent?.id??"new").then(gen=>{
      if (live && !lease.signal.aborted) ready(gen);
    }).catch(()=>{if (live) fail("Couldn’t open X’s editor");});
    return ()=>{live=false;};
  },[lease,client,action,parent,attempt]);
  async function save(remove=false,draftId=id) {
    const doc=(await client.storage.get<Saved[]>("drafts",lease.owner)).document;
    if (lease.signal.aborted) throw Error();
    const value=(doc?.value??[]).filter(d=>d.id!==draftId);
    if (!remove) value.unshift({id,text,time:Date.now()});
    await client.storage.commit({checks:[{...key,expectedRevision:doc?.revision??null}],puts:[{...key,value}]});
  }
  async function pick() {
    const picked=await client.files.pick({accept:["image/*","video/*"],multiple:true});
    const next=[...held.current,...picked];
    if (lease.signal.aborted || next.length>4 || (next.length>1 && next.some(f=>f.type==="image/gif" || f.type.startsWith("video/")))) {
      await client.files.release(picked.map(f=>f.id));
      fail("Choose up to four photos or one video or GIF.");return;
    }
    held.current=next;attach(next);
  }
  async function submit(event:Event) {
    if (busy || unknown || lease.signal.aborted) return;
    const ctx=client.context("act");
    if (!ctx.state.bound || generation!==ctx.state.generation) {
      fail("X’s editor closed. Reopen it to continue.");ready(undefined);return;
    }
    work(true);fail("");
    const {result,id:post}=await sendDraft(journal,event,lease,{action,target:parent?.id??"new",text,files});
    if (lease.signal.aborted) return;
    work(false);
    if (result==="observed" && post) {
      await save(true).catch(()=>show({text:"Sent, but couldn’t remove the local draft"}));
      if (lease.signal.aborted) return;
      setTarget(lease,"post");setLeaveGuard(null);
      navigate({url:"/i/web/status/"+post,mode:"replace",sameDocument:true});
      show({text:"Your post was sent"});
    } else if (result==="unknown") {
      lock(true);fail("Couldn’t confirm. Check Unconfirmed actions in Settings before posting again.");
    } else {
      ready(undefined);
      fail("Couldn’t prepare this post. Your text is still here.");
    }
  }
  return <section className="composer">
    <div className="compose-head"><button aria-label="Cancel" className="icon-button" disabled={busy} onClick={cancel}><Icon name="close"/></button>
      {!parent && <button disabled={dirty||busy} onClick={()=>open("drafts")}>Drafts</button>}
      <button className="button primary" disabled={busy || unknown || generation===undefined || (!text.trim()&&!files.length) || count>280}
        onClick={e=>void submit(e.nativeEvent)}>{busy?"Sending…":action==="reply"?"Reply":"Post"}</button></div>
    <div className="compose-body">
      {parent && <div className="qc"><b>{action==="reply"?"Replying to":"Quoting"} @{parent.author.handle}</b><p>{parent.text}</p></div>}
      <div className="compose-line">{lease.avatar?<img className="portrait" width={40} height={40} decoding="async" referrerPolicy="no-referrer" src={lease.avatar} alt=""/>:<Icon name="person" size={36}/>}<div>

        <textarea autoFocus={!list} aria-label="Post text" disabled={busy||unknown} placeholder={action==="reply"?"Post your reply":"What’s happening?"}
          value={text} maxLength={3000} onChange={e=>edit(e.target.value)}/>
        <div className="attachments">{files.map(f=><div key={f.id}>
          {f.type.startsWith("video/")?<video src={f.previewUrl} controls/>:<img src={f.previewUrl} alt="Selected attachment"/>}
          <button disabled={busy} onClick={()=>{held.current=files.filter(v=>v!==f);attach(held.current);void client.files.release([f.id]);}}>Remove</button>
        </div>)}</div>
      </div></div>
      {error?<p role="alert">{error} {!unknown && <button className="button secondary" onClick={()=>{fail("");retry(n=>n+1);}}>Retry</button>}</p>:
        generation===undefined && <p role="status">Opening X’s editor…</p>}
    </div>
    {!parent && <div className="reply-setting">Audience and reply settings follow X defaults</div>}
    <div className="compose-tools"><button className="icon-button" disabled={busy||unknown} aria-label="Add media" onClick={()=>void pick().catch(()=>fail("Couldn’t open the picker"))}><Icon name="image"/></button>
      <span className="counter" style={{background:"conic-gradient(var(--accent) "+Math.min(100,count/2.8)+"%,var(--line) 0)"}}><span>{280-count}</span></span></div>
    {text.trim()&&!busy&&!unknown&&<button className="row" onClick={()=>open("review")}>How could this be misread?</button>}
    {panel==="review"&&<Ask draft lease={lease} posts={[]} initial={"Identify possible misunderstandings. Don’t rewrite or post. Draft text follows.\n"+text} close={()=>open("")}/>}
    {panel==="discard" && <Panel kind="dialog" title="Save draft?" close={()=>open("")}>
      <h2>Save draft?</h2><p>{parent?"You can save the text as a new post without the original target.":"Save the text on this device."} {files.length>0 && "Attachments won’t be saved."}</p>
      <button className="row" disabled={!text.trim()} onClick={()=>void save().then(leave).catch(()=>{open("");fail("Couldn’t save draft");})}>Save draft</button>
      <button className="row" onClick={leave}>Discard</button><button className="row" onClick={()=>open("")}>Keep editing</button></Panel>}
    {panel==="drafts" && <Panel kind="sheet" title="Drafts" close={()=>open("")}><h2>Drafts on this device</h2>
      {!drafts?<p>{error||"Loading…"}</p>:!drafts.length?<p>No drafts yet</p>:drafts.map(d=><div key={d.id} className="compose-line"><button className="row" onClick={()=>{identify(d.id);edit(d.text);open("");}}>{d.text.slice(0,120)}</button>
        <button aria-label="Delete local draft" onClick={()=>void save(true,d.id).then(()=>load(rows=>rows?.filter(row=>row.id!==d.id))).catch(()=>fail("Couldn’t delete this draft"))}>Delete</button></div>)}
      <button className="row" onClick={()=>open("")}>Close</button></Panel>}
  </section>;
}
