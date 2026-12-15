export type Action = "reply" | "repost" | "like" | "views" | "bookmark" | "share";
export type Outcome = "off" | "on" | "pending" | "failed" | "unknown";
export type Author = { name:string; handle:string; avatar?:string; badge?:"blue"|"gold"|"government" };
export type Media = { kind:"image"|"video"|"gif"; poster:string; alt:string; duration?:string };
export type Quoted = {id:string; author:Author; text:string; media?:Media[]; sensitive?:boolean};
export type Post = Quoted & {
  created?:number; truncated?:boolean; time?:string; ad?:boolean; pinned?:boolean; repostedBy?:string; note?:string;
  quote?:Quoted; card?:{title:string;url:string;image?:string};
  poll?:{label:string;percent?:number;selected?:boolean}[];
  counts?:Partial<Record<Action,number>>;
  pendingOn?:Action; actions?:Partial<Record<Action,Outcome>>;
};
export function imageUrl(raw?:string) {
  if (!raw) return;
  try {
    const url = new URL(raw);
    if (url.origin === "https://pbs.twimg.com" && !url.username && !url.password) return url.href;
  } catch { /* Missing image. */ }
}
