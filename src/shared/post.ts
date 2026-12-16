export type Action = "reply" | "repost" | "like" | "views" | "bookmark" | "share";
export type Outcome = "off" | "on" | "pending" | "failed" | "unknown";
export type Author = { name:string; handle:string; avatar?:string; badge?:"blue"|"gold"|"government" };
export type Media = { kind:"image"|"video"|"gif"; poster:string; alt:string; ratio?:number; variants?:Variant[]; hls?:string; duration?:string };
export type Quoted = {id:string; author:Author; text:string; media?:Media[]; sensitive?:boolean};
export type Post = Quoted & {
  replyTo?:string; linkLabels?:Record<string,string>; focalAlias?:string; edited?:boolean; created?:number; truncated?:boolean; time?:string; ad?:boolean; pinned?:boolean; repostedBy?:string; note?:string;
  quote?:Quoted; card?:{title:string;url:string;image?:string};
  poll?:{label:string;percent?:number;selected?:boolean}[];
  counts?:Partial<Record<Action,number>>;
  failed?:Action[]; pendingOn?:Action; actions?:Partial<Record<Action,Outcome>>;
};
export function imageUrl(raw?:string) {
  if (!raw) return;
  try {
    const url = new URL(raw);
    if (url.origin === "https://pbs.twimg.com" && !url.username && !url.password) return url.href;
  } catch { /* Missing image. */ }
}
export function mediaImage(raw:string,size:"small"|"large") {
  const safe=imageUrl(raw);
  if(!safe)return;
  const url=new URL(safe);
  if(url.pathname.startsWith("/media/") && url.searchParams.has("name"))url.searchParams.set("name",size);
  else if(size==="small" && !url.search && /^\/(media|ext_tw_video_thumb|amplify_video_thumb|tweet_video_thumb)\//.test(url.pathname)){
    // Timeline records also carry plain filenames without a size query.
    const file=url.pathname.match(/^(.+)\.(jpg|png|webp)$/);
    if(file){
      url.pathname=file[1];
      url.searchParams.set("format",file[2]);
      url.searchParams.set("name",size);
    }
  }
  return url.href;
}
export function videoUrl(input:unknown,hls=false) {
  if (typeof input!=="string" || input.length>2048 || !URL.canParse(input)) return;
  const url=new URL(input);
  if (url.origin==="https://video.twimg.com" && !url.username && !url.password && (hls?/\.m3u8$/i:/\.mp4$/i).test(url.pathname)) return url.href;
}
export type Variant={url:string;bitrate:number;label:string};
