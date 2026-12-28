import {missingDefaultWorks} from "../config/projectWorkDefaults";
import {completionFields} from "../config/workUpdates";
import {FINAL_SECTION,insertPlan} from "../config/insertSync";
import {allowedProjectSection, visibleProjectWorks, isInsertProject, INSERT_DEFAULT_WORKS, insertSectionName} from "../config/projectTypes";
import {DEFAULT_PROJECT_WORKS,createDefaultWorkId} from "../config/defaultProjectWorks";
import {can} from "../rights";
import { useProject } from "./ProjectContext";
import { useAuth } from "./AuthContext";
import { isSuper } from "../assignment/assignment";
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import {
  collection,
  getDocs,
  where,
  doc,
  onSnapshot,
  query,
  updateDoc,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";

import { db } from "../firebase/firebase";

const ProjectWorkContext = createContext();

/* =====================================================
   DEFAULT PROJECT WORKS
===================================================== */




/* =====================================================
   PROVIDER
===================================================== */



  // A display title is editable. A template slot is identified by its
  // original document ID, even if the user changed its name or status.
  const workKey = (section, title) =>
    JSON.stringify([section, title].map(v => String(v ?? "").trim().toLowerCase()));

  // Deleted documents stay in Firestore as tombstones. The initializer
  // deliberately reads them too, so a deleted default slot stays occupied.
  const ensureDefaultWorks = async (projectId, projectType) => {
    if (projectId == null || !String(projectId).trim()) return;

    const snapshot = await getDocs(query(
      collection(db, "projectWorks"), where("projectId", "==", projectId)
    ));
    const missing=missingDefaultWorks(projectId,projectType,snapshot.docs.map(item=>({...item.data(),id:item.id})))
      .map(item=>({...item,ref:doc(db,"projectWorks",item.id)}));
    if (!missing.length) return;

    // Another tab may have created or edited a row after the query.
    // Read every candidate before any write; never replace an existing row.
    await runTransaction(db, async tx => {
      const parent = await tx.get(doc(db,"projects",String(projectId)));
      if(!parent.exists()) throw Error("Project no longer available.");
      const checks = await Promise.all(missing.map(row => tx.get(row.ref)));
      const now = Date.now();
      missing.forEach(({ref, section, title}, index) => {
        if (checks[index].exists()) return;
        tx.set(ref, {
          projectId, section, title, status: parent.data().status==="Completed"?"Completed":"Pending", checked: parent.data().status==="Completed",
          remark: "", isCustom: false, createdAt: now + index,
        });
      });
    });
  };

export function ProjectWorkProvider({ children }) {

  const { projects } = useProject();
  const { currentUser } = useAuth();
  const batchSize=isSuper(currentUser)?10:1;
  const scope = JSON.stringify(projects.map(p=>String(p.id)).sort());
  const [feed,setFeed] = useState(null);
  const rawWorks = feed?.scope === scope ? feed.rows : [];
  // Keep existing documents intact; only the active register and its totals are type-specific.
  const typeById = new Map(projects.map(project => [String(project.id), project.projectType]));
  const works = rawWorks.flatMap(work => visibleProjectWorks(typeById.get(String(work.projectId)), [work]));
  useEffect(() => {
    const ids = JSON.parse(scope);
    const parts = new Map();
    const errors = new Map();
    const publish = () => setFeed({scope, rows:[...parts.values()].flat().sort((a,b)=>a.createdAt-b.createdAt), ready:parts.size + errors.size === Math.ceil(ids.length/batchSize), error:errors.size ? "Some project works could not be loaded." : ""});
    const stops = [];
    for (let i=0; i<ids.length; i+=batchSize) {
      const q = query(collection(db,"projectWorks"),batchSize===1?where("projectId","==",ids[i]):where("projectId","in",ids.slice(i,i+batchSize)));
      stops.push(onSnapshot(q, snap => {
        // Exclude tombstones from every active work consumer (sheet, reports, dashboard).
        parts.set(i,snap.docs.map(item=>({...item.data(),id:item.id})).filter(row=>row.deleted !== true));
        errors.delete(i);
        publish();
      }, err => {
        parts.delete(i);
        errors.set(i,err);
        publish();
        console.error("Could not load assigned work",err);
      }));
    }
    return () => stops.forEach(stop=>stop());
  },[scope,batchSize]);

  const canUse = pid => projects.some(p=>String(p.id)===String(pid));
  const checkWork = (id,key) => {
    if(!can(currentUser,"work",key))throw Error("Work action unavailable");
    if (!isSuper(currentUser) && !works.some(w=>w.id===id && canUse(w.projectId))) {
      throw Error("This project is no longer available.");
    }
  };

  // Use a fresh register snapshot, then re-read the matched records in
  // one transaction before modifying the four INSERTS sections.
  async function syncInsert(pid,action,source,data={}){
    const snapshot=await getDocs(query(collection(db,"projectWorks"),where("projectId","==",pid)));
    const refs=snapshot.docs.map(item=>item.ref);
    await runTransaction(db,async tx=>{
      const parent=await tx.get(doc(db,"projects",String(pid)));
      if(!parent.exists()||!isInsertProject(parent.data().projectType)||
        (!isSuper(currentUser)&&parent.data().assignedTo!==currentUser.id))throw Error("Project no longer available.");
      const docs=await Promise.all(refs.map(ref=>tx.get(ref)));
      const rows=visibleProjectWorks(parent.data().projectType,docs.filter(d=>d.exists()).map(d=>({...d.data(),id:d.id})));
      const live=source?rows.find(w=>w.id===source.id&&w.deleted!==true):null;
      if(source&&(!live||live.section!==FINAL_SECTION||workKey("",live.title)!==workKey("",source.title)))throw Error("Final Data changed. Reopen and retry.");
      const plan=insertPlan(rows,action,live?.title,data.title);
      if(action==="add"&&plan.update.length&&!can(currentUser,"work","edit"))throw Error("Work edit permission is required to synchronize existing rows.");
      if(action==="edit"&&plan.create.length&&!can(currentUser,"work","add"))throw Error("Work add permission is required to restore missing sections.");
      const occupied=new Set(rows.map(row=>row.id));
      const refsToCreate=plan.create.map(section=>{
        const base="insert__"+createDefaultWorkId(pid,section,data.title);
        let id=base, suffix=0;
        while(occupied.has(id))id=base+"__"+(++suffix);
        return doc(db,"projectWorks",id);
      });
      // Non-super users cannot read a missing work document under the existing
      // ownership rules. A concurrent create then becomes an update; the
      // existing edit rules reject replacement of its creation/status fields.
      if(isSuper(currentUser)){
        const fresh=await Promise.all(refsToCreate.map(ref=>tx.get(ref)));
        if(fresh.some(item=>item.exists()))throw Error("Another user changed these works. Reopen and retry.");
      }
      if(action==="delete"){
        for(const row of plan.update)tx.update(doc(db,"projectWorks",row.id),{deleted:true,deletedAt:Date.now()});
        return;
      }
      for(const row of plan.update){
        const changes={title:data.title,description:data.description||""};
        // Keep the legacy default slot occupied after a rename.
        if(row.isCustom!==true&&!row.id.startsWith("default__")&&!row.templateWorkId){
          const original=INSERT_DEFAULT_WORKS[row.section]?.find(title=>workKey(row.section,title)===workKey(row.section,row.title));
          if(original)changes.templateWorkId=createDefaultWorkId(pid,row.section,original);
        }
        tx.update(doc(db,"projectWorks",row.id),changes);
      }
      for(const [index,section] of plan.create.entries()){
        const ref=refsToCreate[index];
        const original=live&&INSERT_DEFAULT_WORKS[FINAL_SECTION].find(title=>workKey("",title)===workKey("",live.title));
        tx.set(ref,{projectId:pid,section,title:data.title,description:data.description||"",
          status:"Pending",checked:false,remark:"",isCustom:true,createdAt:Date.now(),
          ...(original?{templateWorkId:createDefaultWorkId(pid,section,original)}:{})});
      }
    });
  }

  /* ===================================================
     ADD WORK
     
     IMPORTANT:
     This is for MANUAL/CUSTOM works.
     User can still add custom work normally.
  =================================================== */

  const addWork = async (work) => {
    if (!can(currentUser,"work","add") || !canUse(work?.projectId)) throw Error("Project unavailable");

    if (!work) {
      return;
    }
    if (!allowedProjectSection(typeById.get(String(work.projectId)), work.section)) {
      throw Error("This section is not available for an INSERTS project.");
    }

    if(isInsertProject(typeById.get(String(work.projectId)))){
      if(insertSectionName(work.section)!==FINAL_SECTION)throw Error("Add INSERTS work from Final Die Design Data.");
      return syncInsert(work.projectId,"add",null,{title:work.title.trim(),description:work.description||""});
    }
    const ref = doc(collection(db,"projectWorks"));
    await runTransaction(db,async tx=>{
      const parent = await tx.get(doc(db,"projects",String(work.projectId)));
      if(!parent.exists()) throw Error("Project no longer available.");
      tx.set(ref,{

        projectId: work.projectId,

        section: work.section,

        title: work.title,

        description: work.description || "",

        status: "Pending",

        remark: "",

        checked: false,

        isCustom:
          work.isCustom || false,

        createdAt: Date.now(),
      });
    });

  };


  /* ===================================================
     UPDATE WORK
  =================================================== */

  const updateWork = async (
    id,
    data
  ) => {
    checkWork(id,"edit");

    if (!id) {
      return;
    }

    const ref = doc(db, "projectWorks", id);
     const changes = { ...data };
     delete changes.templateWorkId;
     const row = works.find(item => item.id === id);
     if(row&&isInsertProject(typeById.get(String(row.projectId)))){
       if(row.section!==FINAL_SECTION)throw Error("Edit INSERTS work in Final Die Design Data.");
       return syncInsert(row.projectId,"edit",row,{title:String(changes.title??row.title).trim(),description:changes.description??row.description??""});
     }

     if (row && !id.startsWith("default__") && !row.templateWorkId &&
         row.isCustom !== true && typeof changes.title === "string") {
       // Keep the original template slot when renaming a legacy default.
       for (const [section, titles] of Object.entries(isInsertProject(typeById.get(String(row.projectId))) ? INSERT_DEFAULT_WORKS : DEFAULT_PROJECT_WORKS)) {
         const original = titles.find(title =>
           workKey(section, title) === workKey(row.section, row.title));
         if (original) {
           changes.templateWorkId = createDefaultWorkId(row.projectId, section, original);
           break;
         }
       }
     }
     await updateDoc(ref, changes);
 
  };


  /* ===================================================
     UPDATE STATUS
  =================================================== */

  const setCompletion = async (id,desired) => {
    checkWork(id,"toggle");
    const ref=doc(db,"projectWorks",id);
    await runTransaction(db,async tx=>{
      const snapshot=await tx.get(ref);
      const row=snapshot.data();
      if(!row||row.deleted===true||!canUse(row.projectId))throw Error("This work is no longer available.");
      const done=desired ?? row.checked!==true;
      if(row.checked===done&&row.status===(done?"Completed":"Pending"))return;
      tx.update(ref,completionFields(done,serverTimestamp()));
    });
  };
  const updateStatus = async(id,status) => setCompletion(id,status==="Completed");

  /* ===================================================
     UPDATE REMARK
  =================================================== */

  const updateRemark = async (
    id,
    remark
  ) => {
    checkWork(id,"remark");

    if (!id) {
      return;
    }

    await updateDoc(
      doc(
        db,
        "projectWorks",
        id
      ),
      {
        remark,
      }
    );

  };


  /* ===================================================
     CHECKBOX / COMPLETE
  =================================================== */

  const toggleWork = async work => setCompletion(work?.id,work?.checked!==true);

  /* ===================================================
     DELETE WORK
  =================================================== */

  const deleteWork = async (id) => {
    checkWork(id,"delete");
    if (!id) return;

    const row = works.find(work => work.id === id);
    if (!row || !canUse(row.projectId)) {
      throw Error("This work is no longer available.");
    }

    if(isInsertProject(typeById.get(String(row.projectId)))){
      if(row.section!==FINAL_SECTION)throw Error("Delete INSERTS work from Final Die Design Data.");
      if(!window.confirm("Delete this part from all four INSERTS sections? Existing remarks and completion history will be hidden."))return;
      return syncInsert(row.projectId,"delete",row);
    }
    if (!window.confirm("Delete this work from the project? It will not return after refresh.")) return;

    // Never remove the document that identifies a default work slot.
    // Retaining it also preserves legacy templateWorkId mappings and
    // prevents a deleted custom work from being shown in active totals.
    const ref = doc(db, "projectWorks", id);
    await runTransaction(db, async tx => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists()) throw Error("This work is no longer available.");
      const live = snapshot.data();
      if (String(live.projectId) !== String(row.projectId)) {
        throw Error("This work is no longer available.");
      }
      if (live.deleted === true) return;
      tx.update(ref, { deleted: true, deletedAt: Date.now() });
    });
  };


  /* ===================================================
     CREATE SAFE FIREBASE DOCUMENT ID
     
     IMPORTANT:
     Same project + same section + same title
     will ALWAYS generate the same document ID.

     Therefore refresh / repeated function calls
     cannot create duplicate default works.
  =================================================== */




  /* ===================================================
     ENSURE DEFAULT WORKS

     THIS IS THE MAIN FIX
  =================================================== */




  /* ===================================================
     GET PROJECT WORKS
  =================================================== */

  const getProjectWorks = (
    projectId
  ) => {

    return works.filter(
      (item) =>
        String(
          item.projectId
        ) ===
        String(projectId)
    );

  };


  /* ===================================================
     GET SECTION WORKS
  =================================================== */

  const getSectionWorks = (
    projectId,
    section
  ) => {

    return works.filter(
      (item) =>

        String(
          item.projectId
        ) ===
        String(projectId)

        &&

        item.section ===
        section
    );

  };


  /* ===================================================
     CONTEXT VALUE
  =================================================== */

  return (

    <ProjectWorkContext.Provider
      value={{

        works,
        worksReady: scope === "[]" || (feed?.scope === scope && feed.ready === true),
        worksError: feed?.scope === scope ? feed.error : "",

        addWork,

        updateWork,

        updateStatus,

        updateRemark,

        deleteWork,

        toggleWork,

        ensureDefaultWorks,

        getProjectWorks,

        getSectionWorks,

      }}
    >

      {children}

    </ProjectWorkContext.Provider>

  );

}


/* =====================================================
   HOOK
===================================================== */

export const useProjectWork = () =>
  useContext(
    ProjectWorkContext
  );