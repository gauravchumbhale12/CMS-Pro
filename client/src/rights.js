export const reports = [
 ["master","Master Project Report"],["progress","Project Progress"],["matrix","Manufacturing Matrix"],
 ["workPending","Pending Works"],["workDone","Completed Works"],["overdue","Overdue Projects"],
 ["individual","Individual Project"],["customer","Customer Wise"],["running","Running Projects"],
 ["completed","Completed Projects"],["pending","Pending Projects"],["assignment","Project Assignment"]
];
export const actions = {view:"View", excel:"Excel", pdf:"PDF", print:"Print", open:"Sheet", filters:"Filters", reset:"Reset"};
export const groups = {
 projects:{create:"Add project",edit:"Edit project",delete:"Delete project",assign:"Assign / transfer",remove:"Remove assignment",sheet:"Open sheet",search:"Search",filter:"Status filter"},
 work:{add:"Add work",edit:"Edit work",delete:"Delete work",toggle:"Complete / reopen",remark:"Edit remarks"},
 tasks:{add:"Add task",edit:"Edit task",delete:"Delete task",search:"Search",filter:"Status filter"}
};
export function normalize(p={}) {
 const previous = !p.detail;
 const detail = {...p.detail};
 for(const [group,keys] of Object.entries(groups)){
   const legacy = group==="projects" ? ["sheet","search","filter"] : Object.keys(keys);
   for(const key of Object.keys(keys)){
     const id=group+"_"+key;
     detail[id]=previous ? legacy.includes(key) && !!p[group==="work"?"projects":group] : detail[id]===true;
   }
 }
 for(const [r] of reports) for(const action of Object.keys(actions)){
   const id=r+"_"+action;
   detail[id]=previous ? !!p.reports && r!=="assignment" : detail[id]===true;
 }
 return {...p, admins:false, settings:false, detail};
}
export function can(user,group,key){
 if(user?.status!=="Active")return false;
 if(user.role==="Super Admin")return true;
 const p=user.permissions||{};
 if(group==="admins"||group==="settings")return false;
 if(!key)return user.permissions ? !!p[group] : group==="dashboard";
 const d=p.detail||normalize(p).detail;
 if(!d[group+"_"+key])return false;
 if(group==="work")return !!p.projects && !!d.projects_sheet;
 if(group==="projects"||group==="tasks")return !!p[group];
 return !!p.reports && !!d[group+"_view"] && (key!=="open" || can(user,"projects","sheet"));
}
