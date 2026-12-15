import { Shell } from "./chrome/Shell";
import { ToastProvider } from "./ui/feedback";
import "./ui/theme.css";

export function App() {
  return <ToastProvider><Shell /></ToastProvider>;
}
