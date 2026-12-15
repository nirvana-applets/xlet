export type Entry={id:string;title:string;detail?:string;path?:string;people?:string[];unread?:boolean};
export function historyKey(path:string) {
  if (path==="/i/history" || path==="/i/bookmarks") return "history-bookmarks";
  if (path==="/i/history/likes") return "history-likes";
}
export function section(path:string) {
  if (path==="/messages" || /^\/i\/chat(?:\/[^/]+(?:\/(?:info|search))?)?$/.test(path)) return "messages";
  if (/^\/\w{1,15}\/lists(?:\/memberships)?$/.test(path) || /^\/i\/lists\/\d{1,20}\/(members|followers)$/.test(path))
    return "lists-"+path.slice(1).toLowerCase().replaceAll("/","-");
  if (/^\/notifications(?:\/(verified|mentions))?$/.test(path)) return "alerts-"+(path.split("/")[2]||"all");
}
