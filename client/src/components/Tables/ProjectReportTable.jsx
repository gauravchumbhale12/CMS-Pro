import {can} from "../../rights";
import "./ProjectReportTable.css";
import "../../assignment/assignment.css";
import { useState } from "react";
import AddProject from "../../pages/Projects/AddProject";
import EditProject from "../../pages/Projects/EditProject";
import { useProject } from "../../context/ProjectContext";
import { useAuth } from "../../context/AuthContext";
import { useAdmin } from "../../context/AdminContext";
import { useNavigate } from "react-router-dom";
import AssignDialog from "../../assignment/AssignDialog";
import { isSuper, ownerName } from "../../assignment/assignment";

export default function ProjectReportTable() {
  const {projects,addProject,deleteProject,projectsReady,projectsError} = useProject();
  const {admins} = useAdmin();
  const {currentUser} = useAuth();
  const allow=k=>can(currentUser,"projects",k);
  const transfer=allow("assign")||allow("remove");
  const manager = isSuper(currentUser);
  const navigate = useNavigate();
  const [search,setSearch] = useState("");
  const [filter,setFilter] = useState("All");
  const [edit,setEdit] = useState(null);
  const [initial,setInitial] = useState(null);
  const [notice,setNotice] = useState("");
  const filtered = projects.filter(p => (filter==="All" || filter===p.status) &&
    [p.projectId,p.name,p.client,ownerName(p.assignedTo,admins)].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  return <div className="report-box ap-projects">
    <div className="toolbar">
      <h2>📁 {manager?"Project Management":"My Projects"}</h2>
      <div className="toolbar-right">
        <input disabled={!allow("search")} aria-label="Search projects" placeholder="Search WO, project or admin" value={search} onChange={e=>setSearch(e.target.value)}/>
        <select disabled={!allow("filter")} aria-label="Status" value={filter} onChange={e=>setFilter(e.target.value)}>
          {["All","Running","Completed","Pending"].map(s=><option key={s}>{s}</option>)}
        </select>
        {transfer && <button className="ap-primary" disabled={!projects.length} onClick={()=>setInitial([])}>Assign Projects</button>}
          {allow("create")&&<AddProject onAdd={addProject}/> }
      </div>
    </div>
    <p role="status">{projectsError || notice}</p>
    <div className="ap-scroll"><table>
      <thead><tr>{["Work Order No","Project Name","Customer","Assigned To","Status","Start","End","Action"].map(t=><th key={t}>{t}</th>)}</tr></thead>
      <tbody>{filtered.map(p=><tr key={p.id}>
        <td>{p.projectId}</td><td>{p.name}</td><td>{p.client}</td>
        <td>{transfer?<button className="ap-owner" title="Assign or transfer" onClick={()=>setInitial([p])}>{ownerName(p.assignedTo,admins)} ▾</button>:currentUser.name}</td>
        <td><span className={p.status?.toLowerCase()}>{p.status}</span></td>
        <td>{p.start}</td><td>{p.end}</td>
        <td>{allow("edit")&&<button className="editBtn" onClick={()=>setEdit(p)}>Edit</button>}
        {allow("delete")&&<button className="deleteBtn" onClick={()=>deleteProject(p.id)}>Delete</button>}
        {allow("sheet")&&<button className="sheetBtn" onClick={()=>navigate("/project-sheet/"+p.id)}>📋 Sheet</button>}</td>
      </tr>)}
      {!filtered.length && <tr><td colSpan={8}>{projectsError || (!projectsReady?"Loading projects…":search||filter!=="All"?"No matches":manager?"No projects":"No projects assigned yet")}</td></tr>}</tbody>
    </table></div>
    {allow("edit") && edit && projects.some(p=>p.id===edit.id) && <EditProject project={edit} onClose={()=>setEdit(null)}/>}
    {transfer && initial && <AssignDialog admins={admins} actor={currentUser} projects={projects} initial={initial} close={message=>{setInitial(null); setNotice(message||"");}}/>}
  </div>;
}
