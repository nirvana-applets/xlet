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
root.render(<Skeleton label="Opening X"/>);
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
