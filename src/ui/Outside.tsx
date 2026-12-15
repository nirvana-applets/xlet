import type {Hacklet} from "hacklet/sdk";
export async function openBrowser(client:Hacklet,url:string){
  const target=new URL(url);
  if(target.protocol!=="https:"||target.username||target.password||target.origin==="https://x.com")return false;
  try {return "opened" in await client.browser.open({url:target.href});}
  catch{return false;}
}
