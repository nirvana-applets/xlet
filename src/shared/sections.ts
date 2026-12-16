import {messageKey} from "./messages";
export type Entry={verified?:boolean;time?:string;activity?:"Likes"|"Follows"|"Mentions";mine?:boolean;canReact?:boolean;avatars?:string[];setting?:string;enabled?:boolean;id:string;title:string;detail?:string;path?:string;people?:string[];unread?:boolean};
export function historyKey(path:string) {
  if (path==="/i/history" || path==="/i/bookmarks") return "history-bookmarks";
  if (path==="/i/history/likes") return "history-likes";
}
export function section(path:string) {
  const activity=postList(path);if(activity)return activity.key;
  if (/^\/settings\/(blocked\/all|muted\/all|muted_keywords|direct_messages|languages|accessibility|content_you_see|contacts|audience_and_tagging|data|explore|your_tweets|spaces|notifications\/(?:filters|advanced_filters)|display)$/.test(path)) return path.slice(1).replaceAll("/","-");
  if (path==="/i/premium_sign_up") return "premium";
  if (/^\/i\/communities\/(suggested|\d{1,20}\/(?:members|about))$/.test(path)) return path.slice(3).replaceAll("/","-");
  const chat=messageKey(path);if(chat)return chat;
  if (/^\/\w{1,15}\/lists(?:\/memberships)?$/.test(path) || /^\/i\/lists\/\d{1,20}\/(members|followers)$/.test(path))
    return "lists-"+path.slice(1).toLowerCase().replaceAll("/","-");
  if (/^\/notifications(?:\/(verified|mentions))?$/.test(path)) return "alerts-"+(path.split("/")[2]||"all");
}

export function postList(path:string){
  const match=path.match(/^\/(\w{1,15})\/status\/(\d{1,20})\/(quotes|retweets|likes|hidden|history)$/);
  if(match)return {handle:match[1].toLowerCase(),id:match[2],kind:match[3],key:"post-"+match[2]+"-"+match[3]};
}
