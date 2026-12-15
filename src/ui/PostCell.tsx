import {PrivateRow} from "../ai/Ask";
import {useLongPress} from "hacklet/sdk/react";
import {Tile} from "../screens/media/Tile";
import { PostText } from "./PostText";
import "./posts.css";
import { memo, useState } from "react";
import { imageUrl, type Post, type Action, type Quoted } from "../shared/post";
import { Icon } from "./Icon";

const actions: Action[] = ["reply","repost","like","views","bookmark","share"];
const shortDate=new Intl.DateTimeFormat('en',{month:'short',day:'numeric'});
const postDate=new Intl.DateTimeFormat("en",{timeStyle:"short",dateStyle:"medium"});
const compact = new Intl.NumberFormat("en",{notation:"compact",maximumFractionDigits:1});
export type PostEvents = {
  open(post:Quoted):void; profile(handle:string):void; media(post:Quoted,index:number,download?:boolean):void;
  own?:string; file?(post:Post):void; link(url:string):void; menu(post:Post):void; action(post:Post,name:Action,check:boolean,event:Event):void;
};
function ActionRow({post,events}:{post:Post;events:PostEvents}) {
  const hold=useLongPress(()=>events.file?.(post));
  return <><div className="actions">{actions.map(name => {
    const state = post.actions?.[name] ?? "off";
    const count = post.counts?.[name];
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
  return <div className={"md mg m"+media.length}>{media.map((m,index)=>
    <Tile key={m.poster+index} post={post} index={index} events={events}/>)}</div>;
}
export const PostCell = memo(function PostCell({post,events,focal=false,related}:{post:Post;events:PostEvents;focal?:boolean;related?:readonly Post[]}) {
  const age=(Date.now()-(post.created??0))/60000;
  const time=post.created ? age<1?"now":age<60?Math.floor(age)+"m":age<1440?Math.floor(age/60)+"h":shortDate.format(post.created) : post.time;
  const {author,quote,card} = post;
  const avatar = imageUrl(author.avatar);
  const link = card && /^https?:\/\/[^\s]+$/i.test(card.url) && URL.canParse(card.url) ? new URL(card.url) : null;
  return <article className={"post"+(focal ? " focal" : "")} onClick={e=>{
    if(!focal && !(e.target as Element).closest("button,a,input,video,details,[role=button]")) events.open(post);
  }}>
    <button className="icon-button" aria-label={"Profile of "+author.name} onClick={() => events.profile(author.handle)}>
      {avatar ? <img decoding="async" className="portrait" referrerPolicy="no-referrer" loading="lazy" src={avatar} alt=""/> : <Icon name="person"/>}
    </button>
    <div className="ccol">
      {post.pinned && <div className="ctx"><Icon name="pin" size={16}/>Pinned</div>}
      {post.repostedBy && <div className="ctx"><Icon name="repost" size={16}/>{post.repostedBy} reposted</div>}
      <div className="hd"><button className="identity" onClick={() => events.profile(author.handle)}>
        <span className="nm">{author.name}</span>
        {author.badge && <span aria-label="Verified" className={author.badge}><Icon name="verified" size={18}/></span>}
        <span className="hn">@{author.handle}</span></button>
        {!focal && time && <small><button aria-label="Open post" onClick={()=>events.open(post)}>{time}</button></small>}{post.ad && <strong>Ad</strong>}
        <button aria-label="More" className="icon-button" onClick={() => events.menu(post)}><Icon name="more-h" size={18}/></button>
      </div>
      <PostText post={post} events={events} focal={focal}/>
      <MediaGrid post={post} events={events}/>
      {post.poll && <div className="poll">{post.poll.map((o,i) => <div key={i} className="opt">
        <div className="bar" style={{width:Math.min(100,Math.max(0,o.percent ?? 0))+"%"}}/>
        <span>{o.label}{o.selected && " ✓"}</span>{o.percent != null && <span className="pc">{o.percent}%</span>}</div>)}</div>}
      {card && link && !link.username && !link.password && <button className="lc" onClick={() => events.link(link.href)}>
        {imageUrl(card.image) && <img decoding="async" src={imageUrl(card.image)} alt="" loading="lazy" referrerPolicy="no-referrer"/>}
        {card.title}<small>{link.hostname}</small></button>}
      {quote && <section className="qc"><button onClick={() => events.open(quote)}><b>{quote.author.name}</b> @{quote.author.handle}
        <span className="tx">{quote.text}</span></button><MediaGrid post={quote} events={events}/></section>}
      {post.note && <details className="cnote"><summary className="cn-h">Community Notes</summary><div className="cn-b">{post.note}</div></details>}
      {focal && post.created && <div className="meta">{postDate.format(post.created)}
        {post.counts?.views!=null && <> · <b>{post.counts.views.toLocaleString()}</b> Views</>}</div>}
      {focal&&<div className="activity-links">
        {Object.entries({quotes:"Quotes",retweets:"Reposts",...(events.own===post.author.handle.toLowerCase()?{likes:"Likes"}:{}),hidden:"Hidden replies",...(post.edited?{history:"Last edited"}:{})}).map(([kind,label])=>
          <button key={kind} onClick={()=>events.link("/"+post.author.handle+"/status/"+post.id+"/"+kind)}>{label}</button>)}
      </div>}
      <ActionRow post={post} events={events}/>{focal&&<PrivateRow post={post} events={events} related={related??[]}/>}
    </div>
  </article>;
});
