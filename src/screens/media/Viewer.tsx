import {useHacklet} from "hacklet/sdk/react";
import {useEffect,useRef,useState} from "react";
import {Panel} from "../../sheets/Panel";
import {Icon} from "../../ui/Icon";
import {imageUrl,mediaImage,videoUrl,type Quoted,type Media} from "../../shared/post";
import type {Lease} from "../../account/boundary";
import {SavePanel} from "./Save";
import "./media.css";

export function Player({item,inline=false,auto=false}:{item:Media;inline?:boolean;auto?:boolean}){
  const ref=useRef<HTMLVideoElement>(null);
  const [quality,choose]=useState(0),[failed,fail]=useState(false),[retry,reload]=useState(0);
  const position=useRef(0),rate=useRef(1);
  const url=videoUrl(item.variants?.[quality]?.url);
  useEffect(()=>{
    const node=ref.current;
    if(!node)return;
    const pause=()=>{if(document.hidden)node.pause();};
    const observer=auto?undefined:new IntersectionObserver(([e])=>{
      if(e.intersectionRatio<.6) node.pause();
      else if(auto&&!document.hidden)void node.play().catch(()=>{});
    },{threshold:[0,.6]});
    if(auto&&!document.hidden)void node.play().catch(()=>{});
    observer?.observe(node);document.addEventListener("visibilitychange",pause);
    return ()=>{observer?.disconnect();document.removeEventListener("visibilitychange",pause);node.pause();};
  },[url,auto,retry,failed]);
  if(!url)return <p role="status">No playable MP4 available</p>;
  if(failed)return <button onClick={()=>{fail(false);reload(n=>n+1);}}>Playback failed · Retry</button>;
  return <><video key={url+retry} ref={ref} playsInline preload={auto?"none":"metadata"} controls autoPlay={!auto} muted={inline||item.kind==="gif"} loop={item.kind==="gif"}
    src={url} poster={imageUrl(item.poster)} onError={()=>fail(true)} onLoadedMetadata={e=>{e.currentTarget.playbackRate=rate.current;if(position.current)e.currentTarget.currentTime=position.current;}}/>
    {!inline&&<div className="player-options">
      <select aria-label="Quality" value={quality} onChange={e=>{position.current=ref.current?.currentTime??0;choose(+e.target.value);}}>
        {item.variants?.map((v,i)=><option value={i} key={i}>{v.label}</option>)}</select>
      <select aria-label="Playback speed" defaultValue="1" onChange={e=>{rate.current=+e.target.value;if(ref.current)ref.current.playbackRate=rate.current;}}>
        {[.5,.75,1,1.25,1.5,2].map(v=><option key={v} value={v}>{v}×</option>)}</select>
    </div>}</>;
}
function Photo({item,move,close}:{item:Media;move:(by:number)=>void;close:()=>void}){
  const [failed,fail]=useState(false);
  const [scale,zoom]=useState(1);
  const [pan,offset]=useState([0,0]);
  const touch=useRef({x:0,y:0,d:0,z:1,last:0,px:0,py:0});
  const distance=(t:React.TouchList)=>Math.hypot(t[1].clientX-t[0].clientX,t[1].clientY-t[0].clientY);
  function toggle(){zoom(scale>1?1:2.5);offset([0,0]);}
  if(failed)return <button onClick={()=>fail(false)}>Photo unavailable · Retry</button>;
  return <button className="zoom" aria-label={item.alt||"Zoom photo"} onClick={e=>{if(!e.detail)toggle();}}
    onTouchStart={e=>{const t=e.touches;touch.current={x:t[0].clientX,y:t[0].clientY,d:t.length===2?distance(t):0,z:scale,last:touch.current.last,px:pan[0],py:pan[1]};}}
    onTouchMove={e=>{
      const t=e.touches,s=touch.current;
      if(t.length===2&&s.d){zoom(Math.min(5,Math.max(1,s.z*distance(t)/s.d)));offset([0,0]);}
      else if(t.length===1&&scale>1&&!s.d){
        const clamp=(v:number,size:number)=>Math.max(-size*(scale-1)/2,Math.min(size*(scale-1)/2,v));
        offset([clamp(s.px+t[0].clientX-s.x,innerWidth),clamp(s.py+t[0].clientY-s.y,innerHeight)]);
      }
    }} onTouchCancel={()=>{zoom(1);offset([0,0]);}}
    onTouchEnd={e=>{
      const s=touch.current;if(s.d||e.touches.length)return;
      const dx=e.changedTouches[0].clientX-s.x,dy=e.changedTouches[0].clientY-s.y;
      if(Math.hypot(dx,dy)<10){if(Date.now()-s.last<320)toggle();s.last=Date.now();}
      else if(scale===1&&Math.abs(dx)>Math.max(55,Math.abs(dy)))move(dx<0?1:-1);
      else if(scale===1&&dy>90&&dy>Math.abs(dx))close();
    }}><img decoding="async" loading="eager" width={window.innerWidth} height={window.innerHeight} draggable={false} style={{transform:"translate("+pan[0]+"px,"+pan[1]+"px) scale("+scale+")"}} onError={()=>fail(true)} alt={item.alt} src={mediaImage(item.poster,"large")} referrerPolicy="no-referrer"/></button>;
}
export type Selection={post:Quoted;index:number;download?:boolean};
export function Viewer({value,close,lease}:{value:Selection;close:()=>void;lease:Lease}){
  const {post}=value;
  const client=useHacklet();
  useEffect(()=>{
    const bars=(color:string)=>void client.shell.setBars({status:color,navigation:color,darkIcons:color==="#ffffff"}).catch(()=>{});
    bars("#000000");
    return ()=>{
      const theme=document.documentElement.dataset.theme;
      bars(theme==="light"?"#ffffff":theme==="dim"?"#15202b":"#000000");
    };
  },[client]);
  useEffect(()=>{
    for (const node of document.querySelectorAll<HTMLVideoElement>(".ph video")) node.pause();
  },[]);
  const items=post.media!;
  const [index,select]=useState(value.index),[save,set]=useState(!!value.download);
  const item=items[index];
  const move=(by:number)=>{select(Math.min(items.length-1,Math.max(0,index+by)));set(false);};
  return <Panel kind="viewer" title="Media" close={()=>save?set(false):close()}>
    <div className="viewer-head"><button aria-label="Close" onClick={close}><Icon name="close"/></button>
      <b>{index+1} / {items.length}</b><button aria-label="Download" onClick={()=>set(!save)}><Icon name="download"/></button></div>
    <div className="media-stage" key={index}>
      {item.kind==="image"?<Photo item={item} move={move} close={close}/>:<Player item={item}/>}
    </div>
    {save?<SavePanel key={index} lease={lease} post={post} index={index}/>:<div className="media-caption">
      <button disabled={!index} onClick={()=>move(-1)} aria-label="Previous"><Icon name="back"/></button>
      <span>@{post.author.handle}<small>{item.alt||post.text}</small></span>
      <button disabled={index===items.length-1} onClick={()=>move(1)} aria-label="Next" style={{transform:"rotate(180deg)"}}><Icon name="back"/></button>
    </div>}
  </Panel>;
}
