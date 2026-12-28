import test from "node:test";
import assert from "node:assert/strict";
import {FieldValue} from "firebase-admin/firestore";
import {save,changePin,remove} from "../api/admin-accounts.mjs";
import {directEmail} from "../src/firebase/directLogin.js";
const del=FieldValue.delete();
function fixtures(){
 let n=0;
 const rows=new Map([
  ["admins/g",{name:"GAURAV",role:"Super Admin",status:"Active",email:"gaurav",permissions:{}}],
  ["authusers/gOld",{adminId:"g"}],
  ["admins/s",{name:"SANTOSH",role:"Admin",status:"Active",email:"santosh",pinVersion:"old",permissions:{projects:true}}],
  ["authusers/sOld",{adminId:"s"}],["pinCredentials/s",{version:"old"}],["projects/p",{assignedTo:"s"}]
 ]);
 const users=new Map([["gOld",{uid:"gOld",email:"owner@example.com",disabled:false,password:"formerPass"}],["sOld",{uid:"sOld",email:"old@cms-pro.invalid",disabled:false}]]);
 const ref=path=>({path,id:path.split("/").at(-1),get:async()=>snap(path)});
 const snap=path=>({ref:ref(path),id:path.split("/").at(-1),exists:rows.has(path),data:()=>structuredClone(rows.get(path))});
 function read(r){if(r.path)return snap(r.path);const docs=[...rows.keys()].filter(k=>k.startsWith(r.col+"/")&&rows.get(k)[r.field]===r.value).slice(0,r.max).map(snap);return {docs,size:docs.length}}
 function write(r,obj,merge){const next=merge?{...rows.get(r.path)}:{};for(const [k,v] of Object.entries(obj)){if(v?.isEqual?.(del))delete next[k];else next[k]=structuredClone(v)}rows.set(r.path,next)}
 const db={doc:ref,collection:col=>({doc:()=>ref(col+"/new"+(++n)),where:(field,op,value)=>({limit:max=>({col,field,value,max,get:async()=>read({col,field,value,max})})})}),
  runTransaction:async fn=>{const writes=[];const result=await fn({get:async r=>read(r),set:(r,v,o)=>writes.push(()=>write(r,v,o?.merge)),update:(r,v)=>writes.push(()=>write(r,v,true)),delete:r=>writes.push(()=>rows.delete(r.path))});writes.forEach(f=>f());return result;}};
 const auth={
  createUser:async p=>{if([...users.values()].some(u=>u.email===p.email))throw Object.assign(Error("exists"),{code:"auth/email-already-exists"});const uid="native"+(++n),u={...p,uid,disabled:false};users.set(uid,u);return u},
  setCustomUserClaims:async(uid,claims)=>{users.get(uid).claims=claims},
  getUser:async uid=>{if(!users.has(uid))throw Object.assign(Error("missing"),{code:"auth/user-not-found"});return users.get(uid)},
  deleteUser:async uid=>{users.delete(uid)},
  updateUser:async(uid,p)=>Object.assign(users.get(uid),p),
  revokeRefreshTokens:async uid=>{users.get(uid).revoked=true}
 };
 const me={id:"g",uid:"gOld",row:rows.get("admins/g"),decoded:{uid:"gOld",firebase:{sign_in_provider:"custom"},auth_time:10}};
 return {rows,users,db,auth,me};
}
const profile=(id,email,password)=>({id,email,password,name:email.toUpperCase(),role:"Admin",status:"Active",permissions:{projects:true}});
test("new Admin is linked to a native Firebase password account; no PIN hash or plaintext in Firestore",async()=>{
 const f=fixtures();
 const {id}=await save(profile(undefined,"vivek","012345"),f.auth,f.db,f.me);
 const row=f.rows.get("admins/"+id),u=f.users.get(row.directUid);
 assert.equal(u.email,await directEmail("vivek"));assert.equal(u.password,"012345");
 assert.equal(u.claims.cmsAdminId,id);
 assert.deepEqual(f.rows.get("authusers/"+u.uid),{adminId:id});
 assert(!Object.hasOwn(row,"password"));assert(!f.rows.has("pinCredentials/"+id));
 assert.equal(f.rows.get("loginNames/vivek").adminId,id);
});
test("reset old 4-digit Admin migrates same ERP ID, removes old link and PIN record; later native reset works",async()=>{
 const f=fixtures();
 await save(profile("s","santosh","012345"),f.auth,f.db,f.me);
 const row=f.rows.get("admins/s"),uid=row.directUid;
 assert.equal(f.rows.get("projects/p").assignedTo,"s");
 assert(!f.rows.has("authusers/sOld"));assert(!f.rows.has("pinCredentials/s"));
 assert(!row.pinVersion);
 await save(profile("s","santosh","654321"),f.auth,f.db,f.me);
 assert.equal(f.users.get(uid).password,"654321");assert(f.users.get(uid).revoked);
 assert(f.rows.get("admins/s").directAfter>0);
 await remove({id:"s"},f.auth,f.db,f.me);
 assert(!f.rows.has("authusers/"+uid));assert(!f.users.has(uid));
});
test("failed transaction cleans up unlinked Auth account; cannot assign an existing username",async()=>{
 const f=fixtures();
 f.rows.set("loginNames/vivek",{adminId:"s"});
 const count=f.users.size;
 await assert.rejects(save(profile(undefined,"vivek","012345"),f.auth,f.db,f.me),{status:409});
 assert.equal(f.users.size,count);
 const bad={...f.me,uid:"sOld",id:"s",decoded:{uid:"sOld",firebase:{sign_in_provider:"custom"},cmsPinVersion:"old"}};
 await assert.rejects(save(profile(undefined,"tester","012345"),f.auth,f.db,bad),{status:403});
 assert.equal(f.users.size,count);
});
test("Super Admin self-migration retains real email recovery, requires current password",async()=>{
 const f=fixtures();const original=globalThis.fetch;
 globalThis.fetch=async(url,opts)=>{const p=JSON.parse(opts.body);const ok=p.email==="owner@example.com"&&p.password==="formerPass";return {ok,json:async()=>ok?{localId:"gOld",idToken:"stub"}:{}}};
 try{
   await assert.rejects(changePin({current:"wrong",next:"012345"},f.auth,f.db,f.me,{headers:{}}),{status:401});
   const result=await changePin({current:"formerPass",next:"012345"},f.auth,f.db,f.me,{headers:{}});
   const row=f.rows.get("admins/g");
   assert.equal(result.loginId,"gaurav");assert.equal(row.recoveryUid,"gOld");
   assert.equal(f.rows.get("authusers/gOld").adminId,"g");
   assert.equal(f.rows.get("authusers/"+row.directUid).adminId,"g");
   assert.equal(f.users.get("gOld").email,"owner@example.com");
 }finally{globalThis.fetch=original}
});
