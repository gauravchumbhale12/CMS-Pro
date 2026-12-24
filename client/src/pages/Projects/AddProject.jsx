import {can} from "../../rights";
import {useAuth} from "../../context/AuthContext";
import { useAdmin } from "../../context/AdminContext";
import { eligible, ownerName } from "../../assignment/assignment";
import { useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import "./AddProject.css";
import "./NewProjectDialog.css";

function AddProject({ onAdd, project, onClose }) {
  const {currentUser}=useAuth();
  const assign=can(currentUser,"projects","assign");
  const remove=can(currentUser,"projects","remove");
  const edit=!!project;
  const original=project?.assignedTo||"";
  const selfOnly=!assign && !edit && currentUser.role!=="Super Admin";
  const { admins } = useAdmin();
  const choices = admins.filter(eligible).sort((a, b) =>
    (a.name || a.id).localeCompare(b.name || b.id)
  );
  const [owner, setOwner] = useState(original || (selfOnly?currentUser.id:""));
  const unavailable = owner && !choices.some(admin => admin.id === owner);
  const dialog = useRef(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(()=>{
    if(!edit)return;
    const node=dialog.current;
    node.showModal();
    return ()=>node.close();
  },[edit]);
  function close() {
    if (!saving) { dialog.current.close(); if(edit)onClose(); }
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    // These business inputs are intentionally unnamed. Chrome should not
    // associate them with saved generic name/client/id form history.
    const field = key => form.querySelector(`[data-cms-field="${key}"]`);
    const name = field("name").value.trim();
    const client = field("client").value.trim();
    const workOrder = field("id").value.trim();
    const projectType = data.get("projectType");
    if (!name || !client) {
      setError("Enter a project name and a customer name.");
      field(!name ? "name" : "client").focus();
      return;
    }
    if ((!edit || projectType) && !["Die (HPDC)", "INSERTS"].includes(projectType)) {
      setError("Select a project type.");
      form.elements.namedItem("projectType").focus();
      return;
    }
    if (data.get("end") < data.get("start")) {
      setError("End date must be on or after the start date.");
      form.elements.namedItem("end").focus();
      return;
    }
    if (unavailable && owner!==original) {
      setError("Select an available admin or N/A.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const saved = await onAdd({
        ...(edit?{id:project.id,projectId:workOrder,previousOwner:original}:{id:workOrder}),
        name,
        client,
        ...(projectType ? {projectType} : {}),
        status: data.get("status"),
        priority: data.get("priority"),
        ...(!edit?{progress:0}:{}),
        assignedTo: owner || null,
        start: data.get("start"),
        end: data.get("end"),
      });
      if (!saved) {
        setError("Save not confirmed. Check the project list before retrying.");
        return;
      }
      if(edit){onClose();return;}
      form.reset();
      setOwner(selfOnly?currentUser.id:"");
      dialog.current?.close();
    } catch {
      setError("Save not confirmed. Check your connection and the project list.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {!edit && <button type="button" className="openBtn" onClick={() => {
        setError("");
        dialog.current.showModal();
        dialog.current.querySelector("input").focus();
      }}>＋ Add Project</button>}
      {createPortal(
        <dialog ref={dialog} className="cms-new" aria-labelledby={edit?"cms-edit-title":"cms-new-title"}
          onCancel={e => { e.preventDefault();close(); }}
          onClick={e => { if (e.target === e.currentTarget) close(); }}>
          <form autoComplete="off" onSubmit={submit} onInput={() => setError("")}>
            <header>
              <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
                <rect x=".5" y=".5" width="47" height="47" rx="14" fill="#16366a" stroke="#375d9a"/>
                <path fill="#619dff" d="M10 16q0-3 3-3h7l4 4h11q3 0 3 3v12q0 3-3 3H13q-3 0-3-3z"/>
                <path fill="#a1ceff" d="M10 21h28v11q0 3-3 3H13q-3 0-3-3z"/>
                <path d="M20 28h8m-4-4v8" stroke="#173f85" strokeWidth="2.4" strokeLinecap="round"/>
              </svg>
              <div><small>PROJECT MANAGEMENT</small><h2 id={edit?"cms-edit-title":"cms-new-title"}>{" "+(edit?"Edit Project":"Add New Project")}</h2></div>
              <button type="button" className="cn-close" aria-label="Close" onClick={close} disabled={saving}>×</button>
            </header>
            <fieldset disabled={saving}>
              <label>Work order no.
                <input autoComplete="off" defaultValue={project?.projectId??""} data-cms-field="id" type="text" inputMode="numeric" pattern="[0-9]+" title="Use digits only" placeholder="e.g. 11713" required/>
              </label>
              <label>Project name
                <input autoComplete="off" defaultValue={project?.name??""} data-cms-field="name" placeholder="Enter project name" required/>
              </label>
              <label>Customer
                <input autoComplete="off" defaultValue={project?.client??""} data-cms-field="client" placeholder="Customer name" required/>
              </label>
              <label>Types
                <select name="projectType" defaultValue={project?.projectType??""} required={!edit}>
                  <option value="" disabled>Select type</option>
                  <option value="Die (HPDC)">Die (HPDC)</option>
                  <option value="INSERTS">INSERTS</option>
                </select>
              </label>
              <label className="cn-wide">Assign To
                <select disabled={!assign && !(edit&&original&&remove)} name="assignedTo" value={owner} onChange={e => setOwner(e.target.value)}>
                  <option disabled={!!original&&!remove} value="">N/A</option>
                  {unavailable && <option value={owner} disabled>Admin unavailable</option>}
                  {choices.map(admin => (
                    <option disabled={!assign && admin.id!==original} key={admin.id} value={admin.id}>{ownerName(admin.id, admins)}</option>
                  ))}
                </select>
              </label>
              <label>Status
                <span className="cn-select">
                  <select name="status" defaultValue={project?.status||"Pending"}>
                    <option>Pending</option><option>Running</option><option>Completed</option>
                  </select>
                </span>
              </label>
              <label>Priority
                <span className="cn-select">
                  <select name="priority" defaultValue={project?.priority||"Medium"}>
                    <option value="Low">Low priority</option>
                    <option value="Medium">Medium priority</option>
                    <option value="High">High priority</option>
                  </select>
                </span>
              </label>
              <label>Start date<input defaultValue={project?.start??""} name="start" type="date" required/></label>
              <label>End date<input defaultValue={project?.end??""} name="end" type="date" required/></label>
              {error && <p className="cn-wide" role="alert">{error}</p>}
            </fieldset>
            <footer>
              <button type="button" disabled={saving} onClick={close}>Cancel</button>
              <button type="submit" disabled={saving}>{saving ? "Saving…" : edit?"Save Changes":"＋ Create Project"}</button>
            </footer>
          </form>
        </dialog>, document.body
      )}
    </>
  );
}

export default AddProject;
