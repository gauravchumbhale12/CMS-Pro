import {readFileSync} from "node:fs";
import {initializeTestEnvironment,assertSucceeds,assertFails} from "@firebase/rules-unit-testing";
import {collection,doc,query,where,getDocs,getDoc,setDoc,updateDoc,deleteDoc,writeBatch,serverTimestamp} from "firebase/firestore";
const env=await initializeTestEnvironment({projectId:"demo-cms-pro",firestore:{rules:readFileSync("firestore.rules","utf8"),host:"127.0.0.1",port:8089}});
try{
 await env.clearFirestore();
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.firestore();
  const set=(path,data)=>setDoc(doc(db,path),data);
  await Promise.all([
   set("admins/g",{name:"GAURAV",role:"Super Admin",status:"Active"}),
   set("admins/s",{name:"SANTOSH",role:"Admin",status:"Active",permissions:{dashboard:true,projects:true,detail:{projects_sheet:true,work_toggle:true,work_remark:true,projects_create:true}}}),
   set("authusers/gUid",{adminId:"g"}),set("authusers/sUid",{adminId:"s"}),
   set("projects/p1",{assignedTo:"s",name:"Assigned"}),set("projects/p2",{assignedTo:"g",name:"Private"}),
   set("projectWorks/w1",{projectId:"p1",checked:false,status:"Pending",remark:""}),
   set("projectWorks/w2",{projectId:"p2",checked:false,status:"Pending",remark:""})
  ]);
 });
 const a=env.authenticatedContext("sUid").firestore(), g=env.authenticatedContext("gUid").firestore(), stranger=env.authenticatedContext("other").firestore(), anon=env.unauthenticatedContext().firestore();
 console.log("CHECK: allowed and denied project reads");
 await assertSucceeds(getDocs(collection(g,"projects")));
 await assertSucceeds(getDoc(doc(a,"admins/s")));
 await assertSucceeds(getDocs(query(collection(a,"projects"),where("assignedTo","==","s"))));
 await assertSucceeds(getDocs(query(collection(a,"projectWorks"),where("projectId","==","p1"))));
 await assertFails(getDocs(collection(a,"projects")));
 await assertFails(getDoc(doc(a,"projects/p2")));
 await assertFails(getDocs(query(collection(a,"projectWorks"),where("projectId","==","p2"))));
 await assertFails(getDoc(doc(anon,"projects/p1")));
 await assertFails(getDoc(doc(stranger,"projects/p1")));
 await assertFails(setDoc(doc(stranger,"authusers/other"),{adminId:"g"}));
 await assertFails(updateDoc(doc(a,"admins/s"),{role:"Super Admin"}));
 await assertFails(getDocs(collection(a,"admins")));
 console.log("CHECK: toggle and remark allowed; forbidden work edits denied");
 await assertSucceeds(updateDoc(doc(a,"projectWorks/w1"),{checked:true,status:"Completed",completedAt:serverTimestamp()}));
 await assertSucceeds(updateDoc(doc(a,"projectWorks/w1"),{remark:"test"}));
 await assertFails(updateDoc(doc(a,"projectWorks/w1"),{projectId:"p2"}));
 await assertFails(updateDoc(doc(a,"projectWorks/w2"),{checked:true}));
 await assertFails(updateDoc(doc(a,"projectWorks/w1"),{title:"Not permitted"}));
 await assertFails(deleteDoc(doc(a,"projects/p1")));
 await assertFails(setDoc(doc(a,"projects/p3"),{assignedTo:"g",name:"No assignment permission"}));
 console.log("CHECK: atomic new project plus 30 default work records");
 const batch=writeBatch(a);
 batch.set(doc(a,"projects/new"),{assignedTo:"s",name:"New",assignedBy:"s",assignedAt:serverTimestamp(),defaultWorksCreated:true});
 for(let i=0;i<30;i++)batch.set(doc(a,"projectWorks/default"+i),{projectId:"new",section:"BOM",title:"Test "+i,checked:false,status:"Pending",remark:"",isCustom:false,createdAt:Date.now()});
 await assertSucceeds(batch.commit());
 console.log("CHECK: completion timestamp, completed project seeding and cascade permissions");
 await assertFails(updateDoc(doc(a,"projectWorks/w1"),{completedAt:new Date(0)}));
 await assertSucceeds(updateDoc(doc(a,"projectWorks/w1"),{checked:false,status:"Pending",completedAt:null}));
 const completedNew=writeBatch(a);
 completedNew.set(doc(a,"projects/done"),{assignedTo:"s",name:"Completed new",status:"Completed",assignedBy:"s",assignedAt:serverTimestamp(),defaultWorksCreated:true});
 for(let i=0;i<30;i++)completedNew.set(doc(a,"projectWorks/done"+i),{projectId:"done",section:"BOM",title:"Test "+i,checked:true,status:"Completed",completedAt:serverTimestamp(),remark:"",isCustom:false,createdAt:Date.now()});
 await assertSucceeds(completedNew.commit());
 const badSeed=writeBatch(a);
 badSeed.set(doc(a,"projects/badSeed"),{assignedTo:"s",status:"Running"});
 badSeed.set(doc(a,"projectWorks/badSeed"),{projectId:"badSeed",section:"BOM",title:"Bad",checked:true,status:"Completed",completedAt:serverTimestamp(),remark:"",isCustom:false,createdAt:Date.now()});
 await assertFails(badSeed.commit());
 // Project edit permits an atomic completion of owned works even without a separate toggle right.
 await env.withSecurityRulesDisabled(async ctx=>{
   const db=ctx.firestore();
   await updateDoc(doc(db,"admins/s"),{permissions:{projects:true,detail:{projects_sheet:true,projects_create:true,projects_edit:true,work_remark:true}}});
 });
 await assertFails(updateDoc(doc(a,"projectWorks/default0"),{checked:true,status:"Completed",completedAt:serverTimestamp()}));
 const cascade=writeBatch(a);
 cascade.update(doc(a,"projects/new"),{status:"Completed",progress:100});
 for(let i=0;i<30;i++)cascade.update(doc(a,"projectWorks/default"+i),{checked:true,status:"Completed",completedAt:serverTimestamp()});
 await assertSucceeds(cascade.commit());
 await assertFails(updateDoc(doc(a,"projectWorks/w2"),{checked:true,status:"Completed",completedAt:serverTimestamp()}));
 await assertFails(updateDoc(doc(a,"projectWorks/default0"),{checked:false,status:"Pending",completedAt:null}));
 console.log("CHECK: PIN phase migration, stale session, credential privacy");
 await env.withSecurityRulesDisabled(async ctx=>{
   const db=ctx.firestore();
   await updateDoc(doc(db,"admins/s"),{pinVersion:"v2",pinRecovery:false});
   await setDoc(doc(db,"pinCredentials/s"),{hash:"server-only"});
 });
 const old=env.authenticatedContext("sUid",{firebase:{sign_in_provider:"custom"},cmsPinVersion:"v1"}).firestore();
 const pin=env.authenticatedContext("sUid",{firebase:{sign_in_provider:"custom"},cmsPinVersion:"v2"}).firestore();
 const password=env.authenticatedContext("sUid",{firebase:{sign_in_provider:"password"}}).firestore();
 await assertFails(getDoc(doc(old,"projects/p1")));
 await assertFails(getDoc(doc(password,"projects/p1")));
 await assertSucceeds(getDoc(doc(pin,"projects/p1")));
 await assertFails(getDoc(doc(pin,"projects/p2")));
 await assertFails(getDoc(doc(pin,"pinCredentials/s")));
 await assertFails(getDoc(doc(g,"pinCredentials/s")));
 await assertFails(updateDoc(doc(g,"admins/s"),{pinVersion:"v3"}));
 await assertFails(updateDoc(doc(pin,"admins/s"),{pinRecovery:true}));
 console.log("CHECK: inactive admin access blocked");
 await assertSucceeds(updateDoc(doc(g,"admins/s"),{status:"Inactive"}));
 await assertFails(getDoc(doc(pin,"projects/p1")));
 console.log("CHECK: direct password migration and reset");
 await env.withSecurityRulesDisabled(async ctx=>{
   const db=ctx.firestore();
   await updateDoc(doc(db,"admins/s"),{status:"Active",directUid:"sDirect",directAfter:100});
   await setDoc(doc(db,"authusers/sDirect"),{adminId:"s"});
   // Retain old legacy link to explicitly test that it cannot grant access.
 });
 const native=env.authenticatedContext("sDirect",{firebase:{sign_in_provider:"password"},auth_time:101}).firestore();
 const stale=env.authenticatedContext("sDirect",{firebase:{sign_in_provider:"password"},auth_time:99}).firestore();
 const customDirect=env.authenticatedContext("sDirect",{firebase:{sign_in_provider:"custom"},cmsPinVersion:"v2",auth_time:101}).firestore();
 await assertSucceeds(getDoc(doc(native,"projects/p1")));
 await assertFails(getDoc(doc(native,"projects/p2")));
 await assertFails(getDoc(doc(stale,"projects/p1")));
 await assertFails(getDoc(doc(customDirect,"projects/p1")));
 await assertFails(getDoc(doc(pin,"projects/p1")));
 await assertFails(getDoc(doc(password,"projects/p1")));
 await assertFails(updateDoc(doc(native,"admins/s"),{directUid:"sUid"}));
 await assertFails(updateDoc(doc(g,"admins/s"),{directAfter:0}));
 await assertFails(setDoc(doc(stranger,"authusers/other"),{adminId:"s"}));
 // Direct Super Admin plus deliberately retained existing Gmail recovery identity.
 await env.withSecurityRulesDisabled(async ctx=>{
   const db=ctx.firestore();
   await updateDoc(doc(db,"admins/g"),{directUid:"gDirect",directAfter:100,recoveryUid:"gUid"});
   await setDoc(doc(db,"authusers/gDirect"),{adminId:"g"});
 });
 const directSuper=env.authenticatedContext("gDirect",{firebase:{sign_in_provider:"password"},auth_time:101}).firestore();
 const recoverySuper=env.authenticatedContext("gUid",{firebase:{sign_in_provider:"password"},auth_time:50}).firestore();
 await assertSucceeds(getDoc(doc(directSuper,"projects/p2")));
 await assertSucceeds(getDoc(doc(recoverySuper,"projects/p2")));
 await assertFails(getDoc(doc(g,"projects/p2")));
 await assertSucceeds(updateDoc(doc(directSuper,"admins/s"),{status:"Inactive"}));
 await assertFails(getDoc(doc(native,"projects/p1")));
 console.log("PASS: assigned projects, work permissions, new project seeding, disabled account, anonymous access and privilege escalation checks");
} finally { await env.cleanup(); }
