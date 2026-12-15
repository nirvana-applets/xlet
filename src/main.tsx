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

const root = createRoot(document.getElementById("root")!);
root.render(<p role="status">Opening X…</p>);
connect().then(client => {
  const router = createRouter(client, options);
  root.render(__HACKLET_DEBUG__
    ? <Diagnostics client={client} openSignIn={() => router.viewWebsite("primary")} />
    : <HackletProvider hacklet={client} router={router}><Account.Provider value={createBoundary(client)}><App /></Account.Provider></HackletProvider>);
  requestAnimationFrame(() => requestAnimationFrame(() => client.ready()));
}).catch(() => root.render(<p role="alert">Couldn't connect to Hacklet.</p>));
