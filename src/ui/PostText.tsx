import { useState } from "react";
import type { Post } from "../shared/post";
import type { PostEvents } from "./PostCell";

const entity=/(https?:\/\/[^\s<>]+|(?<![\w@])@[a-z0-9_]{1,15}\b|(?<![\p{L}\d_])[#$][\p{L}\d_]+)/giu;
export function PostText({post,events,focal}:{post:Post;events:PostEvents;focal:boolean}) {
  const [expanded,set]=useState(false);
  const shorten=!expanded && !focal && post.text.length>420;
  const parts=(shorten?post.text.slice(0,420)+"…":post.text).split(entity);
  return <div className="tx" dir="auto">
    {parts.map((part,i)=>{
      if (!part) return null;
      if (!(i%2)) return focal ? part : <button key={i} onClick={()=>events.open(post)}>{part}</button>;
      const url=/^[#$]/.test(part)?"/search?q="+encodeURIComponent(part):part;
      return <button key={i} className="lk" onClick={()=>{
        if (part.startsWith("@")) events.profile(part.slice(1));
        else if (URL.canParse(url,"https://x.com")) events.link(url);
      }}>{part}</button>;
    })}
    {(shorten || (!focal && post.truncated)) && <button className="showmore" onClick={()=>shorten?set(true):events.open(post)}> Show more</button>}
    {focal && post.truncated && <small>Full text not available</small>}
    {!post.text && !focal && <button className="lk" onClick={()=>events.open(post)}>Open post</button>}
  </div>;
}
