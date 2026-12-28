import test from "node:test";
import assert from "node:assert/strict";
import {customerOrder,completionFields,completionLabel} from "../src/config/workUpdates.js";
import {insertPlan,FINAL_SECTION} from "../src/config/insertSync.js";
import {INSERT_SECTIONS} from "../src/config/projectTypes.js";
test("sort projects by customer case-insensitively, then WO",()=>{
 const rows=[{client:"Zeta",projectId:1},{client:"beta",projectId:3},{client:"Alpha",projectId:10},{client:"alpha",projectId:2},{client:"",projectId:4}];
 assert.deepEqual(rows.sort(customerOrder).map(p=>p.projectId),[2,10,3,1,4]);
});
test("completion uses supplied timestamp; reopening clears it; historical unknown remains unknown",()=>{
 const time=new Date("2026-12-28T10:00:00Z");
 assert.deepEqual(completionFields(true,time),{checked:true,status:"Completed",completedAt:time});
 assert.deepEqual(completionFields(false,time),{checked:false,status:"Pending",completedAt:null});
 assert.equal(completionLabel(time),"28 Dec 2026, 03:30:00 PM");
 assert.equal(completionLabel({toDate:()=>time}),completionLabel(time));
 assert.equal(completionLabel(null),"—");
});
test("new INSERTS part goes to all four stages without duplicate matching rows",()=>{
 const row={id:"x",section:"2D DWG",title:"slider",checked:true,remark:"Old remark"};
 const plan=insertPlan([row],"add",null,"SLIDER");
 assert.deepEqual(plan.update,[row]);
 assert.deepEqual(plan.create,INSERT_SECTIONS.filter(x=>x!=="2D DWG"));
 assert.deepEqual(insertPlan([],"add",null,"SLIDER").create,INSERT_SECTIONS);
 assert.throws(()=>insertPlan([{...row,section:FINAL_SECTION}],"add",null,"SLIDER"),/already exists/);
});
test("rename and delete matching parts while preserving stage work and excluding other parts",()=>{
 const rows=INSERT_SECTIONS.map((section,i)=>({id:String(i),section,title:"FD INSERT",checked:i===1,remark:"stage "+i}));
 rows.push({id:"other",section:"2D DWG",title:"MD INSERT"});
 const plan=insertPlan(rows,"edit","FD INSERT","SLIDER");
 assert.equal(plan.update.length,4);
 assert.equal(plan.update[1].checked,true);
 assert.equal(plan.update[1].remark,"stage 1");
 assert.equal(plan.create.length,0);
 assert.equal(insertPlan(rows,"delete","FD INSERT").update.length,4);
 assert.throws(()=>insertPlan(rows,"edit","FD INSERT","MD INSERT"),/already exists/);
 assert.equal(insertPlan(rows.filter(r=>r.section!=="Electrodes"),"edit","FD INSERT","SLIDER").create[0],"Electrodes");
});

import {missingDefaultWorks} from "../src/config/projectWorkDefaults.js";
import {createDefaultWorkId} from "../src/config/defaultProjectWorks.js";
test("legacy and tombstoned default slots do not get duplicated",()=>{
 const pid="p1";
 const rows=[{id:createDefaultWorkId(pid,FINAL_SECTION,"FD INSERT"),section:FINAL_SECTION,title:"slider",deleted:true},
 {id:"legacy",section:FINAL_SECTION,title:"MD INSERT"}];
 const missing=missingDefaultWorks(pid,"INSERTS",rows);
 assert(missing.every(row=>row.title==="MD INSERT"&&row.section!==FINAL_SECTION));
 assert.equal(missing.length,3);
});
