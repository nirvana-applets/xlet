import { useRouter } from "hacklet/sdk/react";
import { destination } from "./routes";
import { ToastProvider, ToastRegion } from "./ui/feedback";
import { Unavailable } from "./screens/system/Unavailable";
import "./ui/theme.css";

export function App() {
  const { screen, state } = useRouter();
  if (!screen) return <p role="status">Opening X…</p>;
  return <ToastProvider>
    <main className="app" data-screen={destination(screen)}>
      <Unavailable url={screen.overlay ? null : state.contexts.primary.url} />
    </main>
    <ToastRegion />
  </ToastProvider>;
}
