import {useAccount} from "../account/Account";
import {FollowButton} from "../screens/profile/UserRow";
import {useHacklet} from "hacklet/sdk/react";
import {useEffect} from "react";
import type {ComponentProps} from "react";
import {useLongPress} from "hacklet/sdk/react";
import {Tile} from "../screens/media/Tile";
import { PostText } from "./PostText";
import "./posts.css";
import { memo, useState } from "react";
import { imageUrl, type Post, type Action, type Quoted } from "../shared/post";
import { Icon } from "./Icon";

const actions: Action[] = ["reply","repost","like","views","bookmark","share"];
const shortDate=new Intl.DateTimeFormat('en',{month:'short',day:'numeric'});
const postDate=new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"2-digit"});
const postClock=new Intl.DateTimeFormat("en-US",{timeStyle:"short"});
const compact = new Intl.NumberFormat("en",{notation:"compact",maximumFractionDigits:1});
export type PostEvents = {
  open(post:Quoted):void; profile(handle:string):void; media(post:Quoted,index:number,download?:boolean):void;
  own?:string; ask?(post:Post):void; file?(post:Post):void; link(url:string):void; menu(post:Post,related?:readonly Post[]):void; action(post:Post,name:Action,check:boolean,event:Event):void;
};
export function ActionRow({post,events,focal}:{post:Post;events:PostEvents;focal:boolean}) {
  const hold=useLongPress(()=>events.file?.(post));
  return <><div className="actions">{actions.map(name => {
    const state = post.actions?.[name] ?? "off";
    const count = !focal && name==="bookmark"?undefined:post.counts?.[name] || undefined;
    if(focal && name==="views")return null;
    if(name==="views")return <span key={name} className="view-count" aria-label={count==null?"Views unavailable":count+" views"}><Icon name="views" size={18}/>{count==null?null:compact.format(count)}</span>;
    const check = state === "unknown";
    const label = check ? "Check " + name : state === "on" ? "Undo " + name : name;
    return <button {...(name==="bookmark"?hold:{})} key={name} className={name+" "+state} aria-label={label+(count == null ? "" : ", "+count)+", "+state}
      aria-busy={state === "pending"} disabled={state === "pending"} onClick={e => events.action(post,name,check,e.nativeEvent)}>
      <Icon name={name} size={18} filled={state==="on" || (state==="pending" && post.pendingOn===name)}/>{check ? "Check" : count == null ? null : compact.format(count)}
    </button>;
  })}</div>
    {post.failed?.map(name=><div key={name} role="alert">
      Couldn’t {post.actions?.[name]==="on"?"undo ":""}{name} this post.{" "}
      <button className="lk" onClick={e=>events.action(post,name,false,e.nativeEvent)}>Retry</button>
    </div>)}</>;
}
function MediaGrid({post,events}:{post:Quoted;events:PostEvents}) {
  const [show,set] = useState(false);
  if (!post.media?.length) return null;
  if (post.sensitive && !show) return <button className="row qc" onClick={() => set(true)}><Icon name="eye-off"/>Sensitive media · Show</button>;
  const media = post.media.slice(0,4);
  return <div style={media.length===1?{aspectRatio:media[0].ratio??1.6}:undefined} className={"md mg m"+media.length}>{media.map((m,index)=>
    <Tile key={m.poster+index} post={post} index={index} events={events}/>)}</div>;
}
function Tap({className="",...props}:ComponentProps<"button">) {
  return <button className={"tap "+className} {...props}/>;
}
function Byline({author}:{author:Post["author"]}) {
  return <><span className="nm">{author.name}</span>
    {author.badge&&<span aria-label="Verified" className={author.badge}><Icon name="verified" size={16}/></span>}
    <span className="hn">@{author.handle}</span></>;
}
function QuoteCard({quote,events}:{quote:Quoted;events:PostEvents}) {
  return <section className="qc"><button onClick={()=>events.open(quote)}>
    <span className="hd">{quote.author.avatar&&<img width={20} height={20} alt="" referrerPolicy="no-referrer" src={imageUrl(quote.author.avatar)}/>}
      <Byline author={quote.author}/></span>
    <span className="tx">{quote.text}</span></button><MediaGrid post={quote} events={events}/></section>;
}
type CellProps={threadLine?:boolean;post:Post;events:PostEvents;focal?:boolean;related?:readonly Post[]};
export const PostCell=memo(function PostCell(props:CellProps) {
  return props.focal?<FocalPost {...props}/>:<PostContent {...props}/>;
});
export function DetailFollow({handle}:{handle:string}){
  const {lease}=useAccount(),client=useHacklet();
  const [available,set]=useState(false);
  useEffect(()=>{
    if(!lease||lease.handle===handle.toLowerCase())return;
    let live=true;
    const ctx=client.context("primary");
    const read=async()=>{
      const result=await ctx.invoke<{fields:{follow:boolean}}>("relationshipRead",{owner:lease.owner,target:handle.toLowerCase(),desired:{follow:true}}).catch(()=>null);
      if(live&&!lease.signal.aborted)set(result?.value?.fields.follow===false);
    };
    const timers=[650,2400].map(delay=>setTimeout(read,delay));
    return ()=>{live=false;timers.forEach(clearTimeout);};
  },[client,lease,handle]);
  return lease&&available?<FollowButton lease={lease} handle={handle} following={false}/>:null;
}
function FocalPost(props:CellProps) {
  return <PostContent {...props} focal/>;
}
function PostContent({post,events,focal=false,related,threadLine}:CellProps) {
  const age=(Date.now()-(post.created??0))/60000;
  const time=post.created ? age<1?"now":age<60?Math.floor(age)+"m":age<1440?Math.floor(age/60)+"h":shortDate.format(post.created) : post.time;
  const {author,quote,card} = post;
  const avatar = imageUrl(author.avatar);
  const link = card && /^https?:\/\/[^\s]+$/i.test(card.url) && URL.canParse(card.url) ? new URL(card.url) : null;
  return <article className={"post"+(focal ? " focal" : "")+(threadLine?" thread-line":"")} onClick={e=>{
    if(!focal && !(e.target as Element).closest("button,a,input,video,details,[role=button]")) events.open(post);
  }}>
    <button className="icon-button" aria-label={"Profile of "+author.name} onClick={() => events.profile(author.handle)}>
      {avatar ? <img decoding="async" className="portrait" referrerPolicy="no-referrer" loading="lazy" src={avatar} alt=""/> : <Icon name="person"/>}
    </button>
    <div className="ccol">
      {post.pinned && <div className="ctx"><Icon name="pin" size={16}/>Pinned</div>}
      {post.repostedBy && <div className="ctx"><Icon name="repost" size={16}/>{post.repostedBy} reposted</div>}
      <div className="hd"><button className="identity" onClick={() => events.profile(author.handle)}>
        <Byline author={author}/></button>
        {!focal && time && <Tap className="age" aria-label="Open post" onClick={()=>events.open(post)}>· {time}</Tap>}
        {post.ad && <strong className="adline">Ad</strong>}
        {focal&&!post.ad&&<DetailFollow key={post.id} handle={author.handle}/>}
        {events.ask&&!post.ad&&<Tap aria-label="Ask about post" className="ask-post" onClick={()=>events.ask?.(post)}><Icon name="assistant" size={18}/></Tap>}
        <Tap aria-label="More" className="more" onClick={()=>events.menu(post,related)}><Icon name="more-v" size={21}/></Tap>
      </div>
      <PostText post={post} events={events} focal={focal}/>
      <MediaGrid post={post} events={events}/>
      {post.poll && <div className="poll">{post.poll.map((o,i) => <div key={i} className="opt">
        <div className="bar" style={{width:Math.min(100,Math.max(0,o.percent ?? 0))+"%"}}/>
        <span>{o.label}{o.selected && <Icon name="check" size={16}/>}</span>{o.percent != null && <span className="pc">{o.percent}%</span>}</div>)}</div>}
      {card && link && !link.username && !link.password && <button className="lc" aria-label={"Open card · "+link.hostname} onClick={() => events.link(link.href)}>
        {imageUrl(card.image) && <img decoding="async" src={imageUrl(card.image)} alt="" loading="lazy" referrerPolicy="no-referrer"/>}
        {card.title}<small>{link.hostname}</small></button>}
      {quote && <QuoteCard quote={quote} events={events}/>}
      {post.note && <details className="cnote"><summary className="cn-h">Community Notes</summary><div className="cn-b">{post.note}</div></details>}
      {focal && post.created && <div className="meta">{postClock.format(post.created)} · {postDate.format(post.created)}
        {post.counts?.views!=null && <> · <b>{compact.format(post.counts.views)}</b> Views</>}</div>}
      <ActionRow post={post} events={events} focal={focal}/>
      {focal&&<details className="engagement-links"><summary>Post engagements</summary><div className="activity-links">
        <button onClick={()=>events.link("/"+post.author.handle+"/status/"+post.id+"/retweets")}>Reposts</button>
        {events.own===post.author.handle.toLowerCase()&&<button onClick={()=>events.link("/"+post.author.handle+"/status/"+post.id+"/likes")}>Likes</button>}
        {post.edited&&<button onClick={()=>events.link("/"+post.author.handle+"/status/"+post.id+"/history")}>Last edited</button>}
        <button style={{marginInlineStart:"auto"}} onClick={()=>events.link("/"+post.author.handle+"/status/"+post.id+"/quotes")}>View quotes <Icon name="chev-right" size={16}/></button>
      </div></details>}
    </div>
  </article>;
}
