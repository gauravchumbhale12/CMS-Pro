import {DEFAULT_PROJECT_WORKS,createDefaultWorkId} from "./defaultProjectWorks.js";
import {INSERT_DEFAULT_WORKS,isInsertProject,insertSectionName} from "./projectTypes.js";
import {FINAL_SECTION} from "./insertSync.js";
const normalized = value=>String(value??"").trim().toLowerCase();
const key=(a,b)=>JSON.stringify([normalized(a),normalized(b)]);
export function missingDefaultWorks(pid,type,rows) {
  const inserts=isInsertProject(type);
  const ids=new Set(rows.flatMap(w=>[w.id,w.templateWorkId]).filter(Boolean));
  const legacy=new Set(rows.filter(w=>!String(w.id).startsWith("default__")&&!w.templateWorkId)
    .map(w=>key(inserts?(insertSectionName(w.section)||w.section):w.section,w.title)));
  const missing=[];
  for(const [section,titles] of Object.entries(inserts?INSERT_DEFAULT_WORKS:DEFAULT_PROJECT_WORKS)){
    for(const title of titles){
      const id=createDefaultWorkId(pid,section,title);
      if(ids.has(id)||legacy.has(key(section,title)))continue;
      // Deleting a Final Data default deletes its slot across all four sections;
      // don't regenerate a missing downstream copy of that deleted part.
      if(inserts&&rows.some(w=>w.deleted===true&&insertSectionName(w.section)===FINAL_SECTION&&
        (w.id===createDefaultWorkId(pid,FINAL_SECTION,title)||w.templateWorkId===createDefaultWorkId(pid,FINAL_SECTION,title)||normalized(w.title)===normalized(title))))continue;
      missing.push({id,section,title});
    }
  }
  return missing;
}
