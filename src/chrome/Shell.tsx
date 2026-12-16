import {WebsiteCue} from "../ui/states";
import {useAlerts} from "../alerts";
import {Report} from "../screens/profile/Report";
import {listTitle} from "../screens/sections/Sections";
import {Setup,Statistics} from "../ai/Setup";
import {ChatScreen,Pill} from "../ai/Chat";
import {AISettings} from "../ai/Settings";
import {Engagements} from "../screens/home/Engagements";
import {KeepScreen,keepOrigin} from "../screens/keep/Keep";
import "../screens/keep/keep.css";
import {Quiet} from "../screens/media/Quiet";
import {openBrowser} from "../ui/Outside";
import {Overview} from "../screens/sections/Overview";
import {Messages} from "../screens/sections/Messages";
import {Library} from "../screens/sections/Library";
import { Sections } from "../screens/sections/Sections";
import { Notice,Skeleton } from "../ui/states";
import { useEffect } from "react";
import { Discovery,SearchEntry } from "../screens/search/Search";
import { Edit } from "../screens/profile/Edit";
import { ProfileScreen } from "../screens/profile/Profile";
import { Composer } from "../screens/compose/Composer";
import { Timeline } from "../screens/home/Timeline";
import { Settings } from "../screens/settings/Settings";
import { tree } from "../screens/settings/tree";
import { Handoff, SignedOut, useWebsiteReturn } from "../dialogs/Handoff";
import { Recovery } from "../screens/settings/Recovery";
import { PostCell } from "../ui/PostCell";
import { useAccount } from "../account/Account";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useHacklet, useLongPress, useRouter } from "hacklet/sdk/react";
import { destination, protectedStep, type Step } from "../routes";
import { Icon, type Glyph } from "../ui/Icon";
import { labels, useAppearance } from "../ui/appearance";
import { ToastRegion, useToast } from "../ui/feedback";
import { Panel } from "../sheets/Panel";
import { Unavailable } from "../screens/system/Unavailable";

export const tabs = [
  ["home","Home","home","/home"], ["explore","Explore","search","/explore"],
  ["chat","Chat","assistant",""], ["notifications","Notifications","bell","/notifications"],
  ["messages","Messages","chat","/i/chat"],
] as const;
const rows: [Glyph,string,string?][] = [
  ["person","Profile"], ["verified","Premium","/i/premium_sign_up"], ["phone","Calls","/i/calls"],
  ["community","Communities","/i/communities/suggested"], ["bookmark","History","/i/history"],
  ["list","Lists"], ["bookmark","Keep"], ["spaces","Spaces","/i/spaces"],
  ["gear","Settings and privacy","/settings"], ["chat","Grok"],
];
type Layer = "Search filters" | "Media" | "Account" | "Appearance" | "Outside link" | "Compose" | "Accounts";
const previewOnly = () => {};
const help = "https://help.x.com/";
function WaitingForAccount() {
  const {navigate,state}=useRouter();
  const account=useAccount();
  const failed=state.contexts.primary.page.status==="error" || account.state==="clear-failed" || account.state==="changed" || account.state==="unavailable";
  return failed?<Notice title="Couldn’t verify this account"><button className="button secondary" onClick={()=>navigate({url:"/home",mode:"replace"})}>Return Home</button></Notice>:<Skeleton label="Checking account"/>;
}
export function Shell() {
  useWebsiteReturn();
  const [step,request] = useState<Step|null>(null);
  const cancel = useCallback(() => request(null),[]);
  const account = useAccount();
  const client = useHacklet();
  const { screen, state, navigate, back, setLeaveGuard, viewWebsite } = useRouter();

  const { show } = useToast();
  const [layer, open] = useState<Layer | null>(null);
  useAlerts(client,account.lease);
  const { choice, change } = useAppearance();
  // The chrome moves independently of the feed. Scrolling should not
  // recreate PostEvents and invalidate every memoized visible post.
  const hide=(hidden:boolean)=>scroll.current?.parentElement?.querySelectorAll(".tb,.bn,.timelines,.floating")
    .forEach(bar=>bar.classList.toggle("scrolled",hidden));
  const scroll = useRef<HTMLElement>(null);
  const last = useRef(0);
  const drawerStart=useRef<{x:number;y:number}|null>(null);
  const fromKeep=useRef(false);
  useLayoutEffect(()=>{
    const lease=account.lease,origin=lease && keepOrigin.get(lease);
    if(!lease || !origin){fromKeep.current=false;return;}
    const primary=state.contexts.primary;
    if(primary.index>origin.index && screen?.params.id===origin.id)fromKeep.current=true;
    if(fromKeep.current && primary.index===origin.index && !screen?.overlay){
      fromKeep.current=false;
      navigate({screen:"keep",params:{label:"Keep"},skipGuard:true});
    }
  },[account.lease,state.contexts.primary.index,screen?.key,navigate]);
  const previousTab=useRef<string>("/home");
  const returnFromMessages=()=>{
    if (previousTab.current==="chat") navigate({screen:"chat",mode:"root"});
    else navigate({url:previousTab.current,mode:"replace",sameDocument:true});
  };
  useLayoutEffect(()=>client.onBack(()=>{
    if (!screen || screen.overlay || state.leaveGuard || layer || step) return false;
    const route=destination(screen);
    if (route==="messages" || protectedStep(state.contexts.primary.url)==="passcode") {
      returnFromMessages();
      return true;
    }
    if (route==="home" || state.contexts.primary.index>0) return false;
    navigate({url:"/home",mode:"replace",sameDocument:true});
    return true;
  }),[client,screen,state,navigate,layer,step]);
  useLayoutEffect(()=>{ last.current=0; hide(false); },[screen?.key]);
  useLayoutEffect(()=>{
    const node=scroll.current;
    if(!node || !node.parentElement?.classList.contains("home-feed"))return;
    let userScroll=false,frame=0;
    const begin=()=>{userScroll=true;};
    node.addEventListener("touchstart",begin,{passive:true});
    function moved(event:Event) {
      const feed=event.target;
      if(!(feed instanceof HTMLElement) || !feed.classList.contains("feed"))return;
      if(frame)return;
      frame=requestAnimationFrame(()=>{
        frame=0;
        update(feed.scrollTop);
      });
    }
    function update(top:number){
      if (!userScroll) {last.current=top;return;}
      if(Math.abs(top-last.current)>8 || top<=0) {
        hide(top>55 && top>last.current);
        last.current=top;
      }
    }
    node.addEventListener("scroll",moved,{passive:true,capture:true});
    return ()=>{cancelAnimationFrame(frame);node.removeEventListener("scroll",moved,true);node.removeEventListener("touchstart",begin);};
  },[screen?.key]);
  const hold = useLongPress(() => open("Compose"));
  useLayoutEffect(()=>{
    if(screen && destination(screen)==="hashtag")navigate({url:"/search?q="+encodeURIComponent("#"+screen.params.tag),sameDocument:true,mode:"replace"});
  },[screen?.key,navigate]);
  if (!screen) return <Skeleton label="Opening X"/>;
  const id = destination(screen);
  const currentUrl=new URL(state.contexts.primary.url||"https://x.com/");
  const query=currentUrl.searchParams.get("q")??"";
  const protectedPage = protectedStep(state.contexts.primary.url);
  const signedOut = account.state === "signed-out" && !protectedPage;
  const tab = signedOut ? undefined : tabs.find(([key]) => key === id);
  const showNav=!!tab || (!signedOut && ["profile","post","status-short","search","settings"].includes(id));
  function dismiss() {
    setLeaveGuard(null);
    open(null);
  }
  function go(label: string, url?: string) {
    dismiss();
    // Appearance and recovery are local. Keep the verified page underneath.
    if (label==="Keep") navigate({screen:"keep",params:{label:"Keep"},skipGuard:true});
    else if (label==="Profile" && account.lease?.handle) navigate({url:"/"+account.lease.handle,sameDocument:true});
    else if (label==="Lists" && account.lease?.handle) navigate({url:"/"+account.lease.handle+"/lists",sameDocument:true});
    else if (url) navigate({url,sameDocument:true});

  }
  function choose([key,, ,url]: typeof tabs[number]) {
    hide(false);
    if (client.limits.haptics) void client.haptics.tick({kind:"selection"});
    if (key === id) { (scroll.current?.querySelector(".feed") ?? scroll.current)?.scrollTo({top:0}); return; }
    if (key==="messages") previousTab.current=id==="chat"?"chat":currentUrl.pathname+currentUrl.search;
    if (key === "chat") navigate({screen:key, mode:"root"});
    else navigate({url,context:"primary",sameDocument:true});
  }
  async function outside() {
    if (await openBrowser(client,help)) {dismiss();return;}
    open("Outside link");
  }
  return <div onTouchStart={e=>{
    const point=e.touches[0];
    drawerStart.current=tab && !layer && e.touches.length===1 && point.clientX<48 &&
      !(e.target as Element).closest("dialog,input,textarea,video,.mg,[role=tablist]")?{x:point.clientX,y:point.clientY}:null;
  }} onTouchCancel={()=>{drawerStart.current=null;}} onTouchEnd={e=>{
    const start=drawerStart.current,point=e.changedTouches[0];
    drawerStart.current=null;
    if (start && !e.touches.length && point.clientX-start.x>90 && Math.abs(point.clientY-start.y)<45) open("Account");
  }} className={'app' + (showNav ? ' has-tabs' : '') + (id==='home'?' home-feed':'')}>
    {id!=="compose" && id!=="drafts" && <header className="tb">
      {tab ? <button className="icon-button" aria-label="Open drawer" onClick={() => open("Account")}><span className="avatar">{account.lease?.avatar?<img className="portrait" width={40} height={40} referrerPolicy="no-referrer" src={account.lease.avatar} alt=""/>:<Icon name="person" />}</span></button>
        : <button className="icon-button" aria-label="Back" onClick={() => back()}><Icon name="back" /></button>}
      {id === "home" ? <button className="mid" aria-label="Scroll to top" onClick={()=>scroll.current?.querySelector(".feed")?.scrollTo({top:0,behavior:"smooth"})}><Icon name="x" size={28}/></button>
        : id === "explore" ? <button className="search-pill" onClick={() => navigate({screen:"search-entry"})}><Icon name="search"/>Search X</button>
        : id==="search" && query ? <button className="search-pill" onClick={()=>navigate({screen:"search-entry",params:{query}})}><Icon name="search" size={18}/><span className="q">{query}</span></button>
        : id==="settings"&&/^\/settings\/?$/.test(currentUrl.pathname)?<div className="settings-search" id="settings-search"/> : id==="conversation"?<strong id="conversation-title" className="ttl"/> : <strong className="ttl" style={id==="notifications"||id==="messages"?{textAlign:"center"}:undefined}>{id==="messages"?"Chat":id==="message-requests"?"Message requests":tab?.[1] ?? (id==="post-lists"?(currentUrl.pathname.endsWith("/history")?"Edit history":currentUrl.pathname.endsWith("/hidden")?"Hidden replies":"Post engagements"):undefined) ?? (id==="settings"?tree[currentUrl.pathname.slice(10)]?.title:id==="communities"?"Communities":id==="community"?"Community":id==="premium"?"Premium":undefined) ?? (["message-requests","conversation","message-new"].includes(id)?"Messages":undefined) ?? (["history","bookmarks"].includes(id)?"History":id==="lists"?"Lists":id==="list"?(listTitle(account.lease,screen.params.id)??"List"):undefined) ?? (screen.params.handle && (id==="profile" || id==="follow-lists")?"@"+screen.params.handle:undefined) ?? (id==="post" || id==="status-short" ? "Post" : undefined) ?? screen.params.label ?? (id === "settings" ? "Settings" : id === "recovery-journal" ? "Unconfirmed actions" : "")}</strong>}
      {id==="home" ? <button className="icon-button end" aria-label="Find people to follow" onClick={()=>navigate({screen:"search-entry",params:{people:"yes"}})}><Icon name="personPlus"/></button> : id==="search"&&query?<button className="icon-button" aria-label="Search filters" onClick={()=>open("Search filters")}><Icon name="filter"/></button> : tab && id !== "chat" && <button className="icon-button end" aria-label="Settings" onClick={() => go("Settings",id==="explore"?"/settings/explore":"/settings")}><Icon name="gear"/></button>}
    </header>}
    <main key={["profile","follow-lists","bookmarks","history","lists","list","community","notifications","search","explore"].includes(id)
      ? [account.lease?.generation,id,screen.params.handle,screen.params.id,query].join("/") : screen.key} ref={scroll} className="screen">
      {signedOut ? <SignedOut request={request}/>
        : id === "handoff" && protectedPage ? <section className="unavailable">
          {protectedPage==="passcode" && <Icon name="mail" size={40}/>}
          <h2>{protectedPage === "passcode" ? "Unlock Messages" : "Continue on X"}</h2>
          {protectedPage==="passcode" && <p>X requires a passcode to unlock your messages. Enter it only on X.</p>}
          <button className="button primary" onClick={() => request(protectedPage)}>{protectedPage==="passcode"?"Unlock on X":<>Continue <WebsiteCue/></>}</button>
          <button className="button secondary" onClick={protectedPage==="passcode"?returnFromMessages:()=>back()}>Cancel</button>
        </section>
        : !account.lease && ["notifications","compose","drafts","profile","edit-profile","follow-lists","explore","search","search-entry"].includes(id) ? <WaitingForAccount/>
        : id==="compose" || id==="drafts" ? account.lease?<Composer key={account.lease.generation} lease={account.lease} list={id==="drafts"}/>:<Unavailable url={null}/>
        : (id==="search-entry" || (id==="search" && !query)) && account.lease ? <SearchEntry lease={account.lease} initial={screen.params.query??""} people={screen.params.people==="yes"}/>
        : (id==="explore" || id==="search") && account.lease ? <Discovery lease={account.lease} url={currentUrl}/>
        : id==="post-lists"?account.lease?<Engagements key={currentUrl.pathname} path={currentUrl.pathname} lease={account.lease}/>:<WaitingForAccount/>
        : id==="report" && account.lease ? <Report lease={account.lease}/>
        : id==="edit-profile" ? <Edit/>
        : ["messages","conversation","message-requests","message-new"].includes(id) ? account.lease?<Messages cancel={returnFromMessages} key={account.lease.generation+currentUrl.pathname} path={currentUrl.pathname} lease={account.lease}/>:<WaitingForAccount/>
        : ["bookmarks","history","lists","list","list-edit"].includes(id) ? account.lease?<Library lease={account.lease} path={currentUrl.pathname}/>:<WaitingForAccount/>
        : id==="notifications" && account.lease ? <Sections path={currentUrl.pathname} lease={account.lease}/>
        : id==="home" ? <Timeline/>
        : (id==="profile" || id==="follow-lists") && account.lease ? <ProfileScreen lease={account.lease} list={id==="follow-lists"} path={new URL(state.contexts.primary.url??"https://x.com/").pathname}/>
        : (id==="post" || id==="status-short") && /^\d{1,20}$/.test(screen.params.id) ? <Timeline postId={screen.params.id}/>
        : id==="setup"?<Setup/>:id==="stats"?account.lease?<Statistics key={account.lease.generation} lease={account.lease}/>:<WaitingForAccount/>
        : id==="ai-settings"?account.lease?<AISettings key={account.lease.generation} lease={account.lease}/>:<WaitingForAccount/>
        : id==="chat"||id==="chat-thread"?account.lease?<ChatScreen key={account.lease.generation} lease={account.lease} id={screen.params.id} post={screen.params.post}/>:<WaitingForAccount/>
        : id==="keep"?account.lease?<KeepScreen key={account.lease.generation} lease={account.lease}/>:<WaitingForAccount/>
        : id === "recovery-journal" ? <Recovery/>
        : id==="hashtag"?<Skeleton label="Opening search"/>
        : id==="site-action" || ["grok","calls","spaces"].includes(id) ? <SiteAction label={id==="site-action"?(currentUrl.pathname==="/logout"?"Log out":"Security"):screen.params.label??({grok:"Grok",calls:"Calls",spaces:"Spaces"} as Record<string,string>)[id]}/>
        : id==="settings" ? <Settings key={screen.key} path={currentUrl.pathname} theme={labels[choice.theme]} appearance={()=>open("Appearance")}/>
        : ["communities","community","premium"].includes(id) ? account.lease?<Overview path={currentUrl.pathname} lease={account.lease}/>:<WaitingForAccount/>
        : <Unavailable url={screen.overlay ? null : state.contexts.primary.url}/>}
    </main>
    <div className="floating">
      <ToastRegion/>{account.lease&&!layer&&!step&&id!=="compose"&&<Pill key={account.lease.generation} lease={account.lease}/>}
      {(tab || id==="profile" || id==="search") && id !== "chat" && id!=="messages" && <button {...hold} className="fab" aria-label="Compose post"
        onClick={() => navigate({screen:"compose"})}><Icon name="plus"/></button>}
    </div>
    {showNav && <nav className="bn" aria-label="Sections">{tabs.map(t => <button key={t[0]} aria-label={t[1]}
      aria-current={tab === t ? "page" : undefined} className="it icon-button" onClick={() => choose(t)}>
      <Icon name={t[2]} filled={tab === t}/></button>)}</nav>}
    {step && <Handoff step={step} cancel={cancel}/>}
    {layer && <Panel title={layer} close={() => open(layer === "Accounts" || layer === "Outside link" ? "Account" : null)}
      kind={layer === "Account" ? "drawer" : layer === "Compose" ? "menu" : "sheet"}>
      {layer==="Search filters"&&<>
        {["images","videos","links"].map(filter=><button key={filter} className="row" onClick={()=>{
          const term=query.replace(/(?:^|\s)filter:(?:images|videos|links)(?=\s|$)/gi,"").trim();
          dismiss();
          navigate({url:"/search?q="+encodeURIComponent((term+" filter:"+filter).trim()),sameDocument:true,skipGuard:true});
        }}>Only {filter}</button>)}
        <button className="row" onClick={dismiss}>Cancel</button>
      </>}
      {layer === "Account" && <>
        <button className="row" onClick={() => open("Accounts")}><span className="avatar">{account.lease?.avatar?<img className="portrait" width={40} height={40} referrerPolicy="no-referrer" src={account.lease.avatar} alt=""/>:<Icon name="person"/>}</span><span className="drawer-name">{account.lease?.displayName??account.lease?.handle??"Accounts"}{account.lease?.handle&&<small>@{account.lease.handle}</small>}</span><Icon name="more-h"/></button>
        {account.lease?.handle && <div className="drawer-counts">
          {<button onClick={()=>go("Following","/"+account.lease!.handle+"/following")}><b>{account.lease.following?.toLocaleString()}</b> Following</button>}
          {<button onClick={()=>go("Followers","/"+account.lease!.handle+"/followers")}><b>{account.lease.followers?.toLocaleString()}</b> Followers</button>}
        </div>}
        <hr/>
        {rows.filter(([,label,url])=>url || label==="Keep" || (["Profile","Lists"].includes(label)&&account.lease?.handle)).map(([icon,label,url]) => <button key={label} className="row" onClick={() => go(label,url)}>
          <Icon name={icon}/><span>{label}</span></button>)}
        <button className="row" onClick={outside}><Icon name="help"/><span>Help Center<small><WebsiteCue/> Outside link</small></span></button>
        <button className="row" aria-label="Display" onClick={() => open("Appearance")}><Icon name="sun"/></button>
      </>}
      {layer === "Accounts" && <><h2>Accounts</h2>
        <p role="status">{account.lease ? "Account verified" : account.state === "signed-out" ? "Signed out"
          : account.state === "clear-failed" ? "Couldn’t clear saved pages" : "Couldn’t verify your account on this page"}</p>
        {account.state === "clear-failed" && <button className="button secondary" onClick={() => void account.boundary.clear()}>Retry</button>}
        {account.lease&&<button className="row" onClick={async()=>{
          const lease=account.lease!;
          dismiss();
          await client.context("primary").invoke("openViewer",{}).catch(()=>null);
          if(account.boundary.current(lease))viewWebsite("primary");
        }}>Switch account <WebsiteCue/></button>}
        <button className="row" onClick={() => {dismiss(); request("login");}}>Add an existing account <WebsiteCue/></button></>}
      {layer === "Outside link" && <><h2>Browser unavailable</h2><p>{help}</p>
        <button className="row" onClick={async () => {
          try { await navigator.clipboard.writeText(help); dismiss(); show({text:"Link copied"}); }
          catch { dismiss(); show({text:"Couldn't copy the link"}); }
        }}><Icon name="copy"/>Copy link</button>
        <button className="row" onClick={() => { void client.share({url:help}).catch(() => show({text:"Couldn't share link"})); dismiss(); }}><Icon name="share"/>Share</button></>}
      {layer==="Media"&&account.lease&&<Quiet/>}
      {layer === "Appearance" && <>
        <h2>Appearance</h2>
        {account.lease&&<button className="row" onClick={()=>open("Media")}>Media · Videos and downloads</button>}
        {(Object.keys(labels) as (keyof typeof labels)[]).map(theme => <button className="row" key={theme}
          aria-pressed={choice.theme === theme} onClick={() => change({theme})}>
          <span className={'sample ' + theme}/>{labels[theme]}{choice.theme === theme && <Icon name="check"/>}</button>)}
        <h3>Dark theme for System</h3>
        {(["dim","lightsout"] as const).map(dark => <button className="row" key={dark} aria-pressed={choice.dark === dark}
          onClick={() => change({dark})}>{labels[dark]}{choice.dark === dark && <Icon name="check"/>}</button>)}
        <p>Color · Blue</p><label>Font size<input type="range" min="0" max="4" step="1" value={choice.size}
          onChange={e => change({size:e.target.valueAsNumber})}/></label>
        <div inert className="preview"><PostCell post={{id:"preview",author:{name:"Display",handle:"preview"},text:"Your posts will look like this."}}
          events={{open:previewOnly,profile:previewOnly,media:previewOnly,link:previewOnly,menu:previewOnly,action:previewOnly}}/></div>
      </>}
      {layer === "Compose" && <>
        <button className="row" onClick={() => {dismiss();navigate({screen:"drafts"});}}><Icon name="drafts"/>Drafts</button>

        <button className="row" onClick={() => { dismiss(); navigate({screen:"compose"}); }}><Icon name="plus"/>Post</button>
      </>}
      <button className="button secondary" onClick={dismiss}>Close</button>
    </Panel>}
  </div>;
}

function SiteAction({label}:{label:string}) {
  const {back,viewWebsite}=useRouter();
  return <section className="unavailable">
    <h2>{label}</h2>
    <button className="button primary" onClick={()=>viewWebsite("primary")}>Continue on X <WebsiteCue/></button>
    <button className="button secondary" onClick={()=>back()}>Back</button>
  </section>;
}
