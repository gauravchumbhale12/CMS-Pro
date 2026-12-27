import {createContext,useContext,useEffect,useState} from "react";
import {onIdTokenChanged,signInWithEmailAndPassword,signInWithCustomToken,signOut,setPersistence,browserSessionPersistence} from "firebase/auth";
import {doc,onSnapshot} from "firebase/firestore";
import {auth,db} from "../firebase/firebase";
import {accountRequest} from "../firebase/adminApi";

const AuthContext=createContext(null);
const waiting={ready:false,user:null,error:""};
const signedOut={ready:true,user:null,error:""};
function allowed(profile,token){
  return !profile.pinVersion ||
    (token.signInProvider==="custom"&&token.claims.cmsPinVersion===profile.pinVersion) ||
    (profile.role==="Super Admin"&&profile.pinRecovery===true&&token.signInProvider==="password");
}

export function AuthProvider({children}){
  const [session,setSession]=useState(waiting);
  useEffect(()=>{
    sessionStorage.removeItem("currentUser");
    let stopLink=()=>{},stopProfile=()=>{}, timer, generation=0, profileGeneration=0, sequence=0, identity=null;
    const deny=message=>{clearTimeout(timer);setSession({ready:true,user:null,error:message})};
    const arm=()=>{clearTimeout(timer);timer=setTimeout(()=>deny("Verification timed out. Check your connection and sign in again."),15000)};
    arm();
    const stopAuth=onIdTokenChanged(auth,async user=>{
      const seq=++sequence;
      let token;
      try{if(user)token=await user.getIdTokenResult()}catch{if(seq===sequence)deny("Unable to verify your login.");return}
      if(seq!==sequence)return;
      const key=user?JSON.stringify([user.uid,token.signInProvider,token.claims.cmsPinVersion||""]):null;
      // Refreshing a Firebase token or receiving cache metadata must not remount ERP.
      if(user&&key===identity)return;
      identity=key;
      stopLink();stopProfile();++profileGeneration;
      const epoch=++generation;
      if(!user){clearTimeout(timer);setSession(signedOut);return}
      setSession(waiting);arm();
      let linkedId=null;
      stopLink=onSnapshot(doc(db,"authusers",user.uid),{includeMetadataChanges:true},link=>{
        if(epoch!==generation||link.metadata.fromCache)return;
        const id=link.data()?.adminId;
        if(!link.exists()||typeof id!=="string"||!id||id.includes("/")){
          stopProfile();linkedId=null;++profileGeneration;deny("This account is not linked to an ERP admin.");return;
        }
        if(id===linkedId)return;
        linkedId=id;stopProfile();
        const profileEpoch=++profileGeneration;
        stopProfile=onSnapshot(doc(db,"admins",id),{includeMetadataChanges:true},snap=>{
          if(epoch!==generation||profileEpoch!==profileGeneration||snap.metadata.fromCache)return;
          const profile=snap.data();
          if(!snap.exists()||profile.status!=="Active"||!["Super Admin","Admin","Manager"].includes(profile.role)||Object.hasOwn(profile,"password")||!allowed(profile,token)){
            deny("ERP access changed. Sign in with your current PIN or contact Super Admin.");return;
          }
          clearTimeout(timer);
          const safeProfile={...profile,id,authEmail:user.email,authUid:user.uid,recoveryLogin:token.signInProvider==="password"};
          setSession(previous=>previous.ready&&JSON.stringify(previous.user)===JSON.stringify(safeProfile)?previous:{ready:true,user:safeProfile,error:""});
        },()=>{if(epoch===generation&&profileEpoch===profileGeneration){linkedId=null;deny("Unable to verify ERP permissions.")}});
      },()=>{if(epoch===generation){stopProfile();++profileGeneration;deny("Unable to verify Firebase account.")}});
    },()=>deny("Unable to initialize Firebase Authentication."));
    return ()=>{clearTimeout(timer);++sequence;++generation;++profileGeneration;stopAuth();stopLink();stopProfile()};
  },[]);
  async function login(loginId,password,activation="",recovery=false){
    // No email lookup or second password verification for username login.
    if(auth.currentUser)await signOut(auth);
    await setPersistence(auth,browserSessionPersistence);
    if(recovery){await signInWithEmailAndPassword(auth,loginId.trim(),password);return}
    const {token}=await accountRequest("login",{login:loginId.trim(),password,activation},false);
    if(!token)throw Error("Login service returned no session. Check deployment.");
    await signInWithCustomToken(auth,token);
  }
  async function logout(){await signOut(auth)}
  async function changePassword(currentPassword,newPassword){
    const {token}=await accountRequest("changePin",{current:currentPassword,next:newPassword});
    await signInWithCustomToken(auth,token);
  }
  return <AuthContext.Provider value={{currentUser:session.user,authReady:session.ready,authError:session.error,login,logout,changePassword,refreshCurrentUser:()=>{}}}>
    {session.ready?children:<div role="status" style={{padding:24,color:"#94a3b8"}}>Verifying secure session…</div>}
  </AuthContext.Provider>;
}
export const useAuth=()=>useContext(AuthContext);
