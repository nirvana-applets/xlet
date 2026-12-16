import type { Hacklet } from "hacklet/sdk";
import type { Lease } from "../account/boundary";

export type Chat = {
  id: string;
  title: string;
  post: string;
  snapshot?: string;
  pinned: number;
  updatedAtMs: number;
  revision: number;
};
export type Message = {
  id: string;
  role: "user" | "assistant";
  text: string;
  model: string;
  tokens: number;
  createdAtMs: number;
};
export type Page<T> = { items: T[]; next: string };
export function chats(client: Hacklet, lease: Lease) {
  return async function request<T>(path: string, method = "GET", body?: unknown) {
    if (lease.signal.aborted) throw Error("Account changed");
    const res = await client.services.request<T>("chats", "/v1/" + lease.owner + path, { method, body });
    if (lease.signal.aborted) throw Error("Account changed");
    if (res.status >= 300)
      throw Error(
        res.status === 409
          ? "Chat changed or storage full. Refresh and check your chats."
          : "Couldn’t access chats. Try again.",
      );
    return res.body;
  };
}
