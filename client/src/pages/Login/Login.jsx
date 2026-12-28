import "./Login.css";
import {useState} from "react";
import {Navigate} from "react-router-dom";
import {FaUser,FaLock,FaEye,FaEyeSlash} from "react-icons/fa";
import logo from "../../assets/logo-icon.png";
import {useAuth} from "../../context/AuthContext";

export default function Login(){
  const {login,currentUser,authError}=useAuth();
  const [name,setName]=useState("");
  const [pin,setPin]=useState("");
  const [mode,setMode]=useState("direct");
  const recovery=mode==="recovery";
  const legacy=mode==="legacy";
  function switchMode(next){setMode(next);setName("");setPin("");setError("")}
  const [show,setShow]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function submit(e){
    e.preventDefault();
    if(busy)return;
    setBusy(true);setError("");
    try{
      await login(name,pin,mode);
      setPin("");
    }catch(err){setError(err?.code==="auth/too-many-requests"?"Too many attempts. Try again later.":err?.code?.startsWith("auth/")?"Unable to sign in. Check credentials and internet connection.":err.message||"Unable to sign in.")}
    finally{setBusy(false)}
  }
  if(currentUser)return <Navigate to="/dashboard" replace/>;
  return <div className="login-page"><div className="login-overlay"><div className="login-card">
    <div className="login-logo"><img src={logo} alt="OM-SAI"/><h2>OM-SAI</h2><p>Moulds & Plastics</p></div>
    <p className="login-subtitle">Company Management System</p>
    <form onSubmit={submit}>
      <div className="input-group"><FaUser className="input-icon"/><input aria-label={recovery?"Recovery email":"Login ID"} type={recovery?"email":"text"} placeholder={recovery?"Existing Firebase email":"Login ID"} autoComplete="username" required value={name} onChange={e=>setName(e.target.value)}/></div>
      <div className="input-group"><FaLock className="input-icon"/><input aria-label="Password" type={show?"text":"password"} placeholder={mode==="direct"?"6-digit password":"Existing password / PIN"} inputMode={mode==="direct"?"numeric":undefined} maxLength={mode==="direct"?6:undefined} pattern={mode==="direct"?"[0-9]{6}":undefined} autoComplete="current-password" required value={pin} onChange={e=>setPin(e.target.value)}/><button className="eye-icon" type="button" aria-label={show?"Hide password":"Show password"} style={{border:0,background:"transparent",color:"inherit"}} onClick={()=>setShow(v=>!v)}>{show?<FaEyeSlash/>:<FaEye/>}</button></div>
      <div className="login-options"><span className="secure">{legacy?"Existing account login":"Secure login"}</span></div>
      <button className="login-btn" disabled={busy} type="submit">{busy?"Signing in…":"Login"}</button>
      {(error||authError)&&<p role="alert" style={{color:"#ef9898",marginTop:12}}>{error||authError}</p>}
      {mode==="direct"?<>
        <button type="button" disabled={busy} className="cms-login-link" style={{marginTop:15}} onClick={()=>switchMode("legacy")}>Existing account / Old PIN</button>
        <button type="button" disabled={busy} className="cms-login-link" style={{marginTop:10}} onClick={()=>switchMode("recovery")}>Super Admin recovery</button>
      </>:<button type="button" disabled={busy} className="cms-login-link" style={{marginTop:15}} onClick={()=>switchMode("direct")}>Back to direct login</button>}
    </form>
    <div className="login-footer">© 2026</div>
  </div></div></div>;
}
