import { useState,useEffect,useRef } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "../../context/AuthContext";
import { useAdmin } from "../../context/AdminContext";
import { normalize } from "../../rights";
import AccessPanel from "./AccessPanel";
import { fixedNavigation } from "./accessNavigation";
import "../Projects/NewProjectDialog.css";
import "./AdminDialog.css";

export default function AdminDialog({admin,save,close}){
 const {admins}=useAdmin();
 const {currentUser}=useAuth();
 const ref=useRef(null);
 const [role,setRole]=useState(admin?.role||"Admin");
 const [p,setP]=useState(()=>normalize(admin?.permissions||{dashboard:true}));
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const locked=admin?.role==="Super Admin";
 const ownSuper=locked&&admin.id===currentUser?.id;
 useEffect(()=>{const el=ref.current;el.showModal();return ()=>el.close()},[]);
 async function submit(e){
   e.preventDefault();
   if(busy)return;
   const f=new FormData(e.currentTarget);
   const name=e.currentTarget.querySelector('[data-admin-field="name"]').value.trim(),email=e.currentTarget.querySelector('[data-admin-field="email"]').value.trim();
   if(!name||!email)return setError("Complete all required fields.");
   if(!/^[a-z0-9][a-z0-9._-]{2,39}$/i.test(email))return setError("Enter a valid Login ID (3–40 characters).");
   if(admins.some(a=>a.id!==admin?.id&&a.email?.trim().toLowerCase()===email.toLowerCase()))return setError("Login already exists.");
   if(!locked && role==="Super Admin"&&!window.confirm("Grant full Super Admin access?"))return;
   const live=admin && admins.find(a=>a.id===admin.id);
   if(admin && (!live || live.role!==admin.role || JSON.stringify(live.permissions)!==JSON.stringify(admin.permissions)))return setError("Access changed. Reopen this account.");
   const pin=String(f.get("password")||"");
   if(!ownSuper&&(!admin||!admin.pinVersion||role!==admin.role||pin)&&!(role==="Super Admin"?/^\d{6}$/:/^\d{4}$/).test(pin))return setError(role==="Super Admin"?"Enter a 6-digit PIN.":"Enter a 4-digit PIN.");
   setBusy(true);
   try{
    await save({id:live?.id,name,email,password:String(f.get("password")||""),role,status:locked?"Active":f.get("status"),permissions:locked?live.permissions||{}:fixedNavigation(p)});
    close();
   }catch(e){setError(e.message||"Could not save. Check your connection and try again.");setBusy(false)}
 }
 return createPortal(<dialog ref={ref} className="cms-new pa-admin" aria-labelledby="pa-title" onCancel={e=>{e.preventDefault();if(!busy)close()}} onClick={e=>{if(e.target===e.currentTarget&&!busy)close()}}>
 <form autoComplete="off" onSubmit={submit}>
 <header><svg width="46" height="46" viewBox="0 0 46 46" fill="none" aria-hidden="true"><rect x="1" y="1" width="44" height="44" rx="13" fill="#16366a" stroke="#43689a"/><circle cx="23" cy="17" r="6" fill="#a1ceff"/><path d="M11 34a12 10 0 0 1 24 0" fill="#619dff"/></svg>
 <div><small>ADMIN MANAGEMENT</small><h2 id="pa-title">{admin?"Edit Admin":"Add Admin"}</h2></div>
 <button type="button" className="cn-close" aria-label="Close" disabled={busy} onClick={close}>×</button></header>
 <fieldset disabled={busy}>
 <label>Full name<input autoComplete="off" required data-admin-field="name" defaultValue={admin?.name} placeholder="Full name"/></label>
 <label>Login ID<input autoComplete="off" required data-admin-field="email" defaultValue={admin?.loginId||admin?.email} placeholder="e.g. santosh"/></label>
 {!ownSuper&&<label className="cn-wide">PIN<input name="password" type="password" inputMode="numeric" autoComplete="new-password" minLength={role==="Super Admin"?6:4} maxLength={role==="Super Admin"?6:4} pattern={role==="Super Admin"?"[0-9]{6}":"[0-9]{4}"} required={!admin||!admin.pinVersion||role!==admin.role} placeholder={admin?.pinVersion?"Reset PIN (optional)":role==="Super Admin"?"6 digits":"4 digits"}/></label>}
 {ownSuper&&<p className="cn-wide">To set or change your own PIN, use Settings → Security.</p>}
 {!ownSuper&&<p className="cn-wide">The admin can sign in with this Login ID and PIN. Resetting the PIN unlocks the account and invalidates previous sessions.</p>}
 <label>Role<select value={role} disabled={locked} onChange={e=>setRole(e.target.value)}><option>Admin</option><option>Manager</option><option>Super Admin</option></select></label>
 <label>Status<select name="status" disabled={locked} defaultValue={locked?"Active":admin?.status||"Active"}><option>Active</option><option>Inactive</option></select></label>
 {role==="Super Admin"?<p className="cn-wide">Full access to all pages and actions.</p>:<AccessPanel value={p} change={setP}/>}
 </fieldset>
 <footer>{error&&<p role="alert">{error}</p>}<button type="button" onClick={close} disabled={busy}>Cancel</button><button type="submit" disabled={busy}>{busy?"Saving…":admin?"Save Changes":"Create Admin"}</button></footer>
 </form></dialog>,document.body);
}
