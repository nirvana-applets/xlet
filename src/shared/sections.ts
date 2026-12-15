export type Entry={setting?:string;enabled?:boolean;id:string;title:string;detail?:string;path?:string;people?:string[];unread?:boolean};
export function historyKey(path:string) {
  if (path==="/i/history" || path==="/i/bookmarks") return "history-bookmarks";
  if (path==="/i/history/likes") return "history-likes";
}
export function section(path:string) {
  if (/^\/settings\/(accessibility|content_you_see|contacts|audience_and_tagging|data|explore|your_tweets|spaces|notifications\/(?:filters|advanced_filters)|display)$/.test(path)) return path.slice(1).replaceAll("/","-");
  if (path==="/i/premium_sign_up") return "premium";
  if (/^\/i\/communities\/(suggested|\d{1,20}\/(?:members|about))$/.test(path)) return path.slice(3).replaceAll("/","-");
  if (path==="/messages" || /^\/i\/chat(?:\/[^/]+(?:\/(?:info|search))?)?$/.test(path)) return "messages";
  if (/^\/\w{1,15}\/lists(?:\/memberships)?$/.test(path) || /^\/i\/lists\/\d{1,20}\/(members|followers)$/.test(path))
    return "lists-"+path.slice(1).toLowerCase().replaceAll("/","-");
  if (/^\/notifications(?:\/(verified|mentions))?$/.test(path)) return "alerts-"+(path.split("/")[2]||"all");
}
