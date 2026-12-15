import {useState,useEffect} from "react";
import {useLongPress} from "hacklet/sdk/react";
import {imageUrl,type Quoted} from "../../shared/post";
import type {PostEvents} from "../../ui/PostCell";
import {Icon} from "../../ui/Icon";
import {useQuiet} from "./Quiet";
import {Player} from "./Viewer";

export function Tile({post,index,events}:{post:Quoted;index:number;events:PostEvents}){
  const item=post.media![index];
  const {prefs}=useQuiet();
  const [play,set]=useState(false);
  useEffect(()=>set(false),[prefs.mode,prefs.stopGif]);
  const [broken,fail]=useState(false);
  const hold=useLongPress(()=>events.media(post,index,true));
  const video=item.kind!=="image";
  const auto=!!item.variants?.length && (item.kind==="gif"?!prefs.stopGif && prefs.mode!=="Off":prefs.mode==="Autoplay");
  if(video&&(auto||play))return <div className="ph">
    <Player inline auto={auto} item={item}/>
    <button className="expand" aria-label="Open player" onClick={()=>events.media(post,index)}>⛶</button></div>;
  return <button {...hold} className="ph" aria-label={item.alt||item.kind}
    onClick={()=>video&&prefs.mode==="Off"&&item.variants?.length?set(true):events.media(post,index)}>
    {broken?"Open media":<img decoding="async" loading="lazy" referrerPolicy="no-referrer" alt={item.alt} src={imageUrl(item.poster)} onError={()=>fail(true)}/>}
    {video&&<><span className="play"><Icon name="play"/></span>
      <span className="dur">{item.kind==="gif"?"GIF":(prefs.mode==="Off"?"Video ":"")+(item.duration??"Play")}</span></>}
    {!video&&item.alt&&<span className="alt">ALT</span>}
  </button>;
}
