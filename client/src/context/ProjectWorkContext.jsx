import {allowedProjectSection, visibleProjectWorks, isInsertProject, INSERT_DEFAULT_WORKS, insertSectionName} from "../config/projectTypes";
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
} from "firebase/firestore";

import { db } from "../firebase/firebase";

const ProjectWorkContext = createContext();

/* =====================================================
   DEFAULT PROJECT WORKS
===================================================== */

const DEFAULT_PROJECT_WORKS = {
  "Final Die Design Data": [
    "received",
  ],

  "Mould Base Data": [
    "RFQ DATA",
    "RM ORDER DATA",
    "FINAL MFG DATA",
  ],

  "BOM": [
    "DONE",
  ],

  "Cylinders": [
    "DONE",
  ],

  "2D DWG": [
    "fd insert",
    "md insert",
    "side cores",
    "loose pice",
  ],

  "Core Pins": [
    "2d dwg",
    "spacer 2d dwg",
  ],

  "P20 Parts": [
    "2d drawing",
  ],

  "H13 Parts": [
    "2d drawing",
  ],

  "Coupler Order": [
    "2d drawing",
  ],

  "Cooling Item": [
    "2d drawing",
  ],

  "Ejector Pins": [
    "sizeing order",
  ],

  "Allen Bolts": [
    "sizing orders",
    "springs",
  ],

  "Electrodes": [
    "fd insert",
    "md insert",
    "side cores",
    "loose inserts",
    "ejector pins",
    "core pins",
  ],

  "Wirecut Data": [
    "fd insert",
    "md insert",
    "side core",
    "loose inserts",
  ],

  "Name Plates": [
    "order",
  ],
};


/* =====================================================
   PROVIDER
===================================================== */

  const createDefaultWorkId = (
    projectId,
    section,
    title
  ) => {

    const projectKey =
      encodeURIComponent(
        String(projectId)
          .trim()
      );

    const sectionKey =
      encodeURIComponent(
        String(section)
          .trim()
          .toLowerCase()
      );

    const titleKey =
      encodeURIComponent(
        String(title)
          .trim()
          .toLowerCase()
      );

    return (
      `default__${projectKey}__${sectionKey}__${titleKey}`
    );

  };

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
    const ids = new Set();
    const legacy = new Set();
    for (const item of snapshot.docs) {
      const row = item.data();
      ids.add(item.id);
      if (row.templateWorkId) ids.add(row.templateWorkId);
      // Older random-ID rows may predate the stable ID scheme.
      if (!item.id.startsWith("default__") && !row.templateWorkId) {
        legacy.add(workKey(isInsertProject(projectType) ? (insertSectionName(row.section) || row.section) : row.section, row.title));
      }
    }

    const missing = [];
    for (const [section, titles] of Object.entries(isInsertProject(projectType) ? INSERT_DEFAULT_WORKS : DEFAULT_PROJECT_WORKS)) {
      for (const title of titles) {
        const id = createDefaultWorkId(projectId, section, title);
        if (ids.has(id) || legacy.has(workKey(section, title))) continue;
        missing.push({ ref: doc(db, "projectWorks", id), section, title });
      }
    }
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
          projectId, section, title, status: "Pending", checked: false,
          remark: "", isCustom: false, createdAt: now + index,
        });
      });
    });
  };

export function ProjectWorkProvider({ children }) {

  const { projects } = useProject();
  const { currentUser } = useAuth();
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
    const publish = () => setFeed({scope, rows:[...parts.values()].flat().sort((a,b)=>a.createdAt-b.createdAt), ready:parts.size + errors.size === Math.ceil(ids.length/10), error:errors.size ? "Some project works could not be loaded." : ""});
    const stops = [];
    for (let i=0; i<ids.length; i+=10) {
      const q = query(collection(db,"projectWorks"),where("projectId","in",ids.slice(i,i+10)));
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
  },[scope]);

  const canUse = pid => projects.some(p=>String(p.id)===String(pid));
  const checkWork = (id,key) => {
    if(!can(currentUser,"work",key))throw Error("Work action unavailable");
    if (!isSuper(currentUser) && !works.some(w=>w.id===id && canUse(w.projectId))) {
      throw Error("This project is no longer available.");
    }
  };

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

  const updateStatus = async (
    id,
    status
  ) => {
    checkWork(id,"toggle");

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
        status,
      }
    );

  };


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

  const toggleWork = async (
    work
  ) => {
    checkWork(work?.id,"toggle");

    if (!work?.id) {
      return;
    }

    const nextChecked =
      !work.checked;

    await updateDoc(
      doc(
        db,
        "projectWorks",
        work.id
      ),
      {

        checked:
          nextChecked,

        status:
          nextChecked
            ? "Completed"
            : "Pending",

      }
    );

  };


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