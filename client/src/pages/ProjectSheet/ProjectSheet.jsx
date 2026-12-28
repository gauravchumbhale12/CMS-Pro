import {completionLabel} from "../../config/workUpdates";
import {FINAL_SECTION} from "../../config/insertSync";
import {allowedProjectSection, visibleProjectWorks, projectTypeLabel,isInsertProject} from "../../config/projectTypes";
import {useEffect,useRef,useState} from "react";
import {useNavigate,useParams} from "react-router-dom";
import {FiArrowLeft,FiCheckCircle,FiClock,FiFolder,FiGrid,FiList,FiPlus,FiSearch,FiEdit2,FiTrash2,FiX} from "react-icons/fi";
import Sidebar from "../../components/Sidebar/Sidebar";
import Navbar from "../../components/Navbar/Navbar";
import {useProject} from "../../context/ProjectContext";
import {useProjectWork} from "../../context/ProjectWorkContext";
import {useAuth} from "../../context/AuthContext";
import {isSuper} from "../../assignment/assignment";
import {can} from "../../rights";
import {completed,filterWorks,percent,summarize} from "./workRegister";
import WorkDialog from "./WorkDialog";
import "./ProjectSheet.css";

export default function ProjectSheet(){
  const {id}=useParams();
  return <Register key={id} id={id}/>;
}
function Register({id}){
  const navigate=useNavigate();
  const {currentUser}=useAuth();
  const {projects,projectsReady,projectsError}=useProject();
  const {getProjectWorks,ensureDefaultWorks,worksReady,worksError,addWork,updateWork,updateRemark,toggleWork,deleteWork}=useProjectWork();
  const project=projects.find(p=>String(p.id)===String(id));
  const allowed=can(currentUser,"projects","sheet");
  const allow=key=>can(currentUser,"work",key);
  const [chosenSection,setSection]=useState("");
  const section=(!chosenSection || allowedProjectSection(project?.projectType, chosenSection)) ? chosenSection : "";
  const [status,setStatus]=useState("All");
  const [search,setSearch]=useState("");
  const [modal,setModal]=useState(null);
  const [error,setError]=useState("");
  const superAdmin=isSuper(currentUser);
  const [seed,setSeed]=useState("loading");
  const [pending,setPending]=useState({});
  const [drafts,setDrafts]=useState({});
  const draftRef=useRef(new Map());
  const lock=useRef(new Set());
  const tableRef=useRef(null);
  const retryRef=useRef(null);
  useEffect(()=>{
    if(!project?.id||!allowed||!superAdmin)return;
    let active=true;
    ensureDefaultWorks(project.id,project.projectType).then(()=>{if(active)setSeed("ready")}).catch(e=>{
      if(active){setSeed("error");setError(e?.message||"Could not initialize works.")}
    });
    return ()=>{active=false};
  },[project?.id,project?.projectType,ensureDefaultWorks,allowed,superAdmin]);
  useEffect(()=>{
    const guard=e=>{if(draftRef.current.size){e.preventDefault();e.returnValue="";}};
    window.addEventListener("beforeunload",guard);
    return ()=>window.removeEventListener("beforeunload",guard);
  },[]);
  const works=project?visibleProjectWorks(project.projectType,getProjectWorks(project.id)):[];
  const groups=summarize(works,project?.projectType);
  const done=works.filter(completed).length;
  const progress=percent(done,works.length);
  const rows=filterWorks(works,section,status,search);
  const active=groups.find(g=>g.name===section);
  const sectionTotal=active?.total??works.length;
  const sectionDone=active?.done??done;
  const ready=worksReady!==false&&(!superAdmin||seed!=="loading");
  const allowRemark=allow("remark");
  const inserts=isInsertProject(project?.projectType);
  const structural=work=>!inserts||work.section===FINAL_SECTION;

  function changeRemark(work,value){
    if(!allowRemark)return;
    const previous=draftRef.current.get(work.id);
    const record={value,state:"dirty",saving:previous?.saving||false,original:previous?.original??String(work.remark??"")};
    draftRef.current.set(work.id,record);
    setDrafts(old=>({...old,[work.id]:{...record}}));
  }
  async function saveRemark(workId){
    if(!allowRemark)return;
    const entry=draftRef.current.get(workId);
    if(!entry||entry.saving)return;
    const value=entry.value;
    entry.saving=true;
    entry.state="saving";
    setDrafts(old=>({...old,[workId]:{...entry}}));
    try{
      await updateRemark(workId,value);
      const next=draftRef.current.get(workId);
      if(!next)return;
      next.saving=false;
      if(next.value!==value){
        next.state="dirty";
        setDrafts(old=>({...old,[workId]:{...next}}));
        await retryRef.current?.(workId);
      }else{
        draftRef.current.delete(workId);
        setDrafts(old=>({...old,[workId]:{value,state:"saved",original:next.original}}));
      }
    }catch(e){
      const next=draftRef.current.get(workId);
      if(next){next.saving=false;next.state="error";setDrafts(old=>({...old,[workId]:{...next}}));}
      setError(e?.message||"Remark could not be saved. Retry before leaving.");
    }
  }
  useEffect(()=>{retryRef.current=saveRemark});
  // Save each edited remark after a short pause. Blur/Enter flush immediately.
  useEffect(()=>{
    const dirty=Object.keys(drafts).filter(key=>drafts[key].state==="dirty"&&!drafts[key].saving);
    if(!dirty.length||!allowRemark)return;
    const timer=setTimeout(()=>dirty.forEach(key=>retryRef.current?.(key)),600);
    return ()=>clearTimeout(timer);
  },[drafts,allowRemark]);

  async function action(work,fn){
    if(lock.current.has(work.id))return;
    lock.current.add(work.id);
    setPending(old=>({...old,[work.id]:true}));
    setError("");
    try{await fn();}catch(e){setError(e?.message||"Unable to update work.");}
    finally{lock.current.delete(work.id);setPending(old=>({...old,[work.id]:false}));}
  }
  async function saveDialog(data){
    if(modal.work){
      await updateWork(modal.work.id,{title:data.title,description:data.description});
    }else{
      await addWork({...data,projectId:project.id,isCustom:true});
      setSection(data.section);setStatus("All");setSearch("");
    }
    setModal(null);
  }
  function onRemarkKey(e,work){
    if(e.key!=="Enter")return;
    e.preventDefault();
    saveRemark(work.id);
    const fields=[...(tableRef.current?.querySelectorAll("input[data-remark]:not([readonly])")||[])];
    const next=fields[fields.indexOf(e.currentTarget)+1];
    if(next){next.focus();next.select();}else e.currentTarget.blur();
  }
  function back(){
    if(draftRef.current.size){setError("Please wait for remarks to save, or retry failed remarks before leaving.");return;}
    navigate("/projects");
  }
  const selectSection=name=>{setSection(name);setSearch("");};
  const label=(name,value)=> <div><small>{name}</small><strong>{value||"—"}</strong></div>;

  return <div className="wr-shell">
    <div className="wr-side"><Sidebar/></div>
    <main className="wr-main">
      <div className="wr-nav"><Navbar/></div>
      <div className="wr-content">
        <div className="wr-heading"><button className="wr-button" onClick={back}><FiArrowLeft/> Projects</button><h1>Project Work</h1></div>
        {!project||!allowed ? <div className="wr-empty">{!projectsReady&&allowed?"Loading project…":projectsError||"Project unavailable or no longer assigned."}</div> : <>
          <section className="wr-project">
            <div className="wr-project-name"><span className="wr-project-icon"><FiFolder size={25}/></span><div><small>WO {project.projectId??"—"}</small><h2>{project.name||"Untitled project"}</h2></div></div>
            {label("Customer",project.client)}
            {label("Types",projectTypeLabel(project.projectType))}
            {label("Start date",project.start)}
            {label("Delivery date",project.end)}
            <span className="wr-status" data-status={String(project.status||"Pending").toLowerCase()}>{project.status||"Pending"}</span>
          </section>
          <div className="wr-metrics">
            {[["Total works",works.length,FiList,"All"],["Completed",done,FiCheckCircle,"Completed"],["Pending",works.length-done,FiClock,"Pending"]].map(([name,value,Icon,filter])=><button key={name} className="wr-metric" data-tone={filter} aria-pressed={status===filter} onClick={()=>{setStatus(filter);setSection("");setSearch("");}}><span className="wr-metric-icon"><Icon/></span><div><small>{name}</small><strong>{ready?value:"—"}</strong></div></button>)}
            <div className="wr-metric wr-progress-card"><div><small>Overall progress</small><strong>{ready?progress+"%":"—"}</strong></div><div className="wr-bar" role="progressbar" aria-label="Project progress" aria-valuenow={progress}><i style={{width:progress+"%"}}/></div></div>
          </div>
          {(error||worksError)&&<div className="wr-error" role="alert">{error||worksError}{error&&<button className="wr-button" onClick={()=>{setError("");for(const [key,entry] of draftRef.current)if(entry.state==="error")saveRemark(key);}}>Retry remarks / dismiss</button>}</div>}
          {!ready?<div className="wr-empty" role="status">Loading project works…</div>:<div className="wr-workspace">
            <aside className="wr-sections"><div className="wr-section-header"><h2>Sections</h2><small>{groups.length}</small></div>
              <div className="wr-section-list">
                <button aria-pressed={!section} onClick={()=>selectSection("")}><FiGrid/><span>All works</span><small>{done}/{works.length}</small></button>
                {groups.map(g=><button key={g.name} aria-pressed={section===g.name} onClick={()=>selectSection(g.name)} title={g.name}><FiFolder/><span>{g.name}</span><small className={g.total&&g.done===g.total?"wr-count-done":""}>{g.done}/{g.total}</small></button>)}
              </div>
            </aside>
            <section className="wr-register">
              <header className="wr-register-header">
                <div className="wr-register-title"><div><h2>{section||"All works"}</h2><small>{sectionDone} of {sectionTotal} completed{inserts&&section&&section!==FINAL_SECTION?" · Manage part names in Final Die Design Data":""}</small></div>{allow("add")&&<button className="wr-primary" onClick={()=>setModal({section:inserts?FINAL_SECTION:section})}><FiPlus/> Add work</button>}</div>
                <div className="wr-toolbar">
                  <label className="wr-search"><FiSearch/><input autoComplete="off" aria-label="Search works" placeholder={section?"Search this section…":"Search all works…"} value={search} onChange={e=>setSearch(e.target.value)}/>{search&&<button aria-label="Clear search" onClick={()=>setSearch("")}><FiX/></button>}</label>
                  <div className="wr-filters" aria-label="Work status">{["All","Pending","Completed"].map(s=><button key={s} aria-pressed={status===s} onClick={()=>setStatus(s)}>{s}</button>)}</div>
                </div>
              </header>
              <div className="wr-scroll" ref={tableRef}>
                <table className="wr-table"><thead><tr><th scope="col" className="wr-check-col">Done</th><th scope="col">Work name</th><th scope="col">Status</th><th scope="col">Completed on (IST)</th><th scope="col">Remark</th>{(allow("edit")||allow("delete"))&&<th scope="col">Actions</th>}</tr></thead>
                  <tbody>{rows.map(work=>{
                    const draft=drafts[work.id];
                    const remark=draft&&draft.state!=="saved"?draft.value:work.remark||"";
                    return <tr key={work.id} data-done={completed(work)}>
                      <td className="wr-check-col"><input type="checkbox" aria-label={"Complete "+work.title} checked={completed(work)} disabled={!allow("toggle")||pending[work.id]} onChange={()=>action(work,()=>toggleWork(work))}/></td>
                      <td><strong>{work.title}</strong>{!section&&<small>{work.section||"Other"}</small>}{work.description&&<small>{work.description}</small>}</td>
                      <td><span className="wr-status" data-status={completed(work)?"completed":String(work.status||"Pending").toLowerCase()}>{completed(work)?"Completed":work.status==="Running"?"Running":"Pending"}</span></td>
                      <td className="wr-completed-at">{completed(work)?completionLabel(work.completedAt):"—"}</td>
                      <td className="wr-remark"><div><input autoComplete="off" data-remark type="text" aria-label={"Remark for "+work.title} placeholder="Enter remark…" value={remark} readOnly={!allowRemark} onChange={e=>changeRemark(work,e.target.value)} onBlur={()=>saveRemark(work.id)} onKeyDown={e=>onRemarkKey(e,work)}/>{draft?.state==="error"?<button className="wr-retry" onClick={()=>saveRemark(work.id)}>Retry</button>:draft?.state==="dirty"||draft?.state==="saving"?<small className="wr-saving">{draft.state==="saving"?"Saving…":"Unsaved"}</small>:draft?.state==="saved"?<FiCheckCircle className="wr-saved" aria-label="Saved"/>:null}</div></td>
                      {(allow("edit")||allow("delete"))&&<td><div className="wr-actions">{allow("edit")&&structural(work)&&<button aria-label={"Edit "+work.title} title="Edit work" onClick={()=>setModal({work})}><FiEdit2/></button>}{allow("delete")&&structural(work)&&<button className="wr-delete" aria-label={"Delete "+work.title} title="Delete work" disabled={pending[work.id]||draft?.state==="saving"||draft?.state==="dirty"||draft?.state==="error"} onClick={()=>action(work,()=>deleteWork(work.id))}><FiTrash2/></button>}</div></td>}
                    </tr>
                  })}
                  </tbody>
                </table>
                {!rows.length&&<div className="wr-empty">No matching works.{(search||status!=="All")&&<button className="wr-button" onClick={()=>{setStatus("All");setSearch("")}}>Clear filters</button>}</div>}
              </div>
              <footer className="wr-register-footer"><span>{rows.length} of {sectionTotal} works</span>{allowRemark&&<span>Remarks auto-save · Enter moves to next remark</span>}</footer>
            </section>
          </div>}
        </>}
      </div>
    </main>
    {modal&&project&&allowed&&(modal.work?allow("edit"):allow("add"))&&<WorkDialog work={modal.work} section={modal.section} sections={inserts?[FINAL_SECTION]:groups.map(g=>g.name)} onClose={()=>setModal(null)} onSave={saveDialog}/>}
  </div>
}
