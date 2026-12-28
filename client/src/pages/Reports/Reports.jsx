import {completionLabel} from "../../config/workUpdates";
import {projectTypeLabel, visibleProjectWorks} from "../../config/projectTypes";
import {can,reports as REPORTS} from "../../rights";
import { useAdmin } from "../../context/AdminContext";
import { isSuper, ownerName } from "../../assignment/assignment";
import "../../assignment/assignment.css";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "../../components/Navbar/Navbar";
import Sidebar from "../../components/Sidebar/Sidebar";
import { useProject } from "../../context/ProjectContext";
import { useProjectWork } from "../../context/ProjectWorkContext";
import { useAuth } from "../../context/AuthContext";
import logo from "../../assets/logo-icon.png";
import "./Reports.css";

const COMPANY = "OM SAI MOULDS & PLASTICS PVT. LTD.";
const SECTIONS = ["Final Die Design Data", "Mould Base Data", "BOM", "Cylinders", "2D DWG", "Core Pins", "P20 Parts", "H13 Parts", "Coupler Order", "Cooling Item", "Ejector Pins", "Allen Bolts", "Electrodes", "Wirecut Data", "Name Plates", "Notes"];
const text = (value) => String(value ?? "");
const lower = (value) => text(value).toLowerCase();
function stats(works) {
  const total = works.length;
  const done = works.filter(w => w.checked === true).length;
  return { total, done, pending: total - done, percent: total ? Math.round(done / total * 100) : 0 };
}
function dateKey(value) {
  if (!value) return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const d = typeof value.toDate === "function" ? value.toDate() : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
function dateLabel(value) { const d = dateKey(value); return d ? d.split("-").reverse().join("/") : "—"; }
function Progress({ value, total }) {
  return <div className="rc-progress"><strong>{total ? `${value}%` : "—"}</strong><div className="rc-track"><div style={{width: `${value}%`, background: value === 100 ? "#22c55e" : "#60a5fa"}} /></div></div>;
}
// A single wide, scrollable PDF sheet: keep every section in the same table.
function matrixPDFLayout(jsPDF, headers, rows) {
  const maxPageMM = 5000; // Below jsPDF's 14,400-point PDF dimension limit.
  const fontSize = 9;
  const padding = 2;
  const widths = headers.map((_, i) => i === 0 ? 27 : i === 1 ? 65 : i === headers.length - 1 ? 25 : 34);
  const pageWidth = 20 + widths.reduce((sum, width) => sum + width, 0);
  const measure = new jsPDF({ unit: "mm", format: "a4" });
  const rowHeight = (cells, bold = false) => {
    measure.setFont("helvetica", bold ? "bold" : "normal");
    measure.setFontSize(fontSize);
    const lines = Math.max(1, ...cells.map((cell, i) =>
      measure.splitTextToSize(text(cell), widths[i] - padding * 2 - 1).length
    ));
    // Generous allowance for line height, cell padding and table borders.
    return lines * (fontSize * 25.4 / 72 * 1.3) + padding * 2 + 1;
  };
  const pageHeight = Math.max(160, Math.ceil(34 + rowHeight(headers, true) +
    rows.reduce((sum, row) => sum + rowHeight(row), 0) + 30));
  if (pageWidth > maxPageMM || pageHeight > maxPageMM) {
    throw new Error("Matrix is too large for one PDF page. Filter the projects and export again.");
  }
  return {
    format: [pageWidth, pageHeight],
    orientation: pageWidth >= pageHeight ? "landscape" : "portrait",
    styles: {fontSize, cellPadding: padding, overflow: "linebreak", font: "helvetica"},
    columnStyles: Object.fromEntries(widths.map((width, i) => [i, {cellWidth: width}]))
  };
}
function Reports(){
  const {currentUser}=useAuth();
  return <ReportCenter key={JSON.stringify([currentUser?.id,currentUser?.permissions,currentUser?.role])}/>;
}
function ReportCenter() {
  const navigate = useNavigate();
  const { projects } = useProject();
  const { getProjectWorks } = useProjectWork();
  const { currentUser } = useAuth();
  const { admins } = useAdmin();
  const master = isSuper(currentUser);
  const choices=REPORTS.filter(([id])=>can(currentUser,id,"view"));
  const [tab,setReport] = useState("");
  const report=choices.find(([id])=>id===tab)?.[0]||choices[0]?.[0]||"";
  const allow=key=>can(currentUser,report,key);
  const view=allow("open")&&report!=="matrix";
  const assignment = report==="assignment";
  const [owner,setOwner] = useState("");
  const display = id => ownerName(id,admins);
  const [search, setSearch] = useState("");
  const [customer, setCustomer] = useState("");
  const [status, setStatus] = useState("");
  const [projectId, setProjectId] = useState("");
  const [section, setSection] = useState("");
  const [busy, setBusy] = useState(false);
  const [today, setToday] = useState(() => dateKey(new Date()));
  if(!report)return <div className="rc-layout"><Sidebar/><main className="rc-page">No report access. Contact your Super Admin.</main></div>;
  const title = choices.find(r => r[0] === report)[1];
  const all = Array.isArray(projects) ? projects : [];
  const customers = [...new Set(all.map(p => p.client).filter(Boolean))].sort();
  const isWork = ["workPending", "workDone"].includes(report);
  const selected = all.filter(p => {
    const match = [p.projectId,p.name,p.client].some(v => lower(v).includes(lower(search.trim())));
    const end = dateKey(p.end);
    return (!assignment || !owner || (p.assignedTo || "@none")===owner) && match && (!customer || p.client === customer) && (!status || p.status === status)
      && (!projectId || text(p.id) === projectId)
      && (!["running","completed","pending"].includes(report) || lower(p.status) === report)
      && (report !== "overdue" || (end && end < today && lower(p.status) !== "completed"));
  }).sort((a,b) => text(a.projectId).localeCompare(text(b.projectId),undefined,{numeric:true}));
  const data = selected.map(p => { const works = visibleProjectWorks(p.projectType,getProjectWorks(p.id)); return {p, works, ...stats(works)}; });
  const totals = stats(data.flatMap(d => d.works));
  const sectionNames = [...new Set([...SECTIONS, ...data.flatMap(d => d.works.map(w => w.section).filter(Boolean))])];
  const workData = data.flatMap(d => d.works.filter(w => (!section || w.section === section) && (report !== "workPending" || w.checked !== true) && (report !== "workDone" || w.checked === true)).map(w => ({p:d.p,w})));
  let headers, rows;
  const owners = [...new Set([...(master?admins.map(a=>a.id):[]),...all.map(p=>p.assignedTo).filter(Boolean)])]
    .sort((a,b)=>display(a).localeCompare(display(b)));
  const assigned = selected.filter(p=>p.assignedTo).length;
  if (assignment) {
    headers = ["WO No.", "Project", "Customer", "Status", "Assigned To", "Changed By", "Changed On"];
    rows = selected.map(p=>[p.projectId ?? "-", p.name, p.client, p.status,
      display(p.assignedTo), p.assignedBy ? display(p.assignedBy) : "-",
      p.assignedAt?.toDate?.().toLocaleString("en-IN") || "-"]);
  } else if (report === "matrix") {
    headers = ["WO No.","Project","Types", ...sectionNames, "Overall"];
    rows = data.map(d => [d.p.projectId ?? "—",d.p.name ?? "—",projectTypeLabel(d.p.projectType),...sectionNames.map(s => { const v=stats(d.works.filter(w=>w.section===s)); return v.total ? `${v.percent}% (${v.done}/${v.total})` : "—"; }),d.total ? `${d.percent}%` : "—"]);
  } else if (isWork) {
    headers = ["WO No.","Project","Section","Work","Status","Remark","Delivery Date",...(report==="workDone"?["Completed on (IST)"]:[])];
    rows = workData.map(({p,w}) => [p.projectId ?? "—",p.name ?? "—",w.section || "—",w.title || "—",w.checked === true ? "Completed" : "Pending",w.remark || "—",dateLabel(p.end),...(report==="workDone"?[completionLabel(w.completedAt)]:[])]);
  } else {
    headers = ["WO No.","Project",...(report==="master"?["Types"]:[]),"Customer","Status","Start Date","Delivery Date","Total Works","Completed","Pending","Progress"];
    rows = data.map(d => [d.p.projectId ?? "—",d.p.name ?? "—",...(report==="master"?[projectTypeLabel(d.p.projectType)]:[]),d.p.client ?? "—",d.p.status ?? "—",dateLabel(d.p.start),dateLabel(d.p.end),d.total,d.done,d.pending,d.total ? `${d.percent}%` : "—"]);
  }
  const reset = () => {setOwner("");setSearch("");setCustomer("");setStatus("");setProjectId("");setSection("");setToday(dateKey(new Date()));};
  const filename = title.replace(/\s+/g,"_");
  const meta = () => [[COMPANY],[title],["Generated",new Date().toLocaleString("en-IN")],["Generated By",currentUser?.name || "—"],["Projects",data.length,"Report rows",rows.length]];
  async function exportExcel() {
    if(!allow("excel"))return;
    setBusy(true);
    try {
      const XLSX = await import("xlsx");
      const ws = XLSX.utils.aoa_to_sheet([...meta(),[],headers,...rows]);
      ws["!cols"] = headers.map((h,i)=>({wch:Math.min(45,Math.max(14,h.length+2,...rows.map(r=>text(r[i]).length+2)))}));
      ws["!merges"] = [0,1].map(r=>({s:{r,c:0},e:{r,c:headers.length-1}}));
      ws["!autofilter"]={ref:XLSX.utils.encode_range({s:{r:6,c:0},e:{r:6+rows.length,c:headers.length-1}})};
      const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,ws,"Report"); XLSX.writeFile(wb,`${filename}.xlsx`);
    } catch(e) {console.error(e);alert("Excel export failed.");} finally {setBusy(false);}
  }
  async function exportPDF() {
    if(!allow("pdf"))return;
    setBusy(true);
    try {
      const {jsPDF}=await import("jspdf"); const {autoTable}=await import("jspdf-autotable");
      const matrix = report === "matrix";
      const layout = matrix ? matrixPDFLayout(jsPDF, headers, rows) : null;
      const doc = new jsPDF({
        orientation: layout?.orientation || "landscape",
        format: layout?.format || "a4",
        unit: "mm"
      });
      const img=await fetch(logo).then(r=>{if(!r.ok) throw Error("Logo unavailable");return r.blob();});
      const image=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(img);});
      const prop=doc.getImageProperties(image); const scale=Math.min(18/prop.width,18/prop.height);
      autoTable(doc,{
        head:[headers],body:rows,startY:34,margin:{top:34,bottom:15,left:10,right:10},
        theme:"grid",
        styles:layout?.styles || {fontSize:8,cellPadding:2,overflow:"linebreak"},
        ...(matrix ? {columnStyles:layout.columnStyles,horizontalPageBreak:false,tableWidth:layout.format[0]-20} : {}),
        headStyles:{fillColor:[19,27,45]},
        didDrawPage:()=>{
          const width=doc.internal.pageSize.getWidth();doc.addImage(image,"PNG",10,7,prop.width*scale,prop.height*scale);doc.setFontSize(15);doc.setTextColor(25,35,50);doc.text(COMPANY,width/2,13,{align:"center"});doc.setFontSize(11);doc.text(title,width/2,21,{align:"center"});doc.setFontSize(8);doc.text(`Generated: ${new Date().toLocaleString("en-IN")} | By: ${currentUser?.name || "-"}`,10,29);
        }
      });
      if (matrix && doc.getNumberOfPages() !== 1) {
        throw new Error("Matrix is too large for one PDF page. Filter the projects and export again.");
      }
      const count=doc.getNumberOfPages(); for(let i=1;i<=count;i++){doc.setPage(i);doc.setFontSize(8);doc.text(`Page ${i} of ${count}`,doc.internal.pageSize.getWidth()-10,doc.internal.pageSize.getHeight()-6,{align:"right"});}doc.save(`${filename}.pdf`);
    } catch(e){console.error(e);alert(e.message?.startsWith("Matrix is too large") ? e.message : "PDF export failed.");} finally{setBusy(false);}
  }
  if (!master && !currentUser?.permissions?.reports) return <div className="rc-layout"><Sidebar/><main className="rc-page">Reports permission required.</main></div>;
  return <div className="rc-layout"><Sidebar/><main className="rc-page">
    <div className="cms-report-mobile-nav"><Navbar/></div>
    <header className="rc-heading"><div><h1>Reports Center</h1><p>{COMPANY}</p></div><span className="rc-live">● Live project data</span></header>
    <nav className="rc-tabs" aria-label="Report selection">{choices.map(([id,label])=><button key={id} className={report===id?"active":""} aria-pressed={report===id} onClick={()=>{setReport(id);reset();}}>{label}</button>)}</nav>
    <section className="rc-panel">
      <div className="rc-toolbar"><div><h2>{title}</h2><p>{rows.length} report rows</p></div><div className="rc-actions">{allow("excel")&&<button className="excel" disabled={busy||!rows.length} onClick={exportExcel}>Excel</button>}{allow("pdf")&&<button className="pdf" disabled={busy||!rows.length} onClick={exportPDF}>PDF</button>}{allow("print")&&<button disabled={!rows.length} onClick={()=>window.print()}>Print</button>}</div></div>
      <div className="rc-filters">
        {allow("filters")&&<>
        {assignment && <select aria-label="Responsible admin" value={owner} onChange={e=>setOwner(e.target.value)}>
          <option value="">All admins</option><option value="@none">Unassigned</option>
          {owners.map(id=><option key={id} value={id}>{display(id)}</option>)}
        </select>}<input autoComplete="off" aria-label="Search projects" placeholder="Search WO / Project / Customer" value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label="Customer" value={customer} onChange={e=>setCustomer(e.target.value)}><option value="">All Customers</option>{customers.map(c=><option key={c}>{c}</option>)}</select><select aria-label="Project status" value={status} onChange={e=>setStatus(e.target.value)} disabled={["running","completed","pending"].includes(report)}><option value="">All Status</option>{["Running","Completed","Pending"].map(s=><option key={s}>{s}</option>)}</select><select aria-label="Project" value={projectId} onChange={e=>setProjectId(e.target.value)}><option value="">All Projects</option>{all.map(p=><option key={p.id} value={text(p.id)}>{p.projectId} — {p.name}</option>)}</select>{isWork&&<select aria-label="Section" value={section} onChange={e=>setSection(e.target.value)}><option value="">All Sections</option>{sectionNames.map(s=><option key={s}>{s}</option>)}</select>}</>}{allow("reset")&&<button onClick={reset}>Reset</button>}</div>
      <div className="rc-print"><img src={logo} alt="Company logo"/><h2>{COMPANY}</h2><h3>{title}</h3><p>Generated by {currentUser?.name || "—"}</p></div>
      {assignment ? <>
        <div className="rc-summary"><span>Projects <b>{selected.length}</b></span>
          <span>Assigned <b className="rc-green">{assigned}</b></span>
          <span>Unassigned <b className="rc-yellow">{selected.length-assigned}</b></span></div>
        <div className="ap-counts">{owners.filter(id=>!owner || owner===id).map(id=>
          <button disabled={!allow("filters")} key={id} onClick={()=>setOwner(owner?"":id)}>{display(id)} · {selected.filter(p=>p.assignedTo===id).length}</button>)}</div>
      </> : <>
      <div className="rc-summary"><span>Projects <b>{data.length}</b></span><span>Total works <b>{totals.total}</b></span><span>Completed <b className="rc-green">{totals.done}</b></span><span>Pending <b className="rc-yellow">{totals.pending}</b></span><span>Overall <b>{totals.total?`${totals.percent}%`:"—"}</b></span></div>
      <p className="rc-note">{report==="overdue"?`Delivery date before ${dateLabel(today)} and project status not Completed. `:""}Progress uses checked works; — means no work records. Summary covers all works of the selected projects.</p>
      </>}
      <div className="rc-scroll"><table className={report==="matrix"?"rc-table rc-matrix":"rc-table"}><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}{view&&<th className="rc-action-col">Action</th>}</tr></thead><tbody>{!rows.length?<tr><td colSpan={headers.length+(view?1:0)} className="rc-empty">No matching records.</td></tr>:rows.map((r,i)=><tr key={isWork?workData[i].w.id:data[i].p.id}>{r.map((v,j)=><td key={j}>{report==="matrix"&&j>=3 ? <span className={`rc-matrix-value ${v==="—"?"none":text(v).startsWith("100%")?"done":text(v).startsWith("0%")?"zero":"partial"}`}>{v}</span> : !isWork&&!assignment&&report!=="matrix"&&headers[j]==="Progress" ? <Progress value={data[i].percent} total={data[i].total}/> : <span className={v==="Completed"?"rc-green":v==="Pending"?"rc-yellow":""}>{v}</span>}</td>)}{view&&<td className="rc-action-col"><button onClick={()=>navigate(`/project-sheet/${isWork?workData[i].p.id:data[i].p.id}`)}>View ↗</button></td>}</tr>)}</tbody></table></div>
    </section>
  </main></div>;
}
export default Reports;
