import type {Hacklet} from "hacklet/sdk";
import type {Boundary,Lease} from "../account/boundary";
import type {Post} from "../shared/post";

export type Folder={id:string;name:string;color:string;revision:number;count:number};
export type Library={namespace:{revision:number};folders:Folder[];counts:{all:number;unfiled:number}};
export type Copy={id:string;name:string;handle:string;text:string;created?:number;truncated:boolean;media:{kind:string;alt:string}[]};
export type Saved={itemId:string;url:string;snapshot:Copy;note:string;folderIds:string[];revision:number;savedAtMs:number};
export type Page={bookmarks:Saved[];next:string|null};
export const colors=["","blue","green","yellow","orange","red","pink","purple","gray"];
const path=(owner:string)=>"/v1/namespaces/x:"+"id:"+owner.slice(2);
const checkpoint=(owner:string)=>({collection:"keep",key:owner});
type Preferences={also?:boolean;last?:string;recent?:string[]};

function bound(text:string,limit:number){
  const bytes=new TextEncoder().encode(text);
  return bytes.length<=limit?text:new TextDecoder().decode(bytes.slice(0,limit-4)).replace(/�$/,"")+"…";
}
export function archive(post:Post) {
  if(post.ad||!/^\d{1,20}$/.test(post.id)||!/^\w{1,15}$/.test(post.author.handle))throw Error("Unavailable post");
  const {handle,name}=post.author;
  const text=bound(post.text,18000);
  const snapshot:Copy={id:post.id,name:name.slice(0,120),handle,text,created:post.created,truncated:!!post.truncated||text!==post.text,
    media:(post.media??[]).slice(0,4).map(m=>({kind:m.kind,alt:bound(m.alt,900)}))};
  if(new TextEncoder().encode(JSON.stringify(snapshot)).length>32768)throw Error("Post is too large to save");
  return {snapshot,url:"https://x.com/"+handle+"/status/"+post.id,revision:null,searchText:bound(handle+" "+name+" "+text,4096)};
}
export function keep(client:Hacklet,lease:Lease) {
  function current(){if(lease.signal.aborted) throw Error("Account changed");}
  async function request<T>(suffix="",method="GET",body?:unknown){
    current();
    const result=await client.services.request<T>("library",path(lease.owner)+suffix,{method,body});
    current();
    if(result.status===409)throw Error("Library changed or limit reached. Refresh before editing.");
    if(result.status===400)throw Error("Check the name or size and try again.");
    if(result.status>=300)throw Error("Library unavailable. Refresh to check.");
    return result.body;
  }
  async function init(){await request("","PUT",{label:"X"});}
  const entry=checkpoint(lease.owner);
  async function preferences(){
    current();
    const doc=(await client.storage.get<Preferences>(entry.collection,entry.key)).document;
    current();
    return doc;
  }
  return {
    init,request,preferences,
    async update(change:Preferences){
      const doc=await preferences();
      await client.storage.commit({checks:[{...entry,expectedRevision:doc?.revision??null}],puts:[{...entry,value:{...doc?.value,...change}}]});
      current();
    },
    async library(){
      current();
      const result=await client.services.request<Library>("library",path(lease.owner));
      current();
      if(result.status===200)return result.body;
      if(result.status!==404)throw Error("Library unavailable");
      await init();
      return request<Library>();
    },
    page(folder:string,q:string,after=""){
      const params=new URLSearchParams({limit:"50"});
      if(folder)params.set("folder",folder);
      if(q.trim())params.set("q",q.trim());
      if(after)params.set("after",after);
      return request<Page>("/bookmarks?"+params);
    },
    async existing(id:string){
      if (!/^\d{1,20}$/.test(id)) throw Error("Invalid post id");
      current();
      const result=await client.services.request<Saved>("library",path(lease.owner)+"/bookmarks/"+id);
      current();
      if(result.status===404)return;
      if(result.status!==200)throw Error("Couldn’t read saved copy");
      return result.body;
    },
    save(post:Post,folderIds:string[]=[]){
      return request<Saved>("/bookmarks/"+post.id,"PUT",{...archive(post),folderIds});
    },
    create(name:string,color=""){return request<Folder>("/folders","POST",{id:crypto.randomUUID(),name,color});}
  };
}
export type Keep=ReturnType<typeof keep>;
export function installKeep(client:Hacklet,boundary:Boundary){
  boundary.register("keep",{clear(){},async erase(owner){
    const route=path(owner);
    const {status,body}=await client.services.request<Library>("library",route);
    if(status===200){
      const response=await client.services.request("library",route+"?revision="+body.namespace.revision,{method:"DELETE"});
      if(response.status!==204)throw Error("Library changed");
    }else if(status!==404)throw Error("Library unavailable");
    const entry=checkpoint(owner);
    const doc=(await client.storage.get(entry.collection,entry.key)).document;
    if(doc)await client.storage.commit({checks:[{...entry,expectedRevision:doc.revision}],deletes:[entry]});
  }});
}
