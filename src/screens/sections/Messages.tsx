import {createPortal} from "react-dom";
import {WebsiteCue} from "../../ui/states";
import {beginUnlock,chatPage} from "../../routes";
import {useEffect,useState,useRef} from "react";
import {useHacklet,useRouter} from "hacklet/sdk/react";
import {feedStore} from "hacklet/sdk/data";
import {Skeleton} from "../../ui/states";
import {Icon} from "../../ui/Icon";
import type {Lease} from "../../account/boundary";
import type {Entry} from "../../shared/sections";
import {messageKey,chatIntent,type ChatAction} from "../../shared/messages";
import {digest} from "../../shared/digest";

export function Messages({lease,cancel,path}:{lease:Lease;cancel:()=>void;path:string}) {
  const client=useHacklet();
  const {navigate,viewWebsite,state:router}=useRouter();
  const key=messageKey(path);
  const composing=key==="messages-compose",inbox=key==="messages",requests=key==="messages-requests";
  const [rows,set]=useState<readonly Entry[]>();
  const [error,fail]=useState("");
  const [attempt,retry]=useState(0);
  const [busy,wait]=useState(false);
  const [query,search]=useState(composing?chatIntent.get(lease)?.handle??"":"");
  const [filter,filterBy]=useState("");
  const [unread,onlyUnread]=useState(false);
  const [draft,type]=useState("");
  const [review,setReview]=useState<()=>Promise<void>>();
  const sending=useRef(false);
  const go=(url:string)=>navigate({url,sameDocument:true});
  useEffect(()=>{
    if(!key){set([]);return;}
    const store=feedStore<Entry>(client.context("primary"),"sections",{id:"chat-"+crypto.randomUUID(),key:lease.owner.slice(2)+"-"+key,persist:false});
    let active=true;

    function read(){
      const snap=store.getSnapshot();
      if (!active || lease.signal.aborted || !store.watch.get().bound || snap.status!=="ready" || (!snap.items.length&&!snap.complete)) return;

      set(snap.items.length?snap.items:[{id:"empty",title:key==="messages-requests"?"No message requests":"No messages yet"}]);
    }
    const stop=store.subscribe(read);
    read();
    return ()=>{active=false;stop();store.close();};
  },[lease,client,attempt,key]);
  const act=async(kind:ChatAction["kind"],id?:string,text?:string)=>{
    if(sending.current||lease.signal.aborted||!key)return;
    sending.current=true;wait(true);fail("");
    const ctx=client.context("primary"),generation=ctx.state.generation;
    const current=()=>!lease.signal.aborted&&ctx.state.generation===generation&&new URL(ctx.state.url??"https://x.com").pathname===path;
    let filled=false,cleared=false;
    const invoke=(receipt?:string)=>ctx.invoke<{blocked?:boolean}>("messageAction",{owner:lease.owner,path,kind,id,text,receipt},{deadlineMs:8000});
    try{
      if(kind==="send"||kind==="react"){
        const scope="dm:"+await digest(kind+"-"+path+"-"+(id??""));
        if(!current())return;
        const result=await client.actions.perform(lease.owner,scope,true,current,async receipt=>{
          const r=await invoke(receipt);
          if(kind==="send" && r.outcome!=="observed" && r.completedSteps===1 && current()){
            const cleanup=await ctx.invoke("messageAction",{owner:lease.owner,path,kind:"clear",text,receipt}).catch(()=>null);
            cleared=cleanup?.outcome==="observed" && cleanup.completedSteps===1 && !cleanup.noop;
            if(!cleared && r.outcome!=="failed")return "unknown";
            filled=true;
            return "reject";
          }
          if(r.value?.blocked || (r.outcome==="failed" && r.completedSteps===0))return "reject";
          return r.outcome==="observed"?"confirm":"unknown";
        },state=>state);
        if(result.state==="confirm"&&kind==="send")type("");
        if(result.state==="unknown")setReview(()=>result.checked);
        if(filled)fail(cleared?"Send failed. The X editor was cleared. Your draft is here.":"Send failed. Check the draft still in X’s editor.");
        else if(result.state!=="confirm")fail(result.state==="reject"?"X didn’t offer this action.":"Couldn’t verify this action. Check on X before trying again.");
      }else{
        const r=await invoke();
        if(r.value?.blocked||r.outcome!=="observed")fail("Couldn’t open this on X. Check the account and try again.");
      }
    }catch{fail("Couldn’t confirm. Check on X before trying again.");}
    finally{sending.current=false;wait(false);}
  };
  const unlock=()=>{if(!lease.signal.aborted && chatPage(router.contexts.primary.url)){beginUnlock();viewWebsite("primary");}};
  if(!rows && !composing)return <Skeleton retry={()=>{retry(n=>n+1);void client.context("primary").reload();}} label="Checking Messages"/>;
  const locked=rows?.some(row=>row.id==="locked");
  if(locked||(!composing&&!rows?.length))return <section className="unavailable">
    <Icon name="mail" size={40}/><h2>{locked?"Unlock Messages":"Check Messages on X"}</h2>
    <p>{locked?"Enter your passcode only on X.":"Open X to check whether your inbox needs a passcode."} Choose Done to return.</p>
    <button className="button primary" onClick={unlock}>Unlock on X</button>
    <button className="button secondary" onClick={()=>{set(undefined);retry(n=>n+1);client.context("primary").resync();}}>Check again</button>
    <button className="button secondary" onClick={cancel}>Cancel</button>
  </section>;
  const conversation=!inbox&&!requests&&!composing;
  const visible=inbox?rows?.filter(row=>(!unread||row.unread)&&(!filter||row.title.toLowerCase().includes(filter.toLowerCase()))):rows;
  const header=rows?.find(row=>row.id==="header");
  const slot=document.getElementById("conversation-title");
  return <>
    {conversation && slot && header && createPortal(<>{header.avatars?.[0]&&<img className="portrait" src={header.avatars[0]} alt="" referrerPolicy="no-referrer"/>}{header.title}</>,slot)}
    {inbox&&<div className="chat-tools">
      <input className="search-pill" type="search" aria-label="Search conversations" placeholder="Search" value={filter} onChange={e=>filterBy(e.target.value)}/>
      <button className="button secondary" aria-pressed={unread} onClick={()=>onlyUnread(!unread)}>{unread?"Unread":"All"}</button>
      <button onClick={()=>go("/i/chat/requests")}>Message requests</button>
      <button className="fab" aria-label="New message" onClick={()=>{chatIntent.delete(lease);go("/i/chat/compose");}}><Icon name="chat"/><span>+</span></button></div>}
    {composing&&<div className="search-entry"><input aria-label="Find a recipient" placeholder="Search people" value={query} maxLength={70} onChange={e=>search(e.target.value)}/>
      <button className="row" disabled={!query.trim()||busy} onClick={()=>void act("search",undefined,query.trim())}>Search</button></div>}
    <div className="feed" aria-label={conversation?"Conversation":"Conversations"}>
      {inbox&&visible?.length===0&&<p className="notice">No matching conversations</p>}
      {visible?.map(row=>row.id==="header"?null:row.id==="empty"?<p className="notice" key={row.id}>{row.title}</p>:conversation?
        <div key={row.id}>{row.detail&&<time className="chat-time">{row.detail}</time>}
          <div role="group" aria-label="Message bubble" className={"chat-bubble"+(row.mine?" mine":"")}>
          {row.title}{row.canReact&&<button aria-label="Like message" disabled={busy||row.enabled} onClick={()=>void act("react",row.id)}><Icon name="like" size={18}/></button>}
        </div></div>:<button className="row chat-row" key={row.id} aria-label={composing?"Choose recipient":"Open conversation"} aria-describedby={"chat-"+row.id} disabled={busy} onClick={()=>!composing&&row.path?go(row.path):void act(composing?"choose":"open",row.id,row.title)}>
          {row.avatars?.[0]&&<img alt="" width={56} height={56} style={{borderRadius:"50%"}} referrerPolicy="no-referrer" src={row.avatars[0]}/>}
          <span id={"chat-"+row.id}><time style={{float:"right",color:"var(--ink-2)"}}>{row.time}</time><strong>{row.title}{row.verified&&<Icon name="verified" size={16}/>}</strong><small>{row.detail}</small></span>{row.unread&&<span aria-label="Unread"><Icon name="dot" size={14}/></span>}</button>)}
    </div>
    {conversation&&<>{chatIntent.get(lease)?.url&&<button className="row" onClick={()=>{type(chatIntent.get(lease)!.url!);chatIntent.delete(lease);}}>Insert shared post link</button>}
      <div className="chat-compose"><textarea rows={1} value={draft} disabled={busy} aria-label="Message" placeholder="Write a message" maxLength={4000} onChange={e=>type(e.target.value)}/>
      <button className="button primary" disabled={busy||!draft.trim()||rows?.some(row=>row.id==="header")} onClick={()=>void act("send",undefined,draft)}>Send</button></div></>}
    {error&&<p role="alert">{error}</p>}
    {review&&<button className="row" disabled={busy} onClick={async()=>{
      try{await review();setReview(undefined);fail("Dismissed. Nothing was sent again.");}
      catch{fail("Couldn’t dismiss this action. Try again.");}
    }}>Dismiss unconfirmed action</button>}
    {!conversation&&<button className="row" onClick={unlock}>Open Chat on X <WebsiteCue/></button>}
  </>;
}
