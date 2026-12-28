import {directSessionAllowed} from "../src/firebase/directLogin.js";
import { randomBytes, randomUUID, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt);
const minutes = 60_000;
const deviceLifetime = 30 * 24 * 60 * minutes;
export const fail = (status, message) => Object.assign(new Error(message), {status});
const digest = value => createHash("sha256").update(value).digest("hex");
const equal = (a,b) => typeof a==="string" && typeof b==="string" && a.length===b.length && timingSafeEqual(Buffer.from(a),Buffer.from(b));
export const validPin = (pin,role) => typeof pin==="string" && (role==="Super Admin"?/^\d{6}$/:/^\d{4}$/).test(pin);
const validExistingPin=(pin,role)=>validPin(pin,role)||(role==="Super Admin"&&typeof pin==="string"&&/^\d{8}$/.test(pin));
export const pinMessage = role => role==="Super Admin"?"Enter a 6-digit PIN.":"Enter a 4-digit PIN.";
const cookieName = id => "cms_device_"+digest(id).slice(0,24);
function deviceCookie(req,id){
  const name=cookieName(id)+"=";
  const value=String(req.headers.cookie||"").split(";").map(v=>v.trim()).find(v=>v.startsWith(name))?.slice(name.length);
  return /^[A-Za-z0-9_-]{43}$/.test(value||"")?value:"";
}
export function writeDeviceCookie(req,res,id,value){
  res.setHeader("Set-Cookie",cookieName(id)+"="+value+"; Path=/api/admin-accounts; HttpOnly; SameSite=Strict; Max-Age="+(deviceLifetime/1000)+(req.localERP?"":"; Secure"));
}
async function pinHash(pin,salt,proof){
  // Salted PIN hash. Legacy trusted-device records include their separate proof.
  return (await derive(pin+"\0"+proof,salt,32,{N:32768,r:8,p:1,maxmem:64*1024*1024})).toString("hex");
}
export async function makeCredential(pin,role,uid){
  if(!validPin(pin,role))throw fail(400,pinMessage(role));
  const salt=randomBytes(16).toString("hex");
  return {record:{uid,version:randomUUID(),salt,hash:await pinHash(pin,salt,""),kind:"direct",failures:0,lockedUntil:0}};
}
export function sessionAllowed(row,token){
  if(row?.directUid)return directSessionAllowed(row,token.uid||token.sub,token.firebase?.sign_in_provider,token.auth_time);
  return !row?.pinVersion || (token.firebase?.sign_in_provider==="custom" && token.cmsPinVersion===row.pinVersion) ||
    (row.role==="Super Admin" && row.pinRecovery===true && token.firebase?.sign_in_provider==="password");
}
function active(row){return row?.status==="Active" && ["Admin","Manager","Super Admin"].includes(row.role) && !Object.hasOwn(row,"password")}
const denied=()=>fail(401,"Invalid login or PIN. Check your details or ask Super Admin to reset your PIN.");
// Persist failures transactionally across browser sessions and server instances.
export async function checkPin(db,req,id,pin,replacePin=null){
  const ref=db.doc("pinCredentials/"+id), profileRef=db.doc("admins/"+id);
  const outcome=await db.runTransaction(async tx=>{
    const [p,c]=await Promise.all([tx.get(profileRef),tx.get(ref)]);
    const row=p.data(), cred=c.data(), now=Date.now();
    if(!active(row)||!cred||row.pinVersion!==cred.version||!validExistingPin(pin,row.role))return {error:401};
    if(replacePin!==null&&!validPin(replacePin,row.role))return {error:400,message:pinMessage(row.role)};
    if(cred.kind==="activation")return {error:409,message:"This account uses the old setup. Ask Super Admin to reset its PIN once."};
    const direct=cred.kind==="direct";
    const proof=direct?"":deviceCookie(req,id);
    if(!direct&&(!/^[A-Za-z0-9_-]{43}$/.test(proof)||!equal(digest(proof),cred.proofHash)||cred.expires<=now))
      return {error:409,message:"This account uses the old setup. Reset its PIN once."};
    if(direct?(cred.failures>=5):(cred.lockedUntil>now))return {error:429};
    if(!equal(await pinHash(pin,cred.salt,proof),cred.hash)){
      const failures=(direct?cred.failures||0:(cred.lockedUntil&&cred.lockedUntil<=now?0:cred.failures||0))+1;
      tx.update(ref,{failures,lockedUntil:!direct&&failures>=5?now+15*minutes:0});
      return {error:failures>=5?429:401};
    }
    if(replacePin!==null){
      const made=await makeCredential(replacePin,row.role,cred.uid);
      tx.set(ref,made.record);
      tx.update(profileRef,{pinVersion:made.record.version});
      return {uid:cred.uid,version:made.record.version};
    }
    if(cred.failures||cred.lockedUntil)tx.update(ref,{failures:0,lockedUntil:0});
    return {uid:cred.uid,version:cred.version};
  });
  if(outcome.error===429)throw fail(429,"Account locked after 5 wrong PIN attempts. Ask Super Admin to reset your PIN; Super Admin may use account recovery.");
  if(outcome.error===400||outcome.error===409)throw fail(outcome.error,outcome.message);
  if(outcome.error)throw denied();
  return outcome;
}
export async function issuePinToken(auth,db,req,res,id,verified){
  const [link,user,profile]=await Promise.all([db.doc("authusers/"+verified.uid).get(),auth.getUser(verified.uid),db.doc("admins/"+id).get()]);
  const row=profile.data();
  if(user.disabled||link.data()?.adminId!==id||!active(row)||row.pinVersion!==verified.version)throw denied();
  const token=await auth.createCustomToken(verified.uid,{cmsPinVersion:verified.version,cmsAdminId:id});
  if(verified.device)writeDeviceCookie(req,res,id,verified.device);
  return {token};
}
