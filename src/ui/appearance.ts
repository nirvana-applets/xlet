import { useEffect, useLayoutEffect, useState } from "react";
import { useHacklet } from "hacklet/sdk/react";
import { useToast } from "./feedback";

export const labels = { system: "System", light: "Light", dim: "Dim", lightsout: "Lights out",
  "solarized-light": "Solarized Light", "solarized-dark": "Solarized Dark", "white": "White", "black": "Black", "dusk": "Dusk", "harbor": "Harbor", "moss": "Moss", "lagoon": "Lagoon", "ember": "Ember", "cherry": "Cherry", "porcelain": "Porcelain", "mist": "Mist" };
type Appearance = { theme: keyof typeof labels; dark: "dim" | "lightsout"; size: number };
const initial: Appearance = { theme: "system", dark: "lightsout", size: 2 };
// Only appearance is shared by all accounts on this device.
const key = "x.appearance";
export function readChoice(): Appearance {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null");
    if (v && Object.hasOwn(labels, v.theme) && ["dim","lightsout"].includes(v.dark)
      && Number.isInteger(v.size) && v.size >= 0 && v.size <= 4) return v;
  } catch { /* Storage disabled or invalid preference. */ }
  return initial;
}
const system = matchMedia("(prefers-color-scheme: dark)");

export function restoreBars(client:ReturnType<typeof useHacklet>) {
  const theme=document.documentElement.dataset.theme as Exclude<Appearance["theme"],"system">;
  // Reading computed style on every route change forces layout of the new list.
  const color = {light:"#ffffff",dim:"#15202b",lightsout:"#000000",
    "solarized-light": "#fdf6e3", "solarized-dark": "#002b36", "white": "#ffffff", "black": "#000000", "dusk": "#12142b", "harbor": "#0a1630", "moss": "#0b120d", "lagoon": "#06191f", "ember": "#170d08", "cherry": "#0d0809", "porcelain": "#f6efe8", "mist": "#eff0f4"}[theme];
  void client.shell.setBars({status: color, navigation: color, darkIcons: ["light", "solarized-light", "white", "porcelain", "mist"].includes(theme)}).catch(() => {});
}

export function useAppearance() {
  const client = useHacklet();
  const { show } = useToast();
  const [choice, set] = useState(readChoice);
  useEffect(()=>{
    const sync=()=>set(readChoice());
    window.addEventListener(key,sync);
    return ()=>window.removeEventListener(key,sync);
  },[]);
  const [dark, update] = useState(system.matches);
  useEffect(() => {
    const change = () => update(system.matches);
    system.addEventListener("change", change);
    return () => system.removeEventListener("change", change);
  }, [client, show]);
  const theme = choice.theme === "system" ? dark ? choice.dark : "light" : choice.theme;
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;

    restoreBars(client);
  }, [theme, client]);
  useLayoutEffect(()=>{
    document.documentElement.style.setProperty("--scale",String([.85,.93,1,1.12,1.25][choice.size]));
  },[choice.size]);
  function change(patch: Partial<Appearance>) {
    const value = {...choice, ...patch};
    set(value);
    if (client.limits.haptics) void client.haptics.tick({kind: "selection"});
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch { show({text: "Couldn't save appearance"}); }
  }
  return {choice, change};
}
