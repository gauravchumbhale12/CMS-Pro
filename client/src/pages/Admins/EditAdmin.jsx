import AdminDialog from "./AdminDialog";
export default function EditAdmin({admin,onUpdate,onClose}){
 return admin?<AdminDialog key={admin.id} admin={admin} save={onUpdate} close={onClose}/>:null;
}
