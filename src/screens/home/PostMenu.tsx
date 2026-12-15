import { useHacklet, useRouter } from "hacklet/sdk/react";
import type { Post } from "../../shared/post";
import { Panel } from "../../sheets/Panel";
import { Icon } from "../../ui/Icon";
import { useToast } from "../../ui/feedback";
import { useAccount } from "../../account/Account";
import type { Toggle } from "./useEngagement";

export type Menu={post:Post;kind:"repost"|"share"|"more"|"quote"|"reply"};
export function PostMenu({menu,change,toggle}:{menu:Menu;change:(menu?:Menu)=>void;toggle:(post:Post,action:Toggle,event:Event)=>void}) {
  const {kind,post}=menu;
  const client=useHacklet();
  const {navigate}=useRouter();
  const {show}=useToast();
  const {lease}=useAccount();
  const own=lease?.owner==="x_handle_"+post.author.handle.toLowerCase();
  const url="https://x.com/"+post.author.handle+"/status/"+post.id;
  const close=()=>change();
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
      <button className="row" onClick={()=>change({kind:"quote",post})}><Icon name="plus"/>Quote</button>
    </>}
    {kind==="share" && <>
      <h2>Share post</h2>
      <button className="row" onClick={copy}><Icon name="copy"/>Copy link</button>
      <button className="row" onClick={share}><Icon name="share"/>Share via…</button>
      <button className="row" onClick={()=>{close();navigate({screen:"gap",params:{label:"Send via Messages"}});}}><Icon name="mail"/>Send via Messages</button>
      <button className="row" disabled={post.actions?.bookmark==="pending"} onClick={e=>{close();toggle(post,"bookmark",e.nativeEvent);}}>
        <Icon name="bookmark"/>{post.actions?.bookmark==="on"?"Remove Bookmark":post.actions?.bookmark==="unknown"?"Check Bookmark":"Bookmark"}</button>
    </>}
    {kind==="more" && <>
      <h2>Post options</h2>
      <button className="row" onClick={()=>change({post,kind:"share"})}><Icon name="share"/>Share post</button>
      {(own?["Delete","Pin to your profile","Highlight","Change who can reply","View analytics"]:
        ["Not interested in this post","Follow @"+post.author.handle,"Add to Lists","Mute @"+post.author.handle,"Block @"+post.author.handle,"Report post"]).map(label=>
        <button className="row" key={label} disabled><span>{label}<small>Not available in this app yet</small></span></button>)}
    </>}
    {(kind==="quote" || kind==="reply") && <>
      <h2>{title}</h2>
      <div className="qc"><b>{post.author.name}</b> @{post.author.handle}<p className="tx">{post.text}</p></div>
      <p>Composing isn’t available yet.</p>
    </>}
    <button className="button secondary" onClick={close}>Cancel</button>
  </Panel>;
}
