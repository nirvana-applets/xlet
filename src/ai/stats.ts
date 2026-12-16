import type { Hacklet } from "hacklet/sdk";
import type { Lease } from "../account/boundary";
import { change } from "./provider";
export type Metric = "asked" | "opened" | "checked" | "downloaded" | "answered";
export type Stats = Partial<Record<Metric, number>>;
export function count(c: Hacklet, l: Lease, key: Metric) {
  void change<Stats>(c, l, "private-stats", {}, (s) => ({ ...s, [key]: (s[key] ?? 0) + 1 })).catch(() => {});
}
