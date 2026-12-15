export type Entry={id:string;title:string;detail?:string;path?:string;people?:string[];unread?:boolean};
export function section(path:string) {
  if (/^\/notifications(?:\/(verified|mentions))?$/.test(path)) return "alerts-"+(path.split("/")[2]||"all");
}
