import {createContext,useContext,useEffect,useMemo,useState} from "react";
import {useAdmin} from "./AdminContext";
const AuthContext=createContext(null);

export function AuthProvider({children}){
  const {admins,ready}=useAdmin();
  const [id,setId]=useState(()=>{
    try{return JSON.parse(sessionStorage.getItem("currentUser"))?.id||null}
    catch{return null}
  });
  const currentUser=useMemo(()=>{
    const a=admins.find(item=>item.id===id&&item.status==="Active");
    if(!a)return null;
    if(a.role==="Super Admin")return a;
    return {...a,permissions:{...(a.permissions||{dashboard:true}),admins:false,settings:false}};
  },[admins,id]);
  function setCurrentUser(value){
    const next=typeof value==="function"?value(currentUser):value;
    setId(next?.id||null);
    if(!next)sessionStorage.removeItem("currentUser");
  }
  useEffect(()=>{
    if(currentUser)sessionStorage.setItem("currentUser",JSON.stringify({id:currentUser.id}));
    else if(ready)sessionStorage.removeItem("currentUser");
  },[ready,currentUser]);
  if(id&&!ready)return <div role="status" style={{padding:24,color:"white"}}>Loading access…</div>;
  return <AuthContext.Provider value={{currentUser,setCurrentUser,login:setCurrentUser,
    logout:()=>setCurrentUser(null),refreshCurrentUser:()=>setCurrentUser(currentUser)}}>
    {children}
  </AuthContext.Provider>;
}
export const useAuth=()=>useContext(AuthContext);
