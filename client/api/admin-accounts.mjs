/* global process */
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { randomUUID } from "node:crypto";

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
async function actor(req, auth, db) {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw fail(401,"Sign in first.");
  let decoded;
  try { decoded=await auth.verifyIdToken(token,true); } catch { throw fail(401,"Sign in again."); }
  const link=await db.doc("authusers/"+decoded.uid).get();
  const id=link.data()?.adminId;
  if (typeof id!=="string"||!id||id.includes("/")) throw fail(403,"Access denied.");
  const profile=await db.doc("admins/"+id).get();
  const row=profile.data();
  if(row?.role!=="Super Admin"||row.status!=="Active"||Object.hasOwn(row,"password"))throw fail(403,"Super Admin required.");
  return {uid:decoded.uid,id};
}
async function linked(db,id) {
  const result=await db.collection("authusers").where("adminId","==",id).limit(2).get();
  if(result.size>1)throw fail(409,"Duplicate account links. Contact administrator.");
  return result.docs[0]||null;
}
async function resolveLogin(body,auth,db) {
  const name=loginId(body.login), password=body.password;
  if(!validLogin.test(name)||typeof password!=="string"||password.length>4096)throw fail(401,"Invalid login or password.");
  const index=await db.doc("loginNames/"+name).get();
  let id=index.data()?.adminId;
  if(!id){
    // Preserve the original Super Admin login ID until his profile is saved.
    const queries=await Promise.all([name,name.toUpperCase()].map(v=>db.collection("admins").where("email","==",v).limit(2).get()));
    const ids=[...new Set(queries.flatMap(q=>q.docs.map(d=>d.id)))];
    if(ids.length===1)id=ids[0];
    if(!id&&name==="gaurav"){
      const original=await db.doc("admins/Auto-ID").get();
      if(original.data()?.role==="Super Admin"&&original.data()?.name?.toLowerCase()==="gaurav"&&!original.data()?.loginId)id=original.id;
    }
  }
  if(!id)throw fail(401,"Invalid login or password.");
  const row=(await db.doc("admins/"+id).get()).data();
  const link=await linked(db,id);
  if(!link||row?.status!=="Active"||Object.hasOwn(row,"password"))throw fail(401,"Invalid login or password.");
  const user=await auth.getUser(link.id);
  if(user.disabled||!user.email)throw fail(401,"Invalid login or password.");
  // Never disclose a real email on an unauthenticated username lookup.
  // Firebase checks the password first. The browser then signs in via its
  // usual SDK, preserving Firebase's own token/session mechanism.
  const response=await fetch("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key="+webApiKey,{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:user.email,password,returnSecureToken:true})
  });
  const result=await response.json();
  if(!response.ok||!result.idToken||result.localId!==link.id)throw fail(401,"Invalid login or password.");
  return {email:user.email};
}
function checkedProfile(body) {
  const username=loginId(body.email),name=String(body.name??"").trim();
  if(!validLogin.test(username)||!name||name.length>120)throw fail(400,"Use a login ID of 3–40 letters, numbers, dots, underscores or hyphens.");
  if(!["Admin","Manager","Super Admin"].includes(body.role)||!["Active","Inactive"].includes(body.status))throw fail(400,"Invalid role or status.");
  if(!body.permissions||typeof body.permissions!=="object"||Array.isArray(body.permissions)||JSON.stringify(body.permissions).length>20000)throw fail(400,"Invalid permissions.");
  if(body.password!=null&&(typeof body.password!=="string"||body.password.length>128||(body.password.length>0&&body.password.length<8)))throw fail(400,"Password must be 8–128 characters.");
  return {name,email:username,loginId:username,role:body.role,status:body.status,permissions:body.permissions};
}
async function save(body,auth,db,me) {
  const profile=checkedProfile(body);
  if(body.id&&(typeof body.id!=="string"||body.id.includes("/")))throw fail(400,"Invalid admin ID.");
  const ref=body.id ? db.doc("admins/"+body.id) : db.collection("admins").doc();
  const old=(await ref.get()).data();
  if(body.id&&!old)throw fail(404,"Admin missing.");
  if(old?.role==="Super Admin"&&(profile.role!=="Super Admin"||profile.status!=="Active"))throw fail(400,"Super Admin must remain active.");
  if(profile.role==="Super Admin"&&!old&&profile.status!=="Active")throw fail(400,"Super Admin must remain active.");
  const link=old?await linked(db,ref.id):null;
  const index= db.doc("loginNames/"+profile.loginId);
  const oldName=old?.loginId || loginId(old?.email);
  let created=null;
  if(!link){
    if(!body.password)throw fail(400,"Set a password to activate this login.");
    // Random non-deliverable internal email. The public UI never needs it.
    created=await auth.createUser({email:randomUUID()+"@cms-pro.invalid",password:body.password,displayName:profile.name});
  }
  const uid=link?.id||created.uid;
  if(link&&body.password&&uid===me.uid)throw fail(400,"Use Settings to change your own password.");
  try {
    await db.runTransaction(async tx=>{
      const current=await tx.get(ref), reserved=await tx.get(index);
      const caller=await tx.get(db.doc("admins/"+me.id));
      if(caller.data()?.role!=="Super Admin"||caller.data()?.status!=="Active")throw fail(403,"Access changed.");
      if(current.exists!==!!old|| (old&&JSON.stringify(current.data())!==JSON.stringify(old)))throw fail(409,"Admin changed. Reopen and retry.");
      if(reserved.exists&&reserved.data().adminId!==ref.id)throw fail(409,"Login ID already in use.");
      // Legacy usernames have not yet been indexed.
      for(const value of [profile.loginId,profile.loginId.toUpperCase()]){
        const legacy=await tx.get(db.collection("admins").where("email","==",value).limit(3));
        if(legacy.docs.some(d=>d.id!==ref.id))throw fail(409,"Login ID already in use.");
      }
      const previousIndex=validLogin.test(oldName)&&oldName!==profile.loginId ? await tx.get(db.doc("loginNames/"+oldName)) : null;
      if(previousIndex?.data()?.adminId===ref.id)tx.delete(previousIndex.ref);
      tx.set(ref,{...profile,password:FieldValue.delete(),...(!old?{photo:""}:{})},{merge:true});
      tx.set(index,{adminId:ref.id});
      if(!link)tx.set(db.doc("authusers/"+uid),{adminId:ref.id});
    });
  }catch(err){
    if(created){
      // If a commit was actually successful, retain the linked account.
      const confirmed=await db.doc("authusers/"+uid).get().catch(()=>null);
      if(confirmed&&!confirmed.exists)await auth.deleteUser(uid).catch(()=>{});
    }
    throw err;
  }
  if(link&&body.password){
    await auth.updateUser(uid,{password:body.password});
    await auth.revokeRefreshTokens(uid);
  }
  return {id:ref.id};
}
async function remove(body,auth,db,me){
  const id=String(body.id||"");
  if(!id||id.includes("/")||id===me.id)throw fail(400,"Invalid admin.");
  const ref=db.doc("admins/"+id);
  const link=await linked(db,id);
  const row=(await ref.get()).data();
  if(!row||row.role==="Super Admin")throw fail(403,"Super Admin cannot be deleted.");
  // Unlink first, immediately disabling ERP access, then remove Auth account.
  await db.runTransaction(async tx=>{
    const current=await tx.get(ref);
    const caller=await tx.get(db.doc("admins/"+me.id));
    if(caller.data()?.role!=="Super Admin"||caller.data()?.status!=="Active")throw fail(403,"Access changed.");
    if(!current.exists||current.data().role==="Super Admin")throw fail(403,"Access changed.");
    const name=loginId(current.data().loginId);
    const index=validLogin.test(name)?await tx.get(db.doc("loginNames/"+name)):null;
    if(index?.data()?.adminId===id)tx.delete(index.ref);
    if(link)tx.delete(link.ref);
    tx.delete(ref);
  });
  if(link)await auth.deleteUser(link.id).catch(e=>{if(e.code!=="auth/user-not-found")throw e});
  return {ok:true};
}
export default async function handler(req,res){
  res.setHeader("Cache-Control","no-store");
  if(req.method!=="POST")return res.status(405).json({error:"Method not allowed."});
  try{
    const body=typeof req.body==="string"?JSON.parse(req.body):req.body;
    if(!body||JSON.stringify(body).length>30000)throw fail(400,"Invalid request.");
    const {auth,db}=services();
    if(body.action==="login")return res.status(200).json(await resolveLogin(body,auth,db));
    const me=await actor(req,auth,db);
    if(body.action==="save")return res.status(200).json(await save(body,auth,db,me));
    if(body.action==="delete")return res.status(200).json(await remove(body,auth,db,me));
    throw fail(400,"Unknown action.");
  }catch(err){
    // Never log passwords or raw Firebase credential errors.
    return res.status(err.status||500).json({error:err.status?err.message:"Account operation failed. Check configuration and retry."});
  }
}
