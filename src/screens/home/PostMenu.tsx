import { setTarget } from "../../write/compose";
import { useContext, useEffect, useState } from "react";
import { RecoveryContext } from "../settings/Recovery";
import { useHacklet, useRouter } from "hacklet/sdk/react";
import type { Post } from "../../shared/post";
import { Panel } from "../../sheets/Panel";
import { Icon } from "../../ui/Icon";
import { useToast } from "../../ui/feedback";
import { useAccount } from "../../account/Account";
import type { Toggle } from "./useEngagement";

export type Menu={post:Post;kind:"repost"|"share"|"more"|"quote"|"reply"};
export function PostMenu({menu,change,toggle,file}:{file:(p:Post)=>void;menu:Menu;change:(menu?:Menu)=>void;toggle:(post:Post,action:Toggle,event:Event)=>void}) {
  const {kind,post}=menu;
  const client=useHacklet();
  const {navigate}=useRouter();
  const {show}=useToast();
  const {lease}=useAccount();
  const own=lease?.owner==="x_handle_"+post.author.handle.toLowerCase();
  const journal=useContext(RecoveryContext)!;
  const [options,setOptions]=useState<string[]>();
  const [confirm,ask]=useState("");
  const [busy,setBusy]=useState(false);
  const [moderation,preview]=useState("");
  async function prepare(action:string) {
    if (!lease || busy) return;
    setBusy(true);
    preview("Checking X…");
    try {
      const result=await client.context("primary").invoke<{blocked?:boolean}>("prepareModeration",
        {owner:lease.owner,target:post.id,action});
      preview(result.outcome==="observed" && !result.value?.blocked?
        ("Block @"+post.author.handle+"?")+" Nothing has been submitted. Completing this action is unavailable here.":
        "Couldn’t open this option on X.");
    } catch {preview("Couldn’t open this option on X.");}
    finally {setBusy(false);}
  }
  const [unknown,setUnknown]=useState(false);
  useEffect(()=>{
    if (kind!=="more" || !lease) return;
    const ctx=client.context("primary");
    const args={owner:lease.owner,target:post.id,handle:post.author.handle};
    let live=true;
    const closeSite=()=>ctx.invoke("closeOptions",args).catch(()=>{});
    const task=ctx.invoke("openOptions",args).then(async result=>{
      if (result.outcome!=="observed" || lease.signal.aborted) return [];
      return (await ctx.invoke<string[]>("optionList",args)).value??[];
    }).catch(()=>[]);
    void task.then(list=>{if (live) setOptions(list);});
    return ()=>{live=false;void task.then(closeSite);};
  },[kind,lease,post.id,post.author.handle,client]);
  const url="https://x.com/"+post.author.handle+"/status/"+post.id;
  const close=()=>{if (!busy) change();};
  const compose=(action:"reply"|"quote")=>{
    if (!lease) return;
    setTarget(lease,action,post);close();navigate({screen:"compose",skipGuard:true});
  };
  const share=async()=>{
    try { await client.share({url}); close(); } catch { show({text:"Couldn’t share this post"}); }
  };
  const copy=async()=>{
    try { await navigator.clipboard.writeText(url); close(); show({text:"Link copied"}); }
    catch { await share(); }
  };
  const title={repost:"Repost",share:"Share post",more:"Post options",quote:"Quote",reply:"Reply"}[kind];
  return <Panel kind="sheet" title={title} close={close}>
    <div className="grabber"/>
    {kind==="repost" && <>
      <button className="row" onClick={e=>{close();toggle(post,"repost",e.nativeEvent);}}><Icon name="repost"/>
        {post.actions?.repost==="on"?"Undo repost":"Repost"}</button>
      <button className="row" onClick={()=>compose("quote")}><Icon name="plus"/>Quote</button>
    </>}
    {kind==="share" && <>
      <h2>Share post</h2>
      {!post.ad&&<button className="row" onClick={()=>{close();file(post);}}><Icon name="bookmark"/>File in Keep</button>}
      <button className="row" onClick={copy}><Icon name="copy"/>Copy link</button>
      <button className="row" onClick={share}><Icon name="share"/>Share via…</button>
      <button className="row" onClick={()=>{close();navigate({screen:"gap",params:{label:"Send via Messages"}});}}><Icon name="mail"/>Send via Messages</button>
      <button className="row" disabled={post.actions?.bookmark==="pending"} onClick={e=>{close();toggle(post,"bookmark",e.nativeEvent);}}>
        <Icon name="bookmark"/>{post.actions?.bookmark==="on"?"Remove Bookmark":post.actions?.bookmark==="unknown"?"Check Bookmark":"Bookmark"}</button>
    </>}
    {kind==="more" && <>
      <h2>Post options</h2>
      <button className="row" onClick={()=>change({post,kind:"share"})}><Icon name="share"/>Share post</button>
      {!options && <p role="status">Checking available actions…</p>}
      {moderation ? <p role="status">{moderation}</p> : confirm ? <>
        <h2>{confirm==="delete"?"Delete this post?":confirm==="pin"?"Pin to your profile?":"Unpin from your profile?"}</h2>
        <p>{confirm==="delete"?"This can’t be undone.":"This changes the post shown at the top of your profile."}</p>
        <button className="button primary" disabled={busy || unknown} onClick={async e=>{
          if (!lease || busy) return;
          setBusy(true);
          const result=await journal.submit(e.nativeEvent,lease,{action:confirm,target:post.id,desired:{[confirm]:true}});
          if (lease.signal.aborted) return;
          setBusy(false);
          if (result==="observed") {change();show({text:confirm==="delete"?"Post deleted":confirm==="pin"?"Post pinned":"Post unpinned"});}
          else if (result==="unknown") setUnknown(true);
          else show({text:"Couldn’t update this post"});
        }}>{busy?"Updating…":confirm==="delete"?"Delete":confirm==="pin"?"Pin":"Unpin"}</button>
        {unknown && <p role="alert">Couldn’t confirm. Check Unconfirmed actions in Settings.</p>}
      </> : (own?[[ "delete","Delete"],options?.includes("unpin")?["unpin","Unpin from profile"]:["pin","Pin to your profile"],
        ["premium","Highlight"],["reply-settings","Change who can reply"],["analytics","View analytics"]]:
        [["feedback","Not interested in this post"],["follow","Follow @"+post.author.handle],["list","Add to Lists"],
          ["mute","Mute @"+post.author.handle],["block","Block @"+post.author.handle],["report","Report post"]]).map(([key,label])=>{
        const enabled=(own || key==="block") && !!options?.includes(key);
        return <button className="row" key={key} disabled={!enabled} onClick={()=>own?ask(key):void prepare(key)}><span>{label}
          {!enabled && <small>{options?.includes(key)?"Available on X, not supported here yet":"Not available in this app yet"}</small>}</span></button>;
      })}
    </>}
    {(kind==="quote" || kind==="reply") && <>
      <h2>{title}</h2>
      <div className="qc"><b>{post.author.name}</b> @{post.author.handle}<p className="tx">{post.text}</p></div>
      <button className="button primary" onClick={()=>compose(kind)}>{title}</button>
    </>}
    <button className="button secondary" onClick={close}>Cancel</button>
  </Panel>;
}
