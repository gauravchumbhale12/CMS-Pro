export const states = ["All", "Running", "Pending", "Completed"];
export const colors = ["#80aaff", "#50c7ff", "#f6b95e", "#45d9ac", "#aab9d0"];
export const pad = n => String(n).padStart(2,"0");
export function key(date) {
  return [date.getFullYear(),pad(date.getMonth()+1),pad(date.getDate())].join("-");
}
export function dateText(value) {
  if (!value) return "No date";
  return new Date(value+"T12:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});
}
export function calendar(month) {
  const [y,m]=month.split("-").map(Number);
  const count=new Date(y,m,0).getDate();
  const offset=(new Date(y,m-1,1).getDay()+6)%7;
  return Array.from({length:Math.ceil((count+offset)/7)*7},(_,i)=>
    i<offset || i>=count+offset ? "" : month+"-"+pad(i-offset+1));
}
export function summarize(projects,works) {
  const stats=new Map();
  for(const w of works) {
    const id=String(w.projectId);
    const item=stats.get(id)||{done:0,total:0};
    item.total++;
    if(w.checked===true)item.done++;
    stats.set(id,item);
  }
  const dates=new Map();
  let done=0,total=0;
  const rows=projects.map(p=>{
    const s=stats.get(String(p.id))||{done:0,total:0};
    done+=s.done; total+=s.total;
    const status=p.status==="In Progress"?"Running":p.status||"Other";
    const color=colors[states.indexOf(status)]||colors[4];
    const end=/^\d{4}-\d\d-\d\d$/.test(p.end)&&key(new Date(p.end+"T12:00:00"))===p.end?p.end:"";
    const row={...p,...s,end,status,color};
    if(end){
      if(!dates.has(end))dates.set(end,[]);
      dates.get(end).push(row);
    }
    return row;
  });
  rows.sort((a,b)=>Number(a.status==="Completed")-Number(b.status==="Completed")||
    (a.end||"9999").localeCompare(b.end||"9999")||
    String(a.projectId).localeCompare(String(b.projectId),undefined,{numeric:true}));
  return {rows,done,total,dates};
}
