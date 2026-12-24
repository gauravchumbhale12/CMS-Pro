import {INSERT_SECTIONS, isInsertProject, visibleProjectWorks} from "../../config/projectTypes";
export const sectionNames = [
  "Final Die Design Data", "Mould Base Data", "BOM", "Cylinders",
  "2D DWG", "Core Pins", "P20 Parts", "H13 Parts", "Coupler Order",
  "Cooling Item", "Ejector Pins", "Allen Bolts", "Electrodes",
  "Wirecut Data", "Name Plates", "Notes"
];
export const completed = work => work.checked === true;
export const percent = (done,total) => total ? Math.round(done * 100 / total) : 0;
export function summarize(works, projectType) {
  const map = new Map((isInsertProject(projectType) ? INSERT_SECTIONS : sectionNames).map(name => [name, {name, total:0, done:0}]));
  for (const work of visibleProjectWorks(projectType, works)) {
    const name = work.section || "Other";
    if (!map.has(name)) map.set(name,{name,total:0,done:0});
    const section=map.get(name);
    section.total++;
    if (completed(work)) section.done++;
  }
  return [...map.values()];
}
export function filterWorks(works, section, status, search) {
  const query=search.trim().toLowerCase();
  return works.filter(work =>
    (!section || (work.section || "Other") === section) &&
    (status === "All" || completed(work) === (status === "Completed")) &&
    [work.title,work.section,work.description,work.remark].some(value => String(value ?? "").toLowerCase().includes(query)));
}
