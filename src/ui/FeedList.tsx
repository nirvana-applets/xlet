import { startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePullGesture } from "hacklet/sdk/react";
import {Icon} from "./Icon";
import type { Feed, Row } from "../data/feed";
import { Skeleton, Notice } from "./states";


export type Position = {top:number; heights:Map<string,number>};
export function position(): Position { return {top:0,heights:new Map()}; }
type Props<T> = {
  emptyAction?:ReactNode;
  avatar?:(item:T)=>string|undefined;estimate?:(item:T,width:number)=>number;label?:string;header?:ReactNode;footer?:ReactNode; feed:Feed<T>; memory:Position; render:(item:T) => ReactNode; empty:string;
  refresh():void; more?:()=>void; reveal():void; busy:boolean;
};

export function FeedList<T extends Row>({emptyAction,avatar,estimate,label="posts",header,footer,feed, memory, render, empty, refresh, more, reveal, busy}: Props<T>) {
  const port = useRef<HTMLDivElement>(null);
  const head=useRef<HTMLDivElement>(null);
  const [inset,setInset]=useState(0);
  const [away,setAway]=useState(memory.top>64);
  const [offset,scroll] = useState(memory.top);
  const indicator=useRef<HTMLDivElement>(null);
  const sentinel=useRef<HTMLDivElement>(null);
  const scrolled=useRef(false);
  const tail=feed.rows.at(-1)?.id;
  const requested=useRef<string|undefined>(undefined);
  const draw=useCallback((distance:number)=>{
    const el=indicator.current;
    if(!el)return;
    el.style.transform="translateY("+Math.max(0,distance)+"px)";
    el.style.opacity=distance>0?"1":"0";
  },[]);
  const loadNext=useRef(more);
  loadNext.current=more;
  useEffect(()=>{
    requested.current=undefined;
    scrolled.current=false;
  },[memory]);
  useEffect(()=>{
    const target=sentinel.current,node=port.current;
    if(!node || !target || !more || busy || feed.error || feed.end || feed.limited || !feed.rows.length)return;
    let near=false;
    const check=()=>{
      if(!near || !scrolled.current || requested.current===tail)return;
      requested.current=tail;
      loadNext.current?.();
    };
    const observer=new IntersectionObserver(([entry])=>{near=entry.isIntersecting;check();},{root:node,rootMargin:"0px 0px 400px"});
    observer.observe(target);
    const move=()=>{if(!scrolled.current && node.scrollTop>0){scrolled.current=true;check();}};
    node.addEventListener("scroll",move,{passive:true});
    return ()=>{observer.disconnect();node.removeEventListener("scroll",move);};
  },[memory,tail,feed.rows.length,!!more,busy,feed.error,feed.end,feed.limited]);
  const [,measure] = useState(0);
  const gesture = usePullGesture(busy, draw, refresh);
  const [width,setWidth]=useState(()=>window.innerWidth);
  const [viewport,resize] = useState(()=>window.innerHeight);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      resize(entry.contentRect.height || window.innerHeight);
      if(entry.contentRect.width)setWidth(entry.contentRect.width);
    });
    observer.observe(port.current!);
    return () => observer.disconnect();
  },[]);
  const skeleton = !feed.rows.length && !feed.empty && !feed.error;
  useLayoutEffect(()=>{
    if (!head.current) return;
    const watch=new ResizeObserver(([entry])=>setInset(entry.contentRect.height));
    watch.observe(head.current);
    return ()=>watch.disconnect();
  },[!!header]);
  const measuring=useRef<ResizeObserver|null>(null);
  const attached=useRef(new Map<string,HTMLDivElement>());
  const refs=useRef(new Map<string,(el:HTMLDivElement|null)=>void>());
  const rowRef=useCallback((id:string)=>{
    if (!refs.current.has(id)) refs.current.set(id,node=>{
      const old=attached.current.get(id);
      if (old) measuring.current?.unobserve(old);
      if (node) {
        attached.current.set(id,node);
        measuring.current?.observe(node);
      } else {
        attached.current.delete(id);
        refs.current.delete(id);
      }
    });
    return refs.current.get(id);
  },[]);
  const correction=useRef(0);
  const moving=useRef(false);
  // Text and attachment estimates depend on the feed, not scroll position.
  // Measured heights still take precedence as rows enter the window.
  const estimates = useMemo(() => estimate && feed.rows.map(row => estimate(row,width)), [feed.rows,estimate,width]);
  // Keep the first surviving row at the same viewport coordinate on eviction.
  const previous=useRef({rows:feed.rows,estimates,memory});
  useLayoutEffect(()=>{
    const before=previous.current;
    previous.current={rows:feed.rows,estimates,memory};
    if(before.memory!==memory || before.rows===feed.rows)return;
    const count=before.rows.findIndex(row=>row.id===feed.rows[0]?.id);
    if(count>0 && tail!==before.rows.at(-1)?.id && feed.rows.length===120){
      let removed=0;
      for(let i=0;i<count;i++)removed+=memory.heights.get(before.rows[i].id)??before.estimates?.[i]??100;
      memory.top=Math.max(0,memory.top-removed);
      port.current!.scrollTop=memory.top;
      scroll(memory.top);
    }
    const retained=new Set(feed.rows.map(row=>row.id));
    for(const id of memory.heights.keys())if(!retained.has(id))memory.heights.delete(id);
  },[memory,feed.rows,estimates,tail]);
  const visible: ReactNode[] = [];
  let y = 0;
  for (let index=0; index<feed.rows.length; index++) {
    const row=feed.rows[index];
    const height = memory.heights.get(row.id) ?? estimates?.[index] ?? 100;
    if (y + height + inset >= offset - viewport && y + inset <= offset + viewport * 2) {
      visible.push(<div key={row.id} ref={rowRef(row.id)} data-row={row.id} data-height={height} style={{position:"absolute",insetInline:0,top:y,contain:"layout paint"}}>
        {render(row)}
      </div>);
    }
    y += height;
  }
  useLayoutEffect(() => {
    const node = port.current!;
    if (memory.top) node.scrollTop = memory.top;
    // Keep exact restoration without rebuilding the window every pixel.
    let anchor = memory.top;
    let below=anchor>64;
    setAway(below);
    scroll(anchor);
    let timer=0;
    let frame=0;
    function settle(){
      moving.current=false;
      if (correction.current) {
        node.scrollTop+=correction.current;
        correction.current=0;
      }
    }
    const updateWindow = () => {
      frame=0;
      moving.current=true;
      clearTimeout(timer);
      timer=window.setTimeout(settle,150);
      memory.top = node.scrollTop;
      if(below!==(memory.top>64)){below=!below;setAway(below);}
      if (Math.abs(memory.top-anchor) >= Math.max(1,viewport/2)) {
        anchor=memory.top;
        const next=anchor;
        startTransition(()=>scroll(next));
      }
    };
    const moved=()=>{if (!frame) frame=requestAnimationFrame(updateWindow);};
    node.addEventListener("scroll",moved,{passive:true});
    return () => { if(frame && node.isConnected && node.scrollTop>0)memory.top=node.scrollTop; cancelAnimationFrame(frame); clearTimeout(timer); moving.current=false; correction.current=0; node.removeEventListener("scroll",moved); };
  },[memory,skeleton,!!feed.rows.length,viewport]);
  useLayoutEffect(() => {
    const node = port.current!;
    let frame=0;
    const observer = new ResizeObserver(entries => {
      let delta = 0, changed = false;
      for (const entry of entries) {
        const child = entry.target as HTMLElement;
        const id = child.dataset.row!;
        const h = entry.contentRect.height, old = memory.heights.get(id) ?? Number(child.dataset.height);
        if (!h || Math.abs(h-old)<0.5) continue;
        if (inset + parseFloat(child.style.top) + old <= memory.top) delta += h - old;
        memory.heights.set(id,h);
        changed = true;
      }
      if (moving.current) correction.current+=delta;
      else if (delta) node.scrollTop+=delta;
      if (changed && !frame) frame=requestAnimationFrame(()=>{frame=0;measure(n=>n+1);});
    });
    measuring.current=observer;
    attached.current.forEach(el=>observer.observe(el));
    return () => {cancelAnimationFrame(frame);measuring.current=null;observer.disconnect();};
  },[memory,inset]);
  useEffect(()=>{
    // The browser may reconnect before the failed read reports an error.
    if (feed.error==="more" || !feed.error && (feed.rows.length || feed.empty)) return;
    window.addEventListener("online",refresh);
    return ()=>window.removeEventListener("online",refresh);
  },[feed.error,feed.rows.length,feed.empty,refresh]);
  const problem = feed.error === "offline" ? "You’re offline" : feed.error === "rate" ? "Please wait before trying again" : "Couldn't refresh "+label;
  return <div className="feed" role="region" aria-label={feed.rows.length+" "+label} ref={port} {...gesture}>


    <div ref={indicator} aria-hidden="true" className="pull-indicator"><Icon name="arrow-up"/></div>
    {busy && !feed.rows.length && <div role="status" aria-label="Refreshing" className="feed-busy"><i/></div>}
    {away && !!feed.incoming.length && <div className="posted"><button aria-label="New posts" className="button primary" onClick={() => { reveal(); port.current!.scrollTop=0; }}>
      <Icon name="arrow-up" size={18}/>
      {avatar && [...new Set(feed.incoming.slice(0,6).map(avatar))].filter(Boolean).slice(0,3).map(src=>
        <img key={src} src={src} alt="" width={22} height={22} referrerPolicy="no-referrer"/>)}
      {!avatar && "New posts"}
    </button></div>}
    {header && <div ref={head}>{header}</div>}
    {feed.error && feed.error !== "more" && <Notice title={problem} role="alert"><button className="button secondary" onClick={refresh}>Retry</button></Notice>}
    {skeleton && <Skeleton retry={refresh} label={"Loading "+label}/>}
    {!skeleton && feed.empty && <Notice title={empty}>{emptyAction}</Notice>}
    <div hidden={skeleton} style={{height:y,position:"relative"}}>{visible}</div>
    {!!feed.rows.length && footer}
    {busy && !!feed.rows.length && <div className="feed-progress" role="status" aria-label="Refreshing"><i/></div>}
    {feed.error === "more" ? <button className="row" onClick={more}>Couldn't load more. Retry</button>
      : feed.end && feed.rows.length ? <p role="status">End of feed</p>
      : more && feed.rows.length > 0 && <div style={{height:1}} ref={sentinel}/>}
  </div>;
}
