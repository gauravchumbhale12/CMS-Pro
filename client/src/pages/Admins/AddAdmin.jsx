import { useState } from "react";
import "./AddAdmin.css";
import AdminDialog from "./AdminDialog";
export default function AddAdmin({onAdd}){
 const [open,setOpen]=useState(false);
 return <><button className="add-admin-btn" onClick={()=>setOpen(true)}>＋ Add Admin</button>
 {open&&<AdminDialog save={onAdd} close={()=>setOpen(false)}/>}</>;
}
