import {auth} from "./firebase";
export async function accountRequest(action,data,authenticated=true){
  const headers={"Content-Type":"application/json"};
  if(authenticated){
    if(!auth.currentUser)throw Error("Sign in again.");
    headers.Authorization="Bearer "+await auth.currentUser.getIdToken();
  }
  let response;
  try{
    response=await fetch("/api/admin-accounts",{method:"POST",headers,credentials:"same-origin",body:JSON.stringify({action,...data}),signal:AbortSignal.timeout(20000)});
  }catch{throw Error("Login service unavailable. Check your connection and retry.")}
  if(!response.headers.get("content-type")?.includes("application/json"))throw Error("Account API is unavailable. Check the server deployment.");
  const result=await response.json();
  if(!response.ok)throw Error(result.error||"Account operation failed.");
  return result;
}
