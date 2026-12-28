// Public deterministic, non-deliverable address; no real email or password stored here.
export const validLoginId=value=>typeof value==="string"&&/^[a-z0-9][a-z0-9._-]{2,39}$/i.test(value.trim());
export const validDirectPassword=value=>typeof value==="string"&&/^\d{6}$/.test(value);
export async function directEmail(login){
  if(!validLoginId(login))throw Error("Enter a valid Login ID.");
  const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(login.trim().toLowerCase()));
  return "cms-"+Array.from(new Uint8Array(hash).slice(0,24),n=>n.toString(16).padStart(2,"0")).join("")+"@cms-pro.invalid";
}
export function directSessionAllowed(row,uid,provider,authTime){
  return provider==="password"&&(
    (row.directUid===uid&&Number.isFinite(authTime)&&authTime>=(row.directAfter??0))||
    (row.role==="Super Admin"&&typeof row.recoveryUid==="string"&&row.recoveryUid===uid)
  );
}
