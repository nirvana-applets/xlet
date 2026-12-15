import { createRoot } from "react-dom/client";
import { connect } from "hacklet/sdk";
import { createRouter } from "hacklet/sdk/router";
import { Diagnostics } from "./diagnostics/Diagnostics";

declare const __HACKLET_DEBUG__: boolean;

const root = createRoot(document.getElementById("root")!);
root.render(<p role="status">Opening X…</p>);
connect().then(client => {
  createRouter(client, {
    routes: [{ id: "home", pattern: "/home", screen: "home" }],
    decide: () => "custom",
  });
  root.render(__HACKLET_DEBUG__
    ? <Diagnostics client={client} />
    : <p role="status">X is unavailable in this build.</p>);
  requestAnimationFrame(() => requestAnimationFrame(() => client.ready()));
}).catch(() => root.render(<p role="alert">Couldn't connect to Hacklet.</p>));
