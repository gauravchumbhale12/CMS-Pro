import {createContext,useContext,useEffect,useState} from "react";
import {onIdTokenChanged,signInWithEmailAndPassword,signInWithCustomToken,signOut,setPersistence,browserSessionPersistence} from "firebase/auth";
import {doc,onSnapshot} from "firebase/firestore";
import {auth,db} from "../firebase/firebase";
import {accountRequest} from "../firebase/adminApi";
import {watchVerifiedAdmin} from "../firebase/verifiedAdmin";
import {directEmail,directSessionAllowed,validDirectPassword} from "../firebase/directLogin";

const AuthContext=createContext(null);
const waiting={ready:false,user:null,error:""};
const signedOut={ready:true,user:null,error:""};
function allowed(profile,token,uid){
  if(profile.directUid)return directSessionAllowed(profile,uid,token.signInProvider,token.claims.auth_time);
  return !profile.pinVersion ||
    (token.signInProvider==="custom"&&token.claims.cmsPinVersion===profile.pinVersion) ||
    (profile.role==="Super Admin"&&profile.pinRecovery===true&&token.signInProvider==="password");
}

export function AuthProvider({children}){
  const [session,setSession]=useState(waiting);
  useEffect(()=>{
    sessionStorage.removeItem("currentUser");
    let stopVerification=()=>{}, timer, generation=0, sequence=0, identity=null;
    const deny=message=>{clearTimeout(timer);setSession({ready:true,user:null,error:message})};
    const arm=()=>{clearTimeout(timer);timer=setTimeout(()=>deny("Verification timed out. Check your connection and sign in again."),15000)};
    arm();
    const stopAuth=onIdTokenChanged(auth,async user=>{
      const seq=++sequence;
      let token;
      try{if(user)token=await user.getIdTokenResult()}catch{if(seq===sequence)deny("Unable to verify your login.");return}
      if(seq!==sequence)return;
      const key=user?JSON.stringify([user.uid,token.signInProvider,token.claims.cmsPinVersion||"",token.claims.cmsAdminId||"",token.claims.auth_time||0]):null;
      // Refreshing a Firebase token or receiving cache metadata must not remount ERP.
      if(user&&key===identity)return;
      identity=key;
      stopVerification();
      const epoch=++generation;
      if(!user){clearTimeout(timer);setSession(signedOut);return}
      setSession(waiting);arm();
      stopVerification=watchVerifiedAdmin({
        hint:token.claims.cmsAdminId,
        listenLink:(next,error)=>onSnapshot(doc(db,"authusers",user.uid),{includeMetadataChanges:true},next,error),
        listenProfile:(id,next,error)=>onSnapshot(doc(db,"admins",id),{includeMetadataChanges:true},next,error),
        onPending:()=>{if(epoch===generation){setSession(waiting);arm()}},
        onDeny:message=>{if(epoch===generation)deny(message)},
        onProfile:(id,snap)=>{
          if(epoch!==generation)return;
          const profile=snap.data();
          if(!snap.exists()||profile.status!=="Active"||!["Super Admin","Admin","Manager"].includes(profile.role)||Object.hasOwn(profile,"password")||!allowed(profile,token,user.uid)){
            deny("ERP access changed. Sign in with your current PIN or contact Super Admin.");return;
          }
          clearTimeout(timer);
          const safeProfile={...profile,id,authEmail:user.email,authUid:user.uid,recoveryLogin:token.signInProvider==="password"&&(!profile.directUid||profile.directUid!==user.uid)};
          setSession(previous=>previous.ready&&JSON.stringify(previous.user)===JSON.stringify(safeProfile)?previous:{ready:true,user:safeProfile,error:""});
        }
      });
    },()=>deny("Unable to initialize Firebase Authentication."));
    return ()=>{clearTimeout(timer);++sequence;++generation;stopAuth();stopVerification()};
  },[]);
  async function login(loginId,password,mode="direct"){
    // Native Firebase password sign-in; no Admin API on the normal path.
    if(auth.currentUser)await signOut(auth);
    await setPersistence(auth,browserSessionPersistence);
    // Download only the route code while authentication runs; no project data is read.
    void import("../pages/Dashboard/Dashboard").catch(()=>{});
    if(mode==="recovery"){await signInWithEmailAndPassword(auth,loginId.trim(),password);return}
    if(mode==="direct"){
      if(!validDirectPassword(password))throw Error("Enter a 6-digit password.");
      await signInWithEmailAndPassword(auth,await directEmail(loginId),password);return;
    }
    const {token}=await accountRequest("login",{login:loginId.trim(),password},false);
    if(!token)throw Error("Login service returned no session. Check deployment.");
    await signInWithCustomToken(auth,token);
  }
  async function logout(){await signOut(auth)}
  async function changePassword(currentPassword,newPassword){
    if(!validDirectPassword(newPassword))throw Error("Enter a 6-digit password.");
    const result=await accountRequest("changePin",{current:currentPassword,next:newPassword});
    if(!result.loginId)throw Error("Password service returned no login ID.");
    if(result.retryAfter)await new Promise(resolve=>setTimeout(resolve,Math.min(2500,Math.max(1500,result.retryAfter-Date.now()+500))));
    await signOut(auth);
    await signInWithEmailAndPassword(auth,await directEmail(result.loginId),newPassword);
  }
  return <AuthContext.Provider value={{currentUser:session.user,authReady:session.ready,authError:session.error,login,logout,changePassword,refreshCurrentUser:()=>{}}}>
    {session.ready?children:<div role="status" style={{padding:24,color:"#94a3b8"}}>Verifying secure session…</div>}
  </AuthContext.Provider>;
}
export const useAuth=()=>useContext(AuthContext);
