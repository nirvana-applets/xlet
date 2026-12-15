import type {Lease} from "../account/boundary";
export const chatIntent=new WeakMap<Lease,{handle?:string;url?:string}>();
export function messageKey(path:string) {
  if(path==="/messages" || path==="/i/chat")return "messages";
  const part=path.match(/^\/i\/chat\/(requests|compose|[a-zA-Z0-9_-]{1,100})$/)?.[1];
  if(part)return "messages-"+part;
}
export type ChatAction={owner:string;path:string;kind:"clear"|"send"|"react"|"search"|"choose"|"open";id?:string;text?:string;receipt?:string};

