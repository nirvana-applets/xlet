import { mount } from "@nirvanacp/sdk/react";
import { App } from "./app";
import { decide, OVERLAY_SCREENS, ROUTES, signInUrl } from "./routes";
import "./theme.css";
import "./styles/x2.css";
import "./styles/x3.css";
import "./styles/x4.css";
import "./styles/x5.css";
import "./styles/x6.css";
import "./styles/x7.css";
import { applyStoredTheme } from "./ui/themes";
import "./ui/scrolling";

// The last theme, before anything paints; the stored settings confirm it once they load.
applyStoredTheme();

// X's video host refuses requests that carry the applet's address as the referrer.
const referrer = document.createElement("meta");
referrer.name = "referrer";
referrer.content = "no-referrer";
document.head.prepend(referrer);

// A page that is late or failed keeps its applet screen (the router's default), which draws its own
// loading and error states. X is a single-page website, so a navigation moves inside the current
// document unless its route says to load (a search, in `routes.ts`).
void mount(<App />, {
  router: { routes: ROUTES, screens: OVERLAY_SCREENS, navigation: "inPage", account: { signedIn: { reader: "account" }, signInUrl }, decide },
});
