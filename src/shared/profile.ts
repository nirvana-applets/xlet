export type Person={verified?:boolean;id:string;handle:string;name:string;avatar?:string;bio?:string;isFollowing?:boolean};
export type Profile=Person & {banner?:string;category?:string;born?:string;linkLabel?:string;followers?:number;following?:number;location?:string;link?:string;joined?:string;tabs:string[];state?:string;relationship?:string};
export function profileScope(path:string) {
  const parts=path.match(/^\/(\w{1,15})(?:\/(with_replies|media|likes|highlights|articles|videos|reposts|followers|following|verified_followers|followers_you_follow))?$/);
  if (!parts || /^(home|explore|search|notifications|settings|messages|i|login|logout|signup|compose)$/i.test(parts[1])) return;
  return "user-"+parts[1].toLowerCase()+"-"+(parts[2]||"posts");
}
