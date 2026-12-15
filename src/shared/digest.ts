// Recovery compares an exact draft without keeping its text in the journal.
export async function digest(text:string) {
  const bytes=new TextEncoder().encode(text.replace(/\r\n?/g,"\n").normalize("NFC"));
  const hash=await crypto.subtle.digest("SHA-256",bytes);
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("");
}
