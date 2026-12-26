import {createContext,useContext,useEffect,useState} from "react";
import {onAuthStateChanged,signInWithEmailAndPassword,signOut,EmailAuthProvider,reauthenticateWithCredential,updatePassword} from "firebase/auth";
import {doc,onSnapshot} from "firebase/firestore";
import {auth,db} from "../firebase/firebase";

import {accountRequest} from "../firebase/adminApi";

const AuthContext=createContext(null);
const waiting={ready:false,user:null,error:""};
const signedOut={ready:true,user:null,error:""};

export function AuthProvider({children}){
  const [session,setSession]=useState(waiting);
  useEffect(()=>{
    // The old sessionStorage ID is not an authentication credential.
    sessionStorage.removeItem("currentUser");
    let stopLink=()=>{}, stopProfile=()=>{}, generation=0, profileGeneration=0;
    const deny=message=>setSession({ready:true,user:null,error:message});
    const stopAuth=onAuthStateChanged(auth,user=>{
      stopLink();stopProfile();
      const token=++generation;
      ++profileGeneration;
      if(!user){setSession(signedOut);return}
      setSession(waiting);
      stopLink=onSnapshot(doc(db,"authusers",user.uid),{includeMetadataChanges:true},link=>{
        if(token!==generation || link.metadata.fromCache)return;
        stopProfile();
        const profileToken=++profileGeneration;
        const id=link.data()?.adminId;
        if(!link.exists()||typeof id!=="string"||!id||id.includes("/")){
          deny("This Firebase account is not linked to an ERP admin. Contact Super Admin.");return;
        }
        setSession(waiting);
        stopProfile=onSnapshot(doc(db,"admins",id),{includeMetadataChanges:true},snap=>{
          if(token!==generation||profileToken!==profileGeneration||snap.metadata.fromCache)return;
          const profile=snap.data();
          // Phase 1: only linked, active Super Admin. Other roles remain locked.
          if(!snap.exists()||profile.status!=="Active"||!["Super Admin","Admin","Manager"].includes(profile.role)){
            deny("ERP account is inactive or unavailable. Contact Super Admin.");return;
          }
          const {password:legacyPassword,...safeProfile}=profile;
          // Reject old un-migrated password records instead of accepting them.
          if(legacyPassword!==undefined){deny("Remove the legacy password field from this admin document first.");return}
          setSession({ready:true,user:{...safeProfile,id,email:safeProfile.email,authEmail:user.email,authUid:user.uid},error:""});
        },()=>{if(token===generation&&profileToken===profileGeneration)deny("Unable to verify ERP permissions. Check connection and Firestore Rules.")});
      },()=>{if(token===generation){stopProfile();++profileGeneration;deny("Unable to verify Firebase account. Check Firestore Rules.")}});
    },()=>deny("Unable to initialize Firebase Authentication."));
    return ()=>{++generation;++profileGeneration;stopAuth();stopLink();stopProfile()};
  },[]);
  async function login(email,password){
    const input=email.trim();
    const address=input.includes("@")?input:(await accountRequest("login",{login:input,password},false)).email;
    await signInWithEmailAndPassword(auth,address,password);
  }
  async function logout(){
    await signOut(auth);
  }
  async function changePassword(currentPassword,newPassword){
    const user=auth.currentUser;
    if(!user||!session.user||session.user.authUid!==user.uid||!user.email)throw Error("Sign in again.");
    await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,currentPassword));
    await updatePassword(user,newPassword);
  }
  return <AuthContext.Provider value={{currentUser:session.user,authReady:session.ready,authError:session.error,login,logout,changePassword,refreshCurrentUser:()=>{}}}>
    {session.ready?children:<div role="status" style={{padding:24,color:"#94a3b8"}}>Verifying secure session…</div>}
  </AuthContext.Provider>;
}
export const useAuth=()=>useContext(AuthContext);
