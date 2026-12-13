import { tap as bindTap } from "hacklet/sdk/react";
import { endWake, wakeOnPress } from "./wake";

export { useLongPress, scrollMark, scrolledSince } from "hacklet/sdk/react";

export function tap(open: () => void, prepare?: () => void) {
  return bindTap(open, prepare, wakeOnPress, endWake);
}
