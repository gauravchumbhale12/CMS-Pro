import {customerOrder} from "../../config/workUpdates";
import {projectTypeLabel} from "../../config/projectTypes";
import {can} from "../../rights";
import "./ProjectReportTable.css";
import "../../assignment/assignment.css";
import { useState } from "react";
import {FiFolder, FiEdit2, FiTrash2, FiClipboard, FiChevronDown, FiUsers} from "react-icons/fi";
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
  const isHigh = p => String(p.priority ?? "").trim().toLowerCase() === "high";
  const filtered = projects.filter(p => (filter==="All" || filter===p.status) &&
    [p.projectId,p.name,p.client,ownerName(p.assignedTo,admins)].join(" ").toLowerCase().includes(search.trim().toLowerCase())).sort(customerOrder);
  return <div className="report-box ap-projects">
    <div className="toolbar">
      <h2><span className="pm-title-icon"><FiFolder aria-hidden="true"/></span>{manager?"Project Management":"My Projects"}</h2>
      <div className="toolbar-right">
        <input autoComplete="off" disabled={!allow("search")} aria-label="Search projects" placeholder="Search WO, project, customer or admin" value={search} onChange={e=>setSearch(e.target.value)}/>
        <select disabled={!allow("filter")} aria-label="Status" value={filter} onChange={e=>setFilter(e.target.value)}>
          {["All","Running","Completed","Pending"].map(s=><option key={s}>{s}</option>)}
        </select>
        {transfer && <button className="ap-primary" disabled={!projects.length} onClick={()=>setInitial([])}><FiUsers aria-hidden="true"/> Assign Projects</button>}
          {allow("create")&&<AddProject onAdd={addProject}/> }
      </div>
    </div>
    <p role="status">{projectsError || notice}</p>
    <div className="ap-scroll"><table>
      <thead><tr>{["Sr. No.","Work Order No","Project Name","Types","Customer","Assigned To","Status","Start","End","Action"].map(t=><th key={t}>{t}</th>)}</tr></thead>
      <tbody>{filtered.map((p,i)=><tr key={p.id} className={isHigh(p) ? "high-priority-row" : undefined}>
        <td className="pm-sr">{i+1}</td><td className="pm-wo">{p.projectId}</td><td className="pm-name">{p.name}{isHigh(p) && <span className="high-priority-label">High</span>}</td><td><span className="pm-type" data-type={p.projectType==="INSERTS"?"inserts":p.projectType?"hpdc":"none"}>{projectTypeLabel(p.projectType)}</span></td><td>{p.client}</td>
        <td>{transfer?<button className="ap-owner" title="Assign or transfer" onClick={()=>setInitial([p])}>{ownerName(p.assignedTo,admins)} <FiChevronDown aria-hidden="true"/></button>:currentUser.name}</td>
        <td><span className="pm-status" data-status={p.status?.toLowerCase()}>{p.status}</span></td>
        <td>{p.start}</td><td>{p.end}</td>
        <td className="pm-action-cell"><div className="pm-actions">
          {allow("edit")&&<button type="button" className="pm-action pm-edit" title="Edit project" aria-label={"Edit project "+p.name} onClick={()=>setEdit(p)}><FiEdit2 aria-hidden="true"/></button>}
          {allow("delete")&&<button type="button" className="pm-action pm-delete" title="Delete project" aria-label={"Delete project "+p.name} onClick={()=>deleteProject(p.id)}><FiTrash2 aria-hidden="true"/></button>}
          {allow("sheet")&&<button type="button" className="pm-action pm-work" title="Open project work" onClick={()=>navigate("/project-sheet/"+p.id)}><FiClipboard aria-hidden="true"/><span>Project Work</span></button>}
        </div></td>
      </tr>)}
      {!filtered.length && <tr><td colSpan={10}>{projectsError || (!projectsReady?"Loading projects…":search||filter!=="All"?"No matches":manager?"No projects":"No projects assigned yet")}</td></tr>}</tbody>
    </table></div>
    {allow("edit") && edit && projects.some(p=>p.id===edit.id) && <EditProject project={edit} onClose={()=>setEdit(null)}/>}
    {transfer && initial && <AssignDialog admins={admins} actor={currentUser} projects={projects} initial={initial} close={message=>{setInitial(null); setNotice(message||"");}}/>}
  </div>;
}
