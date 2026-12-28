import process from "node:process";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import {checkPin,issuePinToken,sessionAllowed} from "../server/pin-auth.mjs";

import {directEmail,validDirectPassword} from "../src/firebase/directLogin.js";

const projectId = "cms-pro-560ff";
const webApiKey = "AIzaSyAjHPafUpkUCvTLjlghC_b4zb6phsfs6c8";
const validLogin = /^[a-z0-9][a-z0-9._-]{2,39}$/;
const loginId = value => String(value ?? "").trim().toLowerCase();
const fail = (status, message) => Object.assign(new Error(message), { status });
function services() {
  const account = JSON.parse(process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT || "{}");
  if (account.project_id !== projectId || !account.private_key || !account.client_email) throw fail(503,"Admin service not configured.");
  const app = getApps()[0] || initializeApp({credential:cert(account),projectId});
  return { auth:getAuth(app),db:getFirestore(app) };
}
async function actor(req, auth, db, superOnly=true) {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw fail(401,"Sign in first.");
  let decoded;
  try { decoded=await auth.verifyIdToken(token,true); } catch { throw fail(401,"Sign in again."); }
  const link=await db.doc("authusers/"+decoded.uid).get();
  const id=link.data()?.adminId;
  if (typeof id!=="string"||!id||id.includes("/")) throw fail(403,"Access denied.");
  const profile=await db.doc("admins/"+id).get();
  const row=profile.data();
  if(!row||row.status!=="Active"||!["Super Admin","Admin","Manager"].includes(row.role)||Object.hasOwn(row,"password")||!sessionAllowed(row,decoded)||(superOnly&&row.role!=="Super Admin"))throw fail(403,"Access denied.");
  return {uid:decoded.uid,id,row,decoded};
}
async function linked(db,id,row) {
  if(row?.directUid){
    const link=await db.doc("authusers/"+row.directUid).get();
    if(!link.exists||link.data()?.adminId!==id)throw fail(409,"Account link missing. Contact administrator.");
    return link;
  }
  const result=await db.collection("authusers").where("adminId","==",id).limit(2).get();
  if(result.size>1)throw fail(409,"Duplicate account links. Contact administrator.");
  return result.docs[0]||null;
}
async function resolveLogin(body,auth,db,req,res) {
  const name=loginId(body.login), password=body.password;
  if(!validLogin.test(name)||typeof password!=="string"||password.length>4096)throw fail(401,"Invalid login or password.");
  const index=await db.doc("loginNames/"+name).get();
  let id=index.data()?.adminId, profile;
  if(!id){
    // Preserve the original Super Admin login ID until his profile is saved.
    const queries=await Promise.all([name,name.toUpperCase()].map(v=>db.collection("admins").where("email","==",v).limit(2).get()));
    const ids=[...new Set(queries.flatMap(q=>q.docs.map(d=>d.id)))];
    if(ids.length===1){id=ids[0];profile=queries.flatMap(q=>q.docs).find(d=>d.id===id);}
    if(!id&&name==="gaurav"){
      const original=await db.doc("admins/Auto-ID").get();
      if(original.data()?.role==="Super Admin"&&original.data()?.name?.toLowerCase()==="gaurav"&&!original.data()?.loginId){id=original.id;profile=original;}
    }
  }
  if(!id)throw fail(401,"Invalid login or password.");
  const row=(profile||await db.doc("admins/"+id).get()).data();
  if(!row||row.directUid||row.status!=="Active"||Object.hasOwn(row,"password"))throw fail(401,"Invalid login or PIN.");
  if(row.pinVersion){
    const verified=await checkPin(db,req,id,password);
    return issuePinToken(auth,db,req,res,id,verified);
  }
  const link=await linked(db,id);
  if(!link)throw fail(401,"Invalid login or password.");
  const user=await auth.getUser(link.id);
  if(user.disabled||!user.email)throw fail(401,"Invalid login or password.");
  // Legacy accounts are verified by Firebase once. Return a signed token, not an email.
  const response=await fetch("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key="+webApiKey,{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:user.email,password,returnSecureToken:true}),signal:AbortSignal.timeout(12000)
  });
  const result=await response.json();
  if(!response.ok||!result.idToken||result.localId!==link.id)throw fail(401,"Invalid login or password.");
  return {token:await auth.createCustomToken(link.id,{cmsAdminId:id})};
}
function checkedProfile(body) {
  const username=loginId(body.email),name=String(body.name??"").trim();
  if(!validLogin.test(username)||!name||name.length>120)throw fail(400,"Use a login ID of 3–40 letters, numbers, dots, underscores or hyphens.");
  if(!["Admin","Manager","Super Admin"].includes(body.role)||!["Active","Inactive"].includes(body.status))throw fail(400,"Invalid role or status.");
  if(!body.permissions||typeof body.permissions!=="object"||Array.isArray(body.permissions)||JSON.stringify(body.permissions).length>20000)throw fail(400,"Invalid permissions.");
  if(body.password!=null&&body.password!==""&&!validDirectPassword(body.password))throw fail(400,"Enter exactly 6 digits for the password.");
  return {name,email:username,loginId:username,role:body.role,status:body.status,permissions:body.permissions};
}
// Create a fresh Firebase password account before linking it. Until the transaction
// commits it has no ERP access. Existing auth UIDs and business document IDs are not changed.
async function provisionDirect(auth,db,id,name,password,displayName,commit){
  let created;
  try{
    created=await auth.createUser({email:await directEmail(name),password,displayName});
    await auth.setCustomUserClaims(created.uid,{cmsAdminId:id});
    await commit(created.uid);
    return created.uid;
  }catch(err){
    if(created){
      const linked=await db.doc("authusers/"+created.uid).get().catch(()=>null);
      if(linked&&!linked.exists)await auth.deleteUser(created.uid).catch(()=>{});
    }
    if(err.code==="auth/email-already-exists")throw fail(409,"Login ID already exists in Firebase. Contact Super Admin.");
    if(err.code==="auth/invalid-password"||err.code==="auth/password-does-not-meet-requirements")throw fail(400,"Firebase password policy rejected this password.");
    throw err;
  }
}
async function recoveryUid(auth,row,link){
  if(!link||row.role!=="Super Admin"||(row.pinVersion&&!row.pinRecovery))return null;
  const u=await auth.getUser(link.id);
  return !u.disabled&&u.email&&!u.email.endsWith("@cms-pro.invalid")?u.uid:null;
}
function directFields(uid,recovery=null){
  return {directUid:uid,directAfter:0,recoveryUid:recovery||FieldValue.delete(),
    pinVersion:FieldValue.delete(),pinRecovery:FieldValue.delete(),password:FieldValue.delete()};
}
async function verifyCaller(tx,db,me,superOnly){
  const [caller,link]=await Promise.all([tx.get(db.doc("admins/"+me.id)),tx.get(db.doc("authusers/"+me.uid))]);
  const row=caller.data();
  if(!row||row.status!=="Active"||Object.hasOwn(row,"password")||link.data()?.adminId!==me.id||
    !sessionAllowed(row,me.decoded)||(superOnly&&row.role!=="Super Admin"))throw fail(403,"Access changed.");
}
async function reserveName(tx,db,ref,name,oldName){
  const index=db.doc("loginNames/"+name),reserved=await tx.get(index);
  if(reserved.exists&&reserved.data().adminId!==ref.id)throw fail(409,"Login ID already in use.");
  for(const value of [name,name.toUpperCase()]){
    const legacy=await tx.get(db.collection("admins").where("email","==",value).limit(3));
    if(legacy.docs.some(d=>d.id!==ref.id))throw fail(409,"Login ID already in use.");
  }
  if(name==="gaurav"&&ref.id!=="Auto-ID"){
    const original=await tx.get(db.doc("admins/Auto-ID"));
    if(original.data()?.role==="Super Admin"&&original.data()?.name?.toLowerCase()==="gaurav"&&!original.data()?.loginId)throw fail(409,"Login ID already in use.");
  }
  const previous=validLogin.test(oldName)&&oldName!==name?await tx.get(db.doc("loginNames/"+oldName)):null;
  return {index,previous};
}
async function resetDirect(auth,db,ref,old,me,password){
  // Revalidate caller and target before changing the Firebase credential.
  await db.runTransaction(async tx=>{
    await verifyCaller(tx,db,me,me.id!==ref.id);
    const current=await tx.get(ref);
    if(current.data()?.directUid!==old.directUid||current.data()?.directAfter!==old.directAfter)throw fail(409,"Account changed. Retry.");
  });
  try{
    await auth.updateUser(old.directUid,{password});
    await auth.revokeRefreshTokens(old.directUid);
  }catch{
    throw fail(503,"Password reset could not finish. Retry the reset; the existing account has not been deleted.");
  }
  // The cutoff is recorded AFTER the Auth operation, so tokens acquired using
  // the old password while a reset was processing cannot retain ERP access.
  const directAfter=Math.floor(Date.now()/1000)+1;
  try{
    await db.runTransaction(async tx=>{
      const current=await tx.get(ref);
      if(current.data()?.directUid!==old.directUid)throw fail(409,"Account changed.");
      tx.update(ref,{directAfter:Math.max(directAfter,current.data().directAfter||0)});
    });
  }catch{throw fail(503,"Password may have changed, but session invalidation could not finish. Sign in again or ask Super Admin to reset.")}
  return {retryAfter:directAfter*1000};
}
async function save(body,auth,db,me){
  const profile=checkedProfile(body);
  if(body.id&&(typeof body.id!=="string"||body.id.includes("/")))throw fail(400,"Invalid admin ID.");
  const ref=body.id?db.doc("admins/"+body.id):db.collection("admins").doc();
  const old=(await ref.get()).data();
  if(body.id&&!old)throw fail(404,"Admin missing.");
  if(old?.role==="Super Admin"&&(profile.role!=="Super Admin"||profile.status!=="Active"))throw fail(400,"Super Admin must remain active.");
  if(profile.role==="Super Admin"&&profile.status!=="Active")throw fail(400,"Super Admin must remain active.");
  if(old?.directUid&&profile.loginId!==old.loginId)throw fail(400,"The direct Login ID cannot be renamed. Change the display name instead.");
  if(body.password&&ref.id===me.id)throw fail(400,"Use Settings to change your own password.");
  if(!old&&!body.password)throw fail(400,"Set a 6-digit password.");
  const link=old?await linked(db,ref.id,old):null;
  if(old&&!link&&!body.password)throw fail(400,"Set a 6-digit password to activate this login.");
  const migrate=!!body.password&&!old?.directUid;
  const recover=migrate&&old?await recoveryUid(auth,old,link):null;
  const oldName=old?.loginId||loginId(old?.email);
  const commit=uid=>db.runTransaction(async tx=>{
    await verifyCaller(tx,db,me,true);
    const current=await tx.get(ref);
    if(current.exists!==!!old||(old&&JSON.stringify(current.data())!==JSON.stringify(old)))throw fail(409,"Admin changed. Reopen and retry.");
    const {index,previous}=await reserveName(tx,db,ref,profile.loginId,oldName);
    if(previous?.data()?.adminId===ref.id)tx.delete(previous.ref);
    tx.set(ref,{...profile,password:FieldValue.delete(),...(uid?directFields(uid,recover):{}),...(!old?{photo:""}:{})},{merge:true});
    tx.set(index,{adminId:ref.id});
    if(uid){
      tx.set(db.doc("authusers/"+uid),{adminId:ref.id});
      if(link&&link.id!==recover)tx.delete(link.ref);
      tx.delete(db.doc("pinCredentials/"+ref.id));
    }
  });
  if(migrate)await provisionDirect(auth,db,ref.id,profile.loginId,body.password,profile.name,commit);
  else{
    await commit(null);
    if(body.password&&old.directUid){
      const current=(await ref.get()).data();
      await resetDirect(auth,db,ref,current,me,body.password);
    }
  }
  return {id:ref.id};
}
async function remove(body,auth,db,me){
  const id=String(body.id||"");
  if(!id||id.includes("/")||id===me.id)throw fail(400,"Invalid admin.");
  const ref=db.doc("admins/"+id);
  const row=(await ref.get()).data();
  const link=await linked(db,id,row);
  if(!row||row.role==="Super Admin")throw fail(403,"Super Admin cannot be deleted.");
  // Unlink first, immediately disabling ERP access, then remove Auth account.
  await db.runTransaction(async tx=>{
    const current=await tx.get(ref);
    const caller=await tx.get(db.doc("admins/"+me.id));
    if(caller.data()?.role!=="Super Admin"||caller.data()?.status!=="Active"||!sessionAllowed(caller.data(),me.decoded))throw fail(403,"Access changed.");
    if(!current.exists||current.data().role==="Super Admin"||JSON.stringify(current.data())!==JSON.stringify(row))throw fail(403,"Access changed.");
    const name=loginId(current.data().loginId);
    const index=validLogin.test(name)?await tx.get(db.doc("loginNames/"+name)):null;
    if(index?.data()?.adminId===id)tx.delete(index.ref);
    if(link)tx.delete(link.ref);
    tx.delete(db.doc("pinCredentials/"+id));
    tx.delete(ref);
  });
  if(link)await auth.deleteUser(link.id).catch(e=>{if(e.code!=="auth/user-not-found")throw e});
  return {ok:true};
}
async function verifyPassword(auth,uid,password){
  const user=await auth.getUser(uid);
  if(!user.email||user.disabled||typeof password!=="string"||password.length>4096)throw fail(401,"Invalid current password.");
  const response=await fetch("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key="+webApiKey,{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:user.email,password,returnSecureToken:true}),signal:AbortSignal.timeout(12000)
  });
  const result=await response.json();
  if(!response.ok||result.localId!==uid||!result.idToken)throw fail(401,"Invalid current password.");
}
async function changePin(body,auth,db,me,req){
  const {row,id,uid,decoded}=me;
  if(!validDirectPassword(body.next))throw fail(400,"Enter exactly 6 digits for the new password.");
  const ref=db.doc("admins/"+id);
  if(row.directUid){
    await verifyPassword(auth,uid,body.current);
    return {...await resetDirect(auth,db,ref,row,me,body.next),loginId:row.loginId};
  }
  const recovery=row.role==="Super Admin"&&decoded.firebase?.sign_in_provider==="password"&&(!row.pinVersion||row.pinRecovery===true);
  if(row.pinVersion&&!recovery){
    const checked=await checkPin(db,req,id,body.current);
    if(checked.uid!==uid||checked.version!==row.pinVersion)throw fail(409,"Account changed. Retry.");
  }else await verifyPassword(auth,uid,body.current);
  const name=[row.loginId,row.email,row.name].map(loginId).find(v=>validLogin.test(v));
  if(!name)throw fail(400,"Set a valid Login ID in Admin Management first.");
  const link=await linked(db,id,row);
  if(link?.id!==uid)throw fail(409,"Account link changed.");
  const recover=await recoveryUid(auth,row,link);
  await provisionDirect(auth,db,id,name,body.next,row.name,newUid=>db.runTransaction(async tx=>{
    await verifyCaller(tx,db,me,false);
    const p=await tx.get(ref),current=p.data();
    if(!current||current.role!==row.role||current.pinVersion!==row.pinVersion||current.directUid)throw fail(409,"Account changed. Retry.");
    const {index,previous}=await reserveName(tx,db,ref,name,loginId(row.loginId||row.email));
    if(previous?.data()?.adminId===id)tx.delete(previous.ref);
    tx.set(index,{adminId:id});
    tx.update(ref,{email:name,loginId:name,...directFields(newUid,recover)});
    tx.set(db.doc("authusers/"+newUid),{adminId:id});
    if(uid!==recover)tx.delete(link.ref);
    tx.delete(db.doc("pinCredentials/"+id));
  }));
  return {loginId:name};
}
export default async function handler(req,res){
  res.setHeader("Cache-Control","no-store");
  if(req.method!=="POST")return res.status(405).json({error:"Method not allowed."});
  if(!String(req.headers["content-type"]||"").toLowerCase().startsWith("application/json"))return res.status(415).json({error:"JSON required."});
  try{
    const body=typeof req.body==="string"?JSON.parse(req.body):req.body;
    if(!body||JSON.stringify(body).length>30000)throw fail(400,"Invalid request.");
    const {auth,db}=services();
    if(body.action==="login"){
      const started=performance.now();
      const result=await resolveLogin(body,auth,db,req,res);
      res.setHeader("Server-Timing","cms-login;dur="+Math.round(performance.now()-started));
      return res.status(200).json(result);
    }
    if(body.action==="changePin"){const me=await actor(req,auth,db,false);return res.status(200).json(await changePin(body,auth,db,me,req,res));}
    const me=await actor(req,auth,db);
    if(body.action==="save")return res.status(200).json(await save(body,auth,db,me));
    if(body.action==="delete")return res.status(200).json(await remove(body,auth,db,me));
    throw fail(400,"Unknown action.");
  }catch(err){
    // Never log passwords or raw Firebase credential errors.
    return res.status(err.status||500).json({error:err.status?err.message:"Account operation failed. Check configuration and retry."});
  }
}

// Exported for offline migration tests; HTTP access remains through the default handler.
export {save,changePin,remove};
