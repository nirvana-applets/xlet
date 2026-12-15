import {rememberPoster} from "../../cards";
import {useAccount} from "../../account/Account";
import {flushSync} from "react-dom";
import {useState,useEffect,useRef} from "react";
import {useLongPress} from "hacklet/sdk/react";
import {mediaImage,type Quoted} from "../../shared/post";
import type {PostEvents} from "../../ui/PostCell";
import {Icon} from "../../ui/Icon";
import {useQuiet} from "./Quiet";
import {Player} from "./Viewer";

const visibility=new Map<Element,(visible:boolean)=>void>();
let observer:IntersectionObserver|undefined;
function watch(node:Element,change:(visible:boolean)=>void) {
  observer??=new IntersectionObserver(entries=>{
    for(const entry of entries)visibility.get(entry.target)?.(entry.intersectionRatio>=.6);
  },{threshold:[0,.6]});
  visibility.set(node,change);observer.observe(node);
  return ()=>{observer?.unobserve(node);visibility.delete(node);};
}

export function Tile({post,index,events}:{post:Quoted;index:number;events:PostEvents}){
  const {lease}=useAccount();
  const item=post.media![index];
  const {prefs}=useQuiet();
  const [play,set]=useState(false);
  useEffect(()=>set(false),[prefs.mode,prefs.stopGif]);
  const [broken,fail]=useState(false);
  const [original,retryOriginal]=useState(false);
  const hold=useLongPress(()=>events.media(post,index,true));
  const video=item.kind!=="image";
  const auto=!!item.variants?.length && (item.kind==="gif"?!prefs.stopGif && prefs.mode!=="Off":prefs.mode==="Autoplay");
  const host=useRef<HTMLDivElement>(null);
  const [visible,show]=useState(false);
  useEffect(()=>{
    if(!auto||!host.current)return;
    return watch(host.current,show);
  },[auto]);
  const poster=broken?"Open media":<img decoding="async" loading="lazy" referrerPolicy="no-referrer" alt={item.alt}
    crossOrigin={!original && !index && !post.sensitive?"anonymous":undefined}
    onLoad={e=>{if(lease && !index && !original && !post.sensitive)rememberPoster(lease,post.id,e.currentTarget);}}
    src={original?item.poster:mediaImage(item.poster,"small")} onError={()=>original?fail(true):retryOriginal(true)}/>;
  if(video&&(auto||play))return <div className="ph" ref={host}>
    {auto&&!visible?poster:
    <Player key={post.id+item.poster} inline auto={auto} item={item} id={post.id}/>}
    <button className="expand" aria-label="Open player" onClick={()=>flushSync(()=>events.media(post,index))}><Icon name="expand" size={20}/></button></div>;
  return <button {...hold} className="ph" aria-label={video?(item.kind==="gif"?"Play GIF":"Play video"):item.alt||item.kind}
    onClick={()=>flushSync(()=>video?set(true):events.media(post,index))}>
    {poster}
    {video&&<><span className="play"><Icon name="play"/></span>
      <span className="dur">{item.kind==="gif"?"GIF":(prefs.mode==="Off"?"Video ":"")+(item.duration??"Play")}</span></>}
    {!video&&item.alt&&<span className="alt">ALT</span>}
  </button>;
}
