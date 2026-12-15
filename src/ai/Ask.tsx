import {useEffect,useRef,useState} from "react";
import {useHacklet,useRouter} from "hacklet/sdk/react";
import {useAccount} from "../account/Account";
import type {Post} from "../shared/post";
import {Icon} from "../ui/Icon";
import type {PostEvents} from "../ui/PostCell";
import {Panel} from "../sheets/Panel";
import {Skeleton} from "../ui/states";
import {available,defaults,label,settings,unavailable,type Settings,type Provider,send} from "./provider";
import {decoder,payload,source,type Attachment,type Turn} from "./stream";
import type {Lease} from "../account/boundary";

export function PrivateRow({post,events,related}:{post:Post;events:PostEvents;related:readonly Post[]}){
 const {lease}=useAccount(),[mode,open]=useState("");
 if(!lease||post.ad)return null;
 const thread=related.slice(0,Math.max(0,related.findIndex(x=>x.id===post.id))).filter(x=>x.author.handle===post.author.handle&&!x.ad);
 const posts=[...thread.slice(-10),post,...(post.quote?[post.quote]:[])].map(source);
 return <><div className="private-actions"><Icon name="lock" size={16}/>
 <button onClick={()=>open("ask")}>Ask</button>
 {!!post.media?.length&&<button onClick={()=>events.media(post,0,true)}>Download</button>}
 <button onClick={()=>events.file?.(post)}>File</button></div>
 {mode==="ask"&&<Ask lease={lease} posts={posts} post={post.id} close={()=>open("")}/>}</>
}
export function Ask({lease:l,posts,post="",close,history=[],chat="",initial="",resume}:{lease:Lease;posts:Attachment[];post?:string;close():void;history?:Turn[];chat?:string;initial?:string;resume?:string}){
 const c=useHacklet(),{navigate}=useRouter();
 const [data,set]=useState<Settings>(),[error,fail]=useState(""),[question,write]=useState(initial),[preview,review]=useState(!!initial);
 const [index,pick]=useState(0),[answer,paint]=useState(""),[busy,wait]=useState(false);
 const control=useRef<AbortController|null>(null);
 function load(){fail("");void available(c).then(async ok=>{if(ok)set(await settings(c,l));else fail(unavailable)}).catch(()=>fail("Couldn’t load providers."))}
 useEffect(()=>{load();return ()=>control.current?.abort()},[l]);
 const providers=data?.providers.filter(p=>p.id!=="pangram")??[];
 const p=providers[index];
 let input:ReturnType<typeof payload>|undefined,problem="";
 try{if(p&&question.trim())input=payload(p,question,posts,history)}catch{problem="Too much context. Use a shorter question or fewer posts."}
 async function start(provider:Provider,request:ReturnType<typeof payload>){
 if(control.current||l.signal.aborted)return;
 const controller=new AbortController();control.current=controller;wait(true);fail("");paint("");
 try{
 const stream=decoder();
 await send(c,l,provider,request,s=>paint(stream.push(s)),controller.signal);
 paint(stream.finish().answer);review(false);
 }catch(e){fail(e instanceof Error?e.message:"Couldn’t finish the answer.")}
 finally{control.current=null;wait(false)}
 }
 const configure=()=>{close();navigate({screen:"ai-settings",params:{label:"AI and integrations"},skipGuard:true})};
 return <Panel title="Ask" kind="sheet" close={close}><div className="ai">
 <h2>{preview?"Review before sending":"Ask"}</h2>
 {posts.length>0&&<div className="qc"><strong>@{(posts.find(x=>x.id===post)??posts[0]).author}</strong><p>{(posts.find(x=>x.id===post)??posts[0]).text.slice(0,170)}</p></div>}
 {!data&&!error?<Skeleton label="Loading providers"/>:!p?<><p>{error||"Add a provider to ask about a post."}</p><button className="button primary" onClick={configure}>Provider settings</button><button className="row" onClick={load}>Retry</button></>:<>
 <select aria-label="Provider and model" disabled={busy} value={index} onChange={e=>pick(+e.target.value)}>{providers.map((item,i)=><option key={item.id} value={i}>{label(item.id)} · {item.model}</option>)}</select>
 {!preview?<><div className="keep-rail">{(data?.prompts??defaults).slice(0,4).map(text=><button key={text} onClick={()=>{write(text);review(true)}}>{text}</button>)}</div>
 <textarea placeholder="Ask anything" aria-label="Question" maxLength={3000} value={question} onChange={e=>write(e.target.value)}/>
 <button className="button primary" disabled={!input} onClick={()=>review(true)}>Review</button></>:<>
 <p>Your question{posts.length?" and "+posts.length+" attached posts (text, authors, links and available times)":""}{history.length?" plus "+history.length+" previous messages":""} will leave this phone and go directly to <b>{p.origin}</b>. Include protected posts only with permission. Provider charges may apply.</p>
 <details><summary>Preview exact request</summary><pre>{input?.body}</pre></details>
 {busy?<button className="row" onClick={()=>control.current?.abort()}>Stop</button>:<><button className="button primary" disabled={!input} onClick={()=>input&&void start(p,input)}>Send to {label(p.id)}</button><button className="row" onClick={()=>review(false)}>Edit</button></>}
 </>}
 {answer&&<div className="ai-answer">{answer}</div>}
 {(error||problem)&&<><p role="alert">{error||problem}</p><button className="row" onClick={configure}>Provider settings</button></>}
 </>}
 <button className="row" onClick={close}>Close</button></div></Panel>
}
