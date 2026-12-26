import {collection,doc,getDocFromServer,getDocsFromServer,query,where,runTransaction} from "firebase/firestore";
import {db} from "../firebase/firebase";
import {isSuper} from "../assignment/assignment";

export function projectKeys(id, project) {
  const keys = [String(id)];
  const wo = project?.projectId;
  if (wo != null && String(wo).trim() !== "") {
    keys.push(wo, String(wo));
    if (Number.isSafeInteger(Number(wo))) keys.push(Number(wo));
  }
  return [...new Set(keys)];
}
const snapshotDate = value => value?.toMillis?.() ?? value ?? null;
const sameArchive = (a,b) => String(a?.project?.projectId ?? "") === String(b?.project?.projectId ?? "") &&
  a?.project?.name === b?.project?.name && snapshotDate(a?.deletedAt) === snapshotDate(b?.deletedAt);
const unique = snapshots => [...new Map(snapshots.flatMap(s=>s.docs).map(d=>[d.id,d])).values()];
const fetchBy = (name, field, keys) => getDocsFromServer(query(collection(db,name),where(field,"in",keys)));

export async function permanentProjectDelete(actor, item) {
  if (!isSuper(actor) || !actor.id || !item?.id) throw Error("Only Super Admin can permanently delete a project.");
  const archiveRef = doc(db,"deletedProjects",item.id);
  const activeRef = doc(db,"projects",item.id);
  const source = await getDocFromServer(archiveRef);
  if (!source.exists() || !source.data().project || !sameArchive(source.data(),item))
    throw Error("Recycle Bin record changed. Refresh and try again.");
  const archive = source.data();
  const keys = projectKeys(item.id,archive.project);
  // Legacy work rows use a numeric or text WO, while the work register uses
  // the Firestore document ID. Never erase another project's shared WO.
  const [active, archived, worksSnap] = await Promise.all([
    fetchBy("projects","projectId",keys),
    fetchBy("deletedProjects","project.projectId",keys),
    fetchBy("projectWorks","projectId",keys)
  ]);
  if (active.docs.length || archived.docs.some(d=>d.id!==item.id))
    throw Error("Another project shares this work order. Permanent deletion is blocked to protect its data.");
  const works = worksSnap.docs;
  if(works.length>400) throw Error("Too many work records to delete safely at once. Contact support.");
  const childQueries = [];
  for(let i=0;i<works.length;i+=10) childQueries.push(fetchBy("projectSubWorks","workId",works.slice(i,i+10).map(w=>w.id)));
  const children=unique(await Promise.all(childQueries));
  if(works.length+children.length>400) throw Error("Too many related records to delete safely at once. Contact support.");
  const workIds=new Set(works.map(w=>w.id));
  // One atomic transaction: if any read/write is denied or the record was
  // restored meanwhile, delete nothing. No audit/backup document is created.
  await runTransaction(db,async tx=>{
    const role=await tx.get(doc(db,"admins",actor.id));
    const bin=await tx.get(archiveRef);
    const live=await tx.get(activeRef);
    if(!isSuper(role.data())||!bin.exists()||!sameArchive(bin.data(),archive)||live.exists())
      throw Error("Project or access changed. Nothing was deleted.");
    const w=await Promise.all(works.map(d=>tx.get(d.ref)));
    const c=await Promise.all(children.map(d=>tx.get(d.ref)));
    if(w.some(d=>d.exists()&&!keys.includes(d.data().projectId))||
       c.some(d=>d.exists()&&!workIds.has(d.data().workId))) throw Error("Related work changed. Nothing was deleted.");
    c.forEach(d=>{if(d.exists())tx.delete(d.ref)});
    w.forEach(d=>{if(d.exists())tx.delete(d.ref)});
    tx.delete(archiveRef);
  });
  return {keys,works:works.length,subWorks:children.length};
}
