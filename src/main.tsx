import { mount } from "@nirvanacp/sdk/react";
import { App } from "./app";
import { OVERLAY_SCREENS, ROUTES, signInUrl } from "./routes";
import "./theme.css";
import { applyStoredTheme } from "./ui/themes";

// The last theme, before anything paints; the stored settings confirm it once they load.
applyStoredTheme();

// X's video host refuses requests that carry the applet's address as the referrer.
const referrer = document.createElement("meta");
referrer.name = "referrer";
referrer.content = "no-referrer";
document.head.prepend(referrer);

// A page that is late or failed keeps its applet screen, which draws its own loading and error states.
void mount(<App />, {
  router: { routes: ROUTES, screens: OVERLAY_SCREENS, onError: "applet", account: { signedIn: { reader: "account" }, signInUrl } },
});
