import AddProject from "./AddProject";
import { useProject } from "../../context/ProjectContext";
export default function EditProject({project,onClose}){
 const {updateProject}=useProject();
 return project?<AddProject key={project.id} project={project} onClose={onClose} onAdd={updateProject}/>:null;
}
