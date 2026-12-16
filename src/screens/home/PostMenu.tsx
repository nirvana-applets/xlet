import {chatIntent} from "../../shared/messages";
import {AccountActions,OptionEditors} from "../profile/AccountActions";
import {PrivateRow} from "../../ai/Ask";
import type {PostEvents} from "../../ui/PostCell";
import { setTarget } from "../../write/compose";
import { useRef, useContext, useEffect, useState } from "react";
import { RecoveryContext } from "../settings/Recovery";
import { useHacklet, useRouter } from "hacklet/sdk/react";
import type { Post } from "../../shared/post";
import { Panel } from "../../sheets/Panel";
import { Icon } from "../../ui/Icon";
import { useToast } from "../../ui/feedback";
import { useAccount } from "../../account/Account";
import type { Toggle } from "./useEngagement";

export type Menu={post:Post;related?:readonly Post[];events?:PostEvents;kind:"repost"|"share"|"more"};
export function PostMenu({menu,change,toggle,file}:{file:(p:Post)=>void;menu:Menu;change:(menu?:Menu)=>void;toggle:(post:Post,action:Toggle,event:Event)=>void}) {
  const {kind,post}=menu;
  const client=useHacklet();
  const {navigate,viewWebsite}=useRouter();
  const handoff=useRef(false);
  const {show}=useToast();
  const {lease}=useAccount();
  const own=lease?.handle===post.author.handle.toLowerCase();
  const journal=useContext(RecoveryContext)!;
  const [options,setOptions]=useState<string[]>();
  const [attempt,retry]=useState(0);
  const [recipient,search]=useState("");
  const [confirm,ask]=useState("");
  const [busy,setBusy]=useState(false);
  const [unknown,setUnknown]=useState(false);
  useEffect(()=>{
    if (kind!=="more" || !lease) return;
    const ctx=client.context("primary");
    const args={owner:lease.owner,target:post.id,handle:post.author.handle};
    let live=true;
    const timeout=setTimeout(()=>{if(live)setOptions([]);},10000);
    const closeSite=()=>ctx.invoke("closeOptions",args).catch(()=>{});
    const task=(async()=>{
      if(ctx.state.url?.endsWith("/status/"+post.id)){
        await ctx.wait({target:{css:'article a[href$="/status/'+post.id+'"]'},state:"attached"},4500);
      }
      if(!live || lease.signal.aborted)return [];
      return ctx.invoke<{blocked?:boolean;row?:boolean;button?:boolean}>("openOptions",args).then(async result=>{
      if (result.value?.blocked) {client.debug("options.missing",{row:!!result.value.row,button:!!result.value.button});return [];}
      if (result.outcome!=="observed" || lease.signal.aborted) return [];
      return (await ctx.invoke<string[]>("optionList",args)).value??[];
    });
    })().catch(()=>[]);
    void task.then(async list=>{
      clearTimeout(timeout);
      if(!own && !list.some(key=>["follow","unfollow","block","unblock","mute","unmute","report"].includes(key)))list=[];
      if (!list.length) await closeSite();
      if (live) setOptions(list);
    });
    return ()=>{live=false;clearTimeout(timeout);void task.then(list=>list.length&&!handoff.current?closeSite():undefined);};
  },[kind,own,lease,post.id,post.author.handle,client,attempt]);
  const url="https://x.com/"+post.author.handle+"/status/"+post.id;
  const close=()=>{if (!busy) change();};
  const compose=(action:"quote")=>{
    if (!lease) return;
    setTarget(lease,action,post);close();navigate({screen:"compose",skipGuard:true});
  };
  const share=async()=>{
    try { await client.share({url}); close(); } catch { show({text:"Couldn’t share this post"}); }
  };
  const copy=async()=>{
    try { await navigator.clipboard.writeText(url); close(); show({text:"Link copied"}); }
    catch { show({text:"Couldn’t copy link"}); }
  };
  const title={repost:"Repost",share:"Share post",more:"Post options"}[kind];
  return <Panel kind="sheet" title={title} close={close}>

    {kind==="repost" && <>
      <button className="row" onClick={e=>{close();toggle(post,"repost",e.nativeEvent);}}><Icon name="repost"/>
        {post.actions?.repost==="on"?"Undo repost":"Repost"}</button>
      <button className="row" onClick={()=>compose("quote")}><Icon name="plus"/>Quote</button>
    </>}
    {kind==="share" && <div className="share-body">
      <input className="search-pill" type="search" aria-label="Find a recipient" placeholder="Search messages" maxLength={70} value={recipient} onChange={e=>search(e.target.value)}/>
      {lease&&<button className="row" onClick={()=>{chatIntent.set(lease,{url,handle:recipient.trim()});close();navigate({url:"/i/chat/compose",sameDocument:true,skipGuard:true});}}><Icon name="mail"/>{recipient.trim()?"Find recipient in Messages":"Send via Direct Message"}</button>}

      {menu.events&&<PrivateRow post={post} events={menu.events} related={menu.related??[post]}/>}
      <div className="share-tools">
      {!post.ad&&<button className="row" onClick={()=>{close();file(post);}}><Icon name="bookmark"/>File in Keep</button>}
      <button className="row" onClick={copy}><Icon name="copy"/>Copy link</button>
      <button className="row" onClick={share}><Icon name="share"/>Share via…</button>
      <button className="row" disabled={post.actions?.bookmark==="pending"} onClick={e=>{close();toggle(post,"bookmark",e.nativeEvent);}}>
        <Icon name="bookmark"/>{post.actions?.bookmark==="on"?"Remove Bookmark":post.actions?.bookmark==="unknown"?"Check Bookmark":"Bookmark"}</button>
      </div>
    </div>}
    {kind==="more" && <>

      {!options && <p role="status">{own?"Loading post actions…":"Loading account actions…"}</p>}
      {options && !options.length && <button className="row" onClick={()=>{setOptions(undefined);retry(n=>n+1);}}>
        <Icon name="alert"/>Couldn’t load {own?"post":"account"} actions · Retry
      </button>}
      {!own&&lease&&options?.includes("dismissPost")&&<button className="row" onClick={async()=>{
        const result=await client.context("primary").invoke<string[]>("optionList",{owner:lease.owner,target:post.id}).catch(()=>null);
        if(lease.signal.aborted||!result?.value?.includes("dismissPost"))return;
        // Leave the site menu open so X can present its own immediate Undo.
        handoff.current=true;
        close();
        viewWebsite("primary");
      }}><Icon name="eye-off"/>Not interested in this post</button>}
      {lease&&options&&<OptionEditors lease={lease} scope={post.id} options={options} close={close}/>}
      {!own && lease && options && <AccountActions lease={lease} handle={post.author.handle} scope={post.id} options={options} close={close}/>}
      <button className="row" onClick={()=>{close();navigate({url:"/"+post.author.handle+"/status/"+post.id+"/quotes",sameDocument:true,skipGuard:true});}}><Icon name="chart"/>View post engagements</button>

      <button className="row" onClick={()=>{close();navigate({url:"/"+post.author.handle+"/status/"+post.id+"/hidden",sameDocument:true,skipGuard:true});}}><Icon name="eye-off"/>View hidden replies</button>
      {confirm ? <Panel kind="dialog" title="Confirm post action" close={()=>{if(!busy)ask("");}}>
        <h2>{confirm==="delete"?"Delete this post?":confirm==="pin"?"Pin to your profile?":"Unpin from your profile?"}</h2>
        <p>{confirm==="delete"?"This can’t be undone.":"This changes the post shown at the top of your profile."}</p>
        <button className="button secondary" disabled={busy} onClick={()=>ask("")}>Cancel</button>
        <button className={confirm==="delete"?"button danger":"button primary"} disabled={busy || unknown} onClick={async e=>{
          if (!lease || busy) return;
          setBusy(true);
          try {
            const result=await journal.submit(e.nativeEvent,lease,{action:confirm,target:post.id,desired:{[confirm]:true}});
            if (lease.signal.aborted) return;
            if (result==="observed") {change();show({text:confirm==="delete"?"Post deleted":confirm==="pin"?"Post pinned":"Post unpinned"});}
            else if (result==="unknown") setUnknown(true);
            else show({text:"Couldn’t update this post"});
          } catch {
            if (!lease.signal.aborted) setUnknown(true);
          } finally { setBusy(false); }
        }}>{busy?"Updating…":confirm==="delete"?"Delete":confirm==="pin"?"Pin":"Unpin"}</button>
        {unknown && <p role="alert">Couldn’t confirm. Check Unconfirmed actions in Settings.</p>}
      </Panel> : own ? [["delete","Delete"],options?.includes("unpin")?["unpin","Unpin from profile"]:["pin","Pin to your profile"]]
        .filter(([key])=>options?.includes(key)).map(([key,label])=>
          <button className="row" style={key==="delete"?{color:"var(--danger-text)"}:undefined} key={key} onClick={()=>ask(key)}><Icon name={key==="delete"?"trash":"pin"}/>{label}</button>)
        : <button className="row" onClick={()=>{close();navigate({url:"/"+post.author.handle,sameDocument:true,skipGuard:true});}}><Icon name="person"/>View profile</button>}
    </>}

  </Panel>;
}
