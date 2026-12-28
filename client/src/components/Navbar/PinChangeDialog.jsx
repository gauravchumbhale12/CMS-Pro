import {useState,useEffect,useRef} from "react";
import {createPortal} from "react-dom";
import {useAuth} from "../../context/AuthContext";
import "../../pages/Projects/NewProjectDialog.css";
export default function PinChangeDialog({close}){
  const {currentUser,changePassword}=useAuth();
  const ref=useRef(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const digits=6;
  useEffect(()=>{const el=ref.current;el.showModal();return ()=>el.close()},[]);
  async function submit(event){
    event.preventDefault();if(busy)return;
    const form=new FormData(event.currentTarget);
    const current=String(form.get("current")),next=String(form.get("next"));
    if(next!==form.get("confirm")){setError("Passwords do not match.");return}
    setBusy(true);setError("");
    try{await changePassword(current,next);close()}
    catch(err){setError(err.message||"Unable to change Password.");setBusy(false)}
  }
  return createPortal(<dialog ref={ref} className="cms-new" aria-label="Change Password" onCancel={e=>{e.preventDefault();if(!busy)close()}}><form onSubmit={submit}>
    <header><div><h2>Change Password</h2></div><button className="cn-close" type="button" disabled={busy} onClick={close}>×</button></header>
    <fieldset disabled={busy}>
      <label className="cn-wide">{currentUser.pinVersion?"Current Password":"Existing password"}<input type="password" name="current" required autoComplete="current-password"/></label>
      <label className="cn-wide">New {digits}-digit Password<input type="password" name="next" required inputMode="numeric" pattern={"[0-9]{"+digits+"}"} maxLength={digits} autoComplete="new-password"/></label>
      <label className="cn-wide">Confirm Password<input type="password" name="confirm" required inputMode="numeric" pattern={"[0-9]{"+digits+"}"} maxLength={digits} autoComplete="new-password"/></label>
    </fieldset>
    <footer>{error&&<p role="alert">{error}</p>}<button type="button" disabled={busy} onClick={close}>Cancel</button><button type="submit" disabled={busy}>{busy?"Saving…":"Update Password"}</button></footer>
  </form></dialog>,document.body);
}
