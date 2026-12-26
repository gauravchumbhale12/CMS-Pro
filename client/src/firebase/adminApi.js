import {auth} from "./firebase";
export async function accountRequest(action, data, authenticated=true){
  const headers={"Content-Type":"application/json"};
  if(authenticated){
    if(!auth.currentUser)throw Error("Sign in again.");
    headers.Authorization="Bearer "+await auth.currentUser.getIdToken();
  }
  const local=["localhost","127.0.0.1"].includes(location.hostname);
  const base=local?"http://127.0.0.1:8787":"";
  const response=await fetch(base+"/api/admin-accounts",{method:"POST",headers,body:JSON.stringify({action,...data})});
  const result=await response.json();
  if(!response.ok)throw Error(result.error||"Account operation failed.");
  return result;
}
