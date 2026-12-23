import "./MobileLayout.css";
import {lazy,Suspense} from "react";
import {BrowserRouter,Routes,Route,Navigate} from "react-router-dom";
import Login from "./pages/Login/Login";
import {useAuth} from "./context/AuthContext";
import {FEATURES} from "./config/features";
import {can} from "./rights";

const Dashboard=lazy(()=>import("./pages/Dashboard/Dashboard"));
const Projects=lazy(()=>import("./pages/Projects/Projects"));
const ProjectSheet=lazy(()=>import("./pages/ProjectSheet/ProjectSheet"));
const Tasks=lazy(()=>import("./pages/Tasks/Tasks"));
const Reports=lazy(()=>import("./pages/Reports/Reports"));
const Admins=lazy(()=>import("./pages/Admins/Admins"));
const Settings=lazy(()=>import("./pages/Settings/Settings"));
const CAD=FEATURES.CAD_ANALYSIS?lazy(()=>import("./pages/CADAnalysis/CADAnalysis")):null;
const pages=[
  ["/dashboard","dashboard",Dashboard],
  ["/projects","projects",Projects],
  ["/tasks","tasks",Tasks],
  ["/reports","reports",Reports],
  ["/admins","admins",Admins],
  ["/settings","settings",Settings],
  ["/cad-analysis","cadAnalysis",CAD],
  ["/project-sheet/:id","projects",ProjectSheet,"sheet"]
];
function Guard({page,action,children}){
 const {currentUser,logout}=useAuth();
 if(!currentUser)return <Navigate to="/" replace/>;
 if(children&&can(currentUser,page,action))return children;
 const home=pages.find(([,key,component,a])=>component&&!a&&can(currentUser,key));
 if(home)return <Navigate to={home[0]} replace/>;
 return <main style={{color:"white",padding:32}}>No pages enabled. Contact your Super Admin. <button onClick={logout}>Log out</button></main>;
}
export default function App(){
 return <BrowserRouter><Suspense fallback={<div role="status" style={{padding:24}}>Loading…</div>}>
   <Routes>
    <Route path="/" element={<Login/>}/>
    {pages.map(([path,page,Page,action])=>
     <Route key={path} path={path} element={<Guard page={page} action={action}>{Page&&<Page/>}</Guard>}/>
    )}
    <Route path="*" element={<Navigate to="/" replace/>}/>
   </Routes>
 </Suspense></BrowserRouter>;
}
