import {tabs} from "./chrome/Shell";
import {Icon} from "./ui/Icon";
import { Skeleton } from "./ui/states";
import {installKeep} from "./data/keep";
import { installRelationship } from "./write/relationship";
import { installCompose } from "./write/compose";
import { installOptions } from "./write/options";
import { installEngagement } from "./write/engagement";
import {installSettings} from './write/settings';
import { createJournal } from "./write/journal";
import { RecoveryContext } from "./screens/settings/Recovery";
import { Account } from "./account/Account";
import { createBoundary } from "./account/boundary";
import { createRoot } from "react-dom/client";
import { connect } from "hacklet/sdk";
import { createRouter } from "hacklet/sdk/router";
import { HackletProvider } from "hacklet/sdk/react";
import { App } from "./app";
import { options } from "./routes";
import { Diagnostics } from "./diagnostics/Diagnostics";

declare const __HACKLET_DEBUG__: boolean;

// X's MP4 host rejects the applet origin as referrer. HTMLVideoElement
// has no referrerPolicy attribute, so apply the policy before mounting.
const referrer=document.createElement("meta");
referrer.name="referrer";
referrer.content="no-referrer";
document.head.append(referrer);
const root = createRoot(document.getElementById("root")!);
root.render(<div className="app has-tabs home-feed" aria-busy="true">
  <header className="tb"><span className="icon-button"><Icon name="person"/></span>
    <span className="mid"><Icon name="x" size={28}/></span><span className="icon-button end"><Icon name="people"/></span></header>
  <main className="screen"><div className="timelines"><button disabled>For you</button><button disabled>Following</button></div>
    <Skeleton label="Loading posts"/></main>
  <nav className="bn" aria-label="Sections">{tabs.map(([id,label,icon])=>
    <button disabled key={id} className="it icon-button" aria-label={label}><Icon name={icon} filled={id==="home"}/></button>)}</nav>
</div>);
connect().then(client => {
  const router = createRouter(client, options);
  const boundary = createBoundary(client);
  // Revoke synchronously before React can paint the returning screen.
  let shown=router.revealed();
  router.subscribe(()=>{
    const previous=shown;
    shown=router.revealed();
    if (!previous || shown) return;
    void boundary.clear().then(()=>{
      if (router.revealed() || boundary.get().state==="clear-failed") return;
      // The action context can navigate to the verification profile while
      // the primary page reloads. Never render it as the returning screen.
      if (previous==="act") router.select("primary");
      router.reload("primary");
      if (previous!=="primary") router.reload(previous);
    });
  });
  const journal = createJournal(client,boundary);
  installKeep(client,boundary);
  installSettings(client,journal,boundary);
  installRelationship(client,journal,boundary);
  installCompose(client,journal,boundary);
  const verifyPost=installEngagement(client,journal,boundary);
  installOptions(client,journal,boundary,verifyPost);
  root.render(__HACKLET_DEBUG__
    ? <Diagnostics client={client} openSignIn={() => router.viewWebsite("primary")} />
    : <HackletProvider hacklet={client} router={router}><Account.Provider value={boundary}>
      <RecoveryContext.Provider value={journal}><App /></RecoveryContext.Provider>
    </Account.Provider></HackletProvider>);
  requestAnimationFrame(() => requestAnimationFrame(() => client.ready()));
}).catch(() => root.render(<p role="alert">Couldn't connect to Hacklet.</p>));
