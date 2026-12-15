import { useEffect, useLayoutEffect, useState } from "react";
import { useHacklet } from "hacklet/sdk/react";
import { useToast } from "./feedback";

export const labels = { system: "System", light: "Light", dim: "Dim", lightsout: "Lights out" };
type Appearance = { theme: keyof typeof labels; dark: "dim" | "lightsout"; size: number };
const initial: Appearance = { theme: "system", dark: "lightsout", size: 2 };
// Only appearance is shared by all accounts on this device.
const key = "x.appearance";
function readChoice(): Appearance {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "null");
    if (v && Object.hasOwn(labels, v.theme) && ["dim","lightsout"].includes(v.dark)
      && Number.isInteger(v.size) && v.size >= 0 && v.size <= 4) return v;
  } catch { /* Storage disabled or invalid preference. */ }
  return initial;
}
const system = matchMedia("(prefers-color-scheme: dark)");

export function useAppearance() {
  const client = useHacklet();
  const { show } = useToast();
  const [choice, set] = useState(readChoice);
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

    // Reading computed style on every route change forces layout of the new list.
    const color = {light:"#ffffff",dim:"#15202b",lightsout:"#000000"}[theme];
    void client.shell.setBars({status: color, navigation: color, darkIcons: theme === "light"}).catch(() => {});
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
