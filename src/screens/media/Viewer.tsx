import {restoreBars} from "../../ui/appearance";
import {resolveMedia} from "./resolve";
import {useAccount} from "../../account/Account";
import {useHacklet} from "hacklet/sdk/react";
import {useLayoutEffect,useEffect,useRef,useState} from "react";
import {Panel} from "../../sheets/Panel";
import {Icon} from "../../ui/Icon";
import {ActionRow,DetailFollow,type PostEvents} from "../../ui/PostCell";
import type {Post} from "../../shared/post";
import {imageUrl,mediaImage,videoUrl,type Quoted,type Media} from "../../shared/post";
import type {Lease} from "../../account/boundary";
import {SavePanel} from "./Save";
import "./media.css";

// Keep playback positions only for this account and the lifetime of the UI.
const playheads=new WeakMap<Lease,Map<string,number>>();
function positions(lease:Lease){
  if(!playheads.has(lease))playheads.set(lease,new Map());
  return playheads.get(lease)!;
}
export function Player({item,id,inline=false,auto=false}:{item:Media;id:string;inline?:boolean;auto?:boolean}){
  const {lease}=useAccount(),client=useHacklet();
  const [resolved,set]=useState<Media|null>();
  const [attempt,retry]=useState(0);
  const ready=item.variants?.length||item.hls;
  useEffect(()=>{
    if(ready||!lease||auto)return;
    let active=true;
    void resolveMedia(client,lease,id,item).then(media=>{if(active)set(media);},()=>{if(active)set(null);});
    return ()=>{active=false;};
  },[client,lease,id,item,ready,attempt,auto]);
  if(!ready&&!resolved)return resolved===null?<button className="playback-error" onClick={()=>{set(undefined);retry(n=>n+1);}}>Playback failed · Retry</button>:<p role="status">Loading video…</p>;
  return <Stream mediaKey={id+":"+item.poster} lease={lease} key={id+item.poster} item={ready?item:resolved!} inline={inline} auto={auto}/>;
}
function Stream({item,inline,auto,lease,mediaKey}:{lease:Lease|null;mediaKey:string;item:Media;inline:boolean;auto:boolean}){
  const ref=useRef<HTMLVideoElement>(null);
  const variants=item.variants??[];
  // Prefer a smaller stream for the muted timeline preview. The viewer
  // starts at the highest quality and keeps the manual quality menu.
  const [quality,choose]=useState(()=>auto ? Math.max(0,variants.findIndex(v=>v.bitrate>0 && v.bitrate<=1000000)) : 0);
  const [settings,show]=useState<"Quality"|"Playback speed">();
  const [failed,fail]=useState(false),[retry,reload]=useState(0);
  const [playing,play]=useState(false),[muted,mute]=useState(true);
  const [time,tick]=useState(0),[duration,length]=useState(0);
  const memory=lease&&item.kind==="video"?positions(lease):undefined;
  const position=useRef(memory?.get(mediaKey)??0),rate=useRef(1);
  function remember(node:HTMLVideoElement){
    if(!memory||lease?.signal.aborted||!node.readyState)return;
    memory.delete(mediaKey);
    if(!node.ended&&node.currentTime>0)memory.set(mediaKey,node.currentTime);
    if(memory.size>48)memory.delete(memory.keys().next().value!);
  }
  function restore(node:HTMLVideoElement){
    const saved=memory?.get(mediaKey);
    if(saved&&Number.isFinite(node.duration)&&saved<node.duration&&Math.abs(node.currentTime-saved)>.5)node.currentTime=saved;
  }
  const hls=videoUrl(item.hls,true);
  const url=videoUrl(variants[quality]?.url)??(hls && document.createElement("video").canPlayType("application/vnd.apple.mpegurl")?hls:undefined);
  useLayoutEffect(()=>{
    const node=ref.current;
    if(!node)return;
    let visible=true,resume=false;
    const sync=()=>{
      if(document.hidden || !visible){
        if(!node.paused){resume=true;node.pause();}
      }else if(resume){
        resume=false;
        void node.play().catch(()=>{});
      }
    };
    const observer=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      sync();
    });
    observer.observe(node);
    document.addEventListener("visibilitychange",sync);
    if(!document.hidden)void node.play().catch(()=>{});
    return ()=>{observer.disconnect();document.removeEventListener("visibilitychange",sync);node.pause();};
  },[url,retry,failed]);
  if(!url)return <p role="status">{hls?"This device cannot play HLS video.":"X didn’t provide a playable video."}</p>;
  if(failed)return <button className="playback-error" onClick={()=>{fail(false);reload(n=>n+1);}}>Playback failed · Retry</button>;
  const clock=(s:number)=>Math.floor(s/60)+":"+String(Math.floor(s)%60).padStart(2,"0");
  return <><div className="movie"><video key={url+retry} ref={ref} playsInline preload={auto?"auto":"metadata"} autoPlay={auto} muted={muted} loop={item.kind==="gif"}
    onPlaying={()=>play(true)} onPause={e=>{play(false);remember(e.currentTarget);}}
    onTimeUpdate={e=>{const node=e.currentTarget;tick(node.currentTime);if(!node.paused&&!node.seeking)remember(node);}}
    onEnded={e=>remember(e.currentTarget)}
    src={url} poster={imageUrl(item.poster)} onError={()=>fail(true)} onLoadedMetadata={e=>{
      const node=e.currentTarget;
      length(Number.isFinite(node.duration)?node.duration:0);
      node.playbackRate=rate.current;
      if(position.current&&position.current<node.duration)node.currentTime=position.current;
    }}/>
    {inline && auto && item.kind!=="gif" ? <>
      <button className="inline-toggle" aria-label={playing?"Pause":"Play"} onClick={()=>{
        const video=ref.current;
        if(video?.paused)void video.play().catch(()=>fail(true));
        else video?.pause();
      }}>{!playing&&<span className="play"><Icon name="play"/></span>}</button>
      <span className="dur">{duration?clock(Math.ceil(duration-time)):item.duration}</span>
      <button className="mute-b" aria-label={muted?"Unmute":"Mute"} onClick={()=>mute(!muted)}><Icon name={muted?"muted":"sound"} size={18}/></button>
    </> : item.kind!=="gif" && <div className="transport">
      <button aria-label={playing?"Pause":"Play"} onClick={()=>{const node=ref.current;if(node){if(node.paused){restore(node);void node.play().catch(()=>{});}else node.pause();}}}><Icon name={playing?"pause":"play"} size={20}/></button>
      <small>−{clock(Math.ceil(Math.max(0,duration-time)))}</small>
      <input type="range" aria-label="Seek" min={0} max={duration} step={0.1} value={time} onChange={e=>{if(ref.current){ref.current.currentTime=Number(e.target.value);remember(ref.current);}}}/>
      <button aria-label={muted?"Unmute":"Mute"} onClick={()=>mute(!muted)}><Icon name={muted?"muted":"sound"} size={20}/></button>
    </div>}</div>
    {!inline&&item.kind!=="gif"&&<div className="player-options">
      {!!variants.length&&<button onClick={()=>show("Quality")}>{variants[quality]?.label}</button>}
      <button onClick={()=>show("Playback speed")}>{rate.current}×</button>
      {settings&&<Panel kind="sheet" title={settings} close={()=>show(undefined)}>
        {settings==="Quality"?variants.map((v,i)=><button className="row" key={i} aria-pressed={quality===i}
          onClick={()=>{position.current=ref.current?.currentTime??0;choose(i);show(undefined);}}>
          {quality===i&&<Icon name="check" size={18}/>}{v.label}</button>):
          [.5,.75,1,1.25,1.5,2].map(v=><button className="row" key={v} aria-pressed={rate.current===v}
            onClick={()=>{rate.current=v;if(ref.current)ref.current.playbackRate=v;show(undefined);}}>
            {rate.current===v&&<Icon name="check" size={18}/>}{v}×</button>)}
      </Panel>}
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
export function Viewer({value,close,lease,events,render}:{events:PostEvents;render:(post:Post)=>Post;value:Selection;close:()=>void;lease:Lease}){
  const {post}=value;
  const client=useHacklet();
  useEffect(()=>{
    const bars=(color:string)=>void client.shell.setBars({status:color,navigation:color,darkIcons:color==="#ffffff"}).catch(()=>{});
    bars("#000000");
    return ()=>{
      restoreBars(client);
    };
  },[client]);
  useEffect(()=>{
    for (const node of document.querySelectorAll<HTMLVideoElement>(".ph video")) node.pause();
  },[]);
  const items=post.media!;
  const [index,select]=useState(value.index),[save,set]=useState(!!value.download);
  const item=items[index];
  const [hidden,hide]=useState(false);
  const [interaction,touch]=useState(0);
  useEffect(()=>{
    hide(false);
    if(save || item.kind==="image")return;
    const timeout=setTimeout(()=>hide(true),3000);
    return ()=>clearTimeout(timeout);
  },[interaction,index,save,item.kind]);
  const move=(by:number)=>{select(Math.min(items.length-1,Math.max(0,index+by)));set(false);};
  return <Panel kind="viewer" title="Media" close={()=>save?set(false):close()}>
    <div className={"viewer-content"+(hidden?" controls-hidden":"")} onPointerDown={()=>touch(n=>n+1)}>
    {hidden&&<button className="wake-player" aria-label="Show controls" onClick={()=>touch(n=>n+1)}/>}
    <div className="viewer-head"><button aria-label="Back" onClick={close}><Icon name="back"/></button>
      {items.length>1&&<b>{index+1} / {items.length}</b>}<button aria-label="Download" onClick={()=>set(!save)}><Icon name="more-v"/></button></div>
    <div className="media-stage" key={index}>
      {item.kind==="image"?<Photo item={item} move={move} close={close}/>:<Player key={item.poster} item={item} id={post.id}/>}
    </div>
    {save?<SavePanel key={index} lease={lease} post={post} index={index}/>:<div className="media-caption">
      {post.author.avatar&&<img width={40} height={40} className="portrait" alt="" src={post.author.avatar} referrerPolicy="no-referrer"/>}
      <button disabled={!index} onClick={()=>move(-1)} aria-label="Previous"><Icon name="back"/></button>
      <span><b>{post.author.name}</b> @{post.author.handle}<small>{item.alt||post.text.replace(/https?:\/\/t\.co\/\w+/g,"").trim()}</small></span>
      <DetailFollow handle={post.author.handle}/>
      <button disabled={index===items.length-1} onClick={()=>move(1)} aria-label="Next" style={{transform:"rotate(180deg)"}}><Icon name="back"/></button>
    </div>}
    {!save && "actions" in post && <ActionRow focal post={render(post as Post)} events={{...events,action:(p,a,check,e)=>{
      if(a==="share"||a==="reply"||a==="repost")close();
      events.action(p,a,check,e);
    }}}/>}
    </div>
  </Panel>;
}
