import { useState } from "react";
import { actions, groups, reports } from "../../rights";

const fixed=(key)=>/search|filter/i.test(key);
export function fixedNavigation(p){
 const detail={...p.detail};
 for(const [group,items] of Object.entries(groups)) for(const [key,label] of Object.entries(items)) if(fixed(key)||fixed(label)) detail[group+"_"+key]=true;
 for(const [r] of reports) for(const [key,label] of Object.entries(actions)) if(fixed(key)||fixed(label)) detail[r+"_"+key]=true;
 return {...p,detail};
}

export default function AccessPanel({value:p, change}) {
 const [tab,setTab]=useState("projects");
 const d=p.detail;
 function tick(id,yes) {
   const detail={...d,[id]:yes};
   if(id.endsWith("_view")&&!yes){
     const report=id.slice(0,-5);
     for(const action of Object.keys(actions)) if(!fixed(action)) detail[report+"_"+action]=false;
   }
   change({...p,detail});
 }
 const sheet=p.projects&&d.projects_sheet;
 function page(id,yes){change({...p,[id]:yes});}

 function group(id,title,enabled) {
   return <section className="pa-section" key={id}><div className="pa-section-title"><strong>{title}</strong><span>{enabled?"Available":"Disabled"}</span></div>
     <div className="pa-grid">{Object.entries(groups[id]).filter(([key,label])=>!fixed(key)&&!fixed(label)).map(([key,label])=>{
       const k=id+"_"+key;
       return <label key={k}><input type="checkbox" disabled={!enabled} checked={!!enabled&&d[k]} onChange={e=>tick(k,e.target.checked)}/>{label}</label>;
     })}</div>
   </section>;
 }
 return <div className="pa-panel cn-wide">
  <div className="pa-line"><strong>Access permissions</strong><span>{["dashboard","projects","reports","tasks","cadAnalysis"].filter(id=>p[id]).length} of 5 pages enabled</span></div>
  <p>1. Choose page access</p><div className="pa-grid pa-pages">{["dashboard","projects","reports","tasks","cadAnalysis"].map(id=>
   <label key={id}><input type="checkbox" checked={!!p[id]} onChange={e=>page(id,e.target.checked)}/>{id==="cadAnalysis"?"CAD (if enabled)":id}</label>)}</div>
  <p>2. Configure allowed actions</p><div className="pa-tabs">{["projects","reports","tasks"].map(id=>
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
     for(const [id] of reports)for(const key of Object.keys(actions))if(!fixed(key)) detail[id+"_"+key]=false;
     change({...p,detail});
   }}>Clear reports</button></div>
   <div className="pa-scroll"><table><thead><tr><th>Report</th>{Object.entries(actions).filter(([key,label])=>!fixed(key)&&!fixed(label)).map(([key,a])=><th key={key}>{a}</th>)}</tr></thead>
   <tbody>{reports.map(([r,name])=><tr key={r}><th scope="row">{name}</th>
   {Object.entries(actions).filter(([key,label])=>!fixed(key)&&!fixed(label)).map(([a,label])=>{
     const id=r+"_"+a;
     const enabled=p.reports&&(a==="view"||d[r+"_view"])&&(a!=="open"||sheet);
     return <td key={id}>{a==="open"&&r==="matrix"?"—":<input type="checkbox" aria-label={name+" "+label} disabled={!enabled} checked={!!enabled&&d[id]} onChange={e=>tick(id,e.target.checked)}/>}</td>;
   })}</tr>)}</tbody></table></div>
  </>}
 </div>;
}
