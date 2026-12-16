import { createContext, useContext, useSyncExternalStore } from "react";
import type { Boundary } from "./boundary";

export const Account = createContext<Boundary | null>(null);
export function useAccount() {
  const boundary = useContext(Account)!;
  return { boundary, ...useSyncExternalStore(boundary.subscribe, boundary.get) };
}
