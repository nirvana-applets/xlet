import {retainedArticles} from "../../data/articles";
import {Ask} from "../../ai/Ask";
import {useContext,useEffect,useRef,useState} from "react";
import {useHacklet,useRouter} from "hacklet/sdk/react";
import type {PickedFile} from "hacklet/sdk";
import type {Lease} from "../../account/boundary";
import {RecoveryContext} from "../settings/Recovery";
import {prepareComposer,sendDraft,targetFor,setTarget} from "../../write/compose";
import {WebsiteCue} from "../../ui/states";
import {Panel} from "../../sheets/Panel";
import {Icon} from "../../ui/Icon";
import {useToast} from "../../ui/feedback";
import "./compose.css";

type Saved={id:string;text:string;time:number;poll?:string[];duration?:number[];second?:string;thread?:string[]};
function lengthOf(text:string) {
  return [...text.replace(/https?:\/\/\S+/g,"x".repeat(23))].reduce((n,c)=>n+(c.codePointAt(0)!>4351?2:1),0);
}
export function Composer({lease,list=false}:{lease:Lease;list?:boolean}) {
  const client=useHacklet();
  const journal=useContext(RecoveryContext)!;
  const {back,viewWebsite,navigate,setLeaveGuard,onConfirmLeave}=useRouter();
  const {show}=useToast();
  const [target]=useState(()=>targetFor(lease));
  useEffect(()=>()=>setTarget(lease,"post"),[lease]);
  const action=target?.action??"post",parent=target?.post;
  const [id,identify]=useState<string>(()=>crypto.randomUUID());
  const [text,edit]=useState("");
  const [duration,setDuration]=useState<number[]>();
  const [poll,choices]=useState<string[]>();
  const [thread,extend]=useState<string[]>([]);
  const [files,attach]=useState<PickedFile[]>([]);
  const held=useRef<PickedFile[]>([]);
  const [panel,open]=useState(list?"drafts":"");
  const [drafts,load]=useState<Saved[]>();
  const [error,fail]=useState("");
  const [busy,work]=useState(false);
  const [unknown,lock]=useState(false);
  const [generation,ready]=useState<number>();
  const [attempt,retry]=useState(0);
  const [rule,setRule]=useState("");
  const [options,setOptions]=useState<string[]>([]);
  async function replies(gen:number,change?:{open?:boolean;choice?:string}){
    const ctx=client.context("act");
    const current=()=>!lease.signal.aborted&&ctx.state.generation===gen;
    if(!current())return;
    if(change)work(true);
    try{
      if(change)await ctx.invoke("composeReplies",{owner:lease.owner,...change});
      if(!current())return;
      const result=await ctx.invoke<{label:string;options:string[]}>("composeReplies",{owner:lease.owner});
      if(!current()||!result.value)return;
      setRule(result.value.label);
      setOptions(result.value.options);
      if(change?.open&&!result.value.options.length){ready(undefined);fail("Couldn’t read reply options. Reopen the editor to continue.");}
    }catch{if(current()&&change){ready(undefined);fail("Check the reply settings before posting.");}}
    finally{if(change)work(false);}
  }
  const dirty=!!(text || files.length || thread.length>0 || poll);
  const minutes=duration?duration[0]*1440+duration[1]*60+duration[2]:1440;
  const incomplete=!!poll && (minutes<5||minutes>10080||poll.some(c=>!c.trim() || c.length>25)) ||
    thread.some(part=>!part.trim() || lengthOf(part)>280);
  const count=lengthOf(text);
  const mention=text.match(/(?:^|\s)@(\w{0,15})$/)?.[1]?.toLowerCase();
  const matches=mention===undefined?[]:[...new Map([
    ...(parent?[parent]:[]),
    ...retainedArticles(lease,"following").rows,
    ...retainedArticles(lease,"for-you").rows,
  ].filter(post=>!post.ad&&post.author.handle.toLowerCase().startsWith(mention))
    .map(post=>[post.author.handle.toLowerCase(),post.author])).values()].slice(0,5);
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
    ready(undefined);setRule("");setOptions([]);
    void prepareComposer(client,lease,action,parent?.id??"new").then(gen=>{
      if (live && !lease.signal.aborted){ready(gen);if(!parent)void replies(gen);}
    }).catch(()=>{if (live) fail("Couldn’t open X’s editor");});
    return ()=>{live=false;};
  },[lease,client,action,parent,attempt]);
  const [tools,offer]=useState<string[]>([]);
  useEffect(()=>{
    offer([]);
    if(parent||dirty||generation===undefined||unknown)return;
    let live=true;
    const ctx=client.context("act");
    void ctx.invoke<string[]>("composeTools",{owner:lease.owner}).then(r=>{
      if(live&&!lease.signal.aborted&&generation===ctx.state.generation)offer(r.value??[]);
    }).catch(()=>{});
    return ()=>{live=false;};
  },[client,lease,generation,parent,dirty,unknown]);
  async function onSite(kind:string){
    const ctx=client.context("act");
    if(lease.signal.aborted||busy||dirty||unknown||generation!==ctx.state.generation||!tools.includes(kind))return;
    work(true);
    const r=await ctx.invoke("composeTools",{owner:lease.owner,kind}).catch(()=>null);
    work(false);
    if(lease.signal.aborted)return;
    if(!r?.completedSteps){fail("Couldn’t open this tool on X.");return;}
    open("");
    ready(undefined);
    setLeaveGuard(null);
    viewWebsite("act");
  }
  async function save(remove=false,draftId=id) {
    const doc=(await client.storage.get<Saved[]>("drafts",lease.owner)).document;
    if (lease.signal.aborted) throw Error();
    const value=(doc?.value??[]).filter(d=>d.id!==draftId);
    if (!remove) value.unshift({id,text,poll,duration:poll?duration:undefined,thread,time:Date.now()});
    await client.storage.commit({checks:[{...key,expectedRevision:doc?.revision??null}],puts:[{...key,value}]});
  }
  async function addPoll(){
    if (lease.signal.aborted || busy || generation===undefined)return;
    const ctx=client.context("act");
    work(true);
    try {
      const args={owner:lease.owner,action:"post",target:"new",kind:"poll",text:""};
      if(generation!==ctx.state.generation)throw Error();
      const r=await ctx.invoke<{blocked:boolean}>("composeExtras",args);
      if(lease.signal.aborted)return;
      if(r.value?.blocked || r.outcome!=="observed"){
        client.debug("compose.tools",(await ctx.invoke<Record<string,number>>("composeOwner",args)).value??{});
        throw Error();
      }
      choices(["",""]);
    }catch{ready(undefined);fail("Couldn’t open X’s poll editor.");}
    finally{work(false);}
  }
  async function pick(gif=false) {
    const picked=await client.files.pick({accept:gif?["image/gif"]:["image/*","video/*"],multiple:!gif});
    const next=[...held.current,...picked];
    if (lease.signal.aborted || gif && picked.some(f=>f.type!=="image/gif") || next.length>4 || (next.length>1 && next.some(f=>f.type==="image/gif" || f.type.startsWith("video/")))) {
      await client.files.release(picked.map(f=>f.id));
      fail("Choose up to four photos or one video or GIF.");return;
    }
    held.current=next;attach(next);
  }
  async function submit(event:Event) {
    if (busy || unknown || options.length>0 || incomplete || lease.signal.aborted) return;
    const ctx=client.context("act");
    if (!ctx.state.bound || generation!==ctx.state.generation) {
      fail("X’s editor closed. Reopen it to continue.");ready(undefined);return;
    }
    work(true);fail("");
    const {result,id:post}=await sendDraft(journal,event,lease,{action,target:parent?.id??"new",text,files,poll,duration:poll?duration:undefined,thread,replyRule:rule});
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
      <button className="button primary" disabled={busy || unknown || generation===undefined || options.length>0 || incomplete || (!text.trim()&&!files.length) || count>280}
        onClick={e=>void submit(e.nativeEvent)}>{busy?"Sending…":action==="reply"?"Reply":thread.length>0?"Post all":"Post"}</button></div>
    <div className="compose-body">
      {parent && <div className="qc"><b>{action==="reply"?"Replying to":"Quoting"} @{parent.author.handle}</b><p>{parent.text}</p></div>}
      <div className="compose-line">{lease.avatar?<img className="portrait" width={40} height={40} decoding="async" referrerPolicy="no-referrer" src={lease.avatar} alt=""/>:<Icon name="person" size={36}/>}<div>

        <textarea autoFocus={!list} aria-label="Post text" disabled={busy||unknown} placeholder={action==="reply"?"Post your reply":"What’s happening?"}
          value={text} maxLength={3000} onChange={e=>edit(e.target.value)}/>
        {matches.map(person=><button key={person.handle} type="button" className="row" disabled={busy||unknown}
          onClick={()=>edit(text.slice(0,text.lastIndexOf("@"))+"@"+person.handle+" ")}>
          <span>{person.name}<small>@{person.handle}</small></span>
        </button>)}
        <div className="attachments">{files.map(f=><div key={f.id}>
          {f.type.startsWith("video/")?<video src={f.previewUrl} controls/>:<img src={f.previewUrl} alt="Selected attachment"/>}
          <button disabled={busy} onClick={()=>{held.current=files.filter(v=>v!==f);attach(held.current);void client.files.release([f.id]);}}>Remove</button>
        </div>)}</div>
      </div></div>
      {poll&&<fieldset className="compose-poll" disabled={busy||unknown}><legend>Poll</legend>
        {poll.map((choice,i)=><input key={i} placeholder={"Choice "+(i+1)} aria-label={"Choice "+(i+1)} maxLength={25} value={choice}
          onChange={e=>choices(poll.map((c,j)=>i===j?e.target.value:c))}/>)}
        {poll.length<4&&<button className="row" onClick={()=>choices([...poll,""])}>Add choice</button>}
        {poll.length>2&&<button className="row" onClick={()=>choices(poll.slice(0,-1))}>Remove last choice</button>}
        <button className="row" onClick={()=>setDuration(duration?undefined:[1,0,0])}>{duration?"Use X’s default length":"Set poll length"}</button>
        {duration&&<div className="poll-length">{["Days","Hours","Minutes"].map((unit,i)=><label key={unit}>{unit}
          <select value={duration[i]} onChange={e=>setDuration(duration.map((v,j)=>j===i?Number(e.target.value):v))}>
            {Array.from({length:[8,24,60][i]},(_,n)=><option key={n}>{n}</option>)}
          </select></label>)}</div>}
        {duration&&(minutes<5||minutes>10080)&&<small>Choose between 5 minutes and 7 days.</small>}
        <button className="row" onClick={()=>{choices(undefined);setDuration(undefined);ready(undefined);retry(n=>n+1);}}>Remove poll</button></fieldset>}
      {thread.map((part,i)=><div className="thread-part" key={i}>
        <textarea aria-label={"Post "+(i+2)} placeholder="Add another post" value={part} disabled={busy||unknown}
          onChange={e=>extend(thread.map((v,j)=>i===j?e.target.value:v))}/>
        <span>{280-lengthOf(part)}</span>
        <button className="row" disabled={busy||unknown} onClick={()=>extend(thread.filter((_,j)=>i!==j))}>Remove post</button></div>)}
      {error&&<p role="alert">{error} {!unknown && <button className="button secondary" onClick={()=>{fail("");retry(n=>n+1);}}>Retry</button>}</p>}
    </div>
    {!parent&&<button className="reply-setting" disabled={generation===undefined||!rule||busy||unknown||!!options.length} onClick={()=>generation!==undefined&&void replies(generation,{open:true})}><Icon name="globe" size={18}/>{rule||"Who can reply?"}</button>}
    {generation!==undefined&&options.map(choice=><button className="row" key={choice} disabled={busy} onClick={()=>void replies(generation,{choice})}>{choice}</button>)}
    <div className="compose-tools"><button className="icon-button" disabled={busy||unknown||!!poll||thread.length>0} aria-label="Add media" onClick={()=>void pick().catch(()=>fail("Couldn’t open the picker"))}><Icon name="image"/></button>
      <button className="icon-button" aria-label="Add a GIF" disabled={busy||unknown||!!poll||thread.length>0||!!files.length}
        onClick={()=>tools.includes("gif")&&!dirty?open("gif"):void pick(true).catch(()=>fail("Couldn’t open the GIF picker"))}><Icon name="gif"/></button>
      {!parent&&<button className="icon-button" aria-label="Add a poll" disabled={generation===undefined||busy||unknown||!!poll||thread.length>0||!!files.length}
        onClick={()=>void addPoll()}><Icon name="chart"/></button>}
      <button className="icon-button" aria-label="More composer tools" onClick={()=>open("tools")}><Icon name="more-h"/></button>
      <span className="counter" aria-label={(280-count)+" characters remaining"} style={{background:"conic-gradient(var(--accent) "+Math.min(100,count/2.8)+"%,var(--line) 0)"}}><span>{count>=260?280-count:null}</span></span>
      {!parent&&<button className="icon-button" aria-label="Add another post" disabled={busy||unknown||!!poll||!!files.length}
        onClick={()=>extend([...thread,""])}><Icon name="plus"/></button>}</div>
    {panel==="tools"&&<Panel kind="sheet" title="Composer tools" close={()=>open("")}>
      {text.trim()&&!busy&&!unknown&&<button className="row" onClick={()=>open("review")}>Review draft</button>}
      {!dirty&&!parent&&Object.entries({audience:"Audience",schedule:"Schedule",location:"Location"}).filter(([key])=>tools.includes(key)).map(([key,label])=>
      <button key={key} disabled={busy} className="row" onClick={()=>void onSite(key)}>{label} on X <WebsiteCue/></button>)}
      <button className="row" onClick={()=>open("")}>Cancel</button>
    </Panel>}
    {panel==="gif"&&<Panel kind="sheet" title="Add a GIF" close={()=>open("")}>
      <button className="row" disabled={busy} onClick={()=>void onSite("gif")}>Search GIFs on X <WebsiteCue/></button>
      <button className="row" disabled={busy} onClick={()=>{open("");void pick(true).catch(()=>fail("Couldn’t open the GIF picker"));}}>Choose a GIF from device</button>
    </Panel>}

    {panel==="review"&&<Ask draft lease={lease} posts={[]} initial={"Identify possible misunderstandings. Don’t rewrite or post. Draft text follows.\n"+text} close={()=>open("")}/>}
    {panel==="discard" && <Panel kind="dialog" title="Save draft?" close={()=>open("")}>
      <h2>Save draft?</h2><p>{parent?"You can save the text as a new post without the original target.":"Save the text on this device."} {files.length>0 && "Attachments won’t be saved."}</p>
      <button className="row" disabled={!text.trim()} onClick={()=>void save().then(leave).catch(()=>{open("");fail("Couldn’t save draft");})}>Save draft</button>
      <button className="row" onClick={leave}>Delete</button><button className="row" onClick={()=>open("")}>Keep editing</button></Panel>}
    {panel==="drafts" && <Panel kind="sheet" title="Drafts" close={()=>open("")}>{tools.includes("drafts")&&<button className="row" disabled={busy} onClick={()=>void onSite("drafts")}>Drafts on X <WebsiteCue/></button>}<h2>Drafts on this device</h2>
      {!drafts?<p>{error||"Loading…"}</p>:!drafts.length?<p>No drafts yet</p>:drafts.map(d=><div key={d.id} className="compose-line"><button className="row" onClick={()=>{identify(d.id);edit(d.text);choices(d.poll);setDuration(d.duration);extend(d.thread??(d.second!==undefined?[d.second]:[]));open("");}}>{d.text.slice(0,120)}</button>
        <button aria-label="Delete local draft" onClick={()=>void save(true,d.id).then(()=>load(rows=>rows?.filter(row=>row.id!==d.id))).catch(()=>fail("Couldn’t delete this draft"))}>Delete</button></div>)}
      <button className="row" onClick={()=>open("")}>Close</button></Panel>}
  </section>;
}
