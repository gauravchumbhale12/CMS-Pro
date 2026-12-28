import {INSERT_SECTIONS,insertSectionName} from "./projectTypes.js";
const key=value=>String(value??"").trim().toLowerCase();
export const FINAL_SECTION=INSERT_SECTIONS[0];
// Titles define a part across INSERTS stages. Existing independent statuses,
// timestamps and remarks are never copied from the Final Data row.
export function insertPlan(rows,action,originalTitle,nextTitle){
  const active=rows.filter(w=>w.deleted!==true&&insertSectionName(w.section));
  const previous=key(originalTitle), next=key(nextTitle);
  const group=action==="add"?[]:active.filter(w=>key(w.title)===previous);
  if(action!=="add"&&!group.some(w=>insertSectionName(w.section)===FINAL_SECTION))
    throw Error("Final Data work no longer exists. Refresh and retry.");
  if(action==="delete")return {update:group,create:[]};
  if(!next)throw Error("Enter a work name.");
  if(action==="add"&&active.some(w=>insertSectionName(w.section)===FINAL_SECTION&&key(w.title)===next))
    throw Error("This work already exists in Final Data.");
  if(action==="edit"&&next!==previous&&active.some(w=>key(w.title)===next&&!group.some(g=>g.id===w.id)))
    throw Error("This work name already exists in an INSERTS section.");
  const matches=action==="add"?active.filter(w=>key(w.title)===next):group;
  return {update:matches,create:INSERT_SECTIONS.filter(section=>!matches.some(w=>insertSectionName(w.section)===section))};
}
