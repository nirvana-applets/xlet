import {WebsiteCue} from "./states";
import {useRouterActions} from "hacklet/sdk/react";
import { useState } from "react";
import type { Post } from "../shared/post";
import type { PostEvents } from "./PostCell";

const entity=/(https?:\/\/[^\s<>]+|(?<![\w@])@[a-z0-9_]{1,15}\b|(?<![\p{L}\d_])(?:#[\p{L}\d_]+|\$[a-z]{1,6}(?![\p{L}\d_])))/giu;
export function PostText({post,events,focal}:{post:Post;events:PostEvents;focal:boolean}) {
  const {viewWebsite}=useRouterActions();
  const [expanded,set]=useState(false);
  const shorten=!expanded && !focal && post.text.length>420;
  // Never turn the visible prefix of a link into a different destination.
  const boundary=shorten?Array.from(post.text.matchAll(entity)).find(match=>
    match.index<420&&match.index+match[0].length>420):undefined;
  const parts=(shorten?post.text.slice(0,boundary?.index??420):post.text).split(entity);
  return <div className="tx" dir="auto">
    {parts.map((part,i)=>{
      if (!part) return null;
      if (!(i%2)) return part;
      const url=/^[#$]/.test(part)?"/search?q="+encodeURIComponent(part):part;
      const external=URL.canParse(part) ? new URL(part) : null;
      const label=post.linkLabels?.[part]??
        (external?.hostname==="t.co"?external.host+external.pathname:external && part.length>44?(external.hostname+external.pathname).slice(0,40)+"…":part);
      return <a key={i} className="lk" href={part.startsWith("@")?"/"+part.slice(1):url} onClick={e=>{
        e.preventDefault();
        if (part.startsWith("@")) events.profile(part.slice(1));
        else if (URL.canParse(url,"https://x.com")) events.link(url);
      }}>{label}</a>;
    })}
    {shorten&&"…"}
    {(shorten || (!focal && post.truncated)) && <button className="showmore" onClick={()=>shorten?set(true):events.open(post)}> Show more</button>}
    {focal && post.truncated && <button className="lk" onClick={()=>viewWebsite("primary")}>Read on X <WebsiteCue/></button>}
    {!post.text && !post.ad && !focal && !post.media?.length && !post.quote && !post.card && <button className="lk" onClick={()=>events.open(post)}>Open post</button>}
  </div>;
}
