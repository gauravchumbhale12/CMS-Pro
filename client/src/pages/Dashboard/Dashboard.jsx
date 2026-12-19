import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FiFolder, FiActivity, FiClock, FiCheckCircle, FiArrowUpRight,
  FiChevronLeft, FiChevronRight, FiSearch, FiMenu, FiX } from "react-icons/fi";
import Sidebar from "../../components/Sidebar/Sidebar";
import Navbar from "../../components/Navbar/Navbar";
import { useAuth } from "../../context/AuthContext";
import { useProject } from "../../context/ProjectContext";
import { useProjectWork } from "../../context/ProjectWorkContext";
import { useAdmin } from "../../context/AdminContext";
import { can } from "../../rights";
import { key, dateText, calendar, states, colors, summarize } from "./overview";
import "./Dashboard.css";

const icons=[FiFolder,FiActivity,FiClock,FiCheckCircle];
const ratio=(done,total)=>total?Math.round(100*done/total):0;

function Schedule({dates,today,day,choose,sheet}) {
  const [month,setMonth]=useState(today.slice(0,7));
  const [year,m]=month.split("-").map(Number);
  const shift=n=>{choose("");setMonth(key(new Date(year,m-1+n,1)).slice(0,7))};
  const label=new Date(year,m-1,1).toLocaleDateString("en-GB",{month:"long",year:"numeric"});
  const entries=[...dates.keys()].filter(d=>d.startsWith(month)).sort();
  const selected=day.startsWith(month)?day:"";
  const next=[...dates.keys()].sort().find(d=>d>month+"-31");
  const items=(selected?[selected]:entries).flatMap(d=>dates.get(d)||[]);
  const jump=date=>{setMonth(date.slice(0,7));choose(date)};
  return <section className="os-box os-calendar">
    <div className="os-month-panel">
    <div className="os-line"><h2>Project calendar</h2><button onClick={()=>{setMonth(today.slice(0,7));choose(today)}}>Today</button></div>
    <div className="os-month"><button aria-label="Previous month" onClick={()=>shift(-1)}><FiChevronLeft/></button>
      <strong>{label}</strong><button aria-label="Next month" onClick={()=>shift(1)}><FiChevronRight/></button></div>
    <div className="os-days">
      {["Mo","Tu","We","Th","Fr","Sa","Su"].map(n=><small key={n}>{n}</small>)}
      {calendar(month).map((date,i)=>{
        if(!date)return <span key={i}/>;
        const events=dates.get(date)||[];
        return <button key={date} aria-pressed={date===selected} aria-current={date===today?"date":undefined}
          aria-label={dateText(date)+", "+events.length+" projects"} onClick={()=>choose(selected===date?"":date)}>
          {Number(date.slice(-2))}
          <span>{events.slice(0,3).map(p=><i key={p.id} style={{background:p.color}}/>)}</span>
        </button>;
      })}
    </div>
    </div>
    <div className="os-agenda">
      <div className="os-line"><h2>{selected?dateText(selected):"Monthly schedule"}</h2>
        {selected?<button onClick={()=>choose("")}>Show month</button>:<small>{items.length} {items.length===1?"project":"projects"}</small>}
      </div>
      <div className="os-eventlist">
        {!items.length&&<div className="os-empty">
          <p>No projects ending {selected?"on this date":"in "+label}.</p>
          {!selected&&next&&<button onClick={()=>jump(next)}>Next scheduled date · {dateText(next)} <FiArrowUpRight/></button>}
        </div>}
        {items.map(p=><div key={p.id} className="os-event" style={{"--tone":p.color}}>
          <time dateTime={p.end}>{p.end.slice(-2)}<small>{label.slice(0,3)}</small></time>
          <div>{sheet?<Link to={"/project-sheet/"+encodeURIComponent(p.id)}>{p.name} <FiArrowUpRight/></Link>:<strong>{p.name}</strong>}
            <small>WO {p.projectId} · {p.client||"—"}</small></div>
          <span className="os-pill">{p.status}</span>
        </div>)}
      </div>
    </div>
  </section>;
}

function Overview({user,projects,works,admins}){
  const [filter,setFilter]=useState("All");
  const [query,setQuery]=useState("");
  const [page,setPage]=useState(0);
  const [day,choose]=useState("");
  const [today,setToday]=useState(()=>key(new Date()));
  useEffect(()=>{
    const timer=setInterval(()=>setToday(key(new Date())),60000);
    return ()=>clearInterval(timer);
  },[]);
  const {rows,dates}=useMemo(()=>summarize(projects,works),[projects,works]);
  const directory=new Map(admins.map(a=>[a.id,a.name]));
  const owner=p=>!p.assignedTo?"Unassigned":directory.get(p.assignedTo)||"Unavailable";
  const search=can(user,"projects","search");
  const selectable=can(user,"projects","filter");
  const sheet=can(user,"projects","sheet");
  const filtered=rows.filter(p=>(!selectable||filter==="All"||filter===p.status)&&
    (!search||[p.projectId,p.name,p.client,owner(p)].join(" ").toLowerCase().includes(query.trim().toLowerCase())));
  const pages=Math.max(1,Math.ceil(filtered.length/6));
  const current=Math.min(page,pages-1);

  const master=user.role==="Super Admin";
  return <div className="os-body">
    <div className="os-heading">
      <div><small>OM SAI &nbsp; / &nbsp; {master?"ALL PROJECTS":"MY PROJECTS"}</small><h1>Dashboard</h1></div>
    </div>
    <div className="os-cards">
      {states.map((s,i)=>{
        const Icon=icons[i];
        const n=i?rows.filter(p=>p.status===s).length:rows.length;
        return <button key={s} style={{"--tone":colors[i]}} disabled={!selectable}
          aria-pressed={selectable&&filter===s} onClick={()=>{setFilter(s);setPage(0)}}>
          <span className="os-icon"><Icon/></span><span><small>{i?s:"Total projects"}</small><b>{n}</b></span>
          <em>{i?ratio(n,rows.length)+"%":""}</em>
        </button>;
      })}
    </div>
        <section className="os-box os-register">
          <div className="os-line">
            <h2>{selectable&&filter!=="All"?filter+" projects":"Project progress"}</h2>
            {search&&<label><FiSearch/><input type="search" aria-label="Search projects" value={query}
              placeholder="Search WO, project or customer" onChange={e=>{setQuery(e.target.value);setPage(0)}}/></label>}
          </div>
          <div className="os-scroll"><table>
            <thead><tr><th>Project / Customer</th><th>Assigned to</th><th>Status</th><th>Sheet progress</th><th>End date</th></tr></thead>
            <tbody>{filtered.slice(current*6,current*6+6).map(p=>{
              const value=ratio(p.done,p.total);
              return <tr key={p.id} style={{"--tone":p.color}}>
                <td>{sheet?<Link to={"/project-sheet/"+encodeURIComponent(p.id)}>{p.name} <FiArrowUpRight/></Link>:<strong>{p.name}</strong>}
                  <small>WO {p.projectId} · {p.client||"—"}</small></td>
                <td>{owner(p)}</td><td><span className="os-pill">{p.status}</span></td>
                <td>{p.total?<><div className="os-progress"><div className="os-track" title={p.done+" / "+p.total}><i style={{width:value+"%"}}/></div><b>{value}%</b></div></>:"—"}</td>
                <td>{dateText(p.end)}</td>
              </tr>;
            })}</tbody>
          </table></div>
          {!filtered.length&&<p role="status">{rows.length?"No matching projects.":"No projects available."}</p>}
          <div className="os-pager"><small>{filtered.length} {filtered.length===1?"project":"projects"}</small>
            {(query||filter!=="All")&&<button onClick={()=>{setFilter("All");setQuery("");setPage(0)}}>Reset</button>}
            {pages>1&&<><button aria-label="Previous page" disabled={!current} onClick={()=>setPage(current-1)}><FiChevronLeft/></button>
            {current+1} / {pages}<button aria-label="Next page" disabled={current+1===pages} onClick={()=>setPage(current+1)}><FiChevronRight/></button></>}
          </div>
        </section>
      <Schedule dates={dates} today={today} day={day} choose={choose} sheet={sheet}/>
  </div>;
}

export default function Dashboard(){
  const {currentUser}=useAuth();
  const {projects,projectsReady,projectsError}=useProject();
  const {works}=useProjectWork();
  const {admins}=useAdmin();
  const menu=useRef(null);
  if(!can(currentUser,"dashboard"))return null;
  return <div className="os-dashboard">
    <div className="os-sidebar"><Sidebar/></div>
    <dialog ref={menu} aria-label="Navigation" onClick={e=>{if(e.target===e.currentTarget)menu.current.close()}}>
      <Sidebar/><button aria-label="Close menu" onClick={()=>menu.current.close()}><FiX/></button>
    </dialog>
    <main>
      <div className="os-nav"><button aria-label="Open menu" onClick={()=>menu.current.showModal()}><FiMenu/></button><Navbar/></div>
      {projectsError||!projectsReady?<p role="status">{projectsError||"Loading projects…"}</p>:
        <Overview key={currentUser.id} user={currentUser} projects={can(currentUser,"projects")?projects:[]} works={works} admins={admins}/>}
    </main>
  </div>;
}
