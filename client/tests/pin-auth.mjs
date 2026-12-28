import test from "node:test";
import assert from "node:assert/strict";
import {validPin,makeCredential,checkPin,sessionAllowed,issuePinToken} from "../server/pin-auth.mjs";
const id="admin1",uid="uid1";
const profilePath="admins/"+id,credentialPath="pinCredentials/"+id;
const req=()=>({headers:{}});
function fakeDb(profile,record){
  const rows=new Map([[profilePath,profile],[credentialPath,record],["authusers/"+uid,{adminId:id}]]);
  const snap=ref=>({data:()=>structuredClone(rows.get(ref.path))});
  return {rows,doc:path=>({path,get:async()=>snap({path})}),async runTransaction(fn){
    const writes=[];
    const tx={get:async ref=>snap(ref),set:(ref,data)=>writes.push(()=>rows.set(ref.path,structuredClone(data))),update:(ref,data)=>writes.push(()=>rows.set(ref.path,{...rows.get(ref.path),...data}))};
    const result=await fn(tx);writes.forEach(w=>w());return result;
  }};
}
test("PIN length and leading zeros",()=>{
  assert(validPin("0123","Admin"));assert(!validPin("12345","Admin"));assert(!validPin("1234","Super Admin"));assert(validPin("012345","Super Admin"));assert(!validPin("01234567","Super Admin"));assert(!validPin(1234,"Admin"));
});
test("first login without a link; persistent lock after 5 failures; leading zero",async()=>{
  const made=await makeCredential("0123","Admin",uid);
  const db=fakeDb({role:"Admin",status:"Active",pinVersion:made.record.version},made.record);
  assert.equal(made.record.kind,"direct");
  assert(!Object.hasOwn(made,"proof"));
  assert(!Object.hasOwn(made.record,"pin"));
  assert.equal((await checkPin(db,req(),id,"0123")).uid,uid);
  for(let i=0;i<5;i++)await assert.rejects(checkPin(db,req(),id,"9999"),{status:i===4?429:401});
  await assert.rejects(checkPin(db,req(),id,"0123"),{status:429});
  const reset=await makeCredential("4567","Admin",uid);
  db.rows.set(credentialPath,reset.record);
  db.rows.get(profilePath).pinVersion=reset.record.version;
  await assert.rejects(checkPin(db,req(),id,"0123"),{status:401});
  assert.equal((await checkPin(db,req(),id,"4567")).uid,uid);
  const changed=await checkPin(db,req(),id,"4567","4321");
  assert.notEqual(changed.version,reset.record.version);
  assert(!sessionAllowed(db.rows.get(profilePath),{firebase:{sign_in_provider:"custom"},cmsPinVersion:reset.record.version}));
  assert(sessionAllowed(db.rows.get(profilePath),{firebase:{sign_in_provider:"custom"},cmsPinVersion:changed.version}));
  assert.equal((await checkPin(db,req(),id,"4321")).uid,uid);
  db.rows.get(profilePath).status="Inactive";
  await assert.rejects(checkPin(db,req(),id,"4321"),{status:401});
});
test("Super Admin direct login, disabled Firebase account and recovery boundaries",async()=>{
  const made=await makeCredential("123456","Super Admin",uid);
  const p={role:"Super Admin",status:"Active",pinVersion:made.record.version};
  const db=fakeDb(p,made.record);
  assert(!sessionAllowed(p,{firebase:{sign_in_provider:"password"}}));
  assert(sessionAllowed({...p,pinRecovery:true},{firebase:{sign_in_provider:"password"}}));
  assert(!sessionAllowed({...p,role:"Admin",pinRecovery:true},{firebase:{sign_in_provider:"password"}}));
  const verified=await checkPin(db,req(),id,"123456");
  const auth={getUser:async()=>({disabled:false}),createCustomToken:async(u,claims)=>{assert.equal(u,uid);assert.equal(claims.cmsPinVersion,verified.version);assert.equal(claims.cmsAdminId,id);return "test-token"}};
  assert.equal((await issuePinToken(auth,db,req(),{},id,verified)).token,"test-token");
  await assert.rejects(issuePinToken({...auth,getUser:async()=>({disabled:true})},db,req(),{},id,verified),{status:401});
  db.rows.get(credentialPath).kind="activation";
  await assert.rejects(checkPin(db,req(),id,"123456"),{status:409});
});
