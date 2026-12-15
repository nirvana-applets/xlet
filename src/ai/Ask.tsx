import {Check} from "./Check";
import {enough} from "./pangram";
import {useToast} from "../ui/feedback";
import {chats,type Page,type Chat} from "./chats";
import {jobs,type Job} from "./jobs";
import {useEffect,useRef,useState} from "react";
import {useHacklet,useRouter} from "hacklet/sdk/react";
import {useAccount} from "../account/Account";
import type {Post} from "../shared/post";
import {Icon} from "../ui/Icon";
import type {PostEvents} from "../ui/PostCell";
import {Panel} from "../sheets/Panel";
import {Skeleton} from "../ui/states";
import {available,defaults,label,settings,unavailable,type Settings,type Provider} from "./provider";
import {payload,source,type Attachment,type Turn} from "./stream";
import type {Lease} from "../account/boundary";

export function PrivateRow({post,events,related}:{post:Post;events:PostEvents;related:readonly Post[]}){
 const {lease}=useAccount(),[mode,open]=useState("");
 const c=useHacklet(),{navigate}=useRouter(),[count,set]=useState(0);
 useEffect(()=>{if(lease&&!post.ad)void chats(c,lease)<Page<Chat>>("/chats?post="+post.id).then(r=>set(r.items.length),()=>{})},[lease,post.id,mode]);
 if(!lease||post.ad)return null;
 const thread=related.slice(0,Math.max(0,related.findIndex(x=>x.id===post.id))).filter(x=>x.author.handle===post.author.handle&&!x.ad);
 const replies=related.slice(related.findIndex(x=>x.id===post.id)+1).filter(x=>!x.ad).slice(0,50);
 const posts=[...thread.slice(-10),post,...(post.quote?[post.quote]:[])].map(source);
 return <><div className="private-actions"><Icon name="lock" size={16}/>
 <button onClick={()=>open("ask")}>Ask</button>{count>0&&<button onClick={()=>navigate({screen:"chat",params:{post:post.id}})}>{count} chats</button>}
 {!!post.text.trim()&&<button disabled={!enough(post.text)&&!thread.length} onClick={()=>open("check")}>Check{!enough(post.text)&&!thread.length&&<small>Too short to check reliably</small>}</button>}
 {!!post.media?.length&&<button onClick={()=>events.media(post,0,true)}>Download</button>}
 <button onClick={()=>events.file?.(post)}>File</button></div>
 {!!replies.length&&<button className="row" onClick={()=>open("digest")}>Ask about {replies.length} loaded replies</button>}
 {mode==="digest"&&<Ask lease={lease} post={post.id} posts={[post,...replies].map(source)} initial="Summarize these loaded replies. Cite their supplied post links for each point." close={()=>open("")}/>}
 {mode==="check"&&<Check post={post} lease={lease} thread={[...thread,post]} close={()=>open("")}/>}
 {mode==="ask"&&<Ask lease={lease} posts={posts} post={post.id} close={()=>open("")}/>}</>
}
export function Ask({lease:l,posts,post="",close,history=[],chat="",initial="",resume}:{lease:Lease;posts:Attachment[];post?:string;close():void;history?:Turn[];chat?:string;initial?:string;resume?:Job}){
 const c=useHacklet(),{navigate}=useRouter();
 const [data,set]=useState<Settings>(),[error,fail]=useState(""),[question,write]=useState(initial),[preview,review]=useState(!!initial);
 const [index,pick]=useState(0);
 const {show}=useToast();
 const control=useRef(false);
 function load(){fail("");void available(c).then(async ok=>{if(ok)set(await settings(c,l));else fail(unavailable)}).catch(()=>fail("Couldn’t load providers."))}
 useEffect(load,[l]);
 const providers=data?.providers.filter(p=>p.id!=="pangram"&&(!resume||p.binding===resume.provider))??[];
 const p=resume&&providers[index]?{...providers[index],model:resume.model}:providers[index];
 let input:ReturnType<typeof payload>|undefined,problem="";
 try{if(p&&question.trim())input=payload(p,question,posts,history)}catch{problem="Too much context. Use a shorter question or fewer posts."}
 async function start(provider:Provider,request:ReturnType<typeof payload>){
 if(control.current||l.signal.aborted)return;
 control.current=true;
 show({text:"Asked. The answer will be in Chat."});
 void jobs(c,l).run(provider,request,question,posts,post,chat,resume).catch(()=>fail("Unable to start ask."));
 close();
 }
 const configure=()=>{close();navigate({screen:"ai-settings",params:{label:"AI and integrations"},skipGuard:true})};
 return <Panel title="Ask" kind="sheet" close={close}><div className="ai">
 <h2>{preview?"Review before sending":"Ask"}</h2>
 {posts.length>0&&<div className="qc"><strong>@{(posts.find(x=>x.id===post)??posts[0]).author}</strong><p>{(posts.find(x=>x.id===post)??posts[0]).text.slice(0,170)}</p></div>}
 {!data&&!error?<Skeleton label="Loading providers"/>:!p?<><p>{error||"Add a provider to ask about a post."}</p><button className="button primary" onClick={configure}>Provider settings</button><button className="row" onClick={load}>Retry</button></>:<>
 <select aria-label="Provider and model" value={index} onChange={e=>pick(+e.target.value)}>{providers.map((item,i)=><option key={item.id} value={i}>{label(item.id)} · {item.model}</option>)}</select>
 {!preview?<><div className="keep-rail">{(data?.prompts??defaults).slice(0,4).map(text=><button key={text} onClick={()=>{write(text);review(true)}}>{text}</button>)}</div>
 <textarea placeholder="Ask anything" aria-label="Question" maxLength={3000} value={question} onChange={e=>write(e.target.value)}/>
 <button className="button primary" disabled={!input} onClick={()=>review(true)}>Review</button></>:<>
 {resume&&resume.attempts>0&&<p role="alert">This is your one retry. You may be charged twice.</p>}<p>Your question{posts.length?" and "+posts.length+" attached posts (text, authors, links and available times)":""}{history.length?" plus "+history.length+" previous messages":""} will leave this phone and go directly to <b>{p.origin}</b>. Include protected posts only with permission. Provider charges may apply.</p>
 <details><summary>Preview exact request</summary><pre>{input?.body}</pre></details>
 {<><button className="button primary" disabled={!input} onClick={()=>input&&void start(p,input)}>Send to {label(p.id)}</button>{!resume&&<button className="row" onClick={()=>review(false)}>Edit</button>}</>}
 </>}

 {(error||problem)&&<><p role="alert">{error||problem}</p><button className="row" onClick={configure}>Provider settings</button></>}
 </>}
 <button className="row" onClick={close}>Close</button></div></Panel>
}
