import {can} from "../rights";
import { useEffect, useRef, useState } from "react";
import { assignProjects, eligible, ownerName } from "./assignment";

export default function AssignDialog({ admins, actor, projects, initial, close }) {
  const dialog = useRef(null);
  const [target,setTarget] = useState(null);
  const [search,setSearch] = useState("");
  const [picked,setPicked] = useState(() => new Map(initial.map(p => [p.id,p.assignedTo || ""])));
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  const visible = projects.filter(p => [p.projectId,p.name,p.client,ownerName(p.assignedTo,admins)]
    .join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  const change = (items,checked) => {
    const next = new Map(picked);
    for (const p of items) {
      if (!checked) next.delete(p.id);
      else if (!next.has(p.id)) next.set(p.id,p.assignedTo || "");
    }
    setPicked(next);
    setError("");
  };
  async function save() {
    if (busy || target === null) return;
    const name = target ? ownerName(target,admins) : "Unassigned";
    if (!window.confirm(`Set ${picked.size} selected project(s) to ${name}? Existing assignments will be replaced.`)) return;
    setBusy(true);
    try {
      const n = await assignProjects(actor,picked,target);
      close(n ? `${n} project(s) updated · ${name}` : "Already assigned as selected.");
    } catch (err) {
      setError(err.message || "Could not save assignments.");
      setBusy(false);
    }
  }
  return <dialog ref={dialog} className="ap-dialog" aria-labelledby="ap-title"
    onCancel={e=>{e.preventDefault(); if(!busy) close();}}
    onClick={e=>{if(e.target===dialog.current && !busy) close();}}>
    <div className="ap-body">
      <header><h2 id="ap-title">Assign projects</h2><button disabled={busy} onClick={()=>close()} aria-label="Close">×</button></header>
      <fieldset disabled={busy}>
        <label>Responsible admin
          <select value={target===null?"@choose":target} onChange={e=>setTarget(e.target.value)}>
            <option disabled value="@choose">Select an admin</option>
            {can(actor,"projects","assign")&&<option value={actor.id}>{actor.name} (Me)</option>}
            {can(actor,"projects","assign")&&admins.filter(a=>a.id!==actor.id).map(a=><option key={a.id} value={a.id} disabled={!eligible(a)}>{ownerName(a.id,admins)}</option>)}
            {can(actor,"projects","remove")&&<option value="">Remove assignment</option>}
          </select>
        </label>
        <input type="search" aria-label="Find projects" placeholder="Search WO, project, customer or admin" value={search} onChange={e=>setSearch(e.target.value)}/>
        <header><button disabled={!visible.length} onClick={()=>change(visible,true)}>Select visible ({visible.length})</button>
          <button onClick={()=>change(projects,false)}>Clear all</button></header>
        <div className="ap-list">{visible.map(p=>
          <label key={p.id}><input type="checkbox" checked={picked.has(p.id)} onChange={e=>change([p],e.target.checked)}/>
          <span><strong>{p.projectId} · {p.name}</strong><small>{p.client}</small></span>
          <span>{ownerName(p.assignedTo,admins)}</span></label>)}
          {!visible.length && <p>No matching projects</p>}</div>
        {error && <p role="alert">{error}</p>}
        <header><span>{picked.size} selected · limit 100</span>
          <button className="ap-primary" disabled={!picked.size||picked.size>100||target===null} onClick={save}>{busy?"Saving…":target===""?"Unassign":"Assign projects"}</button></header>
      </fieldset>
    </div>
  </dialog>;
}
