import { useState } from "react";
import { actions, groups, reports } from "../../rights";

export default function AccessPanel({value:p, change}) {
 const [tab,setTab]=useState("projects");
 const d=p.detail;
 const set=(key,yes)=>change({...p,[key]:yes});
 function tick(id,yes) {
   const detail={...d,[id]:yes};
   if(id.endsWith("_view")&&!yes){
     const report=id.slice(0,-5);
     for(const action of Object.keys(actions)) detail[report+"_"+action]=false;
   }
   change({...p,detail});
 }
 const sheet=p.projects&&d.projects_sheet;
 function group(id,title,enabled) {
   return <section key={id}><strong>{title}</strong>
     <div className="pa-grid">{Object.entries(groups[id]).map(([key,label])=>{
       const k=id+"_"+key;
       return <label key={k}><input type="checkbox" disabled={!enabled} checked={!!enabled&&d[k]} onChange={e=>tick(k,e.target.checked)}/>{label}</label>;
     })}</div>
   </section>;
 }
 return <div className="pa-panel cn-wide">
  <div className="pa-line"><strong>Access permissions</strong><span>Super Admin controls access</span></div>
  <div className="pa-grid pa-pages">{["dashboard","projects","reports","tasks","cadAnalysis"].map(id=>
   <label key={id}><input type="checkbox" checked={!!p[id]} onChange={e=>set(id,e.target.checked)}/>{id==="cadAnalysis"?"CAD (if enabled)":id}</label>)}</div>
  <div className="pa-tabs">{["projects","reports","tasks"].map(id=>
   <button type="button" key={id} aria-pressed={tab===id} onClick={()=>setTab(id)}>{id}</button>)}</div>
  {!p[tab]&&<p>Enable {tab} above to use these permissions.</p>}
  {tab==="projects"&&<>
    {group("projects","Project actions",p.projects)}
    {group("work","Sheet actions",sheet)}
    <p>Open sheet enables work controls. Admins see only assigned projects. Transferring one removes it from their list.</p>
  </>}
  {tab==="tasks"&&group("tasks","Task actions",p.tasks)}
  {tab==="reports"&&<>
   <p>Choose View first. Sheet also requires Projects and Open sheet. Reports use assigned projects.</p>
   <div className="pa-tabs">
   <button type="button" disabled={!p.reports} onClick={()=>{
     const detail={...d};
     for(const [id] of reports)detail[id+"_view"]=true;
     change({...p,detail});
   }}>Enable all views</button>
   <button type="button" disabled={!p.reports} onClick={()=>{
     const detail={...d};
     for(const [id] of reports)for(const key of Object.keys(actions))detail[id+"_"+key]=false;
     change({...p,detail});
   }}>Clear reports</button></div>
   <div className="pa-scroll"><table><thead><tr><th>Report</th>{Object.values(actions).map(a=><th key={a}>{a}</th>)}</tr></thead>
   <tbody>{reports.map(([r,name])=><tr key={r}><th scope="row">{name}</th>
   {Object.entries(actions).map(([a,label])=>{
     const id=r+"_"+a;
     const enabled=p.reports&&(a==="view"||d[r+"_view"])&&(a!=="open"||sheet);
     return <td key={id}>{a==="open"&&r==="matrix"?"—":<input type="checkbox" aria-label={name+" "+label} disabled={!enabled} checked={!!enabled&&d[id]} onChange={e=>tick(id,e.target.checked)}/>}</td>;
   })}</tr>)}</tbody></table></div>
  </>}
 </div>;
}
